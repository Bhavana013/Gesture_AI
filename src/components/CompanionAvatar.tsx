import React from 'react';
import { motion } from 'motion/react';
import { VivaVoiceState } from '../types/index.js';
import { Sparkles, Mic, Volume2, AlertCircle, CheckCircle2, Eye } from 'lucide-react';

interface CompanionAvatarProps {
  state: VivaVoiceState;
  gestureActive?: boolean;
  gestureName?: string;
  isThinking?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

export const CompanionAvatar: React.FC<CompanionAvatarProps> = ({
  state,
  gestureActive = false,
  gestureName,
  isThinking = false,
  size = 'md',
  onClick,
}) => {
  // Determine color theme based on actual application state
  let primaryColor = 'from-sky-500 to-indigo-600';
  let glowColor = 'rgba(56, 189, 248, 0.4)';
  let stateLabel = 'IDLE';
  let stateIcon = <Sparkles className="w-4 h-4 text-sky-400" />;

  if (state === 'ERROR') {
    primaryColor = 'from-rose-500 to-red-700';
    glowColor = 'rgba(244, 63, 94, 0.5)';
    stateLabel = 'ERROR';
    stateIcon = <AlertCircle className="w-4 h-4 text-rose-400" />;
  } else if (state === 'SPEAKING') {
    primaryColor = 'from-emerald-400 to-teal-600';
    glowColor = 'rgba(52, 211, 153, 0.5)';
    stateLabel = 'SPEAKING';
    stateIcon = <Volume2 className="w-4 h-4 text-emerald-400" />;
  } else if (state === 'LISTENING') {
    primaryColor = 'from-amber-400 to-orange-600';
    glowColor = 'rgba(251, 191, 36, 0.5)';
    stateLabel = 'LISTENING';
    stateIcon = <Mic className="w-4 h-4 text-amber-400 animate-pulse" />;
  } else if (state === 'THINKING' || isThinking) {
    primaryColor = 'from-purple-500 to-pink-600';
    glowColor = 'rgba(168, 85, 247, 0.5)';
    stateLabel = 'THINKING';
    stateIcon = <Sparkles className="w-4 h-4 text-purple-400 animate-spin" />;
  } else if (gestureActive) {
    primaryColor = 'from-cyan-400 to-blue-600';
    glowColor = 'rgba(34, 211, 238, 0.6)';
    stateLabel = gestureName ? gestureName.toUpperCase() : 'GESTURE DETECTED';
    stateIcon = <CheckCircle2 className="w-4 h-4 text-cyan-400" />;
  }

  const dimensions = {
    sm: 'w-20 h-20',
    md: 'w-36 h-36',
    lg: 'w-52 h-52',
  }[size];

  return (
    <div
      id="companion-avatar-container"
      onClick={onClick}
      className="relative flex flex-col items-center justify-center cursor-pointer select-none group"
    >
      {/* Outer Pulse Waves */}
      <motion.div
        animate={{
          scale: state === 'SPEAKING' ? [1, 1.25, 1] : state === 'LISTENING' ? [1, 1.15, 1] : [1, 1.05, 1],
          opacity: state === 'IDLE' ? [0.3, 0.5, 0.3] : [0.4, 0.8, 0.4],
        }}
        transition={{
          repeat: Infinity,
          duration: state === 'SPEAKING' ? 1.2 : state === 'LISTENING' ? 1.5 : 3,
          ease: 'easeInOut',
        }}
        className={`absolute rounded-full pointer-events-none ${
          size === 'lg' ? 'w-64 h-64' : size === 'md' ? 'w-48 h-48' : 'w-28 h-28'
        }`}
        style={{
          background: `radial-gradient(circle, ${glowColor} 0%, transparent 70%)`,
        }}
      />

      {/* Orbital Ring 1 */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 12, ease: 'linear' }}
        className={`absolute rounded-full border border-sky-500/20 pointer-events-none ${
          size === 'lg' ? 'w-56 h-56' : size === 'md' ? 'w-40 h-40' : 'w-24 h-24'
        }`}
        style={{
          borderTopColor: 'rgba(56, 189, 248, 0.8)',
          borderRightColor: 'transparent',
        }}
      />

      {/* Orbital Ring 2 */}
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ repeat: Infinity, duration: 8, ease: 'linear' }}
        className={`absolute rounded-full border border-indigo-500/20 pointer-events-none ${
          size === 'lg' ? 'w-48 h-48' : size === 'md' ? 'w-32 h-32' : 'w-20 h-20'
        }`}
        style={{
          borderBottomColor: 'rgba(99, 102, 241, 0.8)',
          borderLeftColor: 'transparent',
        }}
      />

      {/* Core Sphere */}
      <motion.div
        animate={{
          scale: state === 'SPEAKING' ? [0.95, 1.05, 0.95] : [1, 1.02, 1],
          boxShadow: `0 0 35px ${glowColor}`,
        }}
        transition={{
          repeat: Infinity,
          duration: state === 'SPEAKING' ? 0.6 : 2.5,
          ease: 'easeInOut',
        }}
        className={`${dimensions} rounded-full bg-gradient-to-tr ${primaryColor} p-1 shadow-2xl relative flex items-center justify-center transition-all duration-500`}
      >
        {/* Inner Glass Sphere */}
        <div className="w-full h-full rounded-full bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center relative overflow-hidden border border-white/10">
          {/* Internal Shimmer / Iris */}
          <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />

          {/* Soundwave bars when speaking or listening */}
          {(state === 'SPEAKING' || state === 'LISTENING') ? (
            <div className="flex items-center gap-1">
              {[0.4, 0.8, 1, 0.7, 0.3].map((heightMult, i) => (
                <motion.div
                  key={i}
                  animate={{
                    scaleY: state === 'SPEAKING' ? [0.3, heightMult * 1.5, 0.3] : [0.5, 1, 0.5],
                  }}
                  transition={{
                    repeat: Infinity,
                    duration: 0.5 + i * 0.1,
                    ease: 'easeInOut',
                  }}
                  className="w-1 bg-white/90 rounded-full h-8"
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <span className="text-xl font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-sky-200 to-white font-mono">
                VIVA
              </span>
              <span className="text-[10px] text-sky-400/80 uppercase tracking-wider mt-0.5">
                Core AI
              </span>
            </div>
          )}
        </div>
      </motion.div>

      {/* Real-time Status Badge */}
      <div className="mt-3 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-700/60 backdrop-blur-md flex items-center gap-1.5 shadow-lg">
        {stateIcon}
        <span className="text-xs font-mono font-medium tracking-wide text-slate-200">
          {stateLabel}
        </span>
      </div>
    </div>
  );
};
