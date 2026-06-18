document.addEventListener('DOMContentLoaded', () => {
  const postJobBtn = document.getElementById('postJobBtn');
  const statusMsg = document.getElementById('statusMsg');

  postJobBtn.addEventListener('click', () => {
    // Disable button to prevent multiple clicks
    postJobBtn.disabled = true;
    statusMsg.textContent = 'Starting automation...';

    // Send message to background script to start the process
    chrome.runtime.sendMessage({ action: 'START_JOB_POSTING' }, (response) => {
      if (chrome.runtime.lastError) {
        statusMsg.textContent = 'Error: Make sure you are on a supported page or try reloading the extension.';
        statusMsg.style.color = 'red';
        postJobBtn.disabled = false;
        return;
      }
      
      if (response && response.success) {
        statusMsg.textContent = 'Automation triggered.';
      } else {
        statusMsg.textContent = 'Failed to start.';
        statusMsg.style.color = 'red';
        postJobBtn.disabled = false;
      }
    });
  });
});
