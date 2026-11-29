import React, { useEffect, useRef } from 'react';
import { ZoyaAudioState } from '../types/zoya';

interface WaveformProps {
  state: ZoyaAudioState;
  audioLevel: number;
}

export const Waveform: React.FC<WaveformProps> = ({ state, audioLevel }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let width = (canvas.width = canvas.offsetWidth * window.devicePixelRatio || 300);
    let height = (canvas.height = canvas.offsetHeight * window.devicePixelRatio || 50);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth * window.devicePixelRatio || 300;
      height = canvas.height = canvas.offsetHeight * window.devicePixelRatio || 50;
    };
    window.addEventListener('resize', handleResize);

    let phase = 0;

    const render = () => {
      phase += state === 'SPEAKING' ? 0.12 : state === 'THINKING' ? 0.08 : 0.04;
      ctx.clearRect(0, 0, width, height);

      const centerY = height / 2;
      const numPoints = 48;
      const step = width / (numPoints - 1);

      // Determine amplitude
      let baseAmp = 4;
      if (state === 'SPEAKING') {
        baseAmp = 12 + audioLevel * (height * 0.4);
      } else if (state === 'LISTENING') {
        baseAmp = 6 + audioLevel * (height * 0.35);
      } else if (state === 'THINKING') {
        baseAmp = 8 + Math.sin(phase * 2) * 5;
      }

      // Draw secondary subtle shadow wave
      ctx.beginPath();
      for (let i = 0; i < numPoints; i++) {
        const x = i * step;
        const normalizedI = i / (numPoints - 1);
        const envelope = Math.sin(normalizedI * Math.PI); // tapering edges
        const wave = Math.sin(phase * 1.5 + i * 0.28) * Math.cos(phase * 0.8 + i * 0.14);
        const y = centerY + wave * baseAmp * 0.65 * envelope;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = state === 'SPEAKING' ? 'rgba(168, 85, 247, 0.3)' : 'rgba(99, 102, 241, 0.2)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Draw primary glowing wave
      ctx.beginPath();
      for (let i = 0; i < numPoints; i++) {
        const x = i * step;
        const normalizedI = i / (numPoints - 1);
        const envelope = Math.sin(normalizedI * Math.PI);
        const wave = Math.sin(phase + i * 0.22) * Math.sin(i * 0.15);
        const y = centerY + wave * baseAmp * envelope;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      const grad = ctx.createLinearGradient(0, 0, width, 0);
      if (state === 'SPEAKING') {
        grad.addColorStop(0, 'rgba(139, 92, 246, 0.2)');
        grad.addColorStop(0.5, 'rgba(192, 132, 252, 0.95)');
        grad.addColorStop(1, 'rgba(59, 130, 246, 0.2)');
        ctx.shadowColor = 'rgba(192, 132, 252, 0.7)';
        ctx.shadowBlur = 10;
      } else if (state === 'LISTENING') {
        grad.addColorStop(0, 'rgba(59, 130, 246, 0.2)');
        grad.addColorStop(0.5, 'rgba(96, 165, 250, 0.9)');
        grad.addColorStop(1, 'rgba(147, 51, 234, 0.2)');
        ctx.shadowColor = 'rgba(96, 165, 250, 0.6)';
        ctx.shadowBlur = 8;
      } else {
        grad.addColorStop(0, 'rgba(100, 116, 139, 0.1)');
        grad.addColorStop(0.5, 'rgba(148, 163, 184, 0.45)');
        grad.addColorStop(1, 'rgba(100, 116, 139, 0.1)');
        ctx.shadowBlur = 0;
      }

      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.shadowBlur = 0;

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [state, audioLevel]);

  return (
    <div id="zoya-waveform-wrapper" className="w-full max-w-[340px] h-[48px] px-2 flex items-center justify-center">
      <canvas ref={canvasRef} className="w-full h-full" />
    </div>
  );
};
