// popup.js - Popup toggle logic

const toggle = document.getElementById('toggle');

// Load current state
chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
  toggle.checked = response?.vimEnabled ?? true;
});

// Handle toggle changes
toggle.addEventListener('change', () => {
  chrome.runtime.sendMessage({ type: 'TOGGLE_VIM' });
});

// Listen for state changes from background (in case shortcut is used while popup is open)
chrome.storage.onChanged.addListener((changes) => {
  if (changes.vimEnabled) {
    toggle.checked = changes.vimEnabled.newValue;
  }
});
