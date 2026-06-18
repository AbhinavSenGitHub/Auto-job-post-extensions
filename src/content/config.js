/**
 * Per-portal configuration. The engine matches the current hostname against
 * `match` and uses that config; if no portal matches, GENERIC_CONFIG drives a
 * best-effort heuristic fill. Adding a new job portal = adding one entry here.
 *
 * Field shape:
 *   key       property on jobData to read the value from
 *   hints     label / placeholder / aria text fragments used to locate the input
 *   type      'text' (default) | 'rich' (description) | 'select' (native dropdown)
 *   typeahead pick the first suggestion after typing (LinkedIn title/company/location)
 *   optional  skip silently if the field is absent on the page
 *   overwrite replace an existing value (e.g. LinkedIn's AI-drafted description)
 *
 * Config shape:
 *   forward      button texts that advance to the next step
 *   terminal     button texts that publish the job (tried before forward)
 *   successText  page phrases that confirm a successful post
 */

/** @typedef {{ key: string, hints: string[], type?: 'text'|'rich'|'select', typeahead?: boolean, optional?: boolean, overwrite?: boolean }} Field */
/** @typedef {{ match?: string, name: string, fields: Field[], forward: string[], terminal: string[], successText: string[] }} SiteConfig */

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
    fields: [
      { key: 'title', hints: ['Job Title', 'Designation', 'title'], overwrite: true },
      { key: 'description', hints: ['Job Description', 'description'], type: 'rich', overwrite: true },
      { key: 'location', hints: ['Job Location', 'location', 'City'], typeahead: true },
      { key: 'experienceLevel', hints: ['Experience', 'experience'] },
      { key: 'jobType', hints: ['Employment Type', 'Job Type', 'type'], type: 'select', optional: true },
      { key: 'company', hints: ['Company', 'Hiring Company'], optional: true },
    ],
    forward: ['Continue', 'Next', 'Save & Continue', 'Save and Continue', 'Proceed', 'Save'],
    terminal: ['Post Job', 'Post', 'Submit', 'Publish'],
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
