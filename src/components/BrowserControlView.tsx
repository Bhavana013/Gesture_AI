import React, { useState, useEffect } from 'react';
import { BrowserControlState, BrowserActionType, BrowserPermissionLevel } from '../types/index.js';
import { fetchExtensionFiles } from '../services/api.js';
import {
  Globe,
  Download,
  Terminal,
  ShieldCheck,
  ShieldAlert,
  Lock,
  ArrowUpRight,
  RefreshCw,
  ExternalLink,
  CheckCircle,
  Copy,
  Layers,
  ArrowLeft,
  ArrowRight,
  Search,
} from 'lucide-react';

interface BrowserControlViewProps {
  browserState: BrowserControlState;
  onExecuteCommand: (actionType: BrowserActionType, target: string) => void;
}

export const BrowserControlView: React.FC<BrowserControlViewProps> = ({
  browserState,
  onExecuteCommand,
}) => {
  const [urlInput, setUrlInput] = useState('https://linkedin.com');
  const [searchInput, setSearchInput] = useState('');
  const [extensionFiles, setExtensionFiles] = useState<{
    manifest: string;
    backgroundJs: string;
    contentJs: string;
    popupHtml: string;
  } | null>(null);
  const [activeFileTab, setActiveFileTab] = useState<'manifest' | 'background' | 'content' | 'popup'>('manifest');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchExtensionFiles().then((data) => setExtensionFiles(data));
  }, []);

  const handleCopyCode = () => {
    if (!extensionFiles) return;
    const content =
      activeFileTab === 'manifest'
        ? extensionFiles.manifest
        : activeFileTab === 'background'
        ? extensionFiles.backgroundJs
        : activeFileTab === 'content'
        ? extensionFiles.contentJs
        : extensionFiles.popupHtml;

    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadAll = () => {
    if (!extensionFiles) return;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            'manifest.json': JSON.parse(extensionFiles.manifest),
            'background.js': extensionFiles.backgroundJs,
            'content.js': extensionFiles.contentJs,
            'popup.html': extensionFiles.popupHtml,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'viva-chrome-extension-bundle.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="viva-browser-control-view" className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-6 h-6 text-sky-400" />
            <h2 className="text-xl font-bold text-slate-100 font-sans">Browser Control Center</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Safe, sandboxed browser control via WebSocket bridge to the official VIVA Chrome Extension
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`px-3 py-1.5 rounded-full border text-xs font-mono font-medium flex items-center gap-2 ${
              browserState.extensionConnected
                ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                : 'bg-amber-950/60 border-amber-800 text-amber-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                browserState.extensionConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            {browserState.extensionConnected ? 'Extension Linked (ws://localhost:3000)' : 'Sandbox Simulation Mode'}
          </div>

          <button
            onClick={handleDownloadAll}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-2xl text-xs font-bold shadow flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Download Extension Package
          </button>
        </div>
      </div>

      {/* Permission Tiers Explanation Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-900/40">
          <div className="flex items-center gap-2 mb-1 text-emerald-400 font-bold text-xs font-mono">
            <ShieldCheck className="w-4 h-4" />
            TIER 1: SAFE (Automated)
          </div>
          <p className="text-[11px] text-slate-400">
            Navigation, scrolling, opening allowed domains (LinkedIn, GitHub, etc.), switching tabs.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-900/40">
          <div className="flex items-center gap-2 mb-1 text-amber-400 font-bold text-xs font-mono">
            <ShieldAlert className="w-4 h-4" />
            TIER 2: CONFIRMATION REQUIRED
          </div>
          <p className="text-[11px] text-slate-400">
            Submitting forms, posting external messages, sending emails. Prompts with confirmation modal.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-900/40">
          <div className="flex items-center gap-2 mb-1 text-rose-400 font-bold text-xs font-mono">
            <Lock className="w-4 h-4" />
            TIER 3: RESTRICTED (Blocked)
          </div>
          <p className="text-[11px] text-slate-400">
            Payments, password changes, sensitive security settings. Strictly blocked from automation.
          </p>
        </div>
      </div>

      {/* Main Grid: Action Tester & Active Tab + Extension Code Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive Action Trigger Sandbox (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="p-6 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-xl space-y-5">
            <h3 className="text-sm font-bold font-mono text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Terminal className="w-4 h-4 text-sky-400" />
              Browser Action Sandbox
            </h3>

            {/* Active Tab Card */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">
                  Active Tab View
                </span>
                <span className="text-xs font-bold text-slate-200 truncate max-w-xs block mt-0.5">
                  {browserState.activeTab?.title || 'Google AI Studio — VIVA Assistant'}
                </span>
                <span className="text-[10px] font-mono text-sky-400 truncate max-w-xs block">
                  {browserState.activeTab?.url || 'https://ai.studio/build'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onExecuteCommand('go_back', 'history')}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 transition"
                  title="Go back (Swipe Left)"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onExecuteCommand('go_forward', 'history')}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 transition"
                  title="Go forward (Swipe Right)"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Open URL */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300">Open or Navigate URL</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://linkedin.com"
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500 font-mono"
                />
                <button
                  onClick={() => onExecuteCommand('open_url', urlInput)}
                  className="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5 transition shrink-0"
                >
                  <span>Open Tab</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Quick Actions Grid */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300">Quick Test Navigations (Real URLs)</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  onClick={() => onExecuteCommand('OPEN_URL', 'https://www.linkedin.com')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-sky-950/40 border border-slate-800 hover:border-sky-700 text-left text-xs text-slate-200 transition group"
                >
                  <div className="font-semibold text-slate-200 group-hover:text-sky-400">LinkedIn</div>
                  <div className="text-[10px] text-slate-500">"Open LinkedIn"</div>
                </button>
                <button
                  onClick={() => onExecuteCommand('OPEN_URL', 'https://www.youtube.com')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-700 text-left text-xs text-slate-200 transition group"
                >
                  <div className="font-semibold text-slate-200 group-hover:text-rose-400">YouTube</div>
                  <div className="text-[10px] text-slate-500">"Open YouTube"</div>
                </button>
                <button
                  onClick={() => onExecuteCommand('OPEN_URL', 'https://mail.google.com')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-amber-950/40 border border-slate-800 hover:border-amber-700 text-left text-xs text-slate-200 transition group"
                >
                  <div className="font-semibold text-slate-200 group-hover:text-amber-400">Gmail</div>
                  <div className="text-[10px] text-slate-500">"Open Gmail"</div>
                </button>
                <button
                  onClick={() => onExecuteCommand('OPEN_URL', 'https://github.com')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-indigo-950/40 border border-slate-800 hover:border-indigo-700 text-left text-xs text-slate-200 transition group"
                >
                  <div className="font-semibold text-slate-200 group-hover:text-indigo-400">GitHub</div>
                  <div className="text-[10px] text-slate-500">"Open GitHub"</div>
                </button>
              </div>
            </div>

            {/* Direct Actions */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300">History & Scroll Controls</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onExecuteCommand('SCROLL_DOWN', '450px')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-left text-xs text-slate-200 transition"
                >
                  <div className="font-semibold text-slate-200">Scroll Down</div>
                  <div className="text-[10px] text-slate-500">Swipe Up gesture</div>
                </button>
                <button
                  onClick={() => onExecuteCommand('SCROLL_UP', '450px')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-left text-xs text-slate-200 transition"
                >
                  <div className="font-semibold text-slate-200">Scroll Up</div>
                  <div className="text-[10px] text-slate-500">Swipe Down gesture</div>
                </button>
              </div>
            </div>

            {/* Find Text */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300">Find Text on Active Tab</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="e.g. VIVA, Gemini, Assistant"
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500 font-mono"
                />
                <button
                  onClick={() => onExecuteCommand('find_text', searchInput)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shrink-0"
                >
                  <Search className="w-3.5 h-3.5" />
                  Find
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Chrome Extension Files & Installation Guide (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="p-6 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-mono text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                Chrome Extension Source (Manifest V3)
              </h3>
              <button
                onClick={handleCopyCode}
                className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 font-mono"
              >
                <Copy className="w-3 h-3" />
                {copied ? 'Copied!' : 'Copy Code'}
              </button>
            </div>

            {/* File Switcher */}
            <div className="flex items-center gap-1 border-b border-slate-800 pb-2">
              <button
                onClick={() => setActiveFileTab('manifest')}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition ${
                  activeFileTab === 'manifest'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                manifest.json
              </button>
              <button
                onClick={() => setActiveFileTab('background')}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition ${
                  activeFileTab === 'background'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                background.js
              </button>
              <button
                onClick={() => setActiveFileTab('content')}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition ${
                  activeFileTab === 'content'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                content.js
              </button>
              <button
                onClick={() => setActiveFileTab('popup')}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition ${
                  activeFileTab === 'popup'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                popup.html
              </button>
            </div>

            {/* Code Box */}
            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 h-64 overflow-y-auto whitespace-pre leading-relaxed select-all">
              {extensionFiles
                ? activeFileTab === 'manifest'
                  ? extensionFiles.manifest
                  : activeFileTab === 'background'
                  ? extensionFiles.backgroundJs
                  : activeFileTab === 'content'
                  ? extensionFiles.contentJs
                  : extensionFiles.popupHtml
                : 'Loading extension bundle...'}
            </div>

            {/* Step-by-step load instructions */}
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <div className="font-semibold text-slate-200">How to load in Chrome:</div>
              <div>1. Click <strong>Download Extension Package</strong> above.</div>
              <div>2. Open <code>chrome://extensions</code> in your browser and enable <strong>Developer mode</strong>.</div>
              <div>3. Click <strong>Load unpacked</strong> and select your extension folder.</div>
              <div>4. VIVA will pair automatically via WebSocket at <code>ws://localhost:3000/browser-ws</code>.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
