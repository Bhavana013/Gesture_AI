import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GestureDefinition, GestureDetectionResult } from '../types/index.js';
import { CameraView } from './CameraView.js';
import { visionEngine } from '../vision/gestureRecognizer.js';
import {
  Hand,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  Sparkles,
  Camera,
  Play,
  RotateCcw,
  Zap,
  Info,
  ShieldCheck,
  Target,
} from 'lucide-react';

interface GestureStudioViewProps {
  gestures: GestureDefinition[];
  onAddGesture: (gesture: any) => Promise<GestureDefinition>;
  onDeleteGesture: (id: string) => Promise<void>;
  onUpdateGesture: (id: string, updates: Partial<GestureDefinition>) => Promise<void>;
  onSaveSamples: (id: string, samples: number[][]) => Promise<void>;
}

export const GestureStudioView: React.FC<GestureStudioViewProps> = ({
  gestures,
  onAddGesture,
  onDeleteGesture,
  onUpdateGesture,
  onSaveSamples,
}) => {
  const [isTrainingOpen, setIsTrainingOpen] = useState(false);
  const [trainingStep, setTrainingStep] = useState<1 | 2 | 3 | 4>(1);
  const [gestureName, setGestureName] = useState('');
  const [actionType, setActionType] = useState('open_url');
  const [actionTarget, setActionTarget] = useState('https://linkedin.com');
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.75);

  // Training sample collector
  const [capturedSamples, setCapturedSamples] = useState<number[][]>([]);
  const [isCapturing, setIsCapturing] = useState(false);
  const isCapturingRef = useRef(false);
  isCapturingRef.current = isCapturing;

  const [currentLiveGesture, setCurrentLiveGesture] = useState<GestureDetectionResult | null>(null);

  // For testing live gestures
  const [testLog, setTestLog] = useState<string[]>([]);

  const handleStartCapture = () => {
    setCapturedSamples([]);
    setIsCapturing(true);
  };

  const handleCaptureSample = useCallback((result: GestureDetectionResult) => {
    if (!isCapturingRef.current || !result.landmarks || result.landmarks.length < 21) return;

    const featureVector = visionEngine.extractFeatureVector(result.landmarks);
    setCapturedSamples((prev) => {
      if (prev.length >= 5) {
        setIsCapturing(false);
        setTrainingStep(3);
        return prev;
      }
      return [...prev, featureVector];
    });
  }, []);

  const handleCompleteTraining = async () => {
    try {
      const newGesture = await onAddGesture({
        name: gestureName,
        type: 'custom',
        actionType,
        actionConfig: { target: actionTarget },
        confidenceThreshold,
        description: `Custom gesture taught by user for ${actionType}: ${actionTarget}`,
      });

      if (capturedSamples.length > 0) {
        await onSaveSamples(newGesture.id, capturedSamples);
      }

      setIsTrainingOpen(false);
      setTrainingStep(1);
      setGestureName('');
      setCapturedSamples([]);
    } catch (e) {
      console.error('Failed to save trained gesture:', e);
    }
  };

  const handleLiveTestGesture = useCallback((res: GestureDetectionResult) => {
    setCurrentLiveGesture((prev) => {
      if (prev && prev.gesture === res.gesture && prev.confidence === res.confidence) {
        return prev;
      }
      return res;
    });
    setTestLog((prev) => [
      `[${new Date().toLocaleTimeString()}] Detected: ${res.label} (${Math.round(res.confidence * 100)}%)`,
      ...prev.slice(0, 9),
    ]);
  }, []);

  return (
    <div id="viva-gesture-studio-view" className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl backdrop-blur-md">
        <div>
          <div className="flex items-center gap-2">
            <Hand className="w-6 h-6 text-sky-400" />
            <h2 className="text-xl font-bold text-slate-100 font-sans">Gesture Studio</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time hand pose classification, personal gesture training, and action mapping
          </p>
        </div>

        <button
          onClick={() => {
            setIsTrainingOpen(true);
            setTrainingStep(1);
          }}
          className="px-5 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white rounded-2xl text-xs font-bold shadow-lg shadow-sky-600/30 flex items-center gap-2 transition"
        >
          <Sparkles className="w-4 h-4" />
          Teach VIVA New Gesture
        </button>
      </div>

      {/* Main Grid: Gestures Catalog + Live Interactive Testing Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Gestures Library (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold font-mono text-slate-200 uppercase tracking-wider">
              Configured Gestures ({gestures.length})
            </h3>
            <span className="text-[11px] text-slate-400">12 Pre-calibrated + Custom</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[600px] overflow-y-auto pr-1">
            {gestures.map((g) => (
              <div
                key={g.id}
                className={`p-4 rounded-2xl border transition shadow-md flex flex-col justify-between ${
                  g.isCustom
                    ? 'bg-slate-900/90 border-sky-500/40 hover:border-sky-400'
                    : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-100">{g.name}</span>
                        {g.isCustom && (
                          <span className="px-1.5 py-0.2 text-[9px] font-mono bg-sky-950 text-sky-300 rounded border border-sky-800">
                            CUSTOM
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-sky-400 mt-0.5 block capitalize">
                        Type: {g.type.replace('_', ' ')}
                      </span>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={g.enabled}
                        onChange={(e) => onUpdateGesture(g.id, { enabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-7 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-sky-500" />
                    </label>
                  </div>

                  <p className="text-[11px] text-slate-400 mt-2 line-clamp-2">
                    {g.description || `Mapped to ${g.actionType}`}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[10px]">
                  <span className="text-slate-500 font-mono">
                    Threshold: {Math.round(g.confidenceThreshold * 100)}%
                  </span>

                  {g.isCustom && (
                    <button
                      onClick={() => onDeleteGesture(g.id)}
                      className="text-rose-400 hover:text-rose-300 p-1 transition"
                      title="Delete custom gesture"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Live Testing Sandbox (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold font-mono text-slate-200 uppercase tracking-wider">
              Live Recognition Sandbox
            </h3>
            <span className="text-[11px] text-emerald-400 font-mono">Active Feed</span>
          </div>

          <div className="h-64 rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
            <CameraView
              onGestureDetected={handleLiveTestGesture}
              sensitivity={0.8}
              showLandmarks={true}
            />
          </div>

          {/* Test Recognition Log */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
            <h4 className="text-xs font-bold text-slate-300 mb-2 font-mono uppercase">
              Live Detection Stream
            </h4>
            <div className="space-y-1.5 font-mono text-[11px] text-slate-400 max-h-36 overflow-y-auto">
              {testLog.length > 0 ? (
                testLog.map((log, idx) => (
                  <div key={idx} className="text-slate-300 truncate">
                    {log}
                  </div>
                ))
              ) : (
                <div className="text-slate-600 text-xs">
                  Perform any gesture in the camera above to test real-time detection.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* "Teach VIVA" Interactive Modal */}
      {isTrainingOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-6 relative overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-sky-400" />
                <h3 className="text-base font-bold text-slate-100">
                  Teach VIVA Personal Gesture
                </h3>
              </div>
              <span className="text-xs font-mono text-sky-400">Step {trainingStep} of 3</span>
            </div>

            {/* Step 1: Gesture Details & Action */}
            {trainingStep === 1 && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1.5">
                    Gesture Name
                  </label>
                  <input
                    type="text"
                    value={gestureName}
                    onChange={(e) => setGestureName(e.target.value)}
                    placeholder="e.g. My Secret Salute, Open LinkedIn Pose"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1.5">
                    Trigger Action
                  </label>
                  <select
                    value={actionType}
                    onChange={(e) => setActionType(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                  >
                    <option value="open_url">Open Website URL</option>
                    <option value="scroll_down">Scroll Down</option>
                    <option value="scroll_up">Scroll Up</option>
                    <option value="media_pause_toggle">Toggle Media Play/Pause</option>
                    <option value="say_text">VIVA Verbal Voice Briefing</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1.5">
                    Target / Payload
                  </label>
                  <input
                    type="text"
                    value={actionTarget}
                    onChange={(e) => setActionTarget(e.target.value)}
                    placeholder="https://linkedin.com or custom parameter"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <button
                    onClick={() => setIsTrainingOpen(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={!gestureName.trim()}
                    onClick={() => setTrainingStep(2)}
                    className="px-5 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow"
                  >
                    Next: Capture Pose Samples
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Live Landmark Sample Capture */}
            {trainingStep === 2 && (
              <div className="space-y-4">
                <p className="text-xs text-slate-300">
                  Hold your custom hand posture steadily in front of the camera. VIVA will capture
                  normalized geometric landmark vectors.
                </p>

                <div className="h-56 rounded-xl overflow-hidden border border-slate-800 bg-slate-950 relative">
                  <CameraView
                    onGestureDetected={handleCaptureSample}
                    sensitivity={0.8}
                    showLandmarks={true}
                  />

                  {isCapturing && (
                    <div className="absolute top-2 left-2 px-2.5 py-1 rounded bg-rose-600/90 text-white text-[10px] font-mono animate-pulse">
                      RECORDING SAMPLES ({capturedSamples.length}/5)
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div className="text-xs font-mono text-slate-400">
                    Samples: <strong className="text-sky-400">{capturedSamples.length} / 5</strong>
                  </div>

                  {!isCapturing ? (
                    <button
                      onClick={handleStartCapture}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Start Pose Capture
                    </button>
                  ) : (
                    <span className="text-xs text-amber-400 font-mono animate-pulse">
                      Hold pose still...
                    </span>
                  )}
                </div>

                <div className="flex justify-between pt-4 border-t border-slate-800">
                  <button
                    onClick={() => setTrainingStep(1)}
                    className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs"
                  >
                    Back
                  </button>
                  {capturedSamples.length >= 5 && (
                    <button
                      onClick={() => setTrainingStep(3)}
                      className="px-5 py-2 bg-sky-600 text-white rounded-xl text-xs font-bold shadow"
                    >
                      Next: Validate & Save
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Step 3: Validation & Confirmation */}
            {trainingStep === 3 && (
              <div className="space-y-4 text-center py-2">
                <div className="w-12 h-12 rounded-full bg-emerald-950 border border-emerald-700 text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-100">
                  Gesture Calibration Complete!
                </h4>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  VIVA has computed the landmark centroid and angular feature vectors for{' '}
                  <strong className="text-sky-300">{gestureName}</strong>.
                </p>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-left text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Action:</span>
                    <span className="font-mono text-sky-400">{actionType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Target:</span>
                    <span className="font-mono text-slate-200 truncate max-w-[200px]">
                      {actionTarget}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Captured Samples:</span>
                    <span className="font-mono text-emerald-400">
                      {capturedSamples.length} feature vectors
                    </span>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <button
                    onClick={() => setIsTrainingOpen(false)}
                    className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs"
                  >
                    Discard
                  </button>
                  <button
                    onClick={handleCompleteTraining}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30"
                  >
                    Save & Activate Gesture
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
