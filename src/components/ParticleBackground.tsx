import React, { useEffect, useRef } from 'react';
import { ZoyaAudioState } from '../types/zoya';

interface ParticleBackgroundProps {
  state: ZoyaAudioState;
  audioLevel: number;
}

interface Particle {
  x: number;
  y: number;
  radius: number;
  baseRadius: number;
  vx: number;
  vy: number;
  alpha: number;
  baseAlpha: number;
  hue: number;
  pulsePhase: number;
}

export const ParticleBackground: React.FC<ParticleBackgroundProps> = ({ state, audioLevel }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const count = Math.min(80, Math.floor((width * height) / 14000));
    const particles: Particle[] = [];

    for (let i = 0; i < count; i++) {
      const baseRadius = Math.random() * 2.2 + 0.8;
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: baseRadius,
        baseRadius,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -Math.random() * 0.45 - 0.1,
        alpha: Math.random() * 0.45 + 0.15,
        baseAlpha: Math.random() * 0.4 + 0.15,
        hue: Math.random() > 0.4 ? 255 : 280, // violet to blue
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }

    let time = 0;

    const render = () => {
      time += 0.02;
      ctx.clearRect(0, 0, width, height);

      // Deep dark background with subtle volumetric radial glows
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.4,
        width * 0.05,
        width * 0.5,
        height * 0.5,
        width * 0.8
      );
      bgGrad.addColorStop(0, '#080816');
      bgGrad.addColorStop(0.6, '#04040a');
      bgGrad.addColorStop(1, '#020205');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Soft ambient light aura behind character
      const auraMultiplier = state === 'SPEAKING' ? 1.4 + audioLevel * 0.8 : state === 'THINKING' ? 1.2 : 0.9;
      const auraGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.38,
        0,
        width * 0.5,
        height * 0.38,
        width * 0.45 * auraMultiplier
      );
      auraGrad.addColorStop(0, 'rgba(124, 58, 237, 0.18)');
      auraGrad.addColorStop(0.4, 'rgba(79, 70, 229, 0.08)');
      auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(0, 0, width, height);

      // Particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const pulse = Math.sin(time + p.pulsePhase);
        const dynamicAlpha = Math.max(0.05, Math.min(0.85, p.baseAlpha + pulse * 0.15 + (state === 'SPEAKING' ? audioLevel * 0.3 : 0)));
        const dynamicRadius = p.baseRadius + (state === 'SPEAKING' ? pulse * 0.5 + audioLevel * 0.8 : 0);

        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, dynamicRadius), 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 80%, 72%, ${dynamicAlpha})`;
        ctx.shadowColor = `hsla(${p.hue}, 90%, 65%, 0.6)`;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [state, audioLevel]);

  return (
    <canvas
      id="zoya-particle-canvas"
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0"
      style={{ width: '100%', height: '100%' }}
    />
  );
};
