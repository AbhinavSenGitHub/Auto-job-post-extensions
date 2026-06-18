/**
 * Centralised timings (milliseconds). Job portals are React single-page apps
 * with asynchronous re-renders, so the automation waits between actions to let
 * the DOM settle. Tune behaviour here instead of sprinkling magic numbers.
 */
export const TIMING = {
  initialRender: 5000, // let the SPA mount before touching the DOM
  pageTransition: 4000, // wait after clicking a forward / next button
  terminalSettle: 4000, // wait after the final publish click
  idlePause: 2500, // pause before re-scanning an unrecognised page
  typeahead: 1200, // wait for typeahead suggestions to load
  fieldSettle: 800, // pause after writing a field value
};
