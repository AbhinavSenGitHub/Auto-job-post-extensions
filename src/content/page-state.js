import { log } from '../utils/logger.js';

/**
 * LinkedIn redirects to `.../job-posting/client-error/?state=draft_failed`
 * when a draft it tried to create is invalid. Detecting it lets us abort with
 * a meaningful message instead of a confusing "button not found".
 * @returns {boolean}
 */
export function isOnErrorPage() {
  const url = window.location.href.toLowerCase();
  if (url.includes('client-error') || url.includes('draft_failed')) return true;
  const body = (document.body?.innerText || '').toLowerCase();
  return body.includes('oops! something went wrong');
}

/**
 * Detect a "job posted" confirmation screen for the active config, either by
 * URL or by matching the config's success phrases in the page text.
 * @param {{ successText?: string[] }} config
 * @returns {boolean}
 */
export function isPostedConfirmation(config) {
  const url = window.location.href.toLowerCase();
  if (
    url.includes('posted') ||
    url.includes('job-success') ||
    url.includes('confirmation') ||
    url.includes('success')
  ) {
    return true;
  }
  const body = (document.body?.innerText || '').toLowerCase();
  return (config.successText || []).some((t) => body.includes(t));
}

/**
 * Log every visible button, input and label on the current page. Debugging aid
 * used when the engine reaches a page it doesn't recognise.
 */
export function discoverPage() {
  log('--- PAGE DISCOVERY ---');

  const buttons = document.querySelectorAll('button, [role="button"]');
  log(`Buttons found (${buttons.length}):`);
  buttons.forEach((b, i) => {
    const text = b.textContent.trim().substring(0, 50);
    if (text) log(`  [${i}] "${text}"`);
  });

  const inputs = document.querySelectorAll('input, textarea, div[contenteditable="true"]');
  log(`Inputs found (${inputs.length}):`);
  inputs.forEach((inp, i) => {
    const type = inp.tagName.toLowerCase();
    const placeholder = inp.getAttribute('placeholder') || '';
    const ariaLabel = inp.getAttribute('aria-label') || '';
    const name = inp.getAttribute('name') || '';
    log(`  [${i}] <${type}> placeholder="${placeholder}" aria-label="${ariaLabel}" name="${name}"`);
  });

  const labels = document.querySelectorAll('label');
  log(`Labels found (${labels.length}):`);
  labels.forEach((l, i) => {
    const text = l.textContent.trim().substring(0, 50);
    if (text) log(`  [${i}] "${text}"`);
  });

  log('--- END DISCOVERY ---');
}
