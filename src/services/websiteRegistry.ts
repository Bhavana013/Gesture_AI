/**
 * VIVA Safe Website Registry & Normalizer
 * High-speed deterministic resolver for voice and gesture navigation commands
 */

export const WEBSITE_MAP: Record<string, string> = {
  linkedin: 'https://www.linkedin.com/',
  youtube: 'https://www.youtube.com/',
  google: 'https://www.google.com/',
  gmail: 'https://mail.google.com/',
  github: 'https://github.com/',
  replit: 'https://replit.com/',
  'google ai studio': 'https://aistudio.google.com/',
  'ai studio': 'https://aistudio.google.com/',
  aistudio: 'https://aistudio.google.com/',
  wikipedia: 'https://www.wikipedia.org/',
  twitter: 'https://x.com/',
  x: 'https://x.com/',
};

export interface ResolvedNavigation {
  action: 'OPEN_URL' | 'SEARCH_WEB' | 'GO_BACK' | 'GO_FORWARD' | 'SCROLL_UP' | 'SCROLL_DOWN' | 'CLOSE_TAB' | 'NEW_TAB' | 'CANCEL_ACTION' | 'NONE';
  siteKey?: string;
  url?: string;
  query?: string;
  speakText: string;
}

/**
 * Normalizes user voice input such as:
 * - "Open LinkedIn"
 * - "Go to LinkedIn"
 * - "Take me to LinkedIn"
 * - "Navigate to LinkedIn"
 * - "Open YouTube"
 * - "Go back"
 * - "Open Google and search for artificial intelligence"
 */
export function resolveVoiceIntent(rawTranscript: string): ResolvedNavigation {
  const text = rawTranscript.trim().toLowerCase();

  console.log(`[VOICE] Transcript: "${rawTranscript}"`);

  // 1. History & Navigation Controls
  if (text.includes('go back') || text.includes('navigate back') || text === 'back' || text.includes('previous page')) {
    console.log('[AI] Intent: GO_BACK');
    console.log('[BROWSER] Requested action: history_back');
    return {
      action: 'GO_BACK',
      speakText: 'Navigating back.',
    };
  }

  if (text.includes('go forward') || text.includes('navigate forward') || text === 'forward' || text.includes('next page')) {
    console.log('[AI] Intent: GO_FORWARD');
    console.log('[BROWSER] Requested action: history_forward');
    return {
      action: 'GO_FORWARD',
      speakText: 'Navigating forward.',
    };
  }

  if (text.includes('scroll down')) {
    console.log('[AI] Intent: SCROLL_DOWN');
    return {
      action: 'SCROLL_DOWN',
      speakText: 'Scrolling down.',
    };
  }

  if (text.includes('scroll up')) {
    console.log('[AI] Intent: SCROLL_UP');
    return {
      action: 'SCROLL_UP',
      speakText: 'Scrolling up.',
    };
  }

  if (text.includes('close tab') || text.includes('close page')) {
    console.log('[AI] Intent: CLOSE_TAB');
    return {
      action: 'CLOSE_TAB',
      speakText: 'Closing tab.',
    };
  }

  if (text.includes('new tab') || text.includes('create tab')) {
    console.log('[AI] Intent: NEW_TAB');
    return {
      action: 'NEW_TAB',
      url: 'https://www.google.com/',
      speakText: 'Opening a new tab.',
    };
  }

  // 2. Google Search patterns
  if (
    text.startsWith('open google and search for ') ||
    text.startsWith('search google for ') ||
    text.startsWith('search for ') ||
    text.startsWith('google ')
  ) {
    const query = text
      .replace(/^open google and search for\s+/i, '')
      .replace(/^search google for\s+/i, '')
      .replace(/^search for\s+/i, '')
      .replace(/^google\s+/i, '')
      .trim();

    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query || 'artificial intelligence')}`;
    console.log('[AI] Intent: SEARCH_WEB');
    console.log(`[BROWSER] Requested action: search ("${query}")`);
    console.log(`[BROWSER] Resolved URL: ${searchUrl}`);

    return {
      action: 'SEARCH_WEB',
      query: query || 'artificial intelligence',
      url: searchUrl,
      speakText: `Searching Google for "${query}".`,
    };
  }

  // 3. Website Open patterns: "open X", "go to X", "take me to X", "navigate to X", "launch X"
  // Normalize the command prefix
  const cleaned = text
    .replace(/^(please\s+|viva\s+|hey viva\s+)+/i, '')
    .replace(/^(open up\s+|open\s+|go to\s+|take me to\s+|navigate to\s+|launch\s+|visit\s+)/i, '')
    .replace(/(\s+website|\s+page|\s+tab|\s+app)$/i, '')
    .trim();

  // Match against known registry
  for (const [key, url] of Object.entries(WEBSITE_MAP)) {
    if (cleaned === key || cleaned.includes(key) || text.includes(key)) {
      console.log('[AI] Intent: OPEN_URL');
      console.log(`[BROWSER] Requested action: ${key}`);
      console.log(`[BROWSER] Resolved URL: ${url}`);
      return {
        action: 'OPEN_URL',
        siteKey: key,
        url,
        speakText: `Opening ${key === 'google ai studio' ? 'Google AI Studio' : key.charAt(0).toUpperCase() + key.slice(1)}.`,
      };
    }
  }

  // Check if user spoke a direct URL like "open cnn.com"
  if (cleaned.includes('.') && !cleaned.includes(' ')) {
    const rawUrl = cleaned.startsWith('http') ? cleaned : `https://${cleaned}`;
    console.log('[AI] Intent: OPEN_URL');
    console.log(`[BROWSER] Resolved custom URL: ${rawUrl}`);
    return {
      action: 'OPEN_URL',
      url: rawUrl,
      speakText: `Opening ${cleaned}.`,
    };
  }

  return {
    action: 'NONE',
    speakText: '',
  };
}

export interface NavigationExecutionResult {
  success: boolean;
  blockedByPopup: boolean;
  method: 'extension' | 'window.open' | 'blocked';
  url: string;
  error?: string;
}

/**
 * Directly executes navigation using window.open with popup-blocker detection
 */
export function executeBrowserNavigation(url: string): NavigationExecutionResult {
  console.log(`[BROWSER] Execution method: window.open`);
  console.log(`[BROWSER] Target URL: ${url}`);

  try {
    const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
    
    // Check if popup blocker intercepted the call
    if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
      console.warn(`[BROWSER] Result: blocked (popup blocker intercepted window.open)`);
      return {
        success: false,
        blockedByPopup: true,
        method: 'blocked',
        url,
        error: 'Popup was blocked by the browser. Click to open.',
      };
    }

    console.log(`[BROWSER] Result: success`);
    return {
      success: true,
      blockedByPopup: false,
      method: 'window.open',
      url,
    };
  } catch (err: any) {
    console.error(`[BROWSER] Result: error (${err?.message})`);
    return {
      success: false,
      blockedByPopup: true,
      method: 'blocked',
      url,
      error: err?.message || 'Navigation error',
    };
  }
}
