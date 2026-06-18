/**
 * Content-script entry point. Bundled by esbuild into dist/content.js and
 * injected into the active job-portal tab by the background service worker.
 *
 * Wrapped in try/catch so any failure surfaces in the on-page banner and the
 * console instead of dying silently.
 */
import { sleep } from '../utils/delay.js';
import { log } from '../utils/logger.js';
import { TIMING } from './timing.js';
import { showStatus } from './ui.js';
import { JobService } from '../services/jobService.js';
import { runAutomation } from './engine.js';

(async () => {
  try {
    log('=== Content script injected ===');
    showStatus('Extension loaded! Waiting for page to render...');

    // Give the portal's React app time to fully mount before we touch the DOM.
    await sleep(TIMING.initialRender);
    showStatus('Page ready. Starting automation...');

    const jobData = await JobService.getJobData();
    if (!jobData) {
      showStatus('ERROR: No job data found to process.', true);
      return;
    }

    log('Job data loaded:', jobData);
    await runAutomation(jobData, {
      onPosted: (id) => JobService.markJobPosted(id),
    });
  } catch (error) {
    log('CRITICAL ERROR in content script:', error);
    showStatus('CRITICAL ERROR: ' + error.message, true);
  }
})();
