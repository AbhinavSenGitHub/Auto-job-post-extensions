import { sleep } from '../utils/delay.js';
import { log } from '../utils/logger.js';
import { TIMING } from './timing.js';
import { isVisible, setNativeValue, findInputByLabel, findButtonByText } from './dom.js';

/**
 * Click the first visible typeahead suggestion. LinkedIn's title/company/
 * location fields are typeaheads: a REAL suggestion must be selected, otherwise
 * the draft is invalid (draft_failed). Polls for a visible option for ~6s.
 * @returns {Promise<boolean>} true if a suggestion was clicked
 */
async function selectFirstSuggestion() {
  const selectors = [
    'div[role="option"]',
    'li[role="option"]',
    'div[role="listbox"] div',
    'ul[role="listbox"] li',
    '.basic-typeahead__selectable',
    '[id*="typeahead"] li',
    '[id*="typeahead"] div[role="option"]',
  ];

  for (let attempt = 0; attempt < 12; attempt++) {
    for (const sel of selectors) {
      const option = Array.from(document.querySelectorAll(sel)).find(isVisible);
      if (option) {
        log(`Clicking suggestion: ${sel}`);
        option.click();
        await sleep(TIMING.fieldSettle);
        return true;
      }
    }
    await sleep(500);
  }

  // No real suggestion appeared. A blind Enter here tends to produce an invalid
  // entry, so report it instead of silently corrupting the draft.
  log('No typeahead suggestion appeared for this field.');
  return false;
}

/**
 * Some portals (LinkedIn) auto-draft a description with AI. While that drafting
 * runs, a "Stop" button is shown — click it so our text isn't overwritten after.
 */
async function stopAiDraftingIfRunning() {
  const stopBtn = findButtonByText('Stop');
  if (stopBtn) {
    log('AI drafting in progress — clicking Stop before overwriting.');
    stopBtn.click();
    await sleep(1500);
  }
}

/**
 * Write the job description into a textarea or contenteditable rich field,
 * fully REPLACING any existing content (e.g. LinkedIn's AI-generated draft).
 * @param {HTMLElement} el
 * @param {string} text
 */
function setDescription(el, text) {
  el.focus();

  if (el.tagName.toLowerCase() === 'textarea') {
    setNativeValue(el, text); // already fires input/change
    return;
  }

  // Rich contenteditable editor (Quill / Draft / etc.).
  // 1) Select existing content and delete it.
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  selection.removeAllRanges();
  selection.addRange(range);
  document.execCommand('delete', false, null);

  // 2) Insert our text. execCommand('insertText') fires the input events the
  //    editor listens to, so the value actually "sticks".
  const inserted = document.execCommand('insertText', false, text);

  // 3) Fallback if execCommand is unsupported.
  if (!inserted) {
    el.innerHTML = text.replace(/\n/g, '<br>');
  }

  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Set a native <select> to the option whose text matches `value`.
 * @param {HTMLSelectElement} selectEl
 * @param {string} value
 * @returns {boolean} true if a matching option was selected
 */
function setNativeSelect(selectEl, value) {
  const wanted = String(value).toLowerCase();
  const opt = Array.from(selectEl.options).find(
    (o) =>
      o.textContent.trim().toLowerCase() === wanted ||
      o.textContent.trim().toLowerCase().includes(wanted),
  );
  if (!opt) return false;
  selectEl.value = opt.value;
  selectEl.dispatchEvent(new Event('input', { bubbles: true }));
  selectEl.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

/** True if an input/textarea/contenteditable already holds a value. */
function hasValue(el) {
  return (el.value || el.textContent || '').trim().length > 0;
}

/**
 * Locate the element for a config field on the CURRENT page.
 * @param {import('./config.js').Field} field
 * @returns {Promise<HTMLElement|null>}
 */
async function findFieldElement(field) {
  // Native <select> dropdown matched by name / aria / id context.
  if (field.type === 'select') {
    const selects = Array.from(document.querySelectorAll('select')).filter(isVisible);
    return (
      selects.find((sel) => {
        const ctx = (
          (sel.getAttribute('name') || '') +
          (sel.getAttribute('aria-label') || '') +
          (sel.id || '')
        ).toLowerCase();
        return field.hints.some((h) => ctx.includes(h.toLowerCase()));
      }) || null
    );
  }

  // Rich description: prefer contenteditable / description-specific textarea.
  if (field.type === 'rich') {
    const el =
      document.querySelector(
        'div[contenteditable="true"], textarea[name*="description" i], textarea[aria-label*="description" i]',
      ) || document.querySelector('textarea');
    return el && isVisible(el) ? el : null;
  }

  // Text / typeahead input: try each hint via the label-based finder.
  for (const hint of field.hints) {
    const el = await findInputByLabel(hint, 1500).catch(() => null);
    if (el && isVisible(el)) return el;
  }
  return null;
}

/**
 * Fill a single config field.
 * @param {import('./config.js').Field} field
 * @param {string} value
 * @returns {Promise<boolean>} true if a value was actually written
 */
async function fillOneField(field, value) {
  const el = await findFieldElement(field);
  if (!el) return false;
  // Don't fill the same element twice (avoids re-overwriting every round).
  if (el.dataset.jpFilled === '1') return false;
  // Skip pre-filled fields UNLESS marked overwrite (e.g. the description, where
  // LinkedIn injects an AI draft we must replace).
  if (hasValue(el) && !field.overwrite) return false;

  if (field.type === 'select') {
    const ok = setNativeSelect(el, value);
    if (ok) {
      el.dataset.jpFilled = '1';
      log(`Adaptive: set ${field.key} (select).`);
    }
    return ok;
  }

  if (field.type === 'rich') {
    // If the portal is still AI-drafting, stop it first so our text survives.
    await stopAiDraftingIfRunning();
    setDescription(el, value);
    el.dataset.jpFilled = '1';
    log(`Adaptive: filled ${field.key} (rich text, overwrote existing draft).`);
    await sleep(TIMING.fieldSettle);
    return true;
  }

  // Text / typeahead
  el.focus();
  el.click();
  await sleep(250);
  // Clear any existing/stale value (e.g. a leftover draft like "frotend") before
  // typing, so the typeahead re-queries with our real value.
  if (hasValue(el)) {
    setNativeValue(el, '');
    await sleep(200);
  }
  setNativeValue(el, value);
  await sleep(field.typeahead ? TIMING.typeahead : 400);
  el.dataset.jpFilled = '1';
  if (field.typeahead) {
    const picked = await selectFirstSuggestion();
    log(`Adaptive: filled ${field.key}${picked ? ' (picked suggestion)' : ' (free-text)'}.`);
  } else {
    log(`Adaptive: filled ${field.key}.`);
  }
  return true;
}

/**
 * Fill whatever configured fields are present on the CURRENT page.
 * @param {Object} jobData
 * @param {import('./config.js').SiteConfig} config
 * @returns {Promise<boolean>} true if anything was filled (used to detect progress)
 */
export async function fillVisibleFields(jobData, config) {
  let filled = false;
  for (const field of config.fields) {
    const value = jobData[field.key];
    if (value === undefined || value === null || value === '') continue;
    try {
      if (await fillOneField(field, value)) filled = true;
    } catch (e) {
      if (!field.optional) log(`Field "${field.key}" fill error:`, e);
    }
  }
  return filled;
}
