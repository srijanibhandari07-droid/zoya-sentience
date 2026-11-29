import React from 'react';
import { ZoyaAudioState } from '../types/zoya';

interface StatusIndicatorProps {
  state: ZoyaAudioState;
  onInterrupt?: () => void;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ state, onInterrupt }) => {
  const getStatusDetails = () => {
    switch (state) {
      case 'CONNECTING':
        return {
          text: 'Connecting to Zoya...',
          color: 'bg-amber-400',
          textColor: 'text-amber-300',
          glow: 'shadow-amber-500/50',
          pulsing: true,
        };
      case 'LISTENING':
        return {
          text: 'Listening...',
          color: 'bg-emerald-400',
          textColor: 'text-emerald-300',
          glow: 'shadow-emerald-500/50',
          pulsing: true,
        };
      case 'THINKING':
        return {
          text: 'Thinking...',
          color: 'bg-sky-400',
          textColor: 'text-sky-300',
          glow: 'shadow-sky-500/50',
          pulsing: true,
        };
      case 'SPEAKING':
        return {
          text: 'Zoya is speaking (Speak to interrupt)',
          color: 'bg-purple-400',
          textColor: 'text-purple-300',
          glow: 'shadow-purple-500/50',
          pulsing: false,
        };
      case 'INTERRUPTED':
        return {
          text: 'Yielding...',
          color: 'bg-rose-400',
          textColor: 'text-rose-300',
          glow: 'shadow-rose-500/50',
          pulsing: false,
        };
      case 'ERROR':
        return {
          text: 'Connection hiccup',
          color: 'bg-red-500',
          textColor: 'text-red-300',
          glow: 'shadow-red-500/50',
          pulsing: false,
        };
      case 'DISCONNECTED':
      default:
        return {
          text: 'Tap microphone to speak',
          color: 'bg-slate-400',
          textColor: 'text-slate-400',
          glow: 'shadow-slate-500/30',
          pulsing: false,
        };
    }
  };

  const details = getStatusDetails();

  return (
    <div
      id="zoya-status-indicator"
      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/40 border border-white/10 backdrop-blur-md transition-all duration-300 select-none"
    >
      <span
        className={`w-2 h-2 rounded-full ${details.color} ${details.pulsing ? 'animate-ping' : ''} shadow-sm ${details.glow}`}
      />
      <span className={`text-xs tracking-wider uppercase font-medium font-mono ${details.textColor}`}>
        {details.text}
      </span>

      {state === 'SPEAKING' && (
        <button
          id="zoya-quick-interrupt-btn"
          onClick={onInterrupt}
          className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white/70 transition-colors uppercase cursor-pointer"
          title="Interrupt Zoya"
        >
          Interrupt
        </button>
      )}
    </div>
  );
};
