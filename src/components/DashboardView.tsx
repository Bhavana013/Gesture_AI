import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  GestureDetectionResult,
  VivaVoiceState,
  ApplicationContext,
  LookGestureTarget,
  BrowserControlState,
} from '../types/index.js';
import { CompanionAvatar } from './CompanionAvatar.js';
import { CameraView } from './CameraView.js';
import { resolveLookAndGestureTarget } from '../vision/lookGesture.js';
import { speechService } from '../voice/speechService.js';
import {
  Mic,
  MicOff,
  Radio,
  Eye,
  Globe,
  Tv,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Zap,
  Play,
  Pause,
  ArrowUpRight,
  RefreshCw,
  Volume2,
} from 'lucide-react';

interface DashboardViewProps {
  currentGesture: GestureDetectionResult | null;
  voiceState: VivaVoiceState;
  browserState: BrowserControlState;
  onVoiceToggle: () => void;
  onSendChat: (text: string, isVoice?: boolean) => void;
  onExecuteCommand: (actionType: string, target: string) => void;
  onTriggerMacro: (macroId: string) => void;
  onNavigateTab: (tab: string) => void;
  onGestureDetected?: (result: GestureDetectionResult) => void;
  appContext: ApplicationContext;
  setAppContext: React.Dispatch<React.SetStateAction<ApplicationContext>>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  currentGesture,
  voiceState,
  browserState,
  onVoiceToggle,
  onSendChat,
  onExecuteCommand,
  onTriggerMacro,
  onNavigateTab,
  onGestureDetected,
  appContext,
  setAppContext,
}) => {
  const [pointCoords, setPointCoords] = useState<{ x: number; y: number } | undefined>(undefined);
  const [gazeVector, setGazeVector] = useState<{ pitch: number; yaw: number; roll: number } | undefined>(undefined);
  const [lookTarget, setLookTarget] = useState<LookGestureTarget | null>(null);
  const [mediaPlaying, setMediaPlaying] = useState(false);
  const [quickInput, setQuickInput] = useState('');

  const lastProcessedGestureTimestampRef = useRef<number>(0);
  const onExecuteCommandRef = useRef(onExecuteCommand);
  onExecuteCommandRef.current = onExecuteCommand;
  const onTriggerMacroRef = useRef(onTriggerMacro);
  onTriggerMacroRef.current = onTriggerMacro;

  // Evaluate Look + Gesture multimodal target in real time with value guards
  const handlePointCoordinates = useCallback((coords: { x: number; y: number } | undefined) => {
    setPointCoords((prev) => {
      if (!coords && !prev) return prev;
      if (coords && prev && Math.abs(coords.x - prev.x) < 0.01 && Math.abs(coords.y - prev.y) < 0.01) {
        return prev;
      }
      return coords;
    });
  }, []);

  const handleGazeVector = useCallback((gaze: { pitch: number; yaw: number; roll: number }) => {
    setGazeVector((prev) => {
      if (
        prev &&
        Math.abs(prev.pitch - gaze.pitch) < 0.02 &&
        Math.abs(prev.yaw - gaze.yaw) < 0.02 &&
        Math.abs(prev.roll - gaze.roll) < 0.02
      ) {
        return prev;
      }
      return gaze;
    });
  }, []);

  useEffect(() => {
    if (pointCoords || gazeVector) {
      const target = resolveLookAndGestureTarget(pointCoords, gazeVector);
      setLookTarget((prev) => {
        if (!target && !prev) return prev;
        if (target && prev && target.targetId === prev.targetId && target.confidence === prev.confidence) {
          return prev;
        }
        return target;
      });
    } else {
      setLookTarget((prev) => (prev === null ? prev : null));
    }
  }, [pointCoords, gazeVector]);

  // Context-aware gesture reaction guarded by unique gesture timestamp
  useEffect(() => {
    if (!currentGesture) return;

    const gestureTimestamp = currentGesture.timestamp || 0;
    if (gestureTimestamp && gestureTimestamp === lastProcessedGestureTimestampRef.current) {
      return;
    }
    if (gestureTimestamp) {
      lastProcessedGestureTimestampRef.current = gestureTimestamp;
    }

    const { gesture } = currentGesture;

    if (appContext.mode === 'video_player') {
      if (gesture === 'open_palm') {
        setMediaPlaying((prev) => !prev);
      }
    } else if (appContext.mode === 'webpage') {
      if (gesture === 'swipe_up') {
        onExecuteCommandRef.current('scroll_down', '400px');
      } else if (gesture === 'swipe_down') {
        onExecuteCommandRef.current('scroll_up', '400px');
      } else if (gesture === 'swipe_left') {
        onExecuteCommandRef.current('go_back', 'history');
      } else if (gesture === 'swipe_right') {
        onExecuteCommandRef.current('go_forward', 'history');
      }
    } else if (appContext.mode === 'dashboard') {
      if (gesture === 'victory') {
        onTriggerMacroRef.current('m-work-setup');
      } else if (gesture === 'wave') {
        speechService.speak('Hello! VIVA vision and voice systems are operational.');
      }
    }
  }, [currentGesture, appContext.mode]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    onSendChat(quickInput.trim());
    setQuickInput('');
  };

  return (
    <div id="viva-dashboard-view" className="space-y-6">
      {/* 1. Real-time Status Telemetry HUD Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Current Gesture */}
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-md flex flex-col justify-between">
          <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
            Current Gesture
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-sm font-bold font-mono text-sky-400 truncate">
              {currentGesture ? currentGesture.label : 'None'}
            </span>
          </div>
        </div>

        {/* Confidence */}
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-md flex flex-col justify-between">
          <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
            Confidence
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-sm font-bold font-mono text-emerald-400">
              {currentGesture ? `${Math.round(currentGesture.confidence * 100)}%` : '0%'}
            </span>
            <div className="w-12 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: currentGesture ? `${Math.round(currentGesture.confidence * 100)}%` : '0%' }}
              />
            </div>
          </div>
        </div>

        {/* Voice System */}
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-md flex flex-col justify-between">
          <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
            Voice System
          </span>
          <div className="mt-1 flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                voiceState === 'LISTENING'
                  ? 'bg-amber-400 animate-ping'
                  : voiceState === 'SPEAKING'
                  ? 'bg-emerald-400 animate-pulse'
                  : voiceState === 'ERROR'
                  ? 'bg-rose-500'
                  : 'bg-slate-500'
              }`}
            />
            <span className="text-sm font-bold font-mono text-slate-200">
              {voiceState}
            </span>
          </div>
        </div>

        {/* AI Agent Engine */}
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-md flex flex-col justify-between">
          <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
            AI Companion
          </span>
          <div className="mt-1 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span className="text-sm font-bold font-mono text-purple-300">
              {voiceState === 'THINKING' ? 'Thinking...' : 'Active'}
            </span>
          </div>
        </div>

        {/* Chrome Extension */}
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-md flex flex-col justify-between">
          <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
            Browser Bridge
          </span>
          <div className="mt-1 flex items-center gap-1.5">
            <Globe
              className={`w-3.5 h-3.5 ${
                browserState.extensionConnected ? 'text-emerald-400' : 'text-slate-500'
              }`}
            />
            <span className="text-sm font-bold font-mono text-slate-200">
              {browserState.extensionConnected ? 'Connected' : 'Sandbox'}
            </span>
          </div>
        </div>

        {/* Context Mode */}
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-md flex flex-col justify-between">
          <span className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
            Active Context
          </span>
          <div className="mt-1 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-sm font-bold font-mono text-sky-300 capitalize">
              {appContext.mode.replace('_', ' ')}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Main Control Grid: Holographic Companion + Vision Camera */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Central Holographic Core & Voice Control (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900/70 border border-slate-800/90 rounded-3xl p-6 shadow-xl backdrop-blur-md flex flex-col justify-between relative overflow-hidden">
          {/* Subtle grid background */}
          <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] opacity-40 pointer-events-none" />

          {/* Top Bar inside Companion Card */}
          <div className="flex items-center justify-between z-10">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-sky-950/60 border border-sky-800/60 text-xs font-mono text-sky-300 flex items-center gap-1.5">
                <Radio className="w-3 h-3 text-sky-400 animate-pulse" />
                VIVA MULTIMODAL CORE
              </span>
            </div>

            {/* Context Switcher Buttons */}
            <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setAppContext((prev) => ({ ...prev, mode: 'dashboard' }))}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                  appContext.mode === 'dashboard'
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setAppContext((prev) => ({ ...prev, mode: 'video_player' }))}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                  appContext.mode === 'video_player'
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Media Player
              </button>
              <button
                onClick={() => setAppContext((prev) => ({ ...prev, mode: 'webpage' }))}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                  appContext.mode === 'webpage'
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Web Page
              </button>
            </div>
          </div>

          {/* Central AI Avatar */}
          <div className="my-8 flex flex-col items-center justify-center z-10">
            <CompanionAvatar
              state={voiceState}
              gestureActive={!!currentGesture}
              gestureName={currentGesture?.label}
              isThinking={voiceState === 'THINKING'}
              size="lg"
              onClick={onVoiceToggle}
            />

            <div className="mt-5 text-center">
              <h3 className="text-lg font-bold text-slate-100 font-sans tracking-tight">
                {voiceState === 'LISTENING'
                  ? 'Listening for voice commands...'
                  : voiceState === 'SPEAKING'
                  ? 'VIVA is speaking...'
                  : voiceState === 'THINKING'
                  ? 'Processing visual and speech input...'
                  : currentGesture
                  ? `Recognized: ${currentGesture.label}`
                  : 'Say "Open LinkedIn" or perform a gesture'}
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                {appContext.mode === 'video_player'
                  ? 'Media Mode active: Open palm to pause/play, Swipe right for next.'
                  : appContext.mode === 'webpage'
                  ? 'Web Mode active: Swipe Up/Down to scroll, Point to focus.'
                  : 'Dashboard Mode: Victory sign launches your morning workspace macro.'}
              </p>
            </div>
          </div>

          {/* Quick Voice & Command Input */}
          <div className="z-10 mt-2">
            <form onSubmit={handleQuickSubmit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={onVoiceToggle}
                className={`p-3 rounded-2xl border transition shadow-lg flex items-center justify-center ${
                  voiceState === 'LISTENING'
                    ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                }`}
                title={voiceState === 'LISTENING' ? 'Mute microphone' : 'Activate natural voice listener'}
              >
                {voiceState === 'LISTENING' ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-sky-400" />}
              </button>

              <div className="flex-1 relative">
                <input
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  placeholder="Type or speak a command (e.g. 'Open LinkedIn', 'Trigger Macro')..."
                  className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl px-4 py-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500 font-sans"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-2xl text-xs font-semibold shadow-lg shadow-sky-600/30 transition flex items-center gap-1.5"
              >
                <span>Execute</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Live Camera Vision Feed & Look+Gesture HUD (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Real-time Vision Camera Card */}
          <div className="h-72 w-full">
            <CameraView
              onPointCoordinates={handlePointCoordinates}
              onGazeVector={handleGazeVector}
              onGestureDetected={onGestureDetected}
              sensitivity={0.8}
              showLandmarks={true}
            />
          </div>

          {/* Look + Gesture Multi-modal Resolver Card */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-md">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-rose-400" />
                <span className="text-xs font-bold text-slate-200">
                  Look + Gesture Fusion
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-400">
                EXPERIMENTAL
              </span>
            </div>

            {lookTarget ? (
              <div className="p-3 rounded-xl bg-slate-950 border border-rose-500/40 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Target Candidate:</span>
                  <span className="font-semibold text-rose-300 font-mono">
                    {lookTarget.name}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Action:</span>
                  <span className="text-sky-300">{lookTarget.suggestedAction}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Target Confidence:</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {Math.round(lookTarget.confidence * 100)}%
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-500">
                Point forward while looking toward an on-screen target to lock focus.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Quick Action Hub & Interactive Simulated Context Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Quick Browser Actions */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold font-mono uppercase text-slate-300 flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-400" />
                Browser Actions
              </h4>
              <button
                onClick={() => onNavigateTab('browser')}
                className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1"
              >
                Manage <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => onExecuteCommand('open_url', 'https://linkedin.com')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800/80 border border-slate-800 hover:border-sky-500/50 text-left text-xs font-medium text-slate-200 transition flex items-center justify-between group"
              >
                <span>Launch LinkedIn</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400 transition" />
              </button>

              <button
                onClick={() => onExecuteCommand('open_url', 'https://github.com')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800/80 border border-slate-800 hover:border-sky-500/50 text-left text-xs font-medium text-slate-200 transition flex items-center justify-between group"
              >
                <span>Open GitHub Dashboard</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400 transition" />
              </button>

              <button
                onClick={() => onExecuteCommand('scroll_down', '450px')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800/80 border border-slate-800 hover:border-sky-500/50 text-left text-xs font-medium text-slate-200 transition flex items-center justify-between group"
              >
                <span>Scroll Down (Swipe Up)</span>
                <span className="text-[10px] font-mono text-slate-500">SAFE</span>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
            <span>Active Tab:</span>
            <span className="font-mono text-slate-300 truncate max-w-[140px]">
              {browserState.activeTab?.title || 'Google AI Studio'}
            </span>
          </div>
        </div>

        {/* Gesture Macros */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold font-mono uppercase text-slate-300 flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" />
                Gesture Macros
              </h4>
              <button
                onClick={() => onNavigateTab('macros')}
                className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1"
              >
                Studio <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => onTriggerMacro('m-work-setup')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800/80 border border-amber-500/30 text-left text-xs font-medium text-slate-200 transition flex items-center justify-between group"
              >
                <div>
                  <div className="font-semibold text-amber-300">Morning Workspace</div>
                  <div className="text-[10px] text-slate-400">Trigger: Victory gesture</div>
                </div>
                <Play className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition" />
              </button>

              <button
                onClick={() => onTriggerMacro('m-research-flow')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-800/80 border border-slate-800 text-left text-xs font-medium text-slate-200 transition flex items-center justify-between group"
              >
                <div>
                  <div className="font-semibold text-slate-300">Research Navigator</div>
                  <div className="text-[10px] text-slate-400">Trigger: Point Forward</div>
                </div>
                <Play className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400 transition" />
              </button>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
            <span>Macro Engine:</span>
            <span className="font-mono text-emerald-400 font-semibold">Armed & Ready</span>
          </div>
        </div>

        {/* Simulated Media Player Context Widget */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold font-mono uppercase text-slate-300 flex items-center gap-2">
                <Tv className="w-4 h-4 text-purple-400" />
                Active Media Context
              </h4>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800">
                {mediaPlaying ? 'PLAYING' : 'PAUSED'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-300 font-medium truncate">
                  Multimodal AI Interaction Demo
                </span>
                <button
                  onClick={() => setMediaPlaying(!mediaPlaying)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                >
                  {mediaPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Progress bar */}
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r from-purple-500 to-sky-400 ${
                    mediaPlaying ? 'w-2/3 animate-pulse' : 'w-1/3'
                  }`}
                />
              </div>

              <div className="text-[10px] text-slate-500 flex justify-between">
                <span>02:14</span>
                <span>04:30</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/60 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Palm Gesture:</span>
            <span className="text-purple-300 font-mono">Toggle Play / Pause</span>
          </div>
        </div>
      </div>
    </div>
  );
};
