import React from 'react';
import { Mic, MicOff, Square } from 'lucide-react';
import { ZoyaAudioState } from '../types/zoya';

interface MicButtonProps {
  state: ZoyaAudioState;
  audioLevel: number;
  onToggle: () => void;
  onInterrupt: () => void;
}

export const MicButton: React.FC<MicButtonProps> = ({
  state,
  audioLevel,
  onToggle,
  onInterrupt,
}) => {
  const isConnected = state !== 'DISCONNECTED';
  const isSpeaking = state === 'SPEAKING';
  const isListening = state === 'LISTENING';
  const isConnecting = state === 'CONNECTING';

  const handleClick = () => {
    if (isSpeaking) {
      // Tap to interrupt while Zoya is speaking
      onInterrupt();
    } else {
      // Tap to connect or disconnect
      onToggle();
    }
  };

  return (
    <div id="zoya-mic-wrapper" className="relative flex items-center justify-center select-none">
      {/* Outer Pulse Rings based on user/Zoya audio level */}
      {isConnected && (
        <>
          <div
            className="absolute rounded-full pointer-events-none transition-all duration-75"
            style={{
              width: `${76 + audioLevel * 50}px`,
              height: `${76 + audioLevel * 50}px`,
              border: '1.5px solid rgba(139, 92, 246, 0.4)',
              opacity: isListening || isSpeaking ? 0.8 : 0.2,
              filter: 'blur(1px)',
            }}
          />
          <div
            className="absolute rounded-full pointer-events-none transition-all duration-150"
            style={{
              width: `${90 + audioLevel * 80}px`,
              height: `${90 + audioLevel * 80}px`,
              border: '1px solid rgba(59, 130, 246, 0.25)',
              opacity: isListening || isSpeaking ? 0.6 : 0.1,
            }}
          />
        </>
      )}

      {/* Main Interactive Button */}
      <button
        id="zoya-main-mic-button"
        type="button"
        onClick={handleClick}
        aria-label={
          isSpeaking
            ? 'Interrupt Zoya'
            : isConnected
            ? 'Mute or disconnect session'
            : 'Start talking to Zoya'
        }
        className={`relative z-10 flex items-center justify-center w-18 h-18 rounded-full cursor-pointer transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 active:scale-95 ${
          !isConnected
            ? 'bg-gradient-to-b from-violet-600 to-indigo-800 text-white shadow-lg shadow-violet-700/40 hover:brightness-110 hover:shadow-violet-600/60'
            : isSpeaking
            ? 'bg-gradient-to-b from-purple-600 to-indigo-900 text-white shadow-lg shadow-purple-600/50 hover:bg-purple-500'
            : isListening
            ? 'bg-gradient-to-b from-emerald-500 to-teal-800 text-white shadow-lg shadow-emerald-500/40'
            : 'bg-zinc-800 text-zinc-300 border border-zinc-700'
        }`}
      >
        {isConnecting ? (
          <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        ) : isSpeaking ? (
          <div className="flex flex-col items-center justify-center">
            <Square className="w-5 h-5 fill-current text-white/90" />
            <span className="text-[9px] uppercase font-mono tracking-tighter mt-0.5 opacity-80">Stop</span>
          </div>
        ) : isConnected ? (
          <Mic className="w-7 h-7 animate-pulse text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]" />
        ) : (
          <Mic className="w-7 h-7 text-white/95" />
        )}
      </button>
    </div>
  );
};
