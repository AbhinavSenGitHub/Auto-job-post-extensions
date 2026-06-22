// ==================== SUPPORTED PORTALS ====================
// Each portal the automation knows how to drive: the hostname to match against
// the active tab, and the URL to open when the user isn't already on it.
const PORTALS = {
  linkedin: {
    host: 'linkedin.com',
    url: 'https://www.linkedin.com/job-posting/v2/?trk=flagship_tracker',
  },
  naukri: {
    host: 'naukri.com',
    url: 'https://hiring.naukri.com/hiring/job/c',
  },
};

// Portal used when the popup doesn't specify one (back-compat).
const DEFAULT_PLATFORM = 'linkedin';

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'START_JOB_POSTING') {
    startJobPostingFlow(request.platform);
    sendResponse({ success: true });
  }
  return true;
});

/**
 * Run the automation for the chosen portal. If the active tab is already on
 * that portal, inject there; otherwise open the portal's URL and inject once
 * it finishes loading.
 * @param {string} [platform] 'linkedin' | 'naukri'
 */
function startJobPostingFlow(platform) {
  const portal = PORTALS[platform] || PORTALS[DEFAULT_PLATFORM];

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs[0];
    const onPortalPage = activeTab &&
      activeTab.url &&
      activeTab.url.includes(portal.host);

    if (onPortalPage) {
      // User is already on the chosen portal — use this tab.
      console.log('Injecting into current portal tab:', activeTab.url);
      injectContentScripts(activeTab.id);
    } else {
      // Open the chosen portal in a new tab and wait for it to load.
      openAndInject(portal.url);
    }
  });
}

/** Open a URL in a new tab and inject once loading completes. */
function openAndInject(url) {
  chrome.tabs.create({ url }, (tab) => {
    const tabId = tab.id;
    let settleTimer = null;

    // LinkedIn fires several `complete` events as it redirects through its
    // auth / landing pages before the job-posting form finishes loading.
    // Injecting on an early `complete` gets the content script wiped by the
    // next full navigation, so the form never fills (it only worked on the 2nd
    // click because by then the tab was already settled). Wait for the tab to
    // stay `complete` with no new load before injecting.
    const listener = (updatedTabId, changeInfo) => {
      if (updatedTabId !== tabId) return;

      if (changeInfo.status === 'loading') {
        // A new navigation started — cancel any pending injection.
        if (settleTimer) {
          clearTimeout(settleTimer);
          settleTimer = null;
        }
        return;
      }

      if (changeInfo.status === 'complete') {
        if (settleTimer) clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
          chrome.tabs.onUpdated.removeListener(listener);
          injectContentScripts(tabId);
        }, 1500);
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

/**
 * Inject the bundled content script (built by esbuild from src/content/). It
 * auto-detects the portal from the hostname and adapts (see getActiveConfig).
 * @param {number} tabId
 */
function injectContentScripts(tabId) {
  chrome.scripting.executeScript({
    target: { tabId: tabId },
    files: ['dist/content.js']
  }, () => {
    if (chrome.runtime.lastError) {
      console.error('Failed to inject scripts:', chrome.runtime.lastError.message);
    } else {
      console.log('Content script injected successfully.');
    }
  });
}
