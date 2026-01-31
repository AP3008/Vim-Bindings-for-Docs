// background.js - Service Worker for Vim for Docs

// Initialize default state on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ vimEnabled: true });
});

// Handle keyboard shortcut command (Alt+V)
chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-vim') {
    toggleVimMode();
  }
});

// Toggle function used by both shortcut and popup
async function toggleVimMode() {
  const { vimEnabled } = await chrome.storage.local.get('vimEnabled');
  const newState = !vimEnabled;
  await chrome.storage.local.set({ vimEnabled: newState });

  // Broadcast to all Google Docs tabs
  const tabs = await chrome.tabs.query({ url: 'https://docs.google.com/document/d/*' });
  for (const tab of tabs) {
    chrome.tabs.sendMessage(tab.id, {
      type: 'VIM_STATE_CHANGED',
      enabled: newState
    }).catch(() => {
      // Tab might not have content script loaded yet
    });
  }
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'TOGGLE_VIM') {
    toggleVimMode().then(() => sendResponse({ success: true }));
    return true; // Keep channel open for async response
  }
  if (message.type === 'GET_STATE') {
    chrome.storage.local.get('vimEnabled').then(sendResponse);
    return true;
  }
});
