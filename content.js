// content.js - Vim modes for Google Docs

(function () {
  'use strict';

  // ============================================
  // State Management
  // ============================================

  const State = {
    enabled: true,        // Master toggle
    mode: 'NORMAL',       // NORMAL | INSERT | VISUAL
    targetIframe: null,   // Cached reference to docs iframe
    hud: null             // HUD element reference
  };

  const MODES = {
    NORMAL: 'NORMAL',
    INSERT: 'INSERT',
    VISUAL: 'VISUAL'
  };

  // Key code mappings for dispatched events
  const KEY_CODES = {
    ArrowLeft: 37,
    ArrowUp: 38,
    ArrowRight: 39,
    ArrowDown: 40
  };

  // ============================================
  // Initialization
  // ============================================

  async function init() {
    // Load persisted state
    const stored = await chrome.storage.local.get('vimEnabled');
    State.enabled = stored.vimEnabled ?? true;

    // Create HUD
    createHUD();

    // Find and attach to the Google Docs iframe
    attachToDocsIframe();

    // Listen for state changes from background/popup
    chrome.runtime.onMessage.addListener(handleMessage);

    // Update HUD to reflect initial state
    updateHUD();

    console.log('[Vim for Docs] Initialized. Enabled:', State.enabled);
  }

  function handleMessage(message) {
    if (message.type === 'VIM_STATE_CHANGED') {
      State.enabled = message.enabled;
      if (!State.enabled) {
        State.mode = MODES.NORMAL; // Reset mode when disabled
      }
      updateHUD();
    }
  }

  // ============================================
  // Google Docs Iframe Detection
  // ============================================

  function attachToDocsIframe() {
    // Google Docs uses a hidden iframe for text input
    // Class: .docs-texteventtarget-iframe
    const findIframe = () => {
      const iframe = document.querySelector('.docs-texteventtarget-iframe');
      if (iframe && iframe.contentDocument) {
        State.targetIframe = iframe;
        attachKeyListeners(iframe.contentDocument);
        console.log('[Vim for Docs] Attached to docs iframe');
        return true;
      }
      return false;
    };

    // Try immediately
    if (findIframe()) return;

    // If not found, observe DOM for it
    const observer = new MutationObserver(() => {
      if (findIframe()) {
        observer.disconnect();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    // Also attach to main document as fallback
    attachKeyListeners(document);
  }

  // ============================================
  // Key Event Handling
  // ============================================

  function attachKeyListeners(target) {
    // Use capture phase (true) to intercept before Google Docs
    target.addEventListener('keydown', handleKeyDown, true);
  }

  function handleKeyDown(e) {
    // Skip if extension is disabled
    if (!State.enabled) return;

    // Always allow modifier keys through (Cmd, Ctrl, Alt combos)
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    switch (State.mode) {
      case MODES.NORMAL:
        handleNormalMode(e);
        break;
      case MODES.INSERT:
        handleInsertMode(e);
        break;
      case MODES.VISUAL:
        handleVisualMode(e);
        break;
    }
  }

  // ============================================
  // Normal Mode Handler
  // ============================================

  function handleNormalMode(e) {
    const key = e.key.toLowerCase();

    // Mode transitions
    if (key === 'i') {
      e.preventDefault();
      e.stopPropagation();
      setMode(MODES.INSERT);
      return;
    }

    if (key === 'v') {
      e.preventDefault();
      e.stopPropagation();
      setMode(MODES.VISUAL);
      return;
    }

    // Navigation keys
    const navigationMap = {
      'h': 'ArrowLeft',
      'j': 'ArrowDown',
      'k': 'ArrowUp',
      'l': 'ArrowRight',
      'w': 'word-forward',
      'b': 'word-backward'
    };

    if (navigationMap[key]) {
      e.preventDefault();
      e.stopPropagation();

      const action = navigationMap[key];
      if (action === 'word-forward' || action === 'word-backward') {
        moveCursorByWord(action === 'word-forward');
      } else {
        moveCursor(action, false);
      }
      return;
    }

    // Block all other printable characters in Normal mode
    if (key.length === 1 && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  // ============================================
  // Insert Mode Handler
  // ============================================

  function handleInsertMode(e) {
    // Only intercept Escape to return to Normal mode
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setMode(MODES.NORMAL);
      return;
    }
    // All other keys pass through to Google Docs native behavior
  }

  // ============================================
  // Visual Mode Handler
  // ============================================

  function handleVisualMode(e) {
    const key = e.key.toLowerCase();

    // Escape returns to Normal mode
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      // Clear selection before returning to Normal
      clearSelection();
      setMode(MODES.NORMAL);
      return;
    }

    // Navigation keys extend selection
    const navigationMap = {
      'h': 'ArrowLeft',
      'j': 'ArrowDown',
      'k': 'ArrowUp',
      'l': 'ArrowRight',
      'w': 'word-forward',
      'b': 'word-backward'
    };

    if (navigationMap[key]) {
      e.preventDefault();
      e.stopPropagation();

      const action = navigationMap[key];
      if (action === 'word-forward' || action === 'word-backward') {
        moveCursorByWord(action === 'word-forward', true); // true = extend selection
      } else {
        moveCursor(action, true); // true = extend selection (Shift held)
      }
      return;
    }

    // Block other keys in Visual mode
    if (key.length === 1) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  // ============================================
  // Cursor Movement
  // ============================================

  function moveCursor(direction, withShift = false) {
    const target = getEventTarget();

    const event = new KeyboardEvent('keydown', {
      key: direction,
      code: direction,
      keyCode: KEY_CODES[direction],
      which: KEY_CODES[direction],
      shiftKey: withShift,  // Shift extends selection
      bubbles: true,
      cancelable: true,
      composed: true
    });

    target.dispatchEvent(event);
  }

  function moveCursorByWord(forward, withShift = false) {
    const target = getEventTarget();
    const direction = forward ? 'ArrowRight' : 'ArrowLeft';

    // Ctrl+Arrow moves by word on Windows/Linux
    // Option+Arrow on Mac (but Chrome uses Ctrl for both in contenteditable)
    const event = new KeyboardEvent('keydown', {
      key: direction,
      code: direction,
      keyCode: KEY_CODES[direction],
      which: KEY_CODES[direction],
      ctrlKey: true,       // Ctrl+Arrow = word movement
      shiftKey: withShift, // Shift extends selection
      bubbles: true,
      cancelable: true,
      composed: true
    });

    target.dispatchEvent(event);
  }

  function clearSelection() {
    // Dispatch a right arrow without shift to collapse selection
    moveCursor('ArrowRight', false);
  }

  function getEventTarget() {
    // Prefer the iframe's document if available
    if (State.targetIframe && State.targetIframe.contentDocument) {
      return State.targetIframe.contentDocument.body ||
        State.targetIframe.contentDocument;
    }
    return document.activeElement || document;
  }

  // ============================================
  // Mode Management
  // ============================================

  function setMode(newMode) {
    const oldMode = State.mode;
    State.mode = newMode;
    updateHUD();
    console.log(`[Vim for Docs] Mode: ${oldMode} -> ${newMode}`);
  }

  // ============================================
  // HUD (Heads-Up Display)
  // ============================================

  function createHUD() {
    // Remove existing HUD if present
    const existing = document.getElementById('vim-mode-hud');
    if (existing) existing.remove();

    const hud = document.createElement('div');
    hud.id = 'vim-mode-hud';
    hud.textContent = 'NORMAL';
    document.body.appendChild(hud);
    State.hud = hud;
  }

  function updateHUD() {
    if (!State.hud) return;

    // Remove all mode classes
    State.hud.classList.remove('mode-normal', 'mode-insert', 'mode-visual', 'mode-disabled', 'hidden');

    if (!State.enabled) {
      State.hud.textContent = 'VIM OFF';
      State.hud.classList.add('mode-disabled');
    } else {
      State.hud.textContent = State.mode;
      State.hud.classList.add(`mode-${State.mode.toLowerCase()}`);
    }
  }

  // ============================================
  // Start Extension
  // ============================================

  // Wait for DOM to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
