export type VivaVoiceState = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'ERROR';

export type GestureType =
  | 'wave'
  | 'open_palm'
  | 'fist'
  | 'thumbs_up'
  | 'thumbs_down'
  | 'point'
  | 'pinch'
  | 'victory'
  | 'swipe_left'
  | 'swipe_right'
  | 'swipe_up'
  | 'swipe_down'
  | 'custom';

export type BrowserPermissionLevel = 'SAFE' | 'CONFIRMATION_REQUIRED' | 'RESTRICTED';

export type BrowserActionType =
  | 'OPEN_URL'
  | 'NEW_TAB'
  | 'CLOSE_TAB'
  | 'GO_BACK'
  | 'GO_FORWARD'
  | 'SCROLL_UP'
  | 'SCROLL_DOWN'
  | 'FIND_TEXT'
  | 'CLICK_APPROVED_ELEMENT'
  | 'SEARCH_WEB'
  | 'CANCEL_ACTION'
  | 'open_url'
  | 'create_tab'
  | 'close_tab'
  | 'switch_tab'
  | 'go_back'
  | 'go_forward'
  | 'scroll_up'
  | 'scroll_down'
  | 'find_text'
  | 'click_element'
  | 'navigate_url'
  | 'search_web'
  | 'cancel_action';

export interface GestureDetectionResult {
  gesture: GestureType | string;
  label: string;
  confidence: number;
  handedness?: 'Left' | 'Right';
  landmarks?: Array<{ x: number; y: number; z: number }>;
  timestamp: number;
}

export interface LookGestureTarget {
  targetId: string;
  name: string;
  confidence: number;
  suggestedAction: string;
  gazeCoords?: { x: number; y: number };
  pointCoords?: { x: number; y: number };
}

export interface GestureDefinition {
  id: string;
  userId?: string;
  name: string;
  type: GestureType | string;
  actionType: string;
  actionConfig: Record<string, any>;
  confidenceThreshold: number;
  enabled: boolean;
  isCustom?: boolean;
  sampleCount?: number;
  featureData?: number[][]; // normalized landmark feature vectors
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MacroAction {
  id: string;
  order: number;
  type: BrowserActionType | 'say_text' | 'open_menu' | 'delay';
  payload: Record<string, any>;
  description: string;
}

export interface MacroDefinition {
  id: string;
  userId?: string;
  name: string;
  triggerGestureId: string;
  triggerGestureName?: string;
  actions: MacroAction[];
  permissionLevel: BrowserPermissionLevel;
  enabled: boolean;
  createdAt: string;
}

export interface ConversationMessage {
  id: string;
  conversationId?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: {
    gestureTrigger?: string;
    detectedVoice?: boolean;
    browserAction?: {
      type: string;
      target: string;
      status: 'pending' | 'approved' | 'rejected' | 'executed' | 'failed';
    };
    lookTarget?: string;
    confidence?: number;
  };
  createdAt: string;
}

export interface UserPreferences {
  language?: string;
  voice?: string;
  voiceName?: string;
  speechRate?: number;
  speechPitch?: number;
  personality: 'friendly' | 'professional' | 'encouraging' | 'concise' | 'coding_specialist' | 'casual';
  gestureSensitivity: number; // 0.1 to 1.0
  proactiveAssistance: boolean;
  cameraEnabled?: boolean;
  microphoneEnabled?: boolean;
  lookGestureEnabled?: boolean;
  lookAndGestureEnabled?: boolean;
  showLandmarks?: boolean;
  allowedDomains: string[];
  theme: 'dark' | 'light';
}

export interface BrowserControlState {
  extensionConnected: boolean;
  activeTab?: {
    id: number;
    title: string;
    url: string;
    favIconUrl?: string;
  };
  availableTabs?: Array<{
    id: number;
    title: string;
    url: string;
  }>;
  recentActions: BrowserActionLog[];
  pendingConfirmation?: PendingActionConfirmation | null;
}

export interface PendingActionConfirmation {
  id: string;
  actionType: BrowserActionType;
  target: string;
  details: string;
  permissionLevel: BrowserPermissionLevel;
  requestedAt: string;
}

export interface BrowserActionLog {
  id: string;
  userId?: string;
  actionType: string;
  target: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING_CONFIRMATION' | 'REJECTED';
  permissionLevel: BrowserPermissionLevel;
  error?: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  userId?: string;
  eventType: 'AI_RESPONSE' | 'GESTURE_DETECTED' | 'BROWSER_ACTION' | 'VOICE_COMMAND' | 'MACRO_EXECUTED' | 'SECURITY_CHECK';
  title: string;
  description: string;
  metadata?: Record<string, any>;
  status: 'SUCCESS' | 'WARNING' | 'ERROR' | 'INFO';
  createdAt: string;
}

export interface ApplicationContext {
  mode: 'dashboard' | 'video_player' | 'webpage' | 'companion' | 'gesture_studio';
  focusedElement?: string;
  activeMedia?: {
    playing: boolean;
    title: string;
    volume: number;
  };
  extensionConnected: boolean;
  cameraActive: boolean;
  micActive: boolean;
}
