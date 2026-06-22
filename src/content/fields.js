import { sleep } from '../utils/delay.js';
import { log } from '../utils/logger.js';
import { TIMING } from './timing.js';
import {
  isVisible,
  setNativeValue,
  findInputByLabel,
  findButtonByText,
  findClickableByText,
} from './dom.js';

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

/**
 * Select a toggle "chip" / pill whose visible text is `value` (e.g. Naukri's
 * "In office / Hybrid / Remote" work mode). The value IS the option text.
 * @param {string} value
 * @returns {boolean} true if a chip was clicked
 */
function setChip(value) {
  const chip = findClickableByText(value);
  if (!chip) return false;
  if (chip.dataset.jpFilled === '1') return false;
  // The chip's own selected state lives on it or its container (Naukri uses a
  // "selectedChip" class). Don't re-click an already-selected chip — that would
  // toggle it OFF.
  const host = chip.closest('[class*="Chip" i], [class*="chip" i]') || chip;
  if (/select/i.test(host.className)) {
    chip.dataset.jpFilled = '1';
    log(`Chip "${value}" already selected — leaving as is.`);
    return false;
  }
  chip.click();
  chip.dataset.jpFilled = '1';
  return true;
}

/** Normalise option text for matching: lowercase, strip non-alphanumerics so
 * "Front End Developer" == "Frontend Developer" and "Billing / Records" matches. */
function normText(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/**
 * Collect clickable option leaves from any OPEN Naukri dropdown / suggestor /
 * megamenu popup currently on the page. Naukri uses several different widgets
 * (title suggestor, department megamenu, role list, salary list) so we match a
 * broad set of popup containers and take their short leaf nodes.
 * @returns {HTMLElement[]}
 */
function collectOptionLeaves() {
  const sels =
    '[class*="dropdown" i],[class*="suggest" i],[class*="sugg" i],' +
    '[class*="option" i],[class*="menu" i],[role="listbox"],[role="option"]';
  const popups = Array.from(document.querySelectorAll(sels)).filter(isVisible);
  const leaves = new Set();
  for (const popup of popups) {
    for (const n of popup.querySelectorAll('*')) {
      const t = n.textContent.trim();
      if (isVisible(n) && n.children.length === 0 && t && t.length < 60) {
        leaves.add(n);
      }
    }
  }
  return Array.from(leaves);
}

/**
 * Pick an option element matching `value` from any open dropdown popup.
 * Tries exact normalised match, then a contains match. When `allowFirst` is set
 * and nothing matches, returns the first option (used for dependent fields like
 * Role where any valid selection satisfies the form).
 * @param {string} value
 * @param {boolean} allowFirst
 * @returns {HTMLElement|null}
 */
function pickOption(value, allowFirst) {
  const t = normText(value);
  const leaves = collectOptionLeaves();
  if (!leaves.length) return null;
  return (
    leaves.find((n) => normText(n.textContent) === t) ||
    leaves.find((n) => {
      const x = normText(n.textContent);
      return x && (x.includes(t) || t.includes(x));
    }) ||
    (allowFirst ? leaves[0] : null)
  );
}

/**
 * Mark the first key-skill chip as "preferred" by clicking its star, but only
 * if no chip is already preferred (Naukri allows exactly one preferred skill).
 */
function markFirstPreferredSkill() {
  const stars = Array.from(document.querySelectorAll('.keyskillStar')).filter(isVisible);
  if (!stars.length) return;
  const alreadyPreferred = stars.some((s) => /active|select|pref|fill|filled|on\b/i.test(s.className));
  if (alreadyPreferred) {
    log('A preferred skill is already set — leaving as is.');
    return;
  }
  stars[0].click();
  log('Marked first skill as preferred (star).');
}

/**
 * Add multiple chips to a Naukri multi-select suggestor (e.g. "Add skills"):
 * for each value, type it, then click the matching autocomplete option; if none
 * appears, press Enter to add it as a free-text chip. Naukri keeps the input
 * after each add, so we clear and repeat.
 * @param {HTMLElement} el       the suggestor <input>
 * @param {string[]} values
 * @param {import('./config.js').Field} field
 * @returns {Promise<boolean>} true if at least one chip was added
 */
async function fillMultiSuggest(el, values, field) {
  const list = Array.isArray(values) ? values : [values];
  let added = false;

  for (const v of list) {
    el.focus();
    el.click();
    setNativeValue(el, v);
    await sleep(TIMING.typeahead);

    const opt = pickOption(v, false);
    if (opt) {
      opt.click();
    } else {
      // Fall back to Enter — Naukri accepts custom skills as free-text chips.
      for (const type of ['keydown', 'keyup']) {
        el.dispatchEvent(
          new KeyboardEvent(type, { key: 'Enter', keyCode: 13, which: 13, bubbles: true }),
        );
      }
    }
    added = true;
    await sleep(TIMING.fieldSettle);
    setNativeValue(el, ''); // clear before the next value
    await sleep(200);
  }

  if (field.markPreferred) markFirstPreferredSkill();

  el.dataset.jpFilled = '1';
  log(`multi-suggest "${field.key}": added ${list.length} item(s).`);
  return added;
}

/**
 * Fill a Naukri custom dropdown / suggestor (job title, department, role,
 * salary, work experience): focus the input, type the value to filter, then
 * click the matching option from whichever popup opened. Falls back to keeping
 * the typed text on blur.
 * @param {HTMLElement} el     the dropdown's <input>/<textarea>
 * @param {string} value
 * @param {import('./config.js').Field} field
 * @returns {Promise<boolean>} true if a value was set
 */
async function fillNaukSelect(el, value, field) {
  el.focus();
  el.click();
  await sleep(300);
  // Searchable fields (title/department/role) filter as you type. Pure pick-lists
  // (salary) reject typed text and just show a fixed option list, so for those we
  // only open the list and pick.
  if (!field.pickOnly) {
    setNativeValue(el, value); // type to open / filter the option list
  }
  await sleep(TIMING.typeahead);

  let opt = pickOption(value, false);
  if (!opt) {
    // Some popups render a beat later; retry, allowing first-option fallback
    // for dependent fields (e.g. Role) so a mandatory field still gets a value.
    await sleep(500);
    opt = pickOption(value, !!field.pickFirstIfNoMatch);
  }

  if (opt) {
    opt.click();
    el.dataset.jpFilled = '1';
    await sleep(TIMING.fieldSettle);
    log(`nauk-select "${field.key}": picked "${opt.textContent.trim()}".`);
    return true;
  }

  // No option matched — accept the typed text and blur to trigger validation.
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.blur();
  el.dataset.jpFilled = '1';
  return hasValue(el);
}

/**
 * Drive a custom (non-native, div-based) dropdown: click the trigger to open
 * the popup, then click the option whose text is `value`. Used for Naukri's
 * annual-salary Min/Max dropdowns, which are not <select> elements.
 * @param {import('./config.js').Field} field   hints locate the closed trigger
 * @param {string} value                        option text to pick
 * @returns {Promise<boolean>} true if an option was selected
 */
async function setCustomDropdown(field, value) {
  // The closed trigger shows its placeholder (e.g. "Min"/"Max") as text — find
  // it by hint, click to open the popup.
  let trigger = null;
  for (const hint of field.hints) {
    trigger = findClickableByText(hint);
    if (trigger) break;
  }
  if (!trigger || trigger.dataset.jpFilled === '1') return false;

  trigger.click();
  await sleep(TIMING.fieldSettle);

  // The popup options render into the document — pick the one matching value.
  const option = findClickableByText(value);
  if (!option) {
    log(`Custom dropdown "${field.key}": no option matching "${value}".`);
    return false;
  }
  option.click();
  trigger.dataset.jpFilled = '1';
  await sleep(TIMING.fieldSettle);
  return true;
}

/**
 * Naukri "Screening questions" step: attach the first `count` of Naukri's own
 * "Suggested questions" so the (otherwise mandatory-but-empty) step is filled.
 * Each suggestion row carries a "+" add control; clicking the row adds it. Marks
 * each clicked row so re-runs in the same session don't toggle it back off.
 * @param {number} count  how many suggested questions to add
 * @returns {Promise<boolean>} true if at least one question was added
 */
async function addSuggestedQuestions(count) {
  if (!count || count < 1) return false;

  // Locate the "Suggested questions" label, then the section that holds the rows.
  const heading = Array.from(
    document.querySelectorAll('h1,h2,h3,h4,h5,p,span,div,label'),
  ).find(
    (el) =>
      isVisible(el) &&
      /suggested questions/i.test(el.textContent) &&
      el.textContent.trim().length < 40,
  );
  if (!heading) {
    log('Screening questions: no "Suggested questions" list found on this page.');
    return false;
  }

  // Climb a couple of levels to the container that wraps the suggestion rows.
  const container =
    heading.closest('div')?.parentElement || heading.parentElement || document.body;

  // Suggested questions are short clickable rows ending in "?". Take the leaf-ish
  // elements (few descendants) so we click the row, not a big section wrapper.
  const rows = Array.from(container.querySelectorAll('*')).filter((el) => {
    if (!isVisible(el)) return false;
    const t = el.textContent.trim();
    return t.endsWith('?') && t.length > 5 && t.length < 140 && el.querySelectorAll('*').length <= 4;
  });

  let added = 0;
  for (const row of rows) {
    if (added >= count) break;
    if (row.dataset.jpFilled === '1') continue;
    // Prefer an explicit add icon/button inside the row; else click the row.
    const addBtn = row.querySelector(
      'button, [role="button"], [class*="add" i], [class*="plus" i]',
    );
    (addBtn || row).click();
    row.dataset.jpFilled = '1';
    added++;
    await sleep(TIMING.fieldSettle);
  }

  if (added) log(`Screening questions: added ${added} suggested question(s).`);
  else log('Screening questions: found the list but no addable rows.');
  return added > 0;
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
  // Exact selector wins when the portal's markup is known.
  if (field.selector) {
    const el = document.querySelector(field.selector);
    return el && isVisible(el) ? el : null;
  }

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
  // Chip / pill toggle (e.g. work mode): the value is the option text, no input.
  if (field.type === 'chip') {
    const ok = setChip(value);
    if (ok) log(`Adaptive: selected ${field.key} chip "${value}".`);
    return ok;
  }

  // Naukri "Screening questions": add N of Naukri's suggested questions. No
  // input element to locate — the value is the count to add.
  if (field.type === 'addSuggested') {
    return await addSuggestedQuestions(Number(value) || 0);
  }

  // Custom (div-based) dropdown (e.g. Naukri salary Min/Max): click-then-pick.
  if (field.type === 'dropdown') {
    const ok = await setCustomDropdown(field, value);
    if (ok) log(`Adaptive: set ${field.key} (custom dropdown).`);
    return ok;
  }

  const el = await findFieldElement(field);
  if (!el) return false;
  // Don't fill the same element twice (avoids re-overwriting every round).
  if (el.dataset.jpFilled === '1') return false;

  // Naukri multi-select suggestor (skills): add several chips.
  if (field.type === 'multiSuggest') {
    return await fillMultiSuggest(el, value, field);
  }

  // Naukri custom dropdown: type-and-pick on a real <input>.
  if (field.type === 'naukSelect') {
    const ok = await fillNaukSelect(el, value, field);
    if (ok) log(`Adaptive: set ${field.key} (nauk-select).`);
    return ok;
  }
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
