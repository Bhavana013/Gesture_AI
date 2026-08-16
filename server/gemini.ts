import { GoogleGenAI, Type, FunctionDeclaration } from '@google/genai';
import { db } from './db.js';
import { BrowserActionType, BrowserPermissionLevel } from '../src/types/index.js';

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// Function declarations for Gemini tools
const executeBrowserActionTool: FunctionDeclaration = {
  name: 'executeBrowserAction',
  description: 'Propose or execute a structured browser command (e.g. open website, search web, scroll, switch tab, go back, go forward, click element).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description: 'Structured browser action: OPEN_URL, NEW_TAB, CLOSE_TAB, GO_BACK, GO_FORWARD, SCROLL_UP, SCROLL_DOWN, FIND_TEXT, CLICK_APPROVED_ELEMENT, SEARCH_WEB, CANCEL_ACTION',
      },
      url: {
        type: Type.STRING,
        description: 'Target URL or search query or CSS target (e.g. https://www.linkedin.com, https://www.youtube.com, https://mail.google.com, https://www.google.com)',
      },
      requiresConfirmation: {
        type: Type.BOOLEAN,
        description: 'Whether action requires explicit confirmation (true for forms, messages, external posts, payments)',
      },
      permissionLevel: {
        type: Type.STRING,
        description: 'Permission tier: SAFE (for scrolling/navigation/back), CONFIRMATION_REQUIRED (for posting/form submission), RESTRICTED (for payments/passwords)',
      },
      reason: {
        type: Type.STRING,
        description: 'Brief user-facing explanation',
      },
    },
    required: ['action'],
  },
};

const triggerMacroTool: FunctionDeclaration = {
  name: 'triggerMacro',
  description: 'Trigger an existing multi-step gesture macro workflow',
  parameters: {
    type: Type.OBJECT,
    properties: {
      macroId: {
        type: Type.STRING,
        description: 'The ID or name of the macro to execute',
      },
    },
    required: ['macroId'],
  },
};

export interface VivaChatContext {
  lastGesture?: string;
  gestureConfidence?: number;
  lookTarget?: string;
  currentMode?: string;
  extensionConnected?: boolean;
  activeTabUrl?: string;
  activeTabTitle?: string;
  personality?: 'friendly' | 'professional' | 'encouraging' | 'concise';
}

export async function processVivaQuery(
  userQuery: string,
  history: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
  context: VivaChatContext = {}
): Promise<{
  text: string;
  browserAction?: {
    actionType: BrowserActionType;
    target: string;
    permissionLevel: BrowserPermissionLevel;
    reason?: string;
  };
  macroTrigger?: string;
}> {
  const client = getAiClient();
  const personality = context.personality || 'friendly';

  // System instruction tailored to VIVA's multimodal vision + voice capabilities
  const systemInstruction = `You are VIVA (Vision & Voice Intelligent Virtual Assistant), an advanced multimodal AI companion.
Personality: ${personality.toUpperCase()} (professional, crisp, helpful, encouraging, direct, never verbose).
You interpret natural voice speech, hand gestures, facial attention / gaze direction, and browser context.

CURRENT REAL-TIME CONTEXT:
- Detected Hand Gesture: ${context.lastGesture || 'None'} (Confidence: ${context.gestureConfidence ? Math.round(context.gestureConfidence * 100) + '%' : 'N/A'})
- Look/Gaze Target: ${context.lookTarget || 'None'}
- App Context Mode: ${context.currentMode || 'dashboard'}
- Chrome Extension Status: ${context.extensionConnected ? 'Connected & Ready' : 'Disconnected / Web Sandbox Mode'}
- Current Tab URL: ${context.activeTabUrl || 'N/A'}
- Current Tab Title: ${context.activeTabTitle || 'N/A'}

GUIDELINES:
1. When the user asks to open websites, navigate, scroll, or manage browser tabs, call the 'executeBrowserAction' tool with appropriate parameters.
2. For safe navigation (e.g. opening LinkedIn, GitHub, YouTube, scrolling, going back), set permissionLevel to 'SAFE'.
3. For sensitive actions (submitting forms, sending messages, posting updates), set permissionLevel to 'CONFIRMATION_REQUIRED'.
4. Never pretend an action was completed if it requires browser extension connection and extension is disconnected—explain clearly.
5. If the user performs a gesture alongside a voice command (e.g. pointing while saying "open that" or giving thumbs up), acknowledge both inputs synergistically.
6. Keep verbal responses concise (1-3 sentences), warm, and crisp so they sound natural when spoken aloud.`;

  if (!client) {
    // Intelligent fallback when API key is not configured
    return fallbackResponse(userQuery, context);
  }

  try {
    // Convert history format
    const contents: any[] = [];
    for (const h of history.slice(-6)) {
      contents.push({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      });
    }
    contents.push({
      role: 'user',
      parts: [{ text: userQuery }],
    });

    // Valid models according to gemini-api skill
    const candidateModels = ['gemini-3.7-flash', 'gemini-3.1-pro-preview'];
    let response: any = null;
    let lastErr: any = null;

    for (const model of candidateModels) {
      try {
        response = await client.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: 0.7,
            tools: [{ functionDeclarations: [executeBrowserActionTool, triggerMacroTool] }],
          },
        });
        if (response) break;
      } catch (err: any) {
        lastErr = err;
        // Suppress warning spam if rate-limited or unavailable; seamlessly fallback
        console.log(`[Gemini Engine] Model ${model} returned ${err?.status || err?.message || 'status error'}, attempting backup...`);
      }
    }

    if (!response) {
      console.log('[Gemini Engine] Active fallback: routing query through VIVA Local Reasoning Core.');
      return fallbackResponse(userQuery, context);
    }

    let assistantText = response.text || '';
    let browserAction: any = undefined;
    let macroTrigger: string | undefined = undefined;

    // Check for tool calls
    const functionCalls = response.functionCalls;
    if (functionCalls && functionCalls.length > 0) {
      for (const call of functionCalls) {
        if (call.name === 'executeBrowserAction') {
          const args = call.args as any;
          const rawAction = (args.action || args.actionType || 'OPEN_URL').toUpperCase();
          const targetUrl = args.url || args.target || '';
          
          let permissionLevel: BrowserPermissionLevel = (args.permissionLevel as BrowserPermissionLevel) || 'SAFE';
          if (args.requiresConfirmation) {
            permissionLevel = 'CONFIRMATION_REQUIRED';
          }

          browserAction = {
            actionType: rawAction as BrowserActionType,
            target: targetUrl,
            permissionLevel,
            reason: args.reason,
          };
          if (!assistantText) {
            if (rawAction === 'OPEN_URL') {
              const host = targetUrl.replace(/https?:\/\/(www\.)?/, '').split('/')[0];
              assistantText = `Opening ${host || targetUrl}.`;
            } else if (rawAction === 'GO_BACK') {
              assistantText = 'Going back.';
            } else if (rawAction === 'GO_FORWARD') {
              assistantText = 'Going forward.';
            } else if (rawAction === 'SEARCH_WEB') {
              assistantText = `Searching for ${targetUrl}.`;
            } else {
              assistantText = `Executing ${rawAction.toLowerCase().replace('_', ' ')}.`;
            }
          }
        } else if (call.name === 'triggerMacro') {
          const args = call.args as any;
          macroTrigger = args.macroId;
          if (!assistantText) {
            assistantText = `Triggering macro workflow: ${args.macroId}.`;
          }
        }
      }
    }

    if (!assistantText) {
      assistantText = "I've understood your command. How else can I assist your workflow?";
    }

    return {
      text: assistantText,
      browserAction,
      macroTrigger,
    };
  } catch (error: any) {
    console.error('Gemini generateContent error:', error);
    return fallbackResponse(userQuery, context);
  }
}

function fallbackResponse(
  userQuery: string,
  context: VivaChatContext
): {
  text: string;
  browserAction?: {
    actionType: BrowserActionType;
    target: string;
    permissionLevel: BrowserPermissionLevel;
    reason?: string;
  };
  macroTrigger?: string;
} {
  const queryLower = userQuery.toLowerCase().trim();

  // Pattern matching for real browser navigation commands
  if (queryLower.includes('open linkedin') || queryLower === 'linkedin' || (context.lastGesture === 'point' && queryLower.includes('linkedin'))) {
    return {
      text: 'Opening LinkedIn.',
      browserAction: {
        actionType: 'OPEN_URL',
        target: 'https://www.linkedin.com',
        permissionLevel: 'SAFE',
        reason: 'User requested to open LinkedIn.',
      },
    };
  }

  if (queryLower.includes('open youtube') || queryLower === 'youtube' || (context.lastGesture === 'point' && queryLower.includes('youtube'))) {
    return {
      text: 'Opening YouTube.',
      browserAction: {
        actionType: 'OPEN_URL',
        target: 'https://www.youtube.com',
        permissionLevel: 'SAFE',
        reason: 'User requested to open YouTube.',
      },
    };
  }

  if (queryLower.includes('open gmail') || queryLower.includes('mail') || (context.lastGesture === 'point' && queryLower.includes('gmail'))) {
    return {
      text: 'Opening Gmail.',
      browserAction: {
        actionType: 'OPEN_URL',
        target: 'https://mail.google.com',
        permissionLevel: 'SAFE',
        reason: 'User requested to open Gmail.',
      },
    };
  }

  if (queryLower.includes('open github') || queryLower.includes('github') || (context.lastGesture === 'point' && queryLower.includes('github'))) {
    return {
      text: 'Opening GitHub.',
      browserAction: {
        actionType: 'OPEN_URL',
        target: 'https://github.com',
        permissionLevel: 'SAFE',
        reason: 'User requested to open GitHub.',
      },
    };
  }

  if (queryLower.includes('open replit') || queryLower.includes('replit')) {
    return {
      text: 'Opening Replit.',
      browserAction: {
        actionType: 'OPEN_URL',
        target: 'https://replit.com',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (queryLower.includes('open google ai studio') || queryLower.includes('ai studio')) {
    return {
      text: 'Opening Google AI Studio.',
      browserAction: {
        actionType: 'OPEN_URL',
        target: 'https://ai.studio',
        permissionLevel: 'SAFE',
      },
    };
  }

  // Google Search with query
  if (queryLower.startsWith('open google and search for') || queryLower.startsWith('search for') || queryLower.startsWith('google ')) {
    const searchTopic = queryLower
      .replace(/^open google and search for\s*/i, '')
      .replace(/^search for\s*/i, '')
      .replace(/^google\s*/i, '')
      .trim();

    return {
      text: `Opening Google and searching for "${searchTopic || 'artificial intelligence'}".`,
      browserAction: {
        actionType: 'SEARCH_WEB',
        target: searchTopic || 'artificial intelligence',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (queryLower.includes('open google') || queryLower === 'google') {
    return {
      text: 'Opening Google.',
      browserAction: {
        actionType: 'OPEN_URL',
        target: 'https://www.google.com',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (queryLower.includes('go back') || queryLower.includes('previous page') || queryLower.includes('navigate back') || context.lastGesture === 'swipe_left') {
    return {
      text: 'Navigating back.',
      browserAction: {
        actionType: 'GO_BACK',
        target: 'history',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (queryLower.includes('go forward') || queryLower.includes('next page') || queryLower.includes('navigate forward') || context.lastGesture === 'swipe_right') {
    return {
      text: 'Navigating forward.',
      browserAction: {
        actionType: 'GO_FORWARD',
        target: 'history',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (queryLower.includes('scroll down') || context.lastGesture === 'swipe_up') {
    return {
      text: 'Scrolling down.',
      browserAction: {
        actionType: 'SCROLL_DOWN',
        target: '450px',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (queryLower.includes('scroll up') || context.lastGesture === 'swipe_down') {
    return {
      text: 'Scrolling up.',
      browserAction: {
        actionType: 'SCROLL_UP',
        target: '450px',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (queryLower.includes('close tab') || queryLower.includes('close page')) {
    return {
      text: 'Closing active browser tab.',
      browserAction: {
        actionType: 'CLOSE_TAB',
        target: 'current',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (queryLower.includes('new tab') || queryLower.includes('create tab')) {
    return {
      text: 'Opening a new browser tab.',
      browserAction: {
        actionType: 'NEW_TAB',
        target: 'https://www.google.com',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (context.lastGesture === 'open_palm' || context.lastGesture === 'fist' || queryLower.includes('stop') || queryLower.includes('cancel')) {
    return {
      text: 'Action cancelled.',
      browserAction: {
        actionType: 'CANCEL_ACTION',
        target: 'cancel',
        permissionLevel: 'SAFE',
      },
    };
  }

  if (queryLower.includes('morning') || queryLower.includes('workspace') || queryLower.includes('macro') || context.lastGesture === 'victory') {
    return {
      text: 'Triggering workspace setup macro to open LinkedIn and GitHub.',
      macroTrigger: 'm-work-setup',
    };
  }

  if (context.lastGesture === 'thumbs_up' || queryLower.includes('confirm') || queryLower.includes('approve')) {
    return {
      text: 'Thumbs up recognized. Confirming operation.',
    };
  }

  if (queryLower.includes('who are you') || queryLower.includes('what can you do') || queryLower.includes('help')) {
    return {
      text: 'I am VIVA. I understand real voice commands and hand gestures to control real browser tabs, navigate history, and launch websites.',
    };
  }

  return {
    text: `VIVA received your command: "${userQuery}".`,
  };
}
