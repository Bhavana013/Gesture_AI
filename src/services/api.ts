import {
  GestureDefinition,
  MacroDefinition,
  ConversationMessage,
  UserPreferences,
  BrowserActionLog,
  ActivityLog,
  BrowserActionType,
  BrowserPermissionLevel,
} from '../types/index.js';

export async function fetchHealth() {
  const res = await fetch('/api/health');
  return res.json();
}

export async function fetchGestures(): Promise<GestureDefinition[]> {
  const res = await fetch('/api/gestures');
  return res.json();
}

export async function createGesture(
  gesture: Omit<GestureDefinition, 'id' | 'createdAt' | 'updatedAt'>
): Promise<GestureDefinition> {
  const res = await fetch('/api/gestures', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(gesture),
  });
  return res.json();
}

export async function updateGesture(
  id: string,
  updates: Partial<GestureDefinition>
): Promise<GestureDefinition> {
  const res = await fetch(`/api/gestures/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  return res.json();
}

export async function deleteGesture(id: string): Promise<boolean> {
  const res = await fetch(`/api/gestures/${id}`, { method: 'DELETE' });
  const data = await res.json();
  return data.success;
}

export async function saveGestureSamples(
  gestureId: string,
  samples: number[][]
): Promise<{ success: boolean; totalSamples: number }> {
  const res = await fetch(`/api/gestures/${gestureId}/samples`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ samples }),
  });
  return res.json();
}

export async function fetchMacros(): Promise<MacroDefinition[]> {
  const res = await fetch('/api/macros');
  return res.json();
}

export async function createMacro(
  macro: Omit<MacroDefinition, 'id' | 'createdAt'>
): Promise<MacroDefinition> {
  const res = await fetch('/api/macros', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(macro),
  });
  return res.json();
}

export async function updateMacro(
  id: string,
  updates: Partial<MacroDefinition>
): Promise<MacroDefinition> {
  const res = await fetch(`/api/macros/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  return res.json();
}

export async function deleteMacro(id: string): Promise<boolean> {
  const res = await fetch(`/api/macros/${id}`, { method: 'DELETE' });
  const data = await res.json();
  return data.success;
}

export async function executeMacro(id: string): Promise<any> {
  const res = await fetch(`/api/macros/${id}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return res.json();
}

export async function fetchMessages(): Promise<ConversationMessage[]> {
  const res = await fetch('/api/messages');
  return res.json();
}

export async function clearMessages(): Promise<boolean> {
  const res = await fetch('/api/messages', { method: 'DELETE' });
  const data = await res.json();
  return data.success;
}

export async function sendChatMessage(
  message: string,
  context?: {
    lastGesture?: string;
    gestureConfidence?: number;
    lookTarget?: string;
    currentMode?: string;
    isVoiceInput?: boolean;
    personality?: string;
  }
): Promise<{
  userMessage: ConversationMessage;
  assistantMessage: ConversationMessage;
  browserAction?: {
    actionType: BrowserActionType;
    target: string;
    permissionLevel: BrowserPermissionLevel;
    reason?: string;
  };
  macroTrigger?: string;
}> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, context }),
  });
  return res.json();
}

export async function fetchPreferences(): Promise<UserPreferences> {
  const res = await fetch('/api/preferences');
  return res.json();
}

export async function updatePreferences(
  prefs: Partial<UserPreferences>
): Promise<UserPreferences> {
  const res = await fetch('/api/preferences', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(prefs),
  });
  return res.json();
}

export async function fetchActivityLogs(): Promise<ActivityLog[]> {
  const res = await fetch('/api/activity');
  return res.json();
}

export async function logActivity(entry: {
  eventType?: string;
  title: string;
  description: string;
  status?: string;
  metadata?: Record<string, any>;
}): Promise<ActivityLog> {
  const res = await fetch('/api/activity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  });
  return res.json();
}

export async function fetchBrowserStatus(): Promise<{
  extensionConnected: boolean;
  activeTab: { id: number; title: string; url: string; favIconUrl?: string };
  availableTabs: Array<{ id: number; title: string; url: string }>;
  recentLogs: BrowserActionLog[];
}> {
  const res = await fetch('/api/browser/status');
  return res.json();
}

export async function sendBrowserCommand(command: {
  actionType: BrowserActionType;
  target?: string;
  payload?: Record<string, any>;
  confirmed?: boolean;
}): Promise<any> {
  const res = await fetch('/api/browser/command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  return res.json();
}

export async function fetchExtensionFiles(): Promise<{
  manifest: string;
  backgroundJs: string;
  contentJs: string;
  popupHtml: string;
}> {
  const res = await fetch('/api/extension/files');
  return res.json();
}
