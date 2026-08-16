import React from 'react';
import { VivaVoiceState, BrowserControlState } from '../types/index.js';
import {
  Sparkles,
  LayoutDashboard,
  MessageSquare,
  Hand,
  Zap,
  Globe,
  Clock,
  Settings,
  Mic,
  MicOff,
  Radio,
  ExternalLink,
} from 'lucide-react';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  voiceState: VivaVoiceState;
  browserState: BrowserControlState;
  onVoiceToggle: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  voiceState,
  browserState,
  onVoiceToggle,
}) => {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'chat', label: 'Companion Chat', icon: MessageSquare },
    { id: 'gestures', label: 'Gesture Studio', icon: Hand },
    { id: 'macros', label: 'Macro Studio', icon: Zap },
    { id: 'browser', label: 'Browser Control', icon: Globe },
    { id: 'activity', label: 'Activity Logs', icon: Clock },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-slate-950/80 backdrop-blur-xl border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-3 cursor-pointer select-none group"
        >
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 p-0.5 shadow-lg shadow-sky-500/20 group-hover:scale-105 transition">
            <div className="w-full h-full rounded-2xl bg-slate-950 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-sky-400 animate-pulse" />
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-wider text-white font-mono">
                VIVA
              </span>
              <span className="px-1.5 py-0.2 rounded bg-sky-950 text-sky-300 text-[10px] font-mono border border-sky-800">
                v2.0
              </span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono tracking-tight hidden sm:block">
              Vision & Voice Intelligent Assistant
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1 bg-slate-900/90 p-1 rounded-2xl border border-slate-800/80 shadow-inner">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Status Badges & Quick Voice Button */}
        <div className="flex items-center gap-2.5">
          {/* Extension Status Badge */}
          <div
            className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono border ${
              browserState.extensionConnected
                ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
            title={browserState.extensionConnected ? 'Chrome Extension connected' : 'Chrome Extension in sandbox mode'}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                browserState.extensionConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
              }`}
            />
            <span>{browserState.extensionConnected ? 'Ext Linked' : 'Sandbox'}</span>
          </div>

          {/* Quick Voice Mic */}
          <button
            onClick={onVoiceToggle}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono flex items-center gap-1.5 transition shadow-md ${
              voiceState === 'LISTENING'
                ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                : 'bg-slate-900 hover:bg-slate-800 border border-slate-800 text-sky-400'
            }`}
            title="Toggle speech recognition"
          >
            {voiceState === 'LISTENING' ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">
              {voiceState === 'LISTENING' ? 'LISTENING' : 'VOICE'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile navigation tab bar */}
      <div className="md:hidden flex items-center gap-1 px-4 py-2 bg-slate-950 border-t border-slate-900 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 shrink-0 transition ${
                isActive ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
};
