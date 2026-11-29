import { useCallback, useEffect, useRef, useState } from 'react';
import { LiveSession } from '../gemini/LiveSession';
import { ZoyaAudioState, ZoyaEmotion, ZoyaPersonaMode } from '../types/zoya';

export interface UseZoyaReturn {
  state: ZoyaAudioState;
  connect: () => Promise<void>;
  disconnect: () => void;
  interrupt: () => void;
  isListening: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  emotion: ZoyaEmotion;
  error: string | null;
  voice: string;
  setVoice: (voice: string) => void;
  personaMode: ZoyaPersonaMode;
  setPersonaMode: (mode: ZoyaPersonaMode) => void;
  transcription: string;
  logs: Array<{ text: string; sender: 'user' | 'zoya' | 'system' }>;
}

export function useZoya(defaultVoice: string = 'Aoede'): UseZoyaReturn {
  const [state, setState] = useState<ZoyaAudioState>('DISCONNECTED');
  const [emotion, setEmotion] = useState<ZoyaEmotion>('neutral');
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [voice, setVoiceState] = useState<string>(defaultVoice);
  const [personaMode, setPersonaModeState] = useState<ZoyaPersonaMode>('adaptive');
  const [transcription, setTranscription] = useState<string>('');
  const [logs, setLogs] = useState<Array<{ text: string; sender: 'user' | 'zoya' | 'system' }>>([]);

  const sessionRef = useRef<LiveSession | null>(null);
  const personaModeRef = useRef<ZoyaPersonaMode>(personaMode);
  personaModeRef.current = personaMode;

  // Initialize or re-create session when voice changes
  useEffect(() => {
    sessionRef.current = new LiveSession(
      {
        onStateChange: (newState) => {
          setState(newState);
          if (newState === 'SPEAKING' || newState === 'LISTENING') {
            setError(null);
          }
        },
        onEmotionChange: (newEmotion) => {
          setEmotion(newEmotion);
        },
        onPersonaModeChange: (newMode) => {
          setPersonaModeState(newMode);
        },
        onAudioLevel: (level) => {
          setAudioLevel(level);
        },
        onTranscription: (text, isUser) => {
          setTranscription(text);
          setLogs((prev) => [...prev.slice(-20), { text, sender: isUser ? 'user' : 'zoya' }]);
        },
        onError: (err) => {
          setError(err);
          setLogs((prev) => [...prev.slice(-20), { text: `[Error]: ${err}`, sender: 'system' }]);
        },
        onLogMessage: (msg) => {
          setLogs((prev) => [...prev.slice(-20), msg]);
        },
      },
      voice,
      personaModeRef.current
    );

    return () => {
      sessionRef.current?.disconnect();
    };
  }, [voice]);

  const connect = useCallback(async () => {
    setError(null);
    if (sessionRef.current) {
      await sessionRef.current.connect();
    }
  }, []);

  const disconnect = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.disconnect();
    }
  }, []);

  const interrupt = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.interrupt();
    }
  }, []);

  const setVoice = useCallback((newVoice: string) => {
    setVoiceState(newVoice);
    if (sessionRef.current) {
      sessionRef.current.setVoice(newVoice);
    }
  }, []);

  const setPersonaMode = useCallback((newMode: ZoyaPersonaMode) => {
    setPersonaModeState(newMode);
    if (sessionRef.current) {
      sessionRef.current.setPersonaMode(newMode);
    }
  }, []);

  return {
    state,
    connect,
    disconnect,
    interrupt,
    isListening: state === 'LISTENING',
    isSpeaking: state === 'SPEAKING',
    audioLevel,
    emotion,
    error,
    voice,
    setVoice,
    personaMode,
    setPersonaMode,
    transcription,
    logs,
  };
}
