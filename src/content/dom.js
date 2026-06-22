import { log } from '../utils/logger.js';

/**
 * True if an element exists, is enabled and is actually rendered on screen.
 * @param {Element|null} el
 * @returns {boolean}
 */
export function isVisible(el) {
  if (!el) return false;
  if (el.disabled) return false;
  if (el.getAttribute('aria-disabled') === 'true') return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * Set a value on an input/textarea the way React expects: call the native
 * value setter (bypassing React's overridden property) then fire input + change
 * so the framework registers the update.
 * @param {HTMLInputElement|HTMLTextAreaElement} element
 * @param {string} value
 */
export function setNativeValue(element, value) {
  const valueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value',
  )?.set;
  const textareaSetter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    'value',
  )?.set;

  if (element.tagName.toLowerCase() === 'textarea') {
    textareaSetter?.call(element, value);
  } else {
    valueSetter?.call(element, value);
  }

  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Resolve with the first element matching `selector`, observing the DOM until
 * it appears or `timeout` elapses.
 * @param {string} selector
 * @param {number} [timeout=15000]
 * @returns {Promise<Element>}
 */
export function waitForElement(selector, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(selector);
    if (existing) return resolve(existing);

    const observer = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el) {
        observer.disconnect();
        resolve(el);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Timeout: ${selector}`));
    }, timeout);
  });
}

/**
 * Find an input/textarea associated with a human-readable label. Tries three
 * strategies in order: a real <label for>, nearby text, then placeholder /
 * aria-label. Polls until found or `timeout` elapses.
 * @param {string} labelText
 * @param {number} [timeout=15000]
 * @returns {Promise<HTMLElement>}
 */
export function findInputByLabel(labelText, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const wanted = labelText.toLowerCase();

    const check = () => {
      // Strategy 1: <label> elements
      const labels = document.querySelectorAll('label');
      for (const label of labels) {
        if (label.textContent.trim().toLowerCase().includes(wanted)) {
          const forAttr = label.getAttribute('for');
          if (forAttr) {
            const input = document.getElementById(forAttr);
            if (input) {
              log(`Found via label[for="${forAttr}"]`);
              return resolve(input);
            }
          }
          const input =
            label.querySelector('input, textarea') ||
            label.closest('div')?.querySelector('input, textarea') ||
            label.parentElement?.querySelector('input, textarea');
          if (input) {
            log(`Found near label "${labelText}"`);
            return resolve(input);
          }
        }
      }

      // Strategy 2: nearby text node
      const candidates = document.querySelectorAll('span, div, p, h3, h4');
      for (const el of candidates) {
        if (el.children.length > 2) continue;
        const text = el.textContent.trim().toLowerCase();
        if (text === wanted || (text.includes(wanted) && text.length < wanted.length + 20)) {
          const parent = el.closest('div[class]') || el.parentElement;
          const input = parent?.querySelector('input, textarea');
          if (input) {
            log(`Found near text "${labelText}"`);
            return resolve(input);
          }
        }
      }

      // Strategy 3: placeholder / aria-label
      const inputs = document.querySelectorAll('input, textarea');
      for (const input of inputs) {
        const placeholder = (input.getAttribute('placeholder') || '').toLowerCase();
        const ariaLabel = (input.getAttribute('aria-label') || '').toLowerCase();
        if (placeholder.includes(wanted) || ariaLabel.includes(wanted)) {
          log(`Found via placeholder/aria for "${labelText}"`);
          return resolve(input);
        }
      }

      if (Date.now() - startTime > timeout) {
        return reject(new Error(`Input not found for: "${labelText}"`));
      }
      setTimeout(check, 500);
    };

    check();
  });
}

/**
 * Find a VISIBLE, ENABLED button by its text. Prefers an exact text match over
 * a substring match so "Next" doesn't accidentally hit "Next steps".
 * @param {string} text
 * @returns {HTMLElement|undefined}
 */
export function findButtonByText(text) {
  const target = text.toLowerCase();
  const clickables = Array.from(
    document.querySelectorAll('button, [role="button"]'),
  ).filter(isVisible);

  // 1) exact visible-text match
  const exact = clickables.find((b) => b.textContent.trim().toLowerCase() === target);
  if (exact) return exact;

  // 2) exact aria-label match
  const aria = clickables.find(
    (b) => (b.getAttribute('aria-label') || '').trim().toLowerCase() === target,
  );
  if (aria) return aria;

  // 3) substring fallback
  return clickables.find((b) => b.textContent.trim().toLowerCase().includes(target));
}

/**
 * Find a VISIBLE, ENABLED clickable element by its visible text — broader than
 * findButtonByText: also matches the div/span/label/anchor "pills" portals use
 * for toggle chips (e.g. Naukri's "In office / Hybrid / Remote" work mode) and
 * the options in custom (non-native) dropdown popups.
 *
 * To avoid matching a large wrapper that merely CONTAINS the text, only an
 * element whose own trimmed text is close to `text` in length is accepted.
 * @param {string} text
 * @param {ParentNode} [root=document]
 * @returns {HTMLElement|undefined}
 */
export function findClickableByText(text, root = document) {
  const target = text.toLowerCase();
  const clickables = Array.from(
    root.querySelectorAll(
      'button, [role="button"], [role="option"], [role="radio"], label, a, li, span, div',
    ),
  ).filter(isVisible);

  const tight = (el) => el.textContent.trim().length <= text.length + 8;

  // 1) exact, tightly-bounded text match
  const exact = clickables.find(
    (el) => el.textContent.trim().toLowerCase() === target && tight(el),
  );
  if (exact) return exact;

  // 2) exact aria-label match
  const aria = clickables.find(
    (el) => (el.getAttribute('aria-label') || '').trim().toLowerCase() === target,
  );
  if (aria) return aria;

  // 3) substring, still tightly bounded so we don't grab a section wrapper
  return clickables.find(
    (el) => el.textContent.trim().toLowerCase().includes(target) && tight(el),
  );
}
