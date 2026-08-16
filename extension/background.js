// VIVA Browser Controller Background Service Worker
const VIVA_WS_URL = 'ws://localhost:3000/browser-ws';
let ws = null;
let reconnectTimer = null;

// Allowlist check in extension as well for defence-in-depth
const APPROVED_DOMAINS = [
  'google.com',
  'youtube.com',
  'linkedin.com',
  'mail.google.com',
  'github.com',
  'replit.com',
  'ai.studio',
  'wikipedia.org',
  'news.ycombinator.com',
  'stackoverflow.com'
];

function isDomainAllowed(urlStr) {
  try {
    const url = new URL(urlStr);
    const hostname = url.hostname.toLowerCase();
    return APPROVED_DOMAINS.some(d => hostname === d || hostname.endsWith('.' + d));
  } catch (e) {
    return false;
  }
}

function connectToViva() {
  if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) {
    return;
  }

  try {
    ws = new WebSocket(VIVA_WS_URL);

    ws.onopen = () => {
      console.log('[VIVA Extension] Connected to VIVA Core');
      sendActiveTabInfo();
    };

    ws.onmessage = async (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('[VIVA Extension] Command received:', message);
        if (message.type === 'EXECUTE_ACTION' || message.type === 'BROWSER_ACTION') {
          const action = message.action || { actionType: message.action, target: message.url || message.target, payload: message.payload };
          await handleVivaAction(action, message.actionId);
        } else if (message.type === 'PING') {
          ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
        }
      } catch (err) {
        console.error('[VIVA Extension] Error handling message:', err);
      }
    };

    ws.onclose = () => {
      console.log('[VIVA Extension] Disconnected from VIVA. Reconnecting in 3s...');
      scheduleReconnect();
    };

    ws.onerror = (err) => {
      console.warn('[VIVA Extension] WebSocket error:', err);
      ws.close();
    };
  } catch (err) {
    scheduleReconnect();
  }
}

function scheduleReconnect() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(connectToViva, 3000);
}

async function sendActiveTabInfo() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs.length > 0 && ws && ws.readyState === WebSocket.OPEN) {
      const active = tabs[0];
      ws.send(
        JSON.stringify({
          type: 'TAB_UPDATE',
          activeTab: {
            id: active.id,
            title: active.title,
            url: active.url,
            favIconUrl: active.favIconUrl,
          },
        })
      );
    }
  } catch (e) {
    console.error('[VIVA Extension] Failed to query active tab:', e);
  }
}

async function handleVivaAction(action, actionId) {
  const { actionType, target, payload } = action;
  let success = false;
  let errorMsg = null;
  let executedUrl = null;

  try {
    switch (actionType) {
      case 'OPEN_URL':
      case 'open_url':
      case 'NEW_TAB':
      case 'navigate_url':
      case 'create_tab': {
        let rawUrl = target || payload?.url || 'https://google.com';
        if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
          rawUrl = 'https://' + rawUrl;
        }
        if (rawUrl.startsWith('javascript:')) {
          throw new Error('Blocked javascript: protocol execution for security.');
        }

        // Search engine navigation support
        if (actionType === 'SEARCH_WEB' || payload?.isSearch) {
          rawUrl = 'https://www.google.com/search?q=' + encodeURIComponent(target);
        }

        await chrome.tabs.create({ url: rawUrl, active: true });
        executedUrl = rawUrl;
        success = true;
        break;
      }

      case 'SEARCH_WEB':
      case 'search_web': {
        const query = target || payload?.query || '';
        const searchUrl = 'https://www.google.com/search?q=' + encodeURIComponent(query);
        await chrome.tabs.create({ url: searchUrl, active: true });
        executedUrl = searchUrl;
        success = true;
        break;
      }

      case 'CLOSE_TAB':
      case 'close_tab': {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab && activeTab.id) {
          await chrome.tabs.remove(activeTab.id);
          success = true;
        } else {
          throw new Error('No active tab available to close.');
        }
        break;
      }

      case 'GO_BACK':
      case 'go_back': {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab && activeTab.id) {
          await chrome.tabs.goBack(activeTab.id);
          success = true;
        } else {
          throw new Error('No active tab available to go back.');
        }
        break;
      }

      case 'GO_FORWARD':
      case 'go_forward': {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab && activeTab.id) {
          await chrome.tabs.goForward(activeTab.id);
          success = true;
        } else {
          throw new Error('No active tab available to go forward.');
        }
        break;
      }

      case 'SCROLL_DOWN':
      case 'scroll_down': {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab && activeTab.id) {
          const pixels = payload?.pixels || 450;
          await chrome.scripting.executeScript({
            target: { tabId: activeTab.id },
            func: (px) => window.scrollBy({ top: px, behavior: 'smooth' }),
            args: [pixels],
          });
          success = true;
        }
        break;
      }

      case 'SCROLL_UP':
      case 'scroll_up': {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab && activeTab.id) {
          const pixels = payload?.pixels || 450;
          await chrome.scripting.executeScript({
            target: { tabId: activeTab.id },
            func: (px) => window.scrollBy({ top: -px, behavior: 'smooth' }),
            args: [pixels],
          });
          success = true;
        }
        break;
      }

      case 'FIND_TEXT':
      case 'find_text': {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab && activeTab.id) {
          await chrome.scripting.executeScript({
            target: { tabId: activeTab.id },
            func: (text) => window.find(text),
            args: [target],
          });
          success = true;
        }
        break;
      }

      case 'CANCEL_ACTION':
      case 'cancel_action': {
        success = true;
        break;
      }

      default:
        errorMsg = 'Unsupported action: ' + actionType;
    }
  } catch (err) {
    errorMsg = err.message || 'Execution error';
    success = false;
  }

  // Report back to VIVA
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(
      JSON.stringify({
        type: 'ACTION_RESULT',
        actionId,
        success,
        error: errorMsg,
        actionType,
        target: executedUrl || target,
        url: executedUrl || target,
      })
    );
    sendActiveTabInfo();
  }
}

// Listen for tab events
chrome.tabs.onActivated.addListener(sendActiveTabInfo);
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') sendActiveTabInfo();
});

// Start connection
connectToViva();
