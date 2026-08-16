import { v4 as uuidv4 } from 'uuid';
import {
  GestureDefinition,
  MacroDefinition,
  ConversationMessage,
  UserPreferences,
  BrowserActionLog,
  ActivityLog,
} from '../src/types/index.js';

// In-memory + persisted store for full-stack operation
interface DatabaseSchema {
  users: Array<{ id: string; name: string; email: string; createdAt: string }>;
  conversations: Array<{ id: string; userId: string; title: string; createdAt: string }>;
  messages: ConversationMessage[];
  gestures: GestureDefinition[];
  gestureSamples: Array<{ id: string; gestureId: string; featureData: number[]; createdAt: string }>;
  macros: MacroDefinition[];
  userPreferences: Record<string, UserPreferences>;
  browserActions: BrowserActionLog[];
  activityLogs: ActivityLog[];
}

const DEFAULT_USER_ID = 'viva-user-primary';

const DEFAULT_PREFERENCES: UserPreferences = {
  language: 'English (US)',
  voice: 'Zephyr',
  personality: 'friendly',
  gestureSensitivity: 0.75,
  proactiveAssistance: true,
  cameraEnabled: true,
  microphoneEnabled: true,
  lookGestureEnabled: true,
  allowedDomains: ['google.com', 'linkedin.com', 'github.com', 'youtube.com', 'wikipedia.org', 'news.ycombinator.com'],
  theme: 'dark',
};

const DEFAULT_GESTURES: GestureDefinition[] = [
  {
    id: 'g-wave',
    userId: DEFAULT_USER_ID,
    name: 'Wave Hand',
    type: 'wave',
    actionType: 'activate_companion',
    actionConfig: { phrase: 'Hello VIVA, I am here!' },
    confidenceThreshold: 0.7,
    enabled: true,
    description: 'Greet VIVA and trigger active attention mode',
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-open-palm',
    userId: DEFAULT_USER_ID,
    name: 'Open Palm',
    type: 'open_palm',
    actionType: 'media_pause_toggle',
    actionConfig: { action: 'toggle_playback' },
    confidenceThreshold: 0.75,
    enabled: true,
    description: 'Pause or resume active media and video playback',
    createdAt: new Date(Date.now() - 3600000 * 20).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-fist',
    userId: DEFAULT_USER_ID,
    name: 'Fist Clench',
    type: 'fist',
    actionType: 'stop_speaking',
    actionConfig: { action: 'mute_tts' },
    confidenceThreshold: 0.8,
    enabled: true,
    description: 'Instantly silence VIVA speech output and reset listening',
    createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-thumbs-up',
    userId: DEFAULT_USER_ID,
    name: 'Thumbs Up',
    type: 'thumbs_up',
    actionType: 'confirm_action',
    actionConfig: { action: 'approve_pending' },
    confidenceThreshold: 0.75,
    enabled: true,
    description: 'Confirm safe or pending browser prompt execution',
    createdAt: new Date(Date.now() - 3600000 * 16).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-thumbs-down',
    userId: DEFAULT_USER_ID,
    name: 'Thumbs Down',
    type: 'thumbs_down',
    actionType: 'cancel_action',
    actionConfig: { action: 'reject_pending' },
    confidenceThreshold: 0.75,
    enabled: true,
    description: 'Decline or cancel pending browser action',
    createdAt: new Date(Date.now() - 3600000 * 14).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-point',
    userId: DEFAULT_USER_ID,
    name: 'Point Forward',
    type: 'point',
    actionType: 'look_and_select',
    actionConfig: { mode: 'raycast_target' },
    confidenceThreshold: 0.7,
    enabled: true,
    description: 'Combined with gaze tracking to target and click on-screen elements',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-pinch',
    userId: DEFAULT_USER_ID,
    name: 'Pinch Fingers',
    type: 'pinch',
    actionType: 'select_target',
    actionConfig: { action: 'click' },
    confidenceThreshold: 0.8,
    enabled: true,
    description: 'Select focused item or perform a soft click',
    createdAt: new Date(Date.now() - 3600000 * 10).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-victory',
    userId: DEFAULT_USER_ID,
    name: 'Victory / Peace Sign',
    type: 'victory',
    actionType: 'trigger_macro',
    actionConfig: { macroId: 'm-work-setup' },
    confidenceThreshold: 0.75,
    enabled: true,
    description: 'Trigger daily workspace setup macro (Opens LinkedIn & GitHub)',
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-swipe-left',
    userId: DEFAULT_USER_ID,
    name: 'Swipe Left',
    type: 'swipe_left',
    actionType: 'browser_back',
    actionConfig: { action: 'history_back' },
    confidenceThreshold: 0.7,
    enabled: true,
    description: 'Navigate back in browser tab history',
    createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-swipe-right',
    userId: DEFAULT_USER_ID,
    name: 'Swipe Right',
    type: 'swipe_right',
    actionType: 'browser_forward',
    actionConfig: { action: 'history_forward' },
    confidenceThreshold: 0.7,
    enabled: true,
    description: 'Navigate forward in browser tab history',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-swipe-up',
    userId: DEFAULT_USER_ID,
    name: 'Swipe Up',
    type: 'swipe_up',
    actionType: 'scroll_down',
    actionConfig: { pixels: 450 },
    confidenceThreshold: 0.7,
    enabled: true,
    description: 'Scroll active page downward smoothly',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'g-swipe-down',
    userId: DEFAULT_USER_ID,
    name: 'Swipe Down',
    type: 'swipe_down',
    actionType: 'scroll_up',
    actionConfig: { pixels: 450 },
    confidenceThreshold: 0.7,
    enabled: true,
    description: 'Scroll active page upward smoothly',
    createdAt: new Date(Date.now() - 3600000 * 1).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const DEFAULT_MACROS: MacroDefinition[] = [
  {
    id: 'm-work-setup',
    userId: DEFAULT_USER_ID,
    name: 'Morning Workspace Launch',
    triggerGestureId: 'g-victory',
    triggerGestureName: 'Victory / Peace Sign',
    permissionLevel: 'SAFE',
    enabled: true,
    actions: [
      {
        id: uuidv4(),
        order: 1,
        type: 'open_url',
        payload: { url: 'https://linkedin.com' },
        description: 'Open professional network (LinkedIn)',
      },
      {
        id: uuidv4(),
        order: 2,
        type: 'create_tab',
        payload: { url: 'https://github.com' },
        description: 'Open GitHub repositories tab',
      },
      {
        id: uuidv4(),
        order: 3,
        type: 'say_text',
        payload: { text: 'Workspace prepared. Morning briefing ready for you.' },
        description: 'VIVA audio confirmation',
      },
    ],
    createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
  },
  {
    id: 'm-research-flow',
    userId: DEFAULT_USER_ID,
    name: 'Research Navigator',
    triggerGestureId: 'g-point',
    triggerGestureName: 'Point Forward',
    permissionLevel: 'SAFE',
    enabled: false,
    actions: [
      {
        id: uuidv4(),
        order: 1,
        type: 'open_url',
        payload: { url: 'https://wikipedia.org' },
        description: 'Open Wikipedia knowledge hub',
      },
      {
        id: uuidv4(),
        order: 2,
        type: 'scroll_down',
        payload: { pixels: 300 },
        description: 'Scroll introductory abstract',
      },
    ],
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
];

class VivaDatabase {
  private data: DatabaseSchema;

  constructor() {
    this.data = {
      users: [
        {
          id: DEFAULT_USER_ID,
          name: 'VIVA User',
          email: 'user@viva.assistant',
          createdAt: new Date().toISOString(),
        },
      ],
      conversations: [
        {
          id: 'conv-default',
          userId: DEFAULT_USER_ID,
          title: 'Primary Session',
          createdAt: new Date().toISOString(),
        },
      ],
      messages: [
        {
          id: 'msg-1',
          conversationId: 'conv-default',
          role: 'assistant',
          content: 'Hello! I am VIVA, your Vision & Voice Intelligent Virtual Assistant. I am ready to assist you via natural voice, real-time hand gestures, visual attention tracking, and safe browser control. How can I help you today?',
          createdAt: new Date(Date.now() - 60000).toISOString(),
        },
      ],
      gestures: [...DEFAULT_GESTURES],
      gestureSamples: [],
      macros: [...DEFAULT_MACROS],
      userPreferences: {
        [DEFAULT_USER_ID]: { ...DEFAULT_PREFERENCES },
      },
      browserActions: [
        {
          id: uuidv4(),
          userId: DEFAULT_USER_ID,
          actionType: 'open_url',
          target: 'https://linkedin.com',
          status: 'SUCCESS',
          permissionLevel: 'SAFE',
          createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        },
      ],
      activityLogs: [
        {
          id: uuidv4(),
          userId: DEFAULT_USER_ID,
          eventType: 'AI_RESPONSE',
          title: 'VIVA Core Initialized',
          description: 'Vision, voice recognition, and contextual routing engines are online.',
          status: 'SUCCESS',
          createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
        },
        {
          id: uuidv4(),
          userId: DEFAULT_USER_ID,
          eventType: 'SECURITY_CHECK',
          title: 'Browser Extension Sandbox Ready',
          description: 'Permission enforcement pipeline set to SAFE, CONFIRMATION_REQUIRED, and RESTRICTED tiers.',
          status: 'INFO',
          createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
        },
      ],
    };
  }

  // User Preferences
  getPreferences(userId = DEFAULT_USER_ID): UserPreferences {
    return this.data.userPreferences[userId] || { ...DEFAULT_PREFERENCES };
  }

  updatePreferences(userId = DEFAULT_USER_ID, prefs: Partial<UserPreferences>): UserPreferences {
    const current = this.getPreferences(userId);
    this.data.userPreferences[userId] = { ...current, ...prefs };
    return this.data.userPreferences[userId];
  }

  // Gestures
  getGestures(userId = DEFAULT_USER_ID): GestureDefinition[] {
    return this.data.gestures.filter((g) => !g.userId || g.userId === userId);
  }

  getGesture(id: string): GestureDefinition | undefined {
    return this.data.gestures.find((g) => g.id === id);
  }

  createGesture(gesture: Omit<GestureDefinition, 'id' | 'createdAt' | 'updatedAt'>): GestureDefinition {
    const newGesture: GestureDefinition = {
      ...gesture,
      id: `custom-g-${uuidv4().slice(0, 8)}`,
      isCustom: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.gestures.push(newGesture);
    this.logActivity({
      eventType: 'GESTURE_DETECTED',
      title: `Custom Gesture Created: ${newGesture.name}`,
      description: `Action mapping: ${newGesture.actionType}`,
      status: 'SUCCESS',
    });
    return newGesture;
  }

  updateGesture(id: string, updates: Partial<GestureDefinition>): GestureDefinition | null {
    const index = this.data.gestures.findIndex((g) => g.id === id);
    if (index === -1) return null;
    this.data.gestures[index] = {
      ...this.data.gestures[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    return this.data.gestures[index];
  }

  deleteGesture(id: string): boolean {
    const index = this.data.gestures.findIndex((g) => g.id === id);
    if (index === -1) return false;
    this.data.gestures.splice(index, 1);
    return true;
  }

  // Gesture Training Samples
  addGestureSamples(gestureId: string, samples: number[][]): { success: boolean; totalSamples: number } {
    const gesture = this.getGesture(gestureId);
    if (!gesture) return { success: false, totalSamples: 0 };

    for (const sample of samples) {
      this.data.gestureSamples.push({
        id: uuidv4(),
        gestureId,
        featureData: sample,
        createdAt: new Date().toISOString(),
      });
    }

    const currentFeatureData = gesture.featureData || [];
    gesture.featureData = [...currentFeatureData, ...samples];
    gesture.sampleCount = (gesture.sampleCount || 0) + samples.length;
    gesture.updatedAt = new Date().toISOString();

    return { success: true, totalSamples: gesture.sampleCount };
  }

  // Macros
  getMacros(userId = DEFAULT_USER_ID): MacroDefinition[] {
    return this.data.macros.filter((m) => !m.userId || m.userId === userId);
  }

  createMacro(macro: Omit<MacroDefinition, 'id' | 'createdAt'>): MacroDefinition {
    const newMacro: MacroDefinition = {
      ...macro,
      id: `m-${uuidv4().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    };
    this.data.macros.push(newMacro);
    this.logActivity({
      eventType: 'MACRO_EXECUTED',
      title: `Macro Created: ${newMacro.name}`,
      description: `${newMacro.actions.length} automated steps configured`,
      status: 'INFO',
    });
    return newMacro;
  }

  updateMacro(id: string, updates: Partial<MacroDefinition>): MacroDefinition | null {
    const index = this.data.macros.findIndex((m) => m.id === id);
    if (index === -1) return null;
    this.data.macros[index] = { ...this.data.macros[index], ...updates };
    return this.data.macros[index];
  }

  deleteMacro(id: string): boolean {
    const index = this.data.macros.findIndex((m) => m.id === id);
    if (index === -1) return false;
    this.data.macros.splice(index, 1);
    return true;
  }

  // Messages & Conversations
  getMessages(conversationId = 'conv-default'): ConversationMessage[] {
    return this.data.messages.filter((m) => !m.conversationId || m.conversationId === conversationId);
  }

  addMessage(msg: Omit<ConversationMessage, 'id' | 'createdAt'>): ConversationMessage {
    const newMessage: ConversationMessage = {
      ...msg,
      id: `msg-${uuidv4()}`,
      createdAt: new Date().toISOString(),
    };
    this.data.messages.push(newMessage);
    return newMessage;
  }

  clearMessages(conversationId = 'conv-default') {
    this.data.messages = this.data.messages.filter((m) => m.conversationId !== conversationId);
  }

  // Browser Action Logs
  logBrowserAction(action: Omit<BrowserActionLog, 'id' | 'createdAt'>): BrowserActionLog {
    const log: BrowserActionLog = {
      ...action,
      id: uuidv4(),
      createdAt: new Date().toISOString(),
    };
    this.data.browserActions.unshift(log);
    if (this.data.browserActions.length > 100) this.data.browserActions.pop();

    this.logActivity({
      eventType: 'BROWSER_ACTION',
      title: `Browser: ${action.actionType.replace('_', ' ').toUpperCase()}`,
      description: action.target ? `Target: ${action.target} (${action.status})` : `Status: ${action.status}`,
      status: action.status === 'SUCCESS' ? 'SUCCESS' : action.status === 'FAILED' ? 'ERROR' : 'WARNING',
      metadata: { permissionLevel: action.permissionLevel, error: action.error },
    });

    return log;
  }

  getBrowserLogs(): BrowserActionLog[] {
    return this.data.browserActions;
  }

  // Activity Logs
  logActivity(activity: Omit<ActivityLog, 'id' | 'createdAt'>): ActivityLog {
    const log: ActivityLog = {
      ...activity,
      id: uuidv4(),
      userId: DEFAULT_USER_ID,
      createdAt: new Date().toISOString(),
    };
    this.data.activityLogs.unshift(log);
    if (this.data.activityLogs.length > 200) this.data.activityLogs.pop();
    return log;
  }

  getActivityLogs(): ActivityLog[] {
    return this.data.activityLogs;
  }
}

export const db = new VivaDatabase();
