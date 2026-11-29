import { arrayBufferToBase64, calculateRMS, downsampleBuffer, float32ToPcm16 } from './AudioUtils';

export interface AudioStreamerConfig {
  sampleRate?: number; // Target 16000 for Gemini Live
  chunkDurationMs?: number; // e.g. 100ms chunks
  vadThreshold?: number; // RMS threshold for voice detection (default 0.04)
  onAudioChunk: (base64Pcm16: string) => void;
  onSpeechDetected?: () => void;
  onAudioLevel?: (level: number) => void;
  onError?: (error: Error) => void;
}

export class AudioStreamer {
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private isStreaming: boolean = false;
  private config: AudioStreamerConfig;

  // Interruption detection / VAD debounce
  private consecutiveSpeechFrames: number = 0;
  private speechDetectionCooldown: number = 0;

  constructor(config: AudioStreamerConfig) {
    this.config = {
      sampleRate: 16000,
      chunkDurationMs: 100,
      vadThreshold: 0.035,
      ...config,
    };
  }

  public async start(): Promise<void> {
    if (this.isStreaming) return;

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      // We can create AudioContext with 16000 if supported, or downsample gracefully
      this.audioCtx = new AudioContextClass();
      const currentSampleRate = this.audioCtx.sampleRate;

      this.sourceNode = this.audioCtx.createMediaStreamSource(this.mediaStream);
      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 256;
      this.analyserNode.smoothingTimeConstant = 0.5;

      // ScriptProcessorNode with buffer size 2048 or 4096 (low latency)
      const bufferSize = 2048;
      this.processorNode = this.audioCtx.createScriptProcessor(bufferSize, 1, 1);

      this.sourceNode.connect(this.analyserNode);
      this.analyserNode.connect(this.processorNode);
      this.processorNode.connect(this.audioCtx.destination);

      const targetSampleRate = this.config.sampleRate || 16000;
      const vadThreshold = this.config.vadThreshold || 0.035;

      this.processorNode.onaudioprocess = (event: AudioProcessingEvent) => {
        if (!this.isStreaming) return;

        const inputChannelData = event.inputBuffer.getChannelData(0);
        const rms = calculateRMS(inputChannelData);
        this.config.onAudioLevel?.(Math.min(1, rms * 8));

        // Interruption & Speech Detection
        const now = Date.now();
        if (rms > vadThreshold) {
          this.consecutiveSpeechFrames++;
          if (this.consecutiveSpeechFrames >= 2 && now > this.speechDetectionCooldown) {
            this.config.onSpeechDetected?.();
            this.speechDetectionCooldown = now + 600; // 600ms cooldown
          }
        } else {
          this.consecutiveSpeechFrames = Math.max(0, this.consecutiveSpeechFrames - 1);
        }

        // Downsample from hardware sample rate to 16kHz
        const downsampled = downsampleBuffer(inputChannelData, currentSampleRate, targetSampleRate);
        const pcm16Buffer = float32ToPcm16(downsampled);
        const base64 = arrayBufferToBase64(pcm16Buffer);

        this.config.onAudioChunk(base64);
      };

      this.isStreaming = true;
    } catch (err) {
      console.error('[AudioStreamer] Failed to initialize microphone:', err);
      const error = err instanceof Error ? err : new Error('Microphone access denied or unavailable');
      this.config.onError?.(error);
      this.stop();
      throw error;
    }
  }

  public stop(): void {
    this.isStreaming = false;

    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode = null;
    }
    if (this.analyserNode) {
      this.analyserNode.disconnect();
      this.analyserNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
  }

  public getIsStreaming(): boolean {
    return this.isStreaming;
  }
}
