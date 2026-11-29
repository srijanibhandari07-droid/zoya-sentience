import { useCallback, useEffect, useState } from 'react';
import { Brain, Sliders, Volume2, Sparkles, AlertTriangle, Mic, Smartphone, Zap } from 'lucide-react';
import { ParticleBackground } from './components/ParticleBackground';
import { ZoyaAvatar } from './components/ZoyaAvatar';
import { Waveform } from './components/Waveform';
import { MicButton } from './components/MicButton';
import { StatusIndicator } from './components/StatusIndicator';
import { ActionConfirmModal } from './components/ActionConfirmModal';
import { ActionsModal } from './components/ActionsModal';
import { JarvisHud } from './components/JarvisHud';
import { MemoryModal } from './components/MemoryModal';
import { DiagnosticsModal } from './components/DiagnosticsModal';
import { useZoya } from './hooks/useZoya';
import { useWakeWord } from './hooks/useWakeWord';
import { singingSynth } from './audio/SingingSynth';
import { actionController } from './automation/ActionController';
import { memoryManager } from './memory/MemoryManager';
import {
  JarvisCard,
  ZoyaActionRequest,
  ZoyaCommandHistoryItem,
  ZoyaContact,
  ZoyaMemoryItem,
  ZoyaPersonaMode,
  ZoyaReminder,
  ZoyaTask,
} from './types/zoya';

export default function App() {
  const {
    state,
    connect,
    disconnect,
    interrupt,
    audioLevel,
    emotion,
    error,
    voice,
    setVoice,
    personaMode,
    setPersonaMode,
    transcription,
    logs,
  } = useZoya('Aoede');

  // Secondary modal states
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<ZoyaActionRequest | null>(null);
  const [memories, setMemories] = useState<ZoyaMemoryItem[]>([]);
  const [tasks, setTasks] = useState<ZoyaTask[]>([]);
  const [reminders, setReminders] = useState<ZoyaReminder[]>([]);
  const [contacts, setContacts] = useState<ZoyaContact[]>([]);
  const [commandHistory, setCommandHistory] = useState<ZoyaCommandHistoryItem[]>([]);
  const [jarvisCards, setJarvisCards] = useState<JarvisCard[]>([]);
  const [autoExecute, setAutoExecute] = useState<boolean>(() => actionController.getAutoExecute());
  const [hasServerKey, setHasServerKey] = useState<boolean>(true);
  const [hasAudioInteraction, setHasAudioInteraction] = useState<boolean>(false);

  // Subscribe to memory and automation controller
  useEffect(() => {
    const syncControllerState = () => {
      setTasks(actionController.getTasks());
      setReminders(actionController.getReminders());
      setContacts(actionController.getContacts());
      setCommandHistory(actionController.getCommandHistory());
      setJarvisCards(actionController.getJarvisCards());
      setAutoExecute(actionController.getAutoExecute());
    };
    syncControllerState();

    const unsubMemory = memoryManager.subscribe(setMemories);
    const unsubAction = actionController.subscribePendingAction(setPendingAction);
    const unsubState = actionController.subscribeStateChange(syncControllerState);

    // Check server health
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (data.hasKey === false) {
          setHasServerKey(false);
        }
      })
      .catch(() => {});

    return () => {
      unsubMemory();
      unsubAction();
      unsubState();
    };
  }, []);

  // Automatically trigger connect() on mount when browser audio requirements are already satisfied
  useEffect(() => {
    let cancelled = false;
    let probeCtx: AudioContext | null = null;

    const tryAutoConnect = async () => {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      const userActivation = (
        navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }
      ).userActivation;

      let audioUnlocked = Boolean(userActivation?.hasBeenActive);

      if (!audioUnlocked && AudioContextClass) {
        try {
          probeCtx = new AudioContextClass();
          await Promise.race([
            probeCtx.resume().catch(() => {}),
            new Promise<void>((resolve) => window.setTimeout(resolve, 60)),
          ]);
          audioUnlocked = probeCtx.state === 'running';
        } catch {
          audioUnlocked = false;
        } finally {
          if (probeCtx) {
            void probeCtx.close().catch(() => {});
            probeCtx = null;
          }
        }
      }

      if (cancelled) return;

      if (audioUnlocked) {
        setHasAudioInteraction(true);
        await connect();
      }
    };

    void tryAutoConnect();

    return () => {
      cancelled = true;
      if (probeCtx) {
        void probeCtx.close().catch(() => {});
      }
    };
  }, [connect]);

  const handleStartSession = useCallback(() => {
    setHasAudioInteraction(true);
    void connect();
  }, [connect]);

  // Lightweight SpeechRecognition wake-word detector listening for "Zoya" when disconnected
  const wakeWord = useWakeWord({
    wakeWord: 'Zoya',
    enabled: state === 'DISCONNECTED',
    onWakeWord: handleStartSession,
  });

  // Allow Enter / Space on the persistent Click to Start overlay to unlock audio
  const showStartOverlay = !hasAudioInteraction && state === 'DISCONNECTED';

  useEffect(() => {
    if (!showStartOverlay) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleStartSession();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showStartOverlay, handleStartSession]);

  const handleToggleMic = () => {
    if (state === 'DISCONNECTED' || state === 'ERROR') {
      handleStartSession();
    } else {
      disconnect();
    }
  };

  return (
    <main
      id="zoya-app-root"
      className="relative w-full h-[100dvh] overflow-hidden bg-[#030307] text-white flex flex-col justify-between select-none font-sans"
    >
      {/* 60FPS Ambient Particle Background */}
      <ParticleBackground state={state} audioLevel={audioLevel} />

      {/* Top Header Bar (Subtle, Cinematic, Minimal) */}
      <header
        id="zoya-top-header"
        className="relative z-20 w-full max-w-4xl mx-auto px-6 py-5 flex items-center justify-between pointer-events-auto"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-violet-600/20 border border-violet-500/30 shadow-[0_0_12px_rgba(139,92,246,0.3)]">
            <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-[0.2em] uppercase font-mono bg-clip-text text-transparent bg-gradient-to-r from-white via-violet-200 to-indigo-300">
              ZOYA
            </h1>
            <span className="text-[10px] text-zinc-500 font-mono tracking-wider block -mt-0.5">
              REAL-TIME VOICE AI
            </span>
          </div>
        </div>

        {/* Quick Utility Access */}
        <div className="flex items-center gap-2">
          <button
            id="zoya-jarvis-auto-btn"
            type="button"
            onClick={() => actionController.setAutoExecute(!autoExecute)}
            aria-label={autoExecute ? 'Jarvis Auto-Launch Enabled' : 'Jarvis Auto-Launch Paused'}
            title={autoExecute ? 'Auto-launch enabled (no permission prompts)' : 'Ask before launching actions'}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-all cursor-pointer whitespace-nowrap ${
              autoExecute
                ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/25'
                : 'bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${autoExecute ? 'text-cyan-300' : 'text-zinc-500'}`} />
            <span className="hidden md:inline font-mono text-[11px]">
              {autoExecute ? 'Jarvis Auto' : 'Ask First'}
            </span>
          </button>

          <button
            id="zoya-open-actions-btn"
            type="button"
            onClick={() => setIsActionsOpen(true)}
            aria-label="Open Apps, Calls and Messaging"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs text-zinc-300 transition-all cursor-pointer shadow-sm hover:border-violet-500/40 whitespace-nowrap"
          >
            <Smartphone className="w-3.5 h-3.5 text-violet-400" />
            <span className="hidden sm:inline font-mono text-[11px]">Apps &amp; Calls</span>
          </button>

          <button
            id="zoya-open-memory-btn"
            type="button"
            onClick={() => setIsMemoryOpen(true)}
            aria-label="Open Memory Vault"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs text-zinc-300 transition-all cursor-pointer shadow-sm hover:border-violet-500/40 whitespace-nowrap"
          >
            <Brain className="w-3.5 h-3.5 text-violet-400" />
            <span className="hidden sm:inline font-mono text-[11px]">Memory ({memories.length})</span>
          </button>

          <button
            id="zoya-open-settings-btn"
            type="button"
            onClick={() => setIsDiagnosticsOpen(true)}
            aria-label="Open Control Center & Voice Settings"
            className="p-2 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-zinc-400 hover:text-white transition-all cursor-pointer hover:border-violet-500/40"
          >
            <Sliders className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Missing Key Banner Notification (if environment key is absent) */}
      {!hasServerKey && (
        <div className="relative z-30 mx-auto max-w-md px-4 py-2 rounded-xl bg-amber-950/70 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2 shadow-lg backdrop-blur-md">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Notice: GEMINI_API_KEY is not configured in the Secrets panel.</span>
        </div>
      )}

      {/* Central Character & Interactive Core */}
      <div
        id="zoya-character-stage"
        className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 -mt-2 pointer-events-none"
      >
        {/* Animated Believable Character Presence */}
        <div className="pointer-events-auto">
          <ZoyaAvatar state={state} emotion={emotion} audioLevel={audioLevel} />
        </div>

        {/* Dynamic Organic Audio Waveform */}
        <div className="mt-4 pointer-events-auto">
          <Waveform state={state} audioLevel={audioLevel} />
        </div>

        {/* Minimal State Capsule */}
        <div className="mt-2 pointer-events-auto">
          <StatusIndicator state={state} onInterrupt={interrupt} />
        </div>

        {/* Instant Role Switcher (Adaptive, Singer, Teacher, Jarvis) */}
        <div
          id="zoya-persona-switcher"
          role="group"
          aria-label="Zoya Role Mode"
          className="mt-3 pointer-events-auto inline-flex items-center gap-1 p-1 rounded-full bg-white/[0.04] border border-white/10 backdrop-blur-md"
        >
          {(
            [
              { id: 'adaptive', label: 'Natural' },
              { id: 'singer', label: 'Singer' },
              { id: 'teacher', label: 'Teacher' },
              { id: 'jarvis', label: 'Jarvis' },
            ] as Array<{ id: ZoyaPersonaMode; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPersonaMode(item.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                personaMode === item.id
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-950/60'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Live Subtitle Transcription (Minimal single-line fade without chat bubbles) */}
        {transcription && state === 'SPEAKING' && (
          <div
            id="zoya-live-caption"
            className="mt-3 max-w-md px-4 py-1.5 rounded-full bg-black/60 border border-white/5 backdrop-blur-md text-xs text-violet-200/90 text-center tracking-wide animate-in fade-in duration-300"
          >
            &ldquo;{transcription}&rdquo;
          </div>
        )}

        {/* Technical or conversational error toast */}
        {error && (
          <div
            id="zoya-error-toast"
            className="mt-3 max-w-sm px-4 py-2 rounded-xl bg-rose-950/60 border border-rose-500/30 text-rose-300 text-xs text-center backdrop-blur-md"
          >
            {error.includes('API key') || error.includes('GEMINI_API_KEY')
              ? 'API key required in Secrets settings.'
              : error}
          </div>
        )}
      </div>

      {/* Bottom Voice Control Section (Mobile-First, One-Handed Ergonomics) */}
      <footer
        id="zoya-bottom-controls"
        className="relative z-20 w-full max-w-md mx-auto px-6 pb-8 pt-2 flex flex-col items-center pointer-events-auto"
      >
        {/* Central Tactile Microphone Button */}
        <MicButton
          state={state}
          audioLevel={audioLevel}
          onToggle={handleToggleMic}
          onInterrupt={interrupt}
        />

        {/* Subtext Prompt */}
        <p className="mt-3 text-[11px] font-mono uppercase tracking-widest text-zinc-500 text-center select-none">
          {state === 'DISCONNECTED'
            ? wakeWord.isListening
              ? 'Say "Zoya" or tap to speak'
              : 'Tap to speak with Zoya'
            : state === 'SPEAKING'
            ? 'Speak to interrupt Zoya anytime'
            : state === 'LISTENING'
            ? 'Zoya is listening to you'
            : 'Processing voice stream'}
        </p>
      </footer>

      {/* Persistent Click to Start Overlay (Ensures browser audio user interaction) */}
      {showStartOverlay && (
        <div
          id="zoya-click-to-start-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="zoya-start-title"
          onClick={handleStartSession}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#030307]/85 backdrop-blur-md px-6 cursor-pointer"
        >
          <div
            onClick={(e) => {
              e.stopPropagation();
              handleStartSession();
            }}
            className="w-full max-w-sm rounded-2xl bg-[#0b0b14]/95 border border-white/10 p-8 text-center shadow-2xl shadow-violet-950/40"
          >
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-violet-600/20 border border-violet-500/35 text-violet-300">
              <Volume2 className="w-6 h-6" />
            </div>

            <h2
              id="zoya-start-title"
              className="text-xl font-semibold tracking-tight text-white text-balance"
            >
              Ready to talk with Zoya
            </h2>

            <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
              {wakeWord.isListening
                ? 'Browser audio requires a quick gesture. Click to start or say "Zoya" hands-free.'
                : 'Click anywhere below to enable browser audio and start your live voice session.'}
            </p>

            <button
              id="zoya-click-to-start-btn"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleStartSession();
              }}
              className="zoya-start-btn-idle mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-violet-600 to-indigo-700 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-950/60 ring-1 ring-violet-400/20 transition-all duration-150 ease-out hover:scale-[1.02] hover:brightness-110 hover:ring-violet-400/50 hover:shadow-[0_0_26px_rgba(124,58,237,0.5),0_10px_28px_-4px_rgba(46,16,101,0.95)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-4 h-4" />
              <span>Click to Start</span>
            </button>

            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-zinc-500">
              {wakeWord.isListening ? (
                <span>Wake word active · Listening for &ldquo;Zoya&rdquo;</span>
              ) : wakeWord.status === 'blocked' ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    wakeWord.retry();
                  }}
                  className="text-violet-400 hover:text-violet-300 underline underline-offset-2 cursor-pointer"
                >
                  Enable hands-free &ldquo;Zoya&rdquo; wake word
                </button>
              ) : (
                <span>Press Enter or click anywhere</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Jarvis Holographic Frame & Live Teaching/Singing/Action HUD */}
      <JarvisHud
        state={state}
        audioLevel={audioLevel}
        cards={jarvisCards}
        autoExecute={autoExecute}
        onDismissCard={(id) => actionController.dismissJarvisCard(id)}
        onStopMusic={() => singingSynth.stop()}
      />

      {/* Controlled Computer Action Confirmation Dialog */}
      <ActionConfirmModal
        action={pendingAction}
        onResolve={(approved) => actionController.resolvePendingAction(approved)}
      />

      {/* Apps, Calls & Messaging Hub Modal */}
      <ActionsModal
        isOpen={isActionsOpen}
        onClose={() => setIsActionsOpen(false)}
        contacts={contacts}
      />

      {/* Memory Vault Modal */}
      <MemoryModal
        isOpen={isMemoryOpen}
        onClose={() => setIsMemoryOpen(false)}
        memories={memories}
      />

      {/* Diagnostics, Tasks, and Voice Settings Modal */}
      <DiagnosticsModal
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
        voice={voice}
        onVoiceChange={setVoice}
        personaMode={personaMode}
        onPersonaModeChange={setPersonaMode}
        tasks={tasks}
        reminders={reminders}
        commandHistory={commandHistory}
        logs={logs}
      />
    </main>
  );
}
