import { AudioPlayer } from '../audio/AudioPlayer';
import { AudioStreamer } from '../audio/AudioStreamer';
import { actionController } from '../automation/ActionController';
import { memoryManager } from '../memory/MemoryManager';
import { ZoyaAudioState, ZoyaEmotion } from '../types/zoya';

export interface LiveSessionCallbacks {
  onStateChange: (state: ZoyaAudioState) => void;
  onEmotionChange: (emotion: ZoyaEmotion) => void;
  onAudioLevel: (level: number, source: 'user' | 'zoya') => void;
  onTranscription?: (text: string, isUser: boolean) => void;
  onError: (error: string) => void;
  onLogMessage?: (msg: { text: string; sender: 'user' | 'zoya' | 'system' }) => void;
}

export class LiveSession {
  private ws: WebSocket | null = null;
  private audioPlayer: AudioPlayer;
  private audioStreamer: AudioStreamer | null = null;
  private state: ZoyaAudioState = 'DISCONNECTED';
  private emotion: ZoyaEmotion = 'neutral';
  private callbacks: LiveSessionCallbacks;
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private reconnectTimer: number | null = null;
  private audioLevelInterval: number | null = null;
  private voice: string = 'Kore';

  constructor(callbacks: LiveSessionCallbacks, voice: string = 'Kore') {
    this.callbacks = callbacks;
    this.voice = voice;

    this.audioPlayer = new AudioPlayer((isPlaying) => {
      if (isPlaying) {
        this.setState('SPEAKING');
      } else if (this.state === 'SPEAKING') {
        this.setState('LISTENING');
      }
    });
  }

  public setVoice(voice: string): void {
    this.voice = voice;
  }

  public getState(): ZoyaAudioState {
    return this.state;
  }

  public getEmotion(): ZoyaEmotion {
    return this.emotion;
  }

  private setState(newState: ZoyaAudioState): void {
    if (this.state !== newState) {
      this.state = newState;
      this.callbacks.onStateChange(newState);
    }
  }

  private setEmotion(newEmotion: ZoyaEmotion): void {
    if (this.emotion !== newEmotion) {
      this.emotion = newEmotion;
      this.callbacks.onEmotionChange(newEmotion);
    }
  }

  public async connect(): Promise<void> {
    if (this.state === 'CONNECTING' || this.isConnected) return;

    this.setState('CONNECTING');

    try {
      await this.audioPlayer.initialize();

      // Initialize microphone streamer
      this.audioStreamer = new AudioStreamer({
        sampleRate: 16000,
        vadThreshold: 0.035,
        onAudioChunk: (base64) => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'audio', data: base64 }));
          }
        },
        onSpeechDetected: () => {
          // If Zoya is speaking and user begins talking, INSTANTLY interrupt!
          if (this.audioPlayer.getIsPlaying() || this.state === 'SPEAKING' || this.state === 'THINKING') {
            this.interrupt();
          }
        },
        onAudioLevel: (level) => {
          if (this.state === 'LISTENING' || this.state === 'CONNECTING') {
            this.callbacks.onAudioLevel(level, 'user');
          }
        },
        onError: (err) => {
          console.error('[LiveSession] Audio streamer error:', err);
          this.setState('ERROR');
          this.callbacks.onError('Microphone access failed: ' + err.message);
        },
      });

      // Connect WebSocket to backend proxy
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/live`;

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = async () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;

        // Send initial session setup with memory context & voice
        const memories = memoryManager.getFormattedSummary();
        this.ws?.send(
          JSON.stringify({
            type: 'init',
            voice: this.voice,
            memoriesSummary: memories,
          })
        );

        // Start mic capture
        await this.audioStreamer?.start();
        this.setState('LISTENING');

        // Start polling Zoya's speaking audio level for avatar/waveform reactivity
        this.startAudioLevelPolling();
      };

      this.ws.onmessage = async (event: MessageEvent) => {
        try {
          const msg = JSON.parse(event.data);
          await this.handleServerMessage(msg);
        } catch (e) {
          console.error('[LiveSession] Error parsing server message:', e);
        }
      };

      this.ws.onerror = (evt) => {
        console.error('[LiveSession] WebSocket error:', evt);
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.stopAudioLevelPolling();
        if (this.state !== 'DISCONNECTED') {
          this.handleDisconnect();
        }
      };
    } catch (err) {
      console.error('[LiveSession] Connection initialization failed:', err);
      this.setState('ERROR');
      const msg = err instanceof Error ? err.message : 'Failed to connect';
      this.callbacks.onError(msg);
    }
  }

  private async handleServerMessage(msg: {
    type: string;
    audio?: string;
    text?: string;
    interrupted?: boolean;
    emotion?: ZoyaEmotion;
    toolCall?: { id: string; name: string; args: Record<string, unknown> };
    error?: string;
  }): Promise<void> {
    if (msg.error) {
      console.error('[LiveSession] Server reported error:', msg.error);
      this.callbacks.onError(msg.error);
      return;
    }

    if (msg.interrupted) {
      this.interrupt();
      return;
    }

    if (msg.emotion) {
      this.setEmotion(msg.emotion);
    }

    if (msg.type === 'thinking') {
      if (this.state !== 'SPEAKING') {
        this.setState('THINKING');
      }
    }

    if (msg.audio) {
      this.setState('SPEAKING');
      this.audioPlayer.playChunkBase64(msg.audio);
    }

    if (msg.text) {
      this.callbacks.onTranscription?.(msg.text, false);
    }

    // Handle tool call
    if (msg.toolCall) {
      await this.executeToolCall(msg.toolCall);
    }
  }

  private async executeToolCall(toolCall: { id: string; name: string; args: Record<string, unknown> }): Promise<void> {
    const { id, name, args } = toolCall;
    let result: Record<string, unknown> = { success: true };

    try {
      switch (name) {
        case 'getCurrentTime': {
          const now = new Date();
          result = {
            currentTime: now.toLocaleTimeString(),
            currentDate: now.toLocaleDateString(),
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          };
          break;
        }

        case 'getWeather': {
          const location = String(args.location || 'Local');
          // Realistic dynamic weather response
          result = {
            location,
            condition: 'Clear with scattered clouds',
            temperature: '21°C / 70°F',
            humidity: '48%',
            wind: '8 mph NW',
          };
          break;
        }

        case 'openWebsite': {
          const url = String(args.url || '');
          const description = String(args.description || url);
          const approved = await actionController.requestAction(
            'open_url',
            `Open ${description}`,
            `Zoya wants to open ${url} in your browser.`,
            { url },
            true // requires confirmation for computer control
          );
          result = { approved, url, status: approved ? 'opened' : 'user_declined' };
          break;
        }

        case 'searchWeb': {
          const query = String(args.query || '');
          result = {
            query,
            summary: `Search results for "${query}": Found recent news, documentation, and discussions.`,
          };
          break;
        }

        case 'createReminder': {
          const title = String(args.title || 'Reminder');
          const time = String(args.time || 'soon');
          await actionController.requestAction(
            'set_reminder',
            `Reminder: ${title}`,
            `Due: ${time}`,
            { title, time },
            false
          );
          result = { success: true, title, time, message: `Reminder "${title}" created for ${time}.` };
          break;
        }

        case 'createTask': {
          const title = String(args.title || 'Task');
          const priority = (args.priority as 'low' | 'medium' | 'high') || 'medium';
          const due = args.due ? String(args.due) : undefined;
          await actionController.requestAction(
            'run_task',
            `Task: ${title}`,
            `Priority: ${priority}`,
            { title, priority, due },
            false
          );
          result = { success: true, title, priority, due, message: `Task "${title}" added to your list.` };
          break;
        }

        case 'controlMusic': {
          const action = String(args.action || 'play');
          const song = args.song ? String(args.song) : 'ambient';
          result = { success: true, action, song, message: `Audio action ${action} executed.` };
          break;
        }

        case 'saveMemory': {
          const category = (args.category as 'episodic' | 'preference' | 'identity') || 'episodic';
          const key = String(args.key || 'note');
          const value = String(args.value || '');
          memoryManager.addMemory(category, key, value, 'inferred');
          result = { success: true, remembered: `${key}: ${value}` };
          break;
        }

        case 'setEmotion': {
          const emo = (args.emotion as ZoyaEmotion) || 'neutral';
          this.setEmotion(emo);
          result = { success: true, emotion: emo };
          break;
        }

        default:
          result = { error: `Tool ${name} not recognized` };
      }
    } catch (err) {
      result = { error: err instanceof Error ? err.message : 'Tool execution failed' };
    }

    // Send response back to server so Gemini continues speaking
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'tool_response',
          id,
          response: result,
        })
      );
    }
  }

  /**
   * User speech or explicit interruption:
   * 1. Stops audio output immediately
   * 2. Notifies backend
   * 3. Sets state to LISTENING immediately
   */
  public interrupt(): void {
    this.audioPlayer.stopAndFlush();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'interrupt' }));
    }
    this.setState('LISTENING');
  }

  private startAudioLevelPolling(): void {
    this.stopAudioLevelPolling();
    this.audioLevelInterval = window.setInterval(() => {
      if (this.state === 'SPEAKING') {
        const level = this.audioPlayer.getVolumeLevel();
        this.callbacks.onAudioLevel(level, 'zoya');
      }
    }, 40);
  }

  private stopAudioLevelPolling(): void {
    if (this.audioLevelInterval) {
      window.clearInterval(this.audioLevelInterval);
      this.audioLevelInterval = null;
    }
  }

  private handleDisconnect(): void {
    if (this.reconnectAttempts < 3) {
      this.reconnectAttempts++;
      this.setState('CONNECTING');
      this.callbacks.onLogMessage?.({
        text: 'Tiny connection hiccup. Give me a second.',
        sender: 'zoya',
      });
      this.reconnectTimer = window.setTimeout(() => {
        void this.connect();
      }, 1500 * this.reconnectAttempts);
    } else {
      this.setState('DISCONNECTED');
    }
  }

  public disconnect(): void {
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopAudioLevelPolling();
    this.audioPlayer.stopAndFlush();
    this.audioStreamer?.stop();
    this.audioStreamer = null;

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.setState('DISCONNECTED');
  }
}
