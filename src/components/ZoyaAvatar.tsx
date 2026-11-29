import React, { useEffect, useRef, useState } from 'react';
import { ZoyaAudioState, ZoyaEmotion } from '../types/zoya';

interface ZoyaAvatarProps {
  state: ZoyaAudioState;
  emotion: ZoyaEmotion;
  audioLevel: number;
}

export const ZoyaAvatar: React.FC<ZoyaAvatarProps> = ({ state, emotion, audioLevel }) => {
  const [isBlinking, setIsBlinking] = useState(false);
  const [headOffset, setHeadOffset] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Natural blinking system with occasional double blinks
  useEffect(() => {
    let blinkTimeout: number;

    const triggerBlink = () => {
      setIsBlinking(true);
      window.setTimeout(() => {
        setIsBlinking(false);

        // 20% chance of an expressive double-blink
        if (Math.random() < 0.2) {
          window.setTimeout(() => {
            setIsBlinking(true);
            window.setTimeout(() => setIsBlinking(false), 120);
          }, 160);
        }
      }, 140);

      const nextInterval = 3000 + Math.random() * 4000;
      blinkTimeout = window.setTimeout(triggerBlink, nextInterval);
    };

    blinkTimeout = window.setTimeout(triggerBlink, 3200);
    return () => window.clearTimeout(blinkTimeout);
  }, []);

  // Subtle head tracking towards user pointer / touch
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const { innerWidth, innerHeight } = window;
      const normalizedX = (e.clientX / innerWidth - 0.5) * 14; // max +/- 14px
      const normalizedY = (e.clientY / innerHeight - 0.5) * 8; // max +/- 8px
      setHeadOffset({ x: normalizedX, y: normalizedY });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, []);

  // Compute emotion & state styling modifiers
  const isSpeaking = state === 'SPEAKING';
  const isThinking = state === 'THINKING';
  const isListening = state === 'LISTENING';

  // Dynamic mouth aperture from audio frequency
  const mouthScaleY = isSpeaking ? 1 + Math.min(1.8, audioLevel * 2.2) : 1;
  const mouthOpacity = isSpeaking ? Math.min(1, 0.4 + audioLevel * 1.5) : 0;

  // Emotion rotation / tilt
  let emotionTilt = 0;
  if (emotion === 'confused') emotionTilt = -3.5;
  if (emotion === 'playful') emotionTilt = 2.5;
  if (emotion === 'curious') emotionTilt = 1.8;

  // Image assets
  const mainAvatarUrl = '/src/assets/images/zoya_avatar_main_1789838157506.jpg';
  const speakingAvatarUrl = '/src/assets/images/zoya_avatar_speaking_1789838178130.jpg';

  return (
    <div
      ref={containerRef}
      id="zoya-avatar-container"
      className="relative flex items-center justify-center select-none"
      style={{
        width: 'min(380px, 78vw)',
        height: 'min(380px, 78vw)',
      }}
    >
      {/* Outer Holographic & Volumetric Aura */}
      <div
        className="absolute inset-0 rounded-full transition-all duration-700 pointer-events-none"
        style={{
          background: isSpeaking
            ? `radial-gradient(circle, rgba(139, 92, 246, ${0.35 + audioLevel * 0.4}) 0%, rgba(59, 130, 246, 0.15) 50%, transparent 75%)`
            : isThinking
            ? 'radial-gradient(circle, rgba(99, 102, 241, 0.3) 0%, rgba(139, 92, 246, 0.1) 60%, transparent 75%)'
            : isListening
            ? 'radial-gradient(circle, rgba(168, 85, 247, 0.25) 0%, rgba(79, 70, 229, 0.08) 55%, transparent 70%)'
            : 'radial-gradient(circle, rgba(139, 92, 246, 0.15) 0%, transparent 65%)',
          filter: 'blur(20px)',
          transform: `scale(${1 + (isSpeaking ? audioLevel * 0.25 : 0)})`,
        }}
      />

      {/* Cybernetic Orbital Ring (subtle and futuristic) */}
      <div
        className={`absolute inset-[-12px] rounded-full border border-violet-500/20 transition-opacity duration-500 pointer-events-none ${
          isThinking ? 'animate-spin opacity-80' : isSpeaking ? 'opacity-50' : 'opacity-20'
        }`}
        style={{
          animationDuration: isThinking ? '6s' : '20s',
          borderTopColor: isSpeaking ? 'rgba(168, 85, 247, 0.7)' : 'rgba(129, 140, 248, 0.5)',
          borderRightColor: 'transparent',
        }}
      />

      {/* Main Character Frame with Natural Idle Breathing & Head Parallax */}
      <div
        id="zoya-avatar-frame"
        className="relative w-full h-full rounded-full overflow-hidden shadow-2xl transition-transform duration-300 ease-out border border-white/10"
        style={{
          transform: `translate3d(${headOffset.x}px, ${headOffset.y}px, 0) rotate(${emotionTilt}deg)`,
          boxShadow: isSpeaking
            ? '0 0 45px rgba(139, 92, 246, 0.45), inset 0 0 25px rgba(168, 85, 247, 0.2)'
            : '0 0 30px rgba(79, 70, 229, 0.25), inset 0 0 15px rgba(255, 255, 255, 0.05)',
        }}
      >
        {/* Base Character Image (Attentive / Listening / Neutral) */}
        <img
          src={mainAvatarUrl}
          alt="Zoya AI Character"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none transition-transform duration-1000 ease-in-out"
          style={{
            transform: isListening ? 'scale(1.02)' : 'scale(1.0)',
          }}
        />

        {/* Expressive / Speaking Layer (cross-fades seamlessly with voice audio) */}
        <img
          src={speakingAvatarUrl}
          alt="Zoya AI Expressive Character"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none transition-opacity duration-150"
          style={{
            opacity: isSpeaking ? Math.min(0.92, 0.35 + audioLevel * 1.2) : 0,
            transform: `scale(${1 + audioLevel * 0.03})`,
          }}
        />

        {/* Dynamic Lip Synchronization / Speaking Mouth Overlay */}
        <div
          className="absolute pointer-events-none transition-all duration-75"
          style={{
            bottom: '31%',
            left: '46.5%',
            width: '7%',
            height: '3.5%',
            borderRadius: '50%',
            backgroundColor: 'rgba(70, 25, 45, 0.55)',
            boxShadow: '0 0 6px rgba(180, 80, 120, 0.3)',
            transform: `scaleY(${mouthScaleY}) scaleX(${1 + audioLevel * 0.35})`,
            opacity: mouthOpacity,
            filter: 'blur(0.5px)',
          }}
        />

        {/* Eyelids / Natural Blinking Overlay */}
        <div
          className="absolute inset-x-0 pointer-events-none transition-all ease-in-out"
          style={{
            top: '36%',
            height: '14%',
            backgroundColor: '#1b172a',
            opacity: isBlinking ? 0.95 : 0,
            transitionDuration: isBlinking ? '80ms' : '140ms',
            filter: 'blur(1px)',
          }}
        />

        {/* Cinematic Rim Light & Shading Vignette */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 30%, transparent 60%, rgba(4, 4, 10, 0.45) 85%, rgba(2, 2, 6, 0.8) 100%)',
          }}
        />

        {/* Soft violet rim highlight */}
        <div
          className="absolute inset-0 pointer-events-none rounded-full"
          style={{
            boxShadow: 'inset 0 0 20px rgba(167, 139, 250, 0.25)',
          }}
        />
      </div>

      {/* Emotion indicator micro-badge */}
      {emotion !== 'neutral' && (
        <div
          id="zoya-emotion-badge"
          className="absolute -top-2 right-4 px-2.5 py-1 rounded-full text-[11px] font-medium tracking-wide uppercase bg-violet-950/70 text-violet-300 border border-violet-500/30 backdrop-blur-md shadow-lg transition-all duration-300 animate-in fade-in"
        >
          ✦ {emotion}
        </div>
      )}
    </div>
  );
};
