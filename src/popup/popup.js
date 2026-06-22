document.addEventListener('DOMContentLoaded', () => {
  const linkedInBtn = document.getElementById('postLinkedInBtn');
  const naukriBtn = document.getElementById('postNaukriBtn');
  const statusMsg = document.getElementById('statusMsg');
  const buttons = [linkedInBtn, naukriBtn];

  /** Trigger the automation for a specific portal. */
  function startPosting(platform) {
    // Disable both buttons to prevent overlapping runs.
    buttons.forEach((b) => (b.disabled = true));
    statusMsg.style.color = '';
    statusMsg.textContent = 'Starting automation...';

    chrome.runtime.sendMessage({ action: 'START_JOB_POSTING', platform }, (response) => {
      if (chrome.runtime.lastError) {
        statusMsg.textContent = 'Error: Make sure you are on a supported page or try reloading the extension.';
        statusMsg.style.color = 'red';
        buttons.forEach((b) => (b.disabled = false));
        return;
      }

      if (response && response.success) {
        statusMsg.textContent = 'Automation triggered.';
      } else {
        statusMsg.textContent = 'Failed to start.';
        statusMsg.style.color = 'red';
        buttons.forEach((b) => (b.disabled = false));
      }
    });
  }

  linkedInBtn.addEventListener('click', () => startPosting('linkedin'));
  naukriBtn.addEventListener('click', () => startPosting('naukri'));
});
