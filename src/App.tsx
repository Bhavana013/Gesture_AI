import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  GestureDefinition,
  MacroDefinition,
  ConversationMessage,
  UserPreferences,
  ActivityLog,
  BrowserControlState,
  GestureDetectionResult,
  VivaVoiceState,
  PendingActionConfirmation,
  ApplicationContext,
  BrowserActionType,
} from './types/index.js';
import * as api from './services/api.js';
import { speechService } from './voice/speechService.js';
import { resolveVoiceIntent, executeBrowserNavigation } from './services/websiteRegistry.js';
import { Header } from './components/Header.js';
import { DashboardView } from './components/DashboardView.js';
import { CompanionChatView } from './components/CompanionChatView.js';
import { GestureStudioView } from './components/GestureStudioView.js';
import { MacroStudioView } from './components/MacroStudioView.js';
import { BrowserControlView } from './components/BrowserControlView.js';
import { ActivityLogView } from './components/ActivityLogView.js';
import { SettingsView } from './components/SettingsView.js';
import { ConfirmationModal } from './components/ConfirmationModal.js';
import { ExternalLink, X, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [gestures, setGestures] = useState<GestureDefinition[]>([]);
  const [macros, setMacros] = useState<MacroDefinition[]>([]);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>({
    voiceName: 'Aoede',
    speechRate: 1.0,
    speechPitch: 1.0,
    gestureSensitivity: 0.75,
    proactiveAssistance: true,
    lookAndGestureEnabled: true,
    theme: 'dark',
    personality: 'professional',
    allowedDomains: [
      'linkedin.com',
      'github.com',
      'google.com',
      'youtube.com',
      'mail.google.com',
      'replit.com',
      'ai.studio',
      'aistudio.google.com',
      'wikipedia.org',
    ],
    showLandmarks: true,
  });

  const [browserState, setBrowserState] = useState<BrowserControlState>({
    extensionConnected: false,
    activeTab: {
      id: 1,
      title: 'Google AI Studio — Build',
      url: 'https://ai.studio/build',
    },
    availableTabs: [
      { id: 1, title: 'Google AI Studio — Build', url: 'https://ai.studio/build' },
    ],
    recentLogs: [],
  });

  const [currentGesture, setCurrentGesture] = useState<GestureDetectionResult | null>(null);
  const [voiceState, setVoiceState] = useState<VivaVoiceState>('IDLE');
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingActionConfirmation | null>(null);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [appContext, setAppContext] = useState<ApplicationContext>({
    mode: 'dashboard',
  });

  // Popup blocked banner notice state
  const [navigationNotice, setNavigationNotice] = useState<{
    url: string;
    siteName: string;
    blocked: boolean;
    status: 'opened' | 'blocked' | 'error';
    message: string;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pendingConfRef = useRef<PendingActionConfirmation | null>(null);
  pendingConfRef.current = pendingConfirmation;

  // 1. Initial Data Fetching
  const loadInitialData = useCallback(async () => {
    try {
      const [gList, mList, msgList, prefs, logs, bStatus] = await Promise.all([
        api.fetchGestures(),
        api.fetchMacros(),
        api.fetchMessages(),
        api.fetchPreferences(),
        api.fetchActivityLogs(),
        api.fetchBrowserStatus(),
      ]);

      setGestures(gList || []);
      setMacros(mList || []);
      setMessages(msgList || []);
      if (prefs) setPreferences(prefs);
      setActivityLogs(logs || []);
      if (bStatus) {
        setBrowserState((prev) => ({
          ...prev,
          extensionConnected: bStatus.extensionConnected,
          activeTab: bStatus.activeTab || prev.activeTab,
          availableTabs: bStatus.availableTabs || prev.availableTabs,
          recentLogs: bStatus.recentLogs || [],
        }));
      }
    } catch (err) {
      console.error('Failed to load initial VIVA data:', err);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // 2. Setup WebSocket Connection for real-time Chrome Extension & Server events
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;

    const connectWs = () => {
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('[VIVA-UI] Connected to VIVA Core WebSocket Hub');
          ws.send(JSON.stringify({ type: 'REGISTER_CLIENT', clientType: 'UI_DASHBOARD' }));
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'EXTENSION_STATUS_UPDATE') {
              setBrowserState((prev) => ({
                ...prev,
                extensionConnected: data.connected,
                activeTab: data.activeTab || prev.activeTab,
                availableTabs: data.availableTabs || prev.availableTabs,
              }));
            } else if (data.type === 'ACTION_LOGGED') {
              setActivityLogs((prev) => [data.log, ...prev]);
            } else if (data.type === 'PROMPT_CONFIRMATION') {
              setPendingConfirmation(data.confirmation);
            }
          } catch (e) {
            console.error('Failed parsing WebSocket message:', e);
          }
        };

        ws.onclose = () => {
          setTimeout(connectWs, 3000);
        };
      } catch (e) {
        console.warn('WebSocket init failed:', e);
      }
    };

    connectWs();

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // 3. Setup Voice Callbacks with stable reference
  const handleSendMessageRef = useRef<((text: string, isVoice?: boolean) => Promise<void>) | null>(null);

  // 4. Direct Browser Command Execution (Shared by Voice, UI, and Gestures)
  const handleExecuteBrowserCommand = useCallback(
    async (actionType: BrowserActionType, target: string) => {
      try {
        const normalizedAction = actionType.toUpperCase();
        console.log(`[BROWSER] Requested action: ${normalizedAction} -> target: ${target}`);

        let resolvedUrl = target;
        if (normalizedAction === 'OPEN_URL' || normalizedAction === 'NEW_TAB') {
          if (!resolvedUrl.startsWith('http://') && !resolvedUrl.startsWith('https://')) {
            resolvedUrl = `https://${resolvedUrl}`;
          }
        } else if (normalizedAction === 'SEARCH_WEB') {
          resolvedUrl = `https://www.google.com/search?q=${encodeURIComponent(target)}`;
        }

        console.log(`[BROWSER] Resolved URL: ${resolvedUrl}`);

        // Security Allowlist check
        const isAllowed = preferences.allowedDomains.some((d) => resolvedUrl.toLowerCase().includes(d.toLowerCase()));
        const requiresConfirmation = !isAllowed && (normalizedAction === 'OPEN_URL' || normalizedAction === 'NAVIGATE_URL');

        if (requiresConfirmation) {
          setPendingConfirmation({
            id: `conf-${Date.now()}`,
            actionType,
            target: resolvedUrl,
            permissionLevel: 'CONFIRMATION_REQUIRED',
            details: `Target "${target}" is not in your default allowed domain list. Confirm navigation?`,
            requestedAt: Date.now(),
          });
          return;
        }

        // 1. Notify Backend / Extension
        await api.sendBrowserCommand({ actionType: normalizedAction as BrowserActionType, target: resolvedUrl });

        // 2. Perform Real Web Navigation in the Browser
        if (normalizedAction === 'OPEN_URL' || normalizedAction === 'NEW_TAB' || normalizedAction === 'SEARCH_WEB') {
          const navResult = executeBrowserNavigation(resolvedUrl);
          const siteDisplay = resolvedUrl.replace(/https?:\/\/(www\.)?/, '').split('/')[0] || resolvedUrl;

          if (navResult.success) {
            setNavigationNotice({
              url: resolvedUrl,
              siteName: siteDisplay,
              blocked: false,
              status: 'opened',
              message: `Opened ${siteDisplay} in a new tab.`,
            });
            speechService.speak(`Opening ${siteDisplay}.`);
          } else {
            // Popup blocker intercepted asynchronous window.open
            setNavigationNotice({
              url: resolvedUrl,
              siteName: siteDisplay,
              blocked: true,
              status: 'blocked',
              message: `Browser blocked automatic navigation. Click Open ${siteDisplay} to continue.`,
            });
            speechService.speak(`Browser blocked automatic navigation. Please click to open ${siteDisplay}.`);
          }
        } else if (normalizedAction === 'GO_BACK') {
          try {
            window.history.back();
          } catch (e) {}
          speechService.speak('Going back.');
        } else if (normalizedAction === 'GO_FORWARD') {
          try {
            window.history.forward();
          } catch (e) {}
          speechService.speak('Going forward.');
        } else if (normalizedAction === 'SCROLL_DOWN') {
          window.scrollBy({ top: 450, behavior: 'smooth' });
          speechService.speak('Scrolling down.');
        } else if (normalizedAction === 'SCROLL_UP') {
          window.scrollBy({ top: -450, behavior: 'smooth' });
          speechService.speak('Scrolling up.');
        }

        const updatedLogs = await api.fetchActivityLogs();
        setActivityLogs(updatedLogs);
      } catch (err) {
        console.error('[BROWSER] Execution error:', err);
      }
    },
    [preferences.allowedDomains]
  );

  // 5. Handle Sending Chat / Voice Messages (Resolves Voice Navigation Intent First)
  const handleSendMessage = useCallback(
    async (text: string, isVoice = false) => {
      if (!text.trim() || isSending) return;
      setIsSending(true);

      const rawQuery = text.trim();

      try {
        // Step A: Fast Deterministic Voice Intent Resolver for Web Navigation
        const resolvedIntent = resolveVoiceIntent(rawQuery);

        if (resolvedIntent.action !== 'NONE') {
          const userMsg: ConversationMessage = {
            id: `msg-${Date.now()}-u`,
            role: 'user',
            content: rawQuery,
            createdAt: new Date().toISOString(),
            metadata: {
              detectedVoice: isVoice,
            },
          };

          const assistantMsg: ConversationMessage = {
            id: `msg-${Date.now()}-a`,
            role: 'assistant',
            content: resolvedIntent.speakText,
            createdAt: new Date().toISOString(),
          };

          setMessages((prev) => [...prev, userMsg, assistantMsg]);

          // Execute resolved command
          if (resolvedIntent.action === 'OPEN_URL' && resolvedIntent.url) {
            await handleExecuteBrowserCommand('OPEN_URL', resolvedIntent.url);
          } else if (resolvedIntent.action === 'SEARCH_WEB' && resolvedIntent.url) {
            await handleExecuteBrowserCommand('SEARCH_WEB', resolvedIntent.query || 'artificial intelligence');
          } else if (resolvedIntent.action === 'GO_BACK') {
            await handleExecuteBrowserCommand('GO_BACK', 'history');
          } else if (resolvedIntent.action === 'GO_FORWARD') {
            await handleExecuteBrowserCommand('GO_FORWARD', 'history');
          } else if (resolvedIntent.action === 'SCROLL_DOWN') {
            await handleExecuteBrowserCommand('SCROLL_DOWN', '450px');
          } else if (resolvedIntent.action === 'SCROLL_UP') {
            await handleExecuteBrowserCommand('SCROLL_UP', '450px');
          } else if (resolvedIntent.action === 'CLOSE_TAB') {
            await handleExecuteBrowserCommand('CLOSE_TAB', 'current');
          } else if (resolvedIntent.action === 'NEW_TAB') {
            await handleExecuteBrowserCommand('NEW_TAB', resolvedIntent.url || 'https://www.google.com');
          }
          return;
        }

        // Step B: Route complex multi-step and conversational requests through Gemini Backend
        const response = await api.sendChatMessage(rawQuery, {
          lastGesture: currentGesture?.label,
          gestureConfidence: currentGesture?.confidence,
          currentMode: appContext.mode,
          isVoiceInput: isVoice,
          personality: preferences.personality,
        });

        if (response.userMessage && response.assistantMessage) {
          setMessages((prev) => [...prev, response.userMessage, response.assistantMessage]);
        }

        // Check if AI requested a structured browser action
        if (response.browserAction) {
          const { actionType, target, permissionLevel, reason } = response.browserAction;

          if (permissionLevel === 'CONFIRMATION_REQUIRED' || permissionLevel === 'RESTRICTED') {
            setPendingConfirmation({
              id: `conf-${Date.now()}`,
              actionType,
              target,
              permissionLevel,
              details: reason || `VIVA needs approval to perform ${actionType}.`,
              requestedAt: Date.now(),
            });
          } else {
            await handleExecuteBrowserCommand(actionType, target);
          }
        }

        // Check if AI requested a macro execution
        if (response.macroTrigger) {
          const matchMacro = macros.find(
            (m) =>
              m.id === response.macroTrigger ||
              m.name.toLowerCase().includes(response.macroTrigger.toLowerCase())
          );
          if (matchMacro) {
            await api.executeMacro(matchMacro.id);
          }
        }

        // Speak assistant reply
        if (response.assistantMessage?.content) {
          speechService.speak(response.assistantMessage.content);
        }

        const updatedLogs = await api.fetchActivityLogs();
        setActivityLogs(updatedLogs);
      } catch (err) {
        console.error('Chat/Voice error:', err);
        speechService.setVoiceState('ERROR');
      } finally {
        setIsSending(false);
      }
    },
    [isSending, currentGesture?.label, currentGesture?.confidence, appContext.mode, preferences.personality, macros, handleExecuteBrowserCommand]
  );

  handleSendMessageRef.current = handleSendMessage;

  useEffect(() => {
    speechService.registerCallbacks(
      (transcript, isFinal) => {
        if (isFinal && transcript.trim() && handleSendMessageRef.current) {
          handleSendMessageRef.current(transcript.trim(), true);
        }
      },
      (state) => {
        setVoiceState(state);
      }
    );
  }, []);

  // 6. Handle Macro Execution
  const handleTriggerMacro = useCallback(
    async (macroId: string) => {
      try {
        const result = await api.executeMacro(macroId);
        const updatedLogs = await api.fetchActivityLogs();
        setActivityLogs(updatedLogs);
        if (result.macroName && preferences.proactiveAssistance) {
          speechService.speak(`Executing macro: ${result.macroName}`);
        }
        return result;
      } catch (err) {
        console.error('Failed to trigger macro:', err);
      }
    },
    [preferences.proactiveAssistance]
  );

  // 7. Security Modal Handlers & Gesture Approvals
  const handleApproveConfirmation = useCallback(async (id: string) => {
    const current = pendingConfRef.current;
    if (!current) return;
    try {
      await api.sendBrowserCommand({
        actionType: current.actionType,
        target: current.target,
        confirmed: true,
      });

      if (current.target && (current.actionType === 'OPEN_URL' || current.actionType === 'open_url')) {
        const finalUrl = current.target.startsWith('http') ? current.target : `https://${current.target}`;
        executeBrowserNavigation(finalUrl);
      }

      setPendingConfirmation(null);
      const updatedLogs = await api.fetchActivityLogs();
      setActivityLogs(updatedLogs);
      speechService.speak('Action approved and executed.');
    } catch (e) {
      console.error('Approval failed:', e);
    }
  }, []);

  const handleRejectConfirmation = useCallback((id: string) => {
    setPendingConfirmation(null);
    speechService.speak('Action cancelled.');
  }, []);

  // 8. Gesture handling logic (Wave = Activate, Swipe Left = Back, Swipe Right = Forward, Thumbs Up = Confirm, Open Palm / Fist = Cancel)
  const lastGestureActionTimeRef = useRef<number>(0);

  const handleGlobalGestureDetected = useCallback(
    (result: GestureDetectionResult) => {
      setCurrentGesture((prev) => {
        if (prev && prev.gesture === result.gesture && prev.confidence === result.confidence) {
          return prev;
        }
        return result;
      });

      const now = Date.now();

      // If security confirmation modal is open, gestures can approve (👍) or reject (👎/✊/✋)
      if (pendingConfRef.current) {
        if (result.gesture === 'thumbs_up') {
          handleApproveConfirmation(pendingConfRef.current.id);
          return;
        } else if (result.gesture === 'thumbs_down' || result.gesture === 'open_palm' || result.gesture === 'fist') {
          handleRejectConfirmation(pendingConfRef.current.id);
          return;
        }
      }

      // Fist or Open Palm stops speech synthesis immediately or cancels active action
      if (result.gesture === 'fist' || result.gesture === 'open_palm') {
        speechService.stopSpeaking();
      }

      // Throttled gesture-triggered direct browser actions (cooldown 1500ms)
      if (now - lastGestureActionTimeRef.current > 1500) {
        if (result.gesture === 'swipe_left') {
          lastGestureActionTimeRef.current = now;
          handleExecuteBrowserCommand('GO_BACK', 'history');
        } else if (result.gesture === 'swipe_right') {
          lastGestureActionTimeRef.current = now;
          handleExecuteBrowserCommand('GO_FORWARD', 'history');
        } else if (result.gesture === 'wave') {
          lastGestureActionTimeRef.current = now;
          speechService.speak('VIVA activated. What would you like to navigate to?');
        }
      }
    },
    [handleApproveConfirmation, handleRejectConfirmation, handleExecuteBrowserCommand]
  );

  // 9. Macro & Gesture CRUD
  const handleAddGesture = useCallback(async (gesture: any) => {
    const created = await api.createGesture(gesture);
    setGestures((prev) => [...prev, created]);
    return created;
  }, []);

  const handleDeleteGesture = useCallback(async (id: string) => {
    await api.deleteGesture(id);
    setGestures((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const handleUpdateGesture = useCallback(async (id: string, updates: Partial<GestureDefinition>) => {
    const updated = await api.updateGesture(id, updates);
    setGestures((prev) => prev.map((g) => (g.id === id ? updated : g)));
  }, []);

  const handleSaveSamples = useCallback(async (id: string, samples: number[][]) => {
    await api.saveGestureSamples(id, samples);
  }, []);

  const handleCreateMacro = useCallback(async (macro: any) => {
    const created = await api.createMacro(macro);
    setMacros((prev) => [...prev, created]);
  }, []);

  const handleDeleteMacro = useCallback(async (id: string) => {
    await api.deleteMacro(id);
    setMacros((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const handleUpdateMacro = useCallback(async (id: string, updates: Partial<MacroDefinition>) => {
    const updated = await api.updateMacro(id, updates);
    setMacros((prev) => prev.map((m) => (m.id === id ? updated : m)));
  }, []);

  const handleSavePreferences = useCallback(async (prefs: Partial<UserPreferences>) => {
    const updated = await api.updatePreferences(prefs);
    setPreferences(updated);
  }, []);

  const handleClearMessages = useCallback(async () => {
    await api.clearMessages();
    setMessages([]);
  }, []);

  const handleVoiceToggle = useCallback(() => {
    speechService.toggleListening();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-sky-500 selection:text-white antialiased">
      {/* Top App Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        voiceState={voiceState}
        browserState={browserState}
        onVoiceToggle={handleVoiceToggle}
      />

      {/* Navigation Notification / Popup Blocker Fallback Banner */}
      {navigationNotice && (
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-2.5 shadow-md">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              {navigationNotice.blocked ? (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span className="text-slate-200">{navigationNotice.message}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={navigationNotice.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setNavigationNotice(null)}
                className="px-3 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded-lg font-semibold flex items-center gap-1.5 transition shadow"
              >
                <span>Open {navigationNotice.siteName}</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              <button
                onClick={() => setNavigationNotice(null)}
                className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-slate-200"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main App Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            currentGesture={currentGesture}
            voiceState={voiceState}
            browserState={browserState}
            onVoiceToggle={handleVoiceToggle}
            onSendChat={(text, isVoice) => handleSendMessage(text, isVoice)}
            onExecuteCommand={handleExecuteBrowserCommand}
            onTriggerMacro={handleTriggerMacro}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onGestureDetected={handleGlobalGestureDetected}
            appContext={appContext}
            setAppContext={setAppContext}
          />
        )}

        {activeTab === 'chat' && (
          <CompanionChatView
            messages={messages}
            voiceState={voiceState}
            onSendMessage={handleSendMessage}
            onVoiceToggle={handleVoiceToggle}
            onClearMessages={handleClearMessages}
            isSending={isSending}
          />
        )}

        {activeTab === 'gestures' && (
          <GestureStudioView
            gestures={gestures}
            onAddGesture={handleAddGesture}
            onDeleteGesture={handleDeleteGesture}
            onUpdateGesture={handleUpdateGesture}
            onSaveSamples={handleSaveSamples}
          />
        )}

        {activeTab === 'macros' && (
          <MacroStudioView
            macros={macros}
            gestures={gestures}
            onCreateMacro={handleCreateMacro}
            onDeleteMacro={handleDeleteMacro}
            onUpdateMacro={handleUpdateMacro}
            onExecuteMacro={handleTriggerMacro}
          />
        )}

        {activeTab === 'browser' && (
          <BrowserControlView
            browserState={browserState}
            onExecuteCommand={handleExecuteBrowserCommand}
          />
        )}

        {activeTab === 'activity' && <ActivityLogView logs={activityLogs} />}

        {activeTab === 'settings' && (
          <SettingsView
            preferences={preferences}
            onSavePreferences={handleSavePreferences}
          />
        )}
      </main>

      {/* Security Confirmation Dialog */}
      <ConfirmationModal
        confirmation={pendingConfirmation}
        onApprove={handleApproveConfirmation}
        onReject={handleRejectConfirmation}
      />
    </div>
  );
}
