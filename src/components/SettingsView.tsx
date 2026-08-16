import React, { useState } from 'react';
import { UserPreferences } from '../types/index.js';
import { speechService } from '../voice/speechService.js';
import {
  Settings,
  Volume2,
  Sliders,
  Shield,
  Eye,
  Sparkles,
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  Radio,
  Cpu,
} from 'lucide-react';

interface SettingsViewProps {
  preferences: UserPreferences;
  onSavePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  preferences,
  onSavePreferences,
}) => {
  const [formPrefs, setFormPrefs] = useState<UserPreferences>(preferences);
  const [newDomain, setNewDomain] = useState('');
  const [isSaved, setIsSaved] = useState(false);

  const handleToggle = (key: keyof UserPreferences) => {
    setFormPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleAddDomain = () => {
    if (!newDomain.trim()) return;
    const clean = newDomain.trim().toLowerCase().replace(/^https?:\/\//, '');
    if (!formPrefs.allowedDomains.includes(clean)) {
      setFormPrefs((prev) => ({
        ...prev,
        allowedDomains: [...prev.allowedDomains, clean],
      }));
      setNewDomain('');
    }
  };

  const handleRemoveDomain = (domain: string) => {
    setFormPrefs((prev) => ({
      ...prev,
      allowedDomains: prev.allowedDomains.filter((d) => d !== domain),
    }));
  };

  const handleSave = async () => {
    await onSavePreferences(formPrefs);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  const handleTestVoice = (voiceName: string) => {
    speechService.speak(
      `Hello! I am VIVA, your vision and voice assistant configured in ${formPrefs.personality} mode.`
    );
  };

  return (
    <div id="viva-settings-view" className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="w-6 h-6 text-sky-400" />
            <h2 className="text-xl font-bold text-slate-100 font-sans">Settings & AI Configuration</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Customize AI speech, gesture sensitivity, allowed browser domains, and multimodal behaviors
          </p>
        </div>

        <button
          onClick={handleSave}
          className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-2xl text-xs font-bold shadow-lg shadow-sky-600/30 flex items-center gap-2 transition"
        >
          {isSaved ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <Save className="w-4 h-4" />}
          {isSaved ? 'Saved Successfully!' : 'Save Preferences'}
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Voice & Personality */}
        <div className="p-6 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-xl space-y-4">
          <h3 className="text-sm font-bold font-mono text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-sky-400" />
            Voice & Personality
          </h3>

          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">AI Voice Model</label>
            <div className="flex items-center gap-2">
              <select
                value={formPrefs.voiceName}
                onChange={(e) => setFormPrefs((prev) => ({ ...prev, voiceName: e.target.value }))}
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
              >
                <option value="Aoede">Aoede (Breezy & Natural)</option>
                <option value="Kore">Kore (Warm & Professional)</option>
                <option value="Fenrir">Fenrir (Deep & Authoritative)</option>
                <option value="Puck">Puck (Energetic & Expressive)</option>
                <option value="Zephyr">Zephyr (Balanced & Crisp)</option>
                <option value="Charon">Charon (Calm & Deliberate)</option>
              </select>

              <button
                onClick={() => handleTestVoice(formPrefs.voiceName)}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs flex items-center gap-1 font-semibold"
                title="Test current voice"
              >
                <Volume2 className="w-3.5 h-3.5" /> Test
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">Personality Tone</label>
            <select
              value={formPrefs.personality}
              onChange={(e) => setFormPrefs((prev) => ({ ...prev, personality: e.target.value as any }))}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
            >
              <option value="professional">Professional (Accurate, concise, executive)</option>
              <option value="casual">Casual (Friendly, conversational, companion)</option>
              <option value="concise">Concise (Minimal words, high speed)</option>
              <option value="coding_specialist">Coding Specialist (Technical, markdown code focused)</option>
            </select>
          </div>

          <div className="pt-2 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-200">Proactive Voice Assistance</div>
              <div className="text-[11px] text-slate-500">Provide audio feedback on successful gesture triggers</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formPrefs.proactiveAssistance}
                onChange={() => handleToggle('proactiveAssistance')}
                className="sr-only peer"
              />
              <div className="w-8 h-4.5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-sky-500" />
            </label>
          </div>
        </div>

        {/* Vision & Multimodal Gesture Settings */}
        <div className="p-6 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-xl space-y-4">
          <h3 className="text-sm font-bold font-mono text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            Vision & Gesture Engine
          </h3>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-300">
                Gesture Detection Sensitivity: <span className="text-sky-400 font-mono">{formPrefs.gestureSensitivity}</span>
              </label>
            </div>
            <input
              type="range"
              min="0.4"
              max="0.95"
              step="0.05"
              value={formPrefs.gestureSensitivity}
              onChange={(e) =>
                setFormPrefs((prev) => ({ ...prev, gestureSensitivity: parseFloat(e.target.value) }))
              }
              className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1">
              <span>More Lenient (0.4)</span>
              <span>Strict Precision (0.95)</span>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-200">Look + Gesture Raycasting Mode</div>
              <div className="text-[11px] text-slate-500">Fuse face gaze vector and index finger vector for candidate focus</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formPrefs.lookAndGestureEnabled}
                onChange={() => handleToggle('lookAndGestureEnabled')}
                className="sr-only peer"
              />
              <div className="w-8 h-4.5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-500" />
            </label>
          </div>

          <div className="pt-2 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-200">Display Landmark Skeleton</div>
              <div className="text-[11px] text-slate-500">Show colored bones and 21 joint points on live video overlay</div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formPrefs.showLandmarks}
                onChange={() => handleToggle('showLandmarks')}
                className="sr-only peer"
              />
              <div className="w-8 h-4.5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-sky-500" />
            </label>
          </div>
        </div>

        {/* Security & Allowed Domain Manager */}
        <div className="md:col-span-2 p-6 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-xl space-y-4">
          <h3 className="text-sm font-bold font-mono text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Shield className="w-4 h-4 text-purple-400" />
            Browser Security & Allowed Domains
          </h3>

          <p className="text-xs text-slate-400">
            VIVA can automatically open tabs and execute navigation actions on approved domains. Other
            destinations require explicit user confirmation.
          </p>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="e.g. google.com, youtube.com, notion.so"
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-purple-500 font-mono"
            />
            <button
              onClick={handleAddDomain}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Domain
            </button>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {formPrefs.allowedDomains.map((dom) => (
              <span
                key={dom}
                className="px-3 py-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300 flex items-center gap-2"
              >
                <span>{dom}</span>
                <button
                  onClick={() => handleRemoveDomain(dom)}
                  className="text-slate-500 hover:text-rose-400 transition"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
