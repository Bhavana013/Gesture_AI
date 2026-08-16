import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PendingActionConfirmation } from '../types/index.js';
import { ShieldAlert, Check, X, ThumbsUp, ThumbsDown, Lock } from 'lucide-react';

interface ConfirmationModalProps {
  confirmation: PendingActionConfirmation | null;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  confirmation,
  onApprove,
  onReject,
}) => {
  if (!confirmation) return null;

  const isRestricted = confirmation.permissionLevel === 'RESTRICTED';

  return (
    <AnimatePresence>
      <div
        id="viva-confirmation-backdrop"
        className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="relative w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl p-6 shadow-2xl overflow-hidden"
        >
          {/* Top accent bar */}
          <div
            className={`absolute top-0 left-0 right-0 h-1.5 ${
              isRestricted ? 'bg-rose-500' : 'bg-amber-500'
            }`}
          />

          <div className="flex items-start gap-4">
            <div
              className={`p-3 rounded-xl border ${
                isRestricted
                  ? 'bg-rose-950/50 border-rose-800 text-rose-400'
                  : 'bg-amber-950/50 border-amber-800 text-amber-400'
              }`}
            >
              {isRestricted ? <Lock className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
            </div>

            <div className="flex-1">
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider mb-1.5 ${
                  isRestricted
                    ? 'bg-rose-900/60 text-rose-200 border border-rose-700/50'
                    : 'bg-amber-900/60 text-amber-200 border border-amber-700/50'
                }`}
              >
                {confirmation.permissionLevel} PERMISSION LEVEL
              </span>
              <h3 className="text-base font-bold text-slate-100">
                Confirm Browser Action
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {confirmation.details ||
                  `VIVA is requesting permission to execute ${confirmation.actionType.replace('_', ' ')}.`}
              </p>
            </div>
          </div>

          {/* Action Details Card */}
          <div className="my-5 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Action:</span>
              <span className="font-mono font-medium text-sky-400">
                {confirmation.actionType.replace('_', ' ').toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Target:</span>
              <span className="font-mono text-slate-200 truncate max-w-[200px]" title={confirmation.target}>
                {confirmation.target || 'Current Webpage'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Time Requested:</span>
              <span className="text-slate-400 font-mono">
                {new Date(confirmation.requestedAt).toLocaleTimeString()}
              </span>
            </div>
          </div>

          {/* Gesture Tip */}
          <div className="mb-6 p-2.5 rounded-lg bg-sky-950/30 border border-sky-800/40 flex items-center justify-between text-[11px] text-sky-300">
            <div className="flex items-center gap-1.5">
              <ThumbsUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>Perform <strong>Thumbs Up</strong> to Approve</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ThumbsDown className="w-3.5 h-3.5 text-rose-400" />
              <span><strong>Thumbs Down</strong> to Reject</span>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => onReject(confirmation.id)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <X className="w-4 h-4 text-rose-400" />
              Cancel & Reject
            </button>

            {!isRestricted && (
              <button
                onClick={() => onApprove(confirmation.id)}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-sky-600/25 transition"
              >
                <Check className="w-4 h-4" />
                Approve & Execute
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
