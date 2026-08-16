import React, { useState } from 'react';
import { MacroDefinition, GestureDefinition, MacroAction, BrowserPermissionLevel } from '../types/index.js';
import {
  Zap,
  Plus,
  Trash2,
  Play,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldAlert,
  ShieldCheck,
  Globe,
  Volume2,
} from 'lucide-react';

interface MacroStudioViewProps {
  macros: MacroDefinition[];
  gestures: GestureDefinition[];
  onCreateMacro: (macro: any) => Promise<void>;
  onDeleteMacro: (id: string) => Promise<void>;
  onUpdateMacro: (id: string, updates: Partial<MacroDefinition>) => Promise<void>;
  onExecuteMacro: (id: string) => Promise<any>;
}

export const MacroStudioView: React.FC<MacroStudioViewProps> = ({
  macros,
  gestures,
  onCreateMacro,
  onDeleteMacro,
  onUpdateMacro,
  onExecuteMacro,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [triggerGestureId, setTriggerGestureId] = useState(gestures[0]?.id || 'g-victory');
  const [permissionLevel, setPermissionLevel] = useState<BrowserPermissionLevel>('SAFE');
  const [actions, setActions] = useState<Array<{ type: string; target: string; text?: string }>>([
    { type: 'open_url', target: 'https://linkedin.com' },
    { type: 'say_text', target: '', text: 'Workspace prepared.' },
  ]);
  const [runningMacroId, setRunningMacroId] = useState<string | null>(null);

  const handleAddActionRow = () => {
    setActions((prev) => [...prev, { type: 'open_url', target: 'https://github.com' }]);
  };

  const handleRemoveActionRow = (index: number) => {
    setActions((prev) => prev.filter((_, i) => i !== index));
  };

  const handleActionChange = (index: number, field: string, val: string) => {
    setActions((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  const handleSaveMacro = async () => {
    if (!name.trim()) return;

    const trigger = gestures.find((g) => g.id === triggerGestureId);

    const macroActions: MacroAction[] = actions.map((act, idx) => ({
      id: `act-${idx}`,
      order: idx + 1,
      type: act.type as any,
      payload: act.type === 'say_text' ? { text: act.text || 'Action complete' } : { url: act.target, target: act.target },
      description:
        act.type === 'say_text'
          ? `VIVA says: "${act.text}"`
          : `Execute ${act.type} on ${act.target}`,
    }));

    await onCreateMacro({
      name,
      triggerGestureId,
      triggerGestureName: trigger?.name || 'Victory / Peace',
      permissionLevel,
      enabled: true,
      actions: macroActions,
    });

    setIsModalOpen(false);
    setName('');
  };

  const handleRun = async (id: string) => {
    setRunningMacroId(id);
    try {
      await onExecuteMacro(id);
    } finally {
      setTimeout(() => setRunningMacroId(null), 1200);
    }
  };

  return (
    <div id="viva-macro-studio-view" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <Zap className="w-6 h-6 text-amber-400" />
            <h2 className="text-xl font-bold text-slate-100 font-sans">Macro Studio</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Build multi-step automated browser and assistant workflows triggered by hand gestures
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white rounded-2xl text-xs font-bold shadow-lg shadow-amber-600/30 flex items-center gap-2 transition"
        >
          <Plus className="w-4 h-4" />
          Create New Macro
        </button>
      </div>

      {/* Macros List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {macros.map((m) => (
          <div
            key={m.id}
            className="p-5 rounded-3xl bg-slate-900/70 border border-slate-800/90 shadow-xl flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    {m.name}
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                        m.permissionLevel === 'SAFE'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : 'bg-amber-950 text-amber-300 border border-amber-800'
                      }`}
                    >
                      {m.permissionLevel}
                    </span>
                  </h3>
                  <div className="text-xs text-amber-400 font-mono mt-1">
                    Trigger: {m.triggerGestureName || 'Gesture'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleRun(m.id)}
                    disabled={runningMacroId === m.id}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <Play className={`w-3.5 h-3.5 ${runningMacroId === m.id ? 'animate-spin' : ''}`} />
                    {runningMacroId === m.id ? 'Running...' : 'Run'}
                  </button>

                  <button
                    onClick={() => onDeleteMacro(m.id)}
                    className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-500 hover:text-rose-400 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Action Steps Chain */}
              <div className="my-4 space-y-2">
                <div className="text-[11px] font-mono text-slate-400">Sequential Actions ({m.actions.length}):</div>
                {m.actions.map((act, i) => (
                  <div
                    key={act.id || i}
                    className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800/80 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-slate-800 text-[10px] font-mono text-slate-300 flex items-center justify-center">
                        {act.order || i + 1}
                      </span>
                      <span className="text-slate-200">{act.description}</span>
                    </div>
                    {act.type === 'say_text' ? (
                      <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                    ) : (
                      <Globe className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
              <span>Status: {m.enabled ? 'Active' : 'Disabled'}</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={m.enabled}
                  onChange={(e) => onUpdateMacro(m.id, { enabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-7 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500" />
              </label>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-400" />
              Create Gesture Macro Workflow
            </h3>

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Macro Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Daily Standup Launcher"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">Trigger Gesture</label>
                <select
                  value={triggerGestureId}
                  onChange={(e) => setTriggerGestureId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                >
                  {gestures.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">Permission Level</label>
                <select
                  value={permissionLevel}
                  onChange={(e) => setPermissionLevel(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                >
                  <option value="SAFE">SAFE (Auto-executes)</option>
                  <option value="CONFIRMATION_REQUIRED">CONFIRMATION_REQUIRED</option>
                </select>
              </div>
            </div>

            {/* Actions List */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-slate-300">Action Steps</label>
                <button
                  onClick={handleAddActionRow}
                  className="text-[11px] text-amber-400 hover:text-amber-300 font-medium flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add Step
                </button>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {actions.map((act, idx) => (
                  <div key={idx} className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-2">
                    <span className="text-[10px] font-mono text-slate-500 w-4">{idx + 1}.</span>
                    <select
                      value={act.type}
                      onChange={(e) => handleActionChange(idx, 'type', e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200"
                    >
                      <option value="open_url">Open URL</option>
                      <option value="scroll_down">Scroll Down</option>
                      <option value="say_text">Say Speech</option>
                    </select>

                    <input
                      type="text"
                      value={act.type === 'say_text' ? act.text : act.target}
                      onChange={(e) =>
                        handleActionChange(idx, act.type === 'say_text' ? 'text' : 'target', e.target.value)
                      }
                      placeholder={act.type === 'say_text' ? 'Text to speak...' : 'https://...'}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none"
                    />

                    {actions.length > 1 && (
                      <button
                        onClick={() => handleRemoveActionRow(idx)}
                        className="text-rose-400 hover:text-rose-300 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs"
              >
                Cancel
              </button>
              <button
                disabled={!name.trim()}
                onClick={handleSaveMacro}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow"
              >
                Save Macro
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
