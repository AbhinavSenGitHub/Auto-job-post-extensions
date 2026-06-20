// ==================== SUPPORTED PORTALS ====================
// Hostnames the automation knows how to drive. If the user is already on one
// of these, we inject into that tab. Otherwise we open the default portal.
const SUPPORTED_HOSTS = ['linkedin.com', 'naukri.com'];

// Default portal opened when the user is NOT already on a supported page.
const DEFAULT_URL = 'https://www.linkedin.com/job-posting/v2/?trk=flagship_tracker';

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'START_JOB_POSTING') {
    startJobPostingFlow();
    sendResponse({ success: true });
  }
  return true;
});

/**
 * If the active tab is already on a supported portal, run there. Otherwise
 * open the default portal and run once it finishes loading.
 */
function startJobPostingFlow() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs[0];
    const onSupportedPage = activeTab &&
      activeTab.url &&
      SUPPORTED_HOSTS.some(host => activeTab.url.includes(host));

    if (onSupportedPage) {
      // User navigated to a job portal themselves (e.g. naukri.com) — use it.
      console.log('Injecting into current portal tab:', activeTab.url);
      injectContentScripts(activeTab.id);
    } else {
      // Open the default portal in a new tab and wait for it to load.
      openAndInject(DEFAULT_URL);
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
