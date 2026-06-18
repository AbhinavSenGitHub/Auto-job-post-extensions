/**
 * Namespaced console logger so all extension output is easy to filter
 * (search the console for "[Job Poster]").
 */
const PREFIX = '[Job Poster]';

/**
 * @param {string} message
 * @param {*} [data] optional value logged alongside the message
 */
export function log(message, data) {
  if (data !== undefined && data !== null) {
    console.log(`${PREFIX} ${message}`, data);
  } else {
    console.log(`${PREFIX} ${message}`);
  }
}
