import { log } from '../utils/logger.js';

const BANNER_ID = 'job-poster-status-banner';

/**
 * Show a fixed banner at the top of the page so the user can follow automation
 * progress without opening the console. The message is also mirrored to the log.
 * @param {string} message
 * @param {boolean} [isError=false] render the banner in the error colour
 */
export function showStatus(message, isError = false) {
  let banner = document.getElementById(BANNER_ID);
  if (!banner) {
    banner = document.createElement('div');
    banner.id = BANNER_ID;
    banner.style.cssText = `
      position: fixed; top: 0; left: 0; right: 0; z-index: 999999;
      padding: 12px 20px; font-family: Arial, sans-serif; font-size: 14px;
      font-weight: bold; text-align: center;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    `;
    document.body.prepend(banner);
  }
  banner.style.backgroundColor = isError ? '#cc0000' : '#0a66c2';
  banner.style.color = '#ffffff';
  banner.textContent = message;
  log(message);
}
