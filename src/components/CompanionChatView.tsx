import React, { useState, useRef, useEffect } from 'react';
import { ConversationMessage, VivaVoiceState } from '../types/index.js';
import { speechService } from '../voice/speechService.js';
import {
  Send,
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  Trash2,
  ExternalLink,
  ShieldCheck,
  CheckCircle,
  HelpCircle,
  Zap,
} from 'lucide-react';

interface CompanionChatViewProps {
  messages: ConversationMessage[];
  voiceState: VivaVoiceState;
  onSendMessage: (content: string, isVoice?: boolean) => void;
  onVoiceToggle: () => void;
  onClearMessages: () => void;
  isSending: boolean;
}

export const CompanionChatView: React.FC<CompanionChatViewProps> = ({
  messages,
  voiceState,
  onSendMessage,
  onVoiceToggle,
  onClearMessages,
  isSending,
}) => {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isSending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending) return;
    onSendMessage(inputText.trim(), false);
    setInputText('');
  };

  const handlePromptClick = (prompt: string) => {
    onSendMessage(prompt, false);
  };

  return (
    <div id="viva-companion-chat-view" className="h-[calc(100vh-140px)] flex flex-col bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl backdrop-blur-md">
      {/* Chat Top Header */}
      <div className="px-6 py-4 border-b border-slate-800/80 bg-slate-950/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 p-0.5 shadow-md flex items-center justify-center">
            <div className="w-full h-full rounded-2xl bg-slate-950 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-sky-400" />
            </div>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              VIVA Conversational Assistant
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sky-950 text-sky-300 border border-sky-800/60">
                Gemini 3.7 Flash
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Multimodal voice, vision context, and safe browser action execution
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onClearMessages}
            title="Clear conversation history"
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 transition text-xs flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-xl bg-sky-950 border border-sky-800 flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4 text-sky-400" />
                </div>
              )}

              <div
                className={`max-w-[80%] rounded-2xl p-4 text-xs leading-relaxed space-y-2 shadow-md ${
                  isUser
                    ? 'bg-sky-600 text-white rounded-tr-none'
                    : 'bg-slate-950/90 border border-slate-800 text-slate-200 rounded-tl-none'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>

                {/* Metadata Tags */}
                {msg.metadata && (
                  <div className="pt-2 border-t border-slate-800/60 flex flex-wrap items-center gap-2 text-[10px]">
                    {msg.metadata.gestureTrigger && (
                      <span className="px-2 py-0.5 rounded bg-sky-900/60 text-sky-200 font-mono border border-sky-700/50">
                        Gesture: {msg.metadata.gestureTrigger}
                      </span>
                    )}

                    {msg.metadata.detectedVoice && (
                      <span className="px-2 py-0.5 rounded bg-amber-900/60 text-amber-200 font-mono border border-amber-700/50">
                        Spoken Input
                      </span>
                    )}

                    {msg.metadata.browserAction && (
                      <div className="w-full mt-1.5 p-2.5 rounded-xl bg-slate-900 border border-sky-500/30 flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="font-mono text-slate-300">
                            Action: <strong>{msg.metadata.browserAction.type}</strong>
                          </span>
                        </div>
                        <span className="text-sky-400 font-mono truncate max-w-[140px]">
                          {msg.metadata.browserAction.target}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Read aloud action for assistant */}
                {!isUser && (
                  <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                    <span>{new Date(msg.createdAt).toLocaleTimeString()}</span>
                    <button
                      onClick={() => speechService.speak(msg.content)}
                      className="hover:text-sky-400 flex items-center gap-1 transition"
                      title="Listen with AI voice"
                    >
                      <Volume2 className="w-3 h-3" />
                      Listen
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-sky-950 border border-sky-800 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-sky-400 animate-spin" />
            </div>
            <div className="bg-slate-950/90 border border-slate-800 rounded-2xl rounded-tl-none p-4 text-xs text-slate-400 flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-bounce" />
              <div className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:0.2s]" />
              <div className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:0.4s]" />
              <span className="font-mono text-[11px]">VIVA is evaluating vision & voice intent...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Prompts */}
      <div className="px-6 py-2 bg-slate-950/40 border-t border-slate-800/60 flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span className="text-[10px] font-mono text-slate-500 shrink-0">Suggested:</span>
        <button
          onClick={() => handlePromptClick('Open LinkedIn')}
          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 whitespace-nowrap transition"
        >
          Open LinkedIn
        </button>
        <button
          onClick={() => handlePromptClick('What gestures are supported?')}
          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 whitespace-nowrap transition"
        >
          Supported Gestures
        </button>
        <button
          onClick={() => handlePromptClick('Run Morning Workspace Macro')}
          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 whitespace-nowrap transition"
        >
          Launch Workspace Macro
        </button>
        <button
          onClick={() => handlePromptClick('Explain how Look + Gesture mode works')}
          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 whitespace-nowrap transition"
        >
          Look + Gesture Info
        </button>
      </div>

      {/* Chat Input Bar */}
      <div className="p-4 bg-slate-950/90 border-t border-slate-800">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <button
            type="button"
            onClick={onVoiceToggle}
            className={`p-3 rounded-2xl border transition flex items-center justify-center shrink-0 ${
              voiceState === 'LISTENING'
                ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-sky-400'
            }`}
            title={voiceState === 'LISTENING' ? 'Mute Microphone' : 'Voice Input'}
          >
            {voiceState === 'LISTENING' ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type your message or use microphone..."
            className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500 font-sans"
          />

          <button
            type="submit"
            disabled={!inputText.trim() || isSending}
            className="p-3 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 disabled:hover:bg-sky-600 text-white rounded-2xl transition shrink-0 shadow-lg shadow-sky-600/30"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
