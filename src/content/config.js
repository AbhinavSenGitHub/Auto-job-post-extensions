/**
 * Per-portal configuration. The engine matches the current hostname against
 * `match` and uses that config; if no portal matches, GENERIC_CONFIG drives a
 * best-effort heuristic fill. Adding a new job portal = adding one entry here.
 *
 * Field shape:
 *   key       property on jobData to read the value from
 *   selector  exact CSS selector for the element (preferred when the portal's
 *             markup is known — bypasses the label/placeholder heuristics)
 *   hints     label / placeholder / aria text fragments used to locate the input
 *   type      'text' (default) | 'rich' (description) | 'select' (native dropdown)
 *             | 'chip' (toggle pill, value = button text) | 'dropdown' (custom
 *               div-based dropdown: click trigger, then pick option by text)
 *   typeahead pick the first suggestion after typing (LinkedIn title/company/location)
 *   optional  skip silently if the field is absent on the page
 *   overwrite replace an existing value (e.g. LinkedIn's AI-drafted description)
 *
 * Config shape:
 *   forward      button texts that advance to the next step
 *   terminal     button texts that publish the job (tried before forward)
 *   successText  page phrases that confirm a successful post
 */

/** @typedef {{ key: string, hints?: string[], selector?: string, type?: 'text'|'rich'|'select'|'chip'|'dropdown'|'naukSelect'|'multiSuggest'|'addSuggested', typeahead?: boolean, optional?: boolean, overwrite?: boolean, pickFirstIfNoMatch?: boolean, pickOnly?: boolean, markPreferred?: boolean }} Field */
/** @typedef {{ match?: string, name: string, fields: Field[], forward: string[], terminal: string[], successText: string[], manualTerminal?: boolean }} SiteConfig */
//
// manualTerminal: when true the engine fills every step and advances up to the
// final publish button, but STOPS there without clicking it — the user reviews
// and clicks the terminal button themselves (e.g. Naukri "Preview and Post Job").

/** @type {SiteConfig[]} */
export const SITE_CONFIGS = [
  {
    match: 'linkedin.com',
    name: 'LinkedIn',
    fields: [
      { key: 'title', hints: ['Job title', 'title'], typeahead: true, overwrite: true },
      { key: 'company', hints: ['Company'], typeahead: true, optional: true, overwrite: true },
      { key: 'description', hints: ['description'], type: 'rich', optional: true, overwrite: true },
      { key: 'location', hints: ['location', 'City'], typeahead: true, optional: true },
      { key: 'jobType', hints: ['employment type', 'job type', 'type'], type: 'select', optional: true },
      { key: 'experienceLevel', hints: ['experience'], type: 'select', optional: true },
    ],
    forward: ['Next', 'Continue', 'Review', 'Save and next', 'Done', 'Save'],
    terminal: ['Post without promoting', 'Post job for free', 'Post for free', 'Post job', 'Publish'],
    successText: ['your job is now live', 'your job post is live', 'job is posted'],
  },
  {
    match: 'naukri.com',
    name: 'Naukri',
    // First page (hiring.naukri.com/hiring/job/c). Selectors taken from the real
    // form markup. Employment type, currency and company are PREFILLED by Naukri,
    // and "In office" work mode is preselected — so we leave those alone.
    fields: [
      // Job title is a suggestor — must pick a suggestion, not just type.
      { key: 'title', selector: '#desigSugg', type: 'naukSelect', overwrite: true },
      // Department + Role are dependent custom dropdowns. Role options depend on
      // the chosen Department, so if our mock role isn't in the list we take the
      // first valid option to satisfy the mandatory field.
      { key: 'department', hints: ['Enter department', 'Department'], type: 'naukSelect', optional: true },
      { key: 'role', hints: ['Enter role', 'Role'], type: 'naukSelect', optional: true, pickFirstIfNoMatch: true },
      // Work experience range — Naukri "nauk-select" custom dropdowns.
      { key: 'minExperience', selector: '#minExpSmb', type: 'naukSelect', optional: true },
      { key: 'maxExperience', selector: '#maxExpSmb', type: 'naukSelect', optional: true },
      // Annual salary — fixed pick-lists (currency ₹ prefilled). Values must
      // match Naukri's option text: "50,000".."90,000", "1 lac", "1.25 lacs",
      // "5 lacs", "10 lacs", ... pickOnly = open and select, don't type.
      { key: 'salaryMin', selector: '#minSalary', type: 'naukSelect', pickOnly: true, optional: true },
      { key: 'salaryMax', selector: '#maxSalary', type: 'naukSelect', pickOnly: true, optional: true },
      // Work mode pills — clicked only if not already the selected chip.
      { key: 'workMode', type: 'chip', optional: true },
      // Location suggestor — Naukri suggestions aren't role="option", so use the
      // nauk-select picker (type, then click the matching/first suggestion).
      { key: 'location', selector: '#location', type: 'naukSelect', pickFirstIfNoMatch: true },

      // ---- Page 2: Preferred candidate details ----
      // Add skills — multi-add suggestor (mandatory). Each skill: type + pick,
      // or Enter to add as a free-text chip. markPreferred stars the first chip
      // (Naukri allows exactly one preferred skill).
      { key: 'skills', selector: '#keySkillSugg', type: 'multiSuggest', markPreferred: true, optional: true },
      // Educational qualification (mandatory). "Any Graduate" is a top-level
      // pick (no specialization submenu), so it selects cleanly.
      { key: 'education', selector: '#Education', type: 'naukSelect', pickFirstIfNoMatch: true, optional: true },
      // Candidate's industry to hire from (optional) — custom dropdown.
      { key: 'preferredIndustry', selector: '#preferedIndustry', type: 'naukSelect', pickFirstIfNoMatch: true, optional: true },
      // (Degree combination Yes/No and video-profile Yes/No default to a valid
      //  value — left as-is.)

      // ---- Page 3: Job description ----
      // Three free-text areas. "Job details" is mandatory and prefilled, so we
      // overwrite it; the other two are optional.
      { key: 'naukriJobDetails', hints: ['Job details'], overwrite: true, optional: true },
      { key: 'candidateProfile', hints: ['Specify required technical', 'candidate profile'], optional: true },
      { key: 'perks', hints: ['Mention salary details', 'Perks and benefits'], optional: true },

      // ---- Page 4: Screening questions ----
      // The step is otherwise left empty. Attach the first N of Naukri's own
      // "Suggested questions" (value = how many) so the step isn't blank.
      { key: 'screeningQuestionCount', type: 'addSuggested', optional: true },
    ],
    forward: ['Continue', 'Next', 'Save & Continue', 'Save and Continue', 'Proceed', 'Save'],
    // Naukri's final button is "Preview and Post Job" — never auto-clicked
    // (manualTerminal). Listed so the engine can detect it and stop on it.
    terminal: ['Preview and Post Job', 'Preview & Post Job', 'Preview and post job'],
    manualTerminal: true,
    successText: ['job posted', 'successfully posted', 'job is live'],
  },
];

/** Generic fallback for any unrecognised job portal. @type {SiteConfig} */
export const GENERIC_CONFIG = {
  name: 'Generic',
  fields: [
    { key: 'title', hints: ['Job Title', 'title', 'Designation', 'Position', 'Role'], overwrite: true },
    { key: 'company', hints: ['Company', 'Organization', 'Employer'], optional: true },
    { key: 'description', hints: ['Description', 'Job Description', 'About'], type: 'rich', optional: true, overwrite: true },
    { key: 'location', hints: ['Location', 'City', 'Place'], typeahead: true, optional: true },
    { key: 'jobType', hints: ['Employment Type', 'Job Type', 'type'], type: 'select', optional: true },
    { key: 'experienceLevel', hints: ['Experience', 'Seniority', 'Level'], type: 'select', optional: true },
  ],
  forward: ['Next', 'Continue', 'Save & Continue', 'Save and Continue', 'Proceed', 'Review', 'Done', 'Save'],
  terminal: ['Post Job', 'Post without promoting', 'Post', 'Publish', 'Submit'],
  successText: ['posted', 'successfully', 'job is live', 'now live'],
};

/**
 * Pick the config matching the current hostname, else the generic fallback.
 * @returns {SiteConfig}
 */
export function getActiveConfig() {
  const host = window.location.hostname.toLowerCase();
  return SITE_CONFIGS.find((c) => c.match && host.includes(c.match)) || GENERIC_CONFIG;
}
