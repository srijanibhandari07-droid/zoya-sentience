import { base64ToArrayBuffer, pcm16ToFloat32 } from './AudioUtils';

const RING_BUFFER_PROCESSOR_CODE = `
class ZoyaPcmPlayerProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.capacity = 24000 * 12; // 12s ring buffer at 24kHz
    this.ring = new Float32Array(this.capacity);
    this.readIdx = 0;
    this.writeIdx = 0;
    this.available = 0;
    this.minTurnId = 1;
    this.isPlaying = false;
    this.emptyQuanta = 0;

    this.port.onmessage = (event) => {
      const msg = event.data;
      if (!msg) return;

      if (msg.type === 'flush') {
        if (typeof msg.minTurnId === 'number' && msg.minTurnId > this.minTurnId) {
          this.minTurnId = msg.minTurnId;
        } else {
          this.minTurnId += 1;
        }
        // Instant O(1) ring-buffer flush
        this.readIdx = 0;
        this.writeIdx = 0;
        this.available = 0;
        this.emptyQuanta = 0;
        if (this.isPlaying) {
          this.isPlaying = false;
          this.port.postMessage({ type: 'playing', isPlaying: false });
        }
        return;
      }

      if (msg.type === 'chunk') {
        const turnId = typeof msg.turnId === 'number' ? msg.turnId : this.minTurnId;
        if (turnId < this.minTurnId) {
          // Drop stale chunk from an interrupted turn
          return;
        }

        const samples = msg.samples;
        if (!samples || samples.length === 0) return;

        const len = samples.length;
        // If chunk exceeds free space, advance readIdx over oldest samples cleanly
        if (len >= this.capacity) {
          const tail = samples.subarray(len - this.capacity);
          this.ring.set(tail, 0);
          this.readIdx = 0;
          this.writeIdx = 0;
          this.available = this.capacity;
        } else {
          const overflow = this.available + len - this.capacity;
          if (overflow > 0) {
            this.readIdx = (this.readIdx + overflow) % this.capacity;
            this.available -= overflow;
          }

          const firstPart = Math.min(len, this.capacity - this.writeIdx);
          this.ring.set(samples.subarray(0, firstPart), this.writeIdx);
          if (firstPart < len) {
            this.ring.set(samples.subarray(firstPart), 0);
          }
          this.writeIdx = (this.writeIdx + len) % this.capacity;
          this.available += len;
        }

        this.emptyQuanta = 0;
        if (!this.isPlaying && this.available > 0) {
          this.isPlaying = true;
          this.port.postMessage({ type: 'playing', isPlaying: true });
        }
      }
    };
  }

  process(_inputs, outputs) {
    const outputChannel = outputs[0] && outputs[0][0];
    if (!outputChannel) return true;

    const frameCount = outputChannel.length;
    if (this.available > 0) {
      const toRead = Math.min(frameCount, this.available);
      const firstPart = Math.min(toRead, this.capacity - this.readIdx);
      outputChannel.set(this.ring.subarray(this.readIdx, this.readIdx + firstPart), 0);
      if (firstPart < toRead) {
        outputChannel.set(this.ring.subarray(0, toRead - firstPart), firstPart);
      }
      if (toRead < frameCount) {
        outputChannel.fill(0, toRead);
      }
      this.readIdx = (this.readIdx + toRead) % this.capacity;
      this.available -= toRead;
      this.emptyQuanta = 0;
    } else {
      outputChannel.fill(0);
      if (this.isPlaying) {
        this.emptyQuanta++;
        // Small hysteresis (~21ms at 24kHz/128) so micro-gaps between chunks don't flicker state
        if (this.emptyQuanta >= 4) {
          this.isPlaying = false;
          this.port.postMessage({ type: 'playing', isPlaying: false });
        }
      }
    }

    return true;
  }
}

registerProcessor('zoya-pcm-player-processor', ZoyaPcmPlayerProcessor);
`;

export class AudioPlayer {
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private workletReady: boolean = false;
  private nextStartTime: number = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private isPlaying: boolean = false;
  private minTurnId: number = 1;
  private onPlaybackStateChange?: (isPlaying: boolean) => void;
  private checkInterval: number | null = null;

  constructor(onPlaybackStateChange?: (isPlaying: boolean) => void) {
    this.onPlaybackStateChange = onPlaybackStateChange;
  }

  public async initialize(): Promise<void> {
    if (!this.audioCtx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      // Gemini Live outputs 24kHz PCM audio
      this.audioCtx = new AudioContextClass({ sampleRate: 24000 });
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = 1.05;

      // Subtle chest warmth (+1.8dB @ 160Hz) and silk high-end smoothing (-2.2dB @ 6.2kHz)
      const warmthFilter = this.audioCtx.createBiquadFilter();
      warmthFilter.type = 'lowshelf';
      warmthFilter.frequency.value = 160;
      warmthFilter.gain.value = 1.8;

      const silkFilter = this.audioCtx.createBiquadFilter();
      silkFilter.type = 'highshelf';
      silkFilter.frequency.value = 6200;
      silkFilter.gain.value = -2.2;

      // Gentle broadcast vocal compressor for intimate, balanced human presence
      const compressor = this.audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 18;
      compressor.ratio.value = 2.4;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.16;

      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 256;
      this.analyserNode.smoothingTimeConstant = 0.8;

      this.gainNode.connect(warmthFilter);
      warmthFilter.connect(silkFilter);
      silkFilter.connect(compressor);
      compressor.connect(this.analyserNode);
      this.analyserNode.connect(this.audioCtx.destination);
      this.nextStartTime = 0;

      // Initialize AudioWorklet ring-buffer player for instant zero-queue barge-in flushes
      if (this.audioCtx.audioWorklet) {
        try {
          const blob = new Blob([RING_BUFFER_PROCESSOR_CODE], { type: 'application/javascript' });
          const moduleUrl = URL.createObjectURL(blob);
          try {
            await this.audioCtx.audioWorklet.addModule(moduleUrl);
          } finally {
            URL.revokeObjectURL(moduleUrl);
          }

          this.workletNode = new AudioWorkletNode(this.audioCtx, 'zoya-pcm-player-processor', {
            numberOfInputs: 0,
            numberOfOutputs: 1,
            outputChannelCount: [1],
          });

          this.workletNode.port.onmessage = (event: MessageEvent) => {
            const msg = event.data;
            if (msg?.type === 'playing') {
              this.updatePlayingState(Boolean(msg.isPlaying));
            }
          };

          this.workletNode.connect(this.gainNode);
          this.workletReady = true;

          // Sync any turn ID bumped prior to module load
          this.workletNode.port.postMessage({ type: 'flush', minTurnId: this.minTurnId });
        } catch (err) {
          console.warn('[AudioPlayer] AudioWorklet unavailable, falling back to BufferSource queue:', err);
          this.workletReady = false;
        }
      }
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

  public getMinTurnId(): number {
    return this.minTurnId;
  }

  public resetTurnTracking(): void {
    this.minTurnId = 1;
    this.bumpTurnAndFlush(1);
  }

  public playChunkBase64(base64Data: string, turnId?: number): void {
    if (!base64Data) return;
    if (typeof turnId === 'number' && turnId < this.minTurnId) {
      return;
    }

    try {
      const arrayBuffer = base64ToArrayBuffer(base64Data);
      const float32Data = pcm16ToFloat32(arrayBuffer);
      this.playFloat32Chunk(float32Data, turnId);
    } catch (e) {
      console.error('[AudioPlayer] Error decoding audio chunk:', e);
    }
  }

  public playFloat32Chunk(float32Data: Float32Array, turnId?: number): void {
    if (typeof turnId === 'number' && turnId < this.minTurnId) {
      return;
    }

    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      void this.initialize().then(() => this.playFloat32Chunk(float32Data, turnId));
      return;
    }

    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }

    const effectiveTurnId = typeof turnId === 'number' ? turnId : this.minTurnId;

    if (this.workletReady && this.workletNode) {
      this.updatePlayingState(true);
      this.workletNode.port.postMessage(
        { type: 'chunk', samples: float32Data, turnId: effectiveTurnId },
        [float32Data.buffer]
      );
      return;
    }

    // Fallback path if AudioWorklet is unavailable
    const buffer = this.audioCtx.createBuffer(1, float32Data.length, 24000);
    buffer.getChannelData(0).set(float32Data);

    const source = this.audioCtx.createBufferSource();
    source.buffer = buffer;
    if (this.gainNode) {
      source.connect(this.gainNode);
    }

    const currentTime = this.audioCtx.currentTime;
    const startTime = Math.max(currentTime + 0.004, this.nextStartTime);
    source.start(startTime);
    this.nextStartTime = startTime + buffer.duration;

    this.activeSources.push(source);
    this.updatePlayingState(true);

    source.onended = () => {
      const idx = this.activeSources.indexOf(source);
      if (idx !== -1) {
        this.activeSources.splice(idx, 1);
      }
      if (
        this.activeSources.length === 0 &&
        (!this.audioCtx || this.audioCtx.currentTime >= this.nextStartTime - 0.05)
      ) {
        this.updatePlayingState(false);
      }
    };
  }

  /**
   * Bumps the minimum accepted turn ID BEFORE flushing the ring buffer so any
   * in-flight chunks from an interrupted reply are immediately dropped.
   */
  public bumpTurnAndFlush(nextTurnId?: number): number {
    this.minTurnId =
      typeof nextTurnId === 'number'
        ? Math.max(this.minTurnId, nextTurnId)
        : this.minTurnId + 1;

    if (this.workletNode) {
      this.workletNode.port.postMessage({ type: 'flush', minTurnId: this.minTurnId });
    }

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
    return this.minTurnId;
  }

  public stopAndFlush(nextTurnId?: number): void {
    this.bumpTurnAndFlush(nextTurnId);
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
    return Math.min(1, sum / data.length / 128);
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
    this.bumpTurnAndFlush(this.minTurnId + 1);
    if (this.checkInterval) {
      window.clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    if (this.workletNode) {
      this.workletNode.port.onmessage = null;
      this.workletNode.disconnect();
      this.workletNode = null;
      this.workletReady = false;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
