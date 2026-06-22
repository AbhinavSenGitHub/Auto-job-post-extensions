import { sleep } from '../utils/delay.js';
import { log } from '../utils/logger.js';
import { TIMING } from './timing.js';
import { showStatus } from './ui.js';
import { findButtonByText } from './dom.js';
import { isOnErrorPage, isPostedConfirmation, discoverPage } from './page-state.js';
import { fillVisibleFields } from './fields.js';
import { getActiveConfig } from './config.js';

/** Safety bounds for the automation loop. */
const MAX_STEPS = 15;
const MAX_IDLE_ROUNDS = 2;

/**
 * Find the best button to advance the flow: a terminal (publish) button if one
 * is present, otherwise a forward (next) button.
 * @param {import('./config.js').SiteConfig} config
 * @returns {{ btn: HTMLElement, text: string, terminal: boolean } | null}
 */
function findNavButton(config) {
  for (const text of config.terminal) {
    const btn = findButtonByText(text);
    if (btn) return { btn, text, terminal: true };
  }
  for (const text of config.forward) {
    const btn = findButtonByText(text);
    if (btn) return { btn, text, terminal: false };
  }
  return null;
}

/**
 * Portal-agnostic, multi-step job-posting automation.
 *
 * Each portal (and even each account) has a different step order, so instead of
 * hardcoding steps the engine loops: fill whatever configured fields exist on
 * the current page, then click the best forward/terminal button. It stops on a
 * success screen, an error page, or two rounds of no progress.
 *
 * @param {Object} jobData          the job to post
 * @param {Object} [options]
 * @param {import('./config.js').SiteConfig} [options.config]  defaults to the host's config
 * @param {(id: number|string) => Promise<void>} [options.onPosted]  called once on success
 */
export async function runAutomation(jobData, { config = getActiveConfig(), onPosted } = {}) {
  try {
    log('========================================');
    log(`Starting job posting automation on: ${config.name} (${window.location.hostname})`);
    showStatus(`Automation started on ${config.name}!`);

    discoverPage();

    let idleRounds = 0;

    for (let step = 0; step < MAX_STEPS; step++) {
      // 1) Stop on the portal's error page.
      if (isOnErrorPage()) {
        showStatus('FAILED: portal rejected the draft (error page). Stopping.', true);
        return;
      }

      // 2) Stop on the posted-confirmation screen.
      if (isPostedConfirmation(config)) {
        await onPosted?.(jobData.id);
        showStatus('Job Posted Successfully!');
        log('Automation completed (confirmation detected).');
        return;
      }

      // 3) Fill any known fields present on this page.
      let progressed = false;
      try {
        progressed = await fillVisibleFields(jobData, config);
      } catch (e) {
        log('Field fill error (continuing):', e);
      }

      // 4) Find and click the best forward/terminal button.
      const nav = findNavButton(config);

      // manualTerminal portals (e.g. Naukri): everything is filled and we've
      // reached the final publish button — stop WITHOUT clicking it so the user
      // reviews and clicks "Preview and Post Job" themselves.
      if (nav && nav.terminal && config.manualTerminal) {
        showStatus(`All fields filled. Click "${nav.text}" yourself to publish.`);
        log(`Reached manual terminal "${nav.text}" — stopping without clicking.`);
        return;
      }

      if (nav) {
        showStatus(`Step ${step + 1}: Clicking "${nav.text}"...`);
        log(`Clicking "${nav.text}" (terminal=${nav.terminal})`);
        nav.btn.click();
        progressed = true;

        if (nav.terminal) {
          // Clicked the final publish button — confirm and finish.
          await sleep(TIMING.terminalSettle);
          if (isOnErrorPage()) {
            showStatus('FAILED: portal rejected the post at the final step.', true);
            return;
          }
          await onPosted?.(jobData.id);
          showStatus('Job Posted Successfully!');
          log('Automation completed (terminal button clicked).');
          return;
        }

        await sleep(TIMING.pageTransition); // wait for the next step to load
      }

      // 5) Track no-progress. If two rounds do nothing, the page is unknown.
      if (!progressed) {
        idleRounds++;
        log(`No progress this round (${idleRounds}/${MAX_IDLE_ROUNDS}). Scanning page...`);
        discoverPage();
        if (idleRounds >= MAX_IDLE_ROUNDS) {
          showStatus('Paused: unknown page / no Next button. Check console PAGE DISCOVERY logs.', true);
          return;
        }
        await sleep(TIMING.idlePause);
      } else {
        idleRounds = 0;
      }
    }

    showStatus('Stopped: reached max steps. Check if the job was posted.', true);
    log('Automation flow ended (max steps reached).');
  } catch (error) {
    log('Unexpected error:', error);
    showStatus('CRITICAL ERROR: ' + error.message, true);
  }
}
