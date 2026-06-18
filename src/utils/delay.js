/**
 * Resolve after `ms` milliseconds. Used to let React-based job portals
 * settle between DOM mutations.
 * @param {number} ms
 * @returns {Promise<void>}
 */
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
