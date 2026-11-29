import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export type WakeWordStatus = 'idle' | 'listening' | 'triggered' | 'blocked' | 'unsupported' | 'error';

export interface UseWakeWordOptions {
  wakeWord?: string;
  enabled: boolean;
  onWakeWord: () => void;
}

export interface UseWakeWordReturn {
  isSupported: boolean;
  isListening: boolean;
  status: WakeWordStatus;
  lastHeard: string;
  retry: () => void;
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function matchesWakeWord(transcript: string, wakeWord: string): boolean {
  const normalized = transcript.toLowerCase().trim();
  if (!normalized) return false;

  const target = wakeWord.toLowerCase().trim();
  if (target === 'zoya') {
    // Match "zoya" and common Web Speech STT phonetic variants
    return /\b(zoya|zoyah|zoia|soya)\b/i.test(normalized);
  }

  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(normalized);
}

export function useWakeWord({
  wakeWord = 'Zoya',
  enabled,
  onWakeWord,
}: UseWakeWordOptions): UseWakeWordReturn {
  const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
  const isSupported = Boolean(SpeechRecognitionCtor);

  const [status, setStatus] = useState<WakeWordStatus>(() =>
    isSupported ? 'idle' : 'unsupported'
  );
  const [lastHeard, setLastHeard] = useState<string>('');

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const triggerTimerRef = useRef<number | null>(null);
  const enabledRef = useRef<boolean>(enabled);
  const onWakeWordRef = useRef(onWakeWord);
  const wakeWordRef = useRef(wakeWord);
  const blockedRef = useRef<boolean>(false);
  const triggeredRef = useRef<boolean>(false);
  const isRunningRef = useRef<boolean>(false);

  enabledRef.current = enabled;
  onWakeWordRef.current = onWakeWord;
  wakeWordRef.current = wakeWord;

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (triggerTimerRef.current !== null) {
      window.clearTimeout(triggerTimerRef.current);
      triggerTimerRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    clearTimers();
    const rec = recognitionRef.current;
    if (rec) {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Ignore if already stopped
      }
      recognitionRef.current = null;
    }
    isRunningRef.current = false;
  }, [clearTimers]);

  const startRecognition = useCallback(() => {
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setStatus('unsupported');
      return;
    }
    if (!enabledRef.current || blockedRef.current || triggeredRef.current || isRunningRef.current) {
      return;
    }

    stopRecognition();

    try {
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognition.maxAlternatives = 3;

      recognition.onstart = () => {
        isRunningRef.current = true;
        setStatus('listening');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (triggeredRef.current || !enabledRef.current) return;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          for (let alt = 0; alt < result.length; alt++) {
            const transcript = result[alt]?.transcript || '';
            if (transcript) {
              setLastHeard(transcript.trim());
            }
            if (matchesWakeWord(transcript, wakeWordRef.current)) {
              triggeredRef.current = true;
              setStatus('triggered');
              stopRecognition();

              // Brief yield so the browser fully releases the mic before getUserMedia()
              triggerTimerRef.current = window.setTimeout(() => {
                onWakeWordRef.current();
              }, 120);
              return;
            }
          }
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        isRunningRef.current = false;
        const err = event.error;

        if (err === 'not-allowed' || err === 'service-not-allowed') {
          blockedRef.current = true;
          setStatus('blocked');
          stopRecognition();
          return;
        }

        if (err === 'no-speech' || err === 'aborted') {
          return;
        }

        if (err === 'audio-capture') {
          setStatus('error');
          return;
        }

        if (err === 'network') {
          setStatus('error');
          if (enabledRef.current && !blockedRef.current && !triggeredRef.current) {
            clearTimers();
            restartTimerRef.current = window.setTimeout(() => {
              startRecognition();
            }, 2000);
          }
        }
      };

      recognition.onend = () => {
        isRunningRef.current = false;
        recognitionRef.current = null;

        if (enabledRef.current && !blockedRef.current && !triggeredRef.current) {
          setStatus('idle');
          clearTimers();
          restartTimerRef.current = window.setTimeout(() => {
            startRecognition();
          }, 350);
        } else if (!triggeredRef.current && !blockedRef.current) {
          setStatus('idle');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      isRunningRef.current = false;
      blockedRef.current = true;
      setStatus('blocked');
    }
  }, [clearTimers, stopRecognition]);

  const retry = useCallback(() => {
    blockedRef.current = false;
    triggeredRef.current = false;
    if (enabledRef.current) {
      startRecognition();
    }
  }, [startRecognition]);

  useEffect(() => {
    if (!isSupported) {
      setStatus('unsupported');
      return;
    }

    if (enabled) {
      triggeredRef.current = false;
      startRecognition();
    } else {
      stopRecognition();
      setStatus((prev) => (prev === 'triggered' ? 'triggered' : 'idle'));
    }

    return () => {
      stopRecognition();
    };
  }, [enabled, isSupported, startRecognition, stopRecognition]);

  return {
    isSupported,
    isListening: status === 'listening',
    status,
    lastHeard,
    retry,
  };
}
