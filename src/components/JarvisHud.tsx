import React from 'react';
import { BookOpen, ExternalLink, Music, Square, X, Zap } from 'lucide-react';
import { JarvisCard, ZoyaAudioState } from '../types/zoya';

interface JarvisHudProps {
  state: ZoyaAudioState;
  audioLevel: number;
  cards: JarvisCard[];
  autoExecute: boolean;
  onDismissCard: (id: string) => void;
  onStopMusic: () => void;
}

export const JarvisHud: React.FC<JarvisHudProps> = ({
  state,
  audioLevel,
  cards,
  autoExecute,
  onDismissCard,
  onStopMusic,
}) => {
  const isActive = state !== 'DISCONNECTED' && state !== 'ERROR';

  return (
    <>
      {/* Subtle Jarvis Corner Frame Reticles (Non-blocking ambient overlay) */}
      <div
        id="zoya-jarvis-frame"
        aria-hidden="true"
        className="pointer-events-none fixed inset-3 sm:inset-5 z-10 transition-opacity duration-500"
        style={{ opacity: isActive ? 0.65 + audioLevel * 0.25 : 0.28 }}
      >
        {/* Top-left bracket */}
        <div className="absolute top-0 left-0 w-5 h-5 border-t border-l border-cyan-400/35 rounded-tl-sm" />
        {/* Top-right bracket */}
        <div className="absolute top-0 right-0 w-5 h-5 border-t border-r border-cyan-400/35 rounded-tr-sm" />
        {/* Bottom-left bracket */}
        <div className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-violet-400/35 rounded-bl-sm" />
        {/* Bottom-right bracket */}
        <div className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-violet-400/35 rounded-br-sm" />

        {/* Subtle Jarvis mode telemetry label at bottom-left */}
        <div className="hidden md:flex absolute bottom-2 left-3 items-center gap-2 text-[10px] font-mono tracking-[0.18em] uppercase text-cyan-300/60">
          <span>JARVIS LINK</span>
          <span>·</span>
          <span>{autoExecute ? 'AUTO-EXEC ON' : 'CONFIRM MODE'}</span>
        </div>
      </div>

      {/* Live Jarvis Projected Cards (Tutoring, Singing, Autonomous Actions) */}
      {cards.length > 0 && (
        <aside
          id="zoya-jarvis-hud-cards"
          aria-label="Jarvis Live Projections"
          className="fixed z-30 top-20 right-4 left-4 sm:left-auto sm:w-[350px] max-h-[60vh] overflow-y-auto space-y-2.5 pointer-events-none"
        >
          {cards.map((card) => {
            const isTeach = card.mode === 'teach';
            const isSing = card.mode === 'sing';

            return (
              <div
                key={card.id}
                className="pointer-events-auto rounded-2xl bg-[#090b16]/88 border border-cyan-400/25 shadow-2xl shadow-cyan-950/30 backdrop-blur-md p-4 text-left animate-in fade-in duration-200"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`p-1.5 rounded-lg shrink-0 ${
                        isTeach
                          ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/25'
                          : isSing
                          ? 'bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/25'
                          : 'bg-violet-500/15 text-violet-300 border border-violet-400/25'
                      }`}
                    >
                      {isTeach ? (
                        <BookOpen className="w-3.5 h-3.5" />
                      ) : isSing ? (
                        <Music className="w-3.5 h-3.5" />
                      ) : (
                        <Zap className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/80 truncate">
                        {card.subtitle || card.statusLabel || 'JARVIS'}
                      </div>
                      <h3 className="text-sm font-semibold text-white truncate">{card.title}</h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDismissCard(card.id)}
                    aria-label="Dismiss card"
                    className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Summary / Lyrics */}
                {card.summary && (
                  <p
                    className={`mt-2.5 text-xs leading-relaxed ${
                      isSing ? 'text-fuchsia-100/90 italic' : 'text-zinc-300'
                    }`}
                  >
                    {card.summary}
                  </p>
                )}

                {/* Teaching Steps */}
                {card.points && card.points.length > 0 && (
                  <ol className="mt-2.5 space-y-1.5">
                    {card.points.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-zinc-200 leading-snug">
                        <span className="font-mono text-[10px] text-cyan-400 mt-0.5 shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                )}

                {/* Code or Formula Block */}
                {card.codeOrFormula && (
                  <pre className="mt-2.5 p-2.5 rounded-xl bg-black/55 border border-white/10 font-mono text-[11px] text-cyan-200 overflow-x-auto whitespace-pre-wrap">
                    {card.codeOrFormula}
                  </pre>
                )}

                {/* Active Recall Check Prompt */}
                {card.quizPrompt && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-400/20 text-xs text-cyan-100">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300 block mb-0.5">
                      Quick Check
                    </span>
                    {card.quizPrompt}
                  </div>
                )}

                {/* Action Footer Controls */}
                {(card.launchUrl || isSing) && (
                  <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                      {card.statusLabel || 'READY'}
                    </span>

                    {card.launchUrl && (
                      <a
                        href={card.launchUrl}
                        target={
                          card.launchUrl.startsWith('http://') || card.launchUrl.startsWith('https://')
                            ? '_blank'
                            : undefined
                        }
                        rel={
                          card.launchUrl.startsWith('http://') || card.launchUrl.startsWith('https://')
                            ? 'noopener noreferrer'
                            : undefined
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-[11px] font-medium text-white transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Open Now</span>
                      </a>
                    )}

                    {isSing && (
                      <button
                        type="button"
                        onClick={() => {
                          onStopMusic();
                          onDismissCard(card.id);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Stop Track</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </aside>
      )}
    </>
  );
};
