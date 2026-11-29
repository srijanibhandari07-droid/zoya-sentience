import { base64ToArrayBuffer, pcm16ToFloat32 } from './AudioUtils';

export class AudioPlayer {
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private nextStartTime: number = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private isPlaying: boolean = false;
  private onPlaybackStateChange?: (isPlaying: boolean) => void;
  private checkInterval: number | null = null;

  constructor(onPlaybackStateChange?: (isPlaying: boolean) => void) {
    this.onPlaybackStateChange = onPlaybackStateChange;
  }

  public async initialize(): Promise<void> {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      // Gemini Live outputs 24kHz PCM audio
      this.audioCtx = new AudioContextClass({ sampleRate: 24000 });
      this.gainNode = this.audioCtx.createGain();
      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 256;
      this.analyserNode.smoothingTimeConstant = 0.8;

      this.gainNode.connect(this.analyserNode);
      this.analyserNode.connect(this.audioCtx.destination);
      this.nextStartTime = 0;
    }

    if (this.audioCtx.state === 'suspended') {
      await Promise.race([
        this.audioCtx.resume().catch(() => {}),
        new Promise<void>((resolve) => window.setTimeout(resolve, 150)),
      ]);

      if (this.audioCtx.state === 'suspended') {
        const unlockOnGesture = () => {
          if (this.audioCtx && this.audioCtx.state === 'suspended') {
            void this.audioCtx.resume().catch(() => {});
          }
          window.removeEventListener('pointerdown', unlockOnGesture);
          window.removeEventListener('keydown', unlockOnGesture);
        };
        window.addEventListener('pointerdown', unlockOnGesture, { once: true, passive: true });
        window.addEventListener('keydown', unlockOnGesture, { once: true, passive: true });
      }
    }
  }

  public playChunkBase64(base64Data: string): void {
    if (!base64Data) return;
    try {
      const arrayBuffer = base64ToArrayBuffer(base64Data);
      const float32Data = pcm16ToFloat32(arrayBuffer);
      this.playFloat32Chunk(float32Data);
    } catch (e) {
      console.error('[AudioPlayer] Error decoding audio chunk:', e);
    }
  }

  public playFloat32Chunk(float32Data: Float32Array): void {
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      void this.initialize().then(() => this.playFloat32Chunk(float32Data));
      return;
    }

    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }

    const buffer = this.audioCtx.createBuffer(1, float32Data.length, 24000);
    buffer.getChannelData(0).set(float32Data);

    const source = this.audioCtx.createBufferSource();
    source.buffer = buffer;
    if (this.gainNode) {
      source.connect(this.gainNode);
    }

    const currentTime = this.audioCtx.currentTime;
    // Schedule seamlessly or start immediately if scheduled time has passed
    const startTime = Math.max(currentTime, this.nextStartTime);
    source.start(startTime);
    this.nextStartTime = startTime + buffer.duration;

    this.activeSources.push(source);
    this.updatePlayingState(true);

    source.onended = () => {
      const idx = this.activeSources.indexOf(source);
      if (idx !== -1) {
        this.activeSources.splice(idx, 1);
      }
      if (this.activeSources.length === 0 && (!this.audioCtx || this.audioCtx.currentTime >= this.nextStartTime - 0.05)) {
        this.updatePlayingState(false);
      }
    };
  }

  /**
   * Immediately stops all currently playing audio and flushes scheduled buffer queue.
   * Crucial for conversational interruption.
   */
  public stopAndFlush(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeSources = [];
    if (this.audioCtx) {
      this.nextStartTime = this.audioCtx.currentTime;
    }
    this.updatePlayingState(false);
  }

  public getAudioFrequencyData(): Uint8Array {
    if (!this.analyserNode) {
      return new Uint8Array(0);
    }
    const data = new Uint8Array(this.analyserNode.frequencyBinCount);
    this.analyserNode.getByteFrequencyData(data);
    return data;
  }

  public getVolumeLevel(): number {
    const data = this.getAudioFrequencyData();
    if (data.length === 0) return 0;
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += data[i];
    }
    return Math.min(1, (sum / data.length) / 128);
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private updatePlayingState(playing: boolean): void {
    if (this.isPlaying !== playing) {
      this.isPlaying = playing;
      this.onPlaybackStateChange?.(playing);
    }
  }

  public close(): void {
    this.stopAndFlush();
    if (this.checkInterval) {
      window.clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
