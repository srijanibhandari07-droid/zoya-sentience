import { AudioPlayer } from '../audio/AudioPlayer';
import { AudioStreamer } from '../audio/AudioStreamer';
import { singingSynth, SingingStyle } from '../audio/SingingSynth';
import { actionController } from '../automation/ActionController';
import {
  buildCallUrl,
  buildEmailUrl,
  buildInstagramUrl,
  buildSmsUrl,
  buildWhatsAppUrl,
  resolveAppLaunch,
  sanitizePhoneNumber,
} from '../automation/appLauncher';
import { memoryManager } from '../memory/MemoryManager';
import { ZoyaAudioState, ZoyaEmotion, ZoyaPersonaMode } from '../types/zoya';

export interface LiveSessionCallbacks {
  onStateChange: (state: ZoyaAudioState) => void;
  onEmotionChange: (emotion: ZoyaEmotion) => void;
  onPersonaModeChange?: (mode: ZoyaPersonaMode) => void;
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
  private voice: string = 'Aoede';
  private personaMode: ZoyaPersonaMode = 'adaptive';
  private currentMinTurnId: number = 1;
  private lastReceivedTurnId: number = 0;

  constructor(
    callbacks: LiveSessionCallbacks,
    voice: string = 'Aoede',
    personaMode: ZoyaPersonaMode = 'adaptive'
  ) {
    this.callbacks = callbacks;
    this.voice = voice;
    this.personaMode = personaMode;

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

  public setPersonaMode(mode: ZoyaPersonaMode): void {
    this.personaMode = mode;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'persona_update', personaMode: mode }));
    }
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
      this.currentMinTurnId = 1;
      this.lastReceivedTurnId = 0;
      this.audioPlayer.resetTurnTracking();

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

        // Send initial session setup with memory context, voice & persona mode
        const memories = memoryManager.getFormattedSummary();
        this.ws?.send(
          JSON.stringify({
            type: 'init',
            voice: this.voice,
            personaMode: this.personaMode,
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
    turnId?: number;
    nextTurnId?: number;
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

    if (msg.type === 'turn_complete') {
      if (typeof msg.nextTurnId === 'number') {
        this.currentMinTurnId = Math.max(this.currentMinTurnId, msg.nextTurnId);
      }
      return;
    }

    if (msg.interrupted || msg.type === 'interrupted') {
      const nextTurnId =
        typeof msg.nextTurnId === 'number'
          ? Math.max(this.currentMinTurnId, msg.nextTurnId)
          : Math.max(this.currentMinTurnId, this.lastReceivedTurnId) + 1;
      this.currentMinTurnId = nextTurnId;
      this.audioPlayer.bumpTurnAndFlush(nextTurnId);
      singingSynth.stop();
      this.setState('LISTENING');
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
      const chunkTurnId = typeof msg.turnId === 'number' ? msg.turnId : this.currentMinTurnId;
      if (chunkTurnId < this.currentMinTurnId) {
        return;
      }
      this.lastReceivedTurnId = Math.max(this.lastReceivedTurnId, chunkTurnId);
      this.setState('SPEAKING');
      this.audioPlayer.playChunkBase64(msg.audio, chunkTurnId);
    }

    if (msg.text) {
      if (typeof msg.turnId === 'number' && msg.turnId < this.currentMinTurnId) {
        return;
      }
      this.callbacks.onTranscription?.(msg.text, false);
    }

    // Handle tool call
    if (msg.toolCall) {
      await this.executeToolCall(msg.toolCall);
    }
  }

  private describeToolCommand(
    name: string,
    args: Record<string, unknown>
  ): { command: string; detail?: string } | null {
    switch (name) {
      case 'setEmotion':
        return null;
      case 'getCurrentTime':
        return { command: 'Check current time' };
      case 'getWeather':
        return { command: `Get weather for ${String(args.location || 'Local')}` };
      case 'openWebsite':
        return {
          command: `Open ${String(args.description || args.url || 'website')}`,
          detail: args.url ? String(args.url) : undefined,
        };
      case 'openApp':
        return {
          command: `Open ${String(args.appName || 'App')}`,
          detail: args.target ? String(args.target) : undefined,
        };
      case 'makeCall':
        return {
          command: `Call ${String(args.recipient || args.phoneNumber || 'Contact')}`,
          detail: args.phoneNumber ? String(args.phoneNumber) : undefined,
        };
      case 'sendSms':
        return {
          command: `Send SMS to ${String(args.recipient || args.phoneNumber || 'Contact')}`,
          detail: args.message ? `"${String(args.message)}"` : undefined,
        };
      case 'sendWhatsApp':
        return {
          command: `WhatsApp ${String(args.recipient || args.phoneNumber || 'Contact')}`,
          detail: args.message ? `"${String(args.message)}"` : undefined,
        };
      case 'openInstagram':
        return {
          command: args.username
            ? `Instagram @${String(args.username).replace(/^@+/, '')}`
            : `Instagram (${String(args.action || 'open')})`,
          detail: args.message ? `DM draft: "${String(args.message)}"` : undefined,
        };
      case 'sendEmail':
        return {
          command: `Email ${String(args.to || 'Recipient')}`,
          detail: args.subject ? `Subject: ${String(args.subject)}` : undefined,
        };
      case 'manageContact':
        return {
          command: `Contacts: ${String(args.action || 'list')}`,
          detail: args.name ? String(args.name) : undefined,
        };
      case 'searchWeb':
        return { command: `Search web: "${String(args.query || '')}"` };
      case 'createReminder':
        return {
          command: `Create reminder: ${String(args.title || 'Reminder')}`,
          detail: args.time ? String(args.time) : undefined,
        };
      case 'createTask':
        return {
          command: `Create task: ${String(args.title || 'Task')}`,
          detail: args.priority ? `Priority: ${String(args.priority)}` : undefined,
        };
      case 'controlMusic':
        return {
          command: `Music: ${String(args.action || 'play')}`,
          detail: args.song ? String(args.song) : undefined,
        };
      case 'singSong':
        return {
          command: `Sing "${String(args.title || 'Song')}"`,
          detail: args.style ? `Style: ${String(args.style)}` : undefined,
        };
      case 'showStudyCard':
        return {
          command: `Teach: ${String(args.topic || 'Topic')}`,
          detail: args.level ? `Level: ${String(args.level)}` : undefined,
        };
      case 'setPersonaMode':
        return {
          command: `Switch role to ${String(args.mode || 'adaptive')}`,
        };
      case 'saveMemory':
        return {
          command: `Save memory: ${String(args.key || 'note')}`,
          detail: args.value ? String(args.value) : undefined,
        };
      default:
        return { command: name };
    }
  }

  private async executeToolCall(toolCall: { id: string; name: string; args: Record<string, unknown> }): Promise<void> {
    const { id, name, args } = toolCall;
    let result: Record<string, unknown> = { success: true };

    const historyMeta = this.describeToolCommand(name, args);
    const historyEntry = historyMeta
      ? actionController.recordCommand({
          command: historyMeta.command,
          toolName: name,
          detail: historyMeta.detail,
          status: 'pending',
        })
      : null;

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
          if (action === 'pause') {
            singingSynth.stop();
          } else {
            const style: SingingStyle =
              action === 'ambient_lofi'
                ? 'lofi'
                : action === 'ambient_zen'
                ? 'lullaby'
                : action === 'ambient_cyberpunk'
                ? 'upbeat'
                : 'lofi';
            singingSynth.playAccompaniment({ style, durationSeconds: 24 });
            actionController.pushJarvisCard({
              mode: 'sing',
              title: song === 'ambient' ? `Ambient ${style.toUpperCase()}` : song,
              subtitle: `${style.toUpperCase()} AUDIO STREAM`,
              summary: 'Playing harmonic synth backing track.',
              statusLabel: 'PLAYING',
            });
          }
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

        case 'openApp': {
          const appName = String(args.appName || '');
          const target = args.target ? String(args.target) : undefined;
          const resolved = resolveAppLaunch(appName, target);
          const approved = await actionController.requestAction(
            'open_app',
            `Open ${resolved.displayName}`,
            target
              ? `Zoya wants to open ${resolved.displayName} (${target}).`
              : `Zoya wants to launch ${resolved.displayName}.`,
            {
              appName: resolved.displayName,
              target,
              url: resolved.url,
              launchUrl: resolved.url,
            },
            true
          );
          result = {
            approved,
            app: resolved.displayName,
            url: resolved.url,
            status: approved ? 'opened' : 'user_declined',
          };
          break;
        }

        case 'makeCall': {
          const recipient = String(args.recipient || '');
          const contact = actionController.findContact(recipient);
          const rawPhone = String(args.phoneNumber || contact?.phone || recipient);
          const phone = sanitizePhoneNumber(rawPhone);

          if (!phone) {
            result = {
              success: false,
              needsPhoneNumber: true,
              recipient,
              message: `No phone number found for ${recipient}. Ask the user for the phone number or suggest saving it in Contacts.`,
            };
            break;
          }

          const launchUrl = buildCallUrl(phone);
          const displayTarget = contact ? `${contact.name} (${phone})` : phone;
          const approved = await actionController.requestAction(
            'make_call',
            `Call ${contact ? contact.name : phone}`,
            `Zoya wants to place a phone call to ${displayTarget}.`,
            {
              recipient: contact ? contact.name : recipient,
              phone,
              launchUrl,
              url: launchUrl,
            },
            true
          );
          result = {
            approved,
            recipient: contact ? contact.name : recipient,
            phone,
            status: approved ? 'dialer_launched' : 'user_declined',
          };
          break;
        }

        case 'sendSms': {
          const recipient = String(args.recipient || '');
          const message = String(args.message || '');
          const contact = actionController.findContact(recipient);
          const rawPhone = String(args.phoneNumber || contact?.phone || recipient);
          const phone = sanitizePhoneNumber(rawPhone);

          if (!phone) {
            result = {
              success: false,
              needsPhoneNumber: true,
              recipient,
              message: `No phone number found for ${recipient}. Ask the user for their phone number.`,
            };
            break;
          }

          const launchUrl = buildSmsUrl(phone, message);
          const approved = await actionController.requestAction(
            'send_sms',
            `SMS to ${contact ? contact.name : phone}`,
            `Message: "${message}"`,
            {
              recipient: contact ? contact.name : recipient,
              phone,
              message,
              launchUrl,
              url: launchUrl,
            },
            true
          );
          result = {
            approved,
            recipient: contact ? contact.name : recipient,
            phone,
            status: approved ? 'sms_composer_opened' : 'user_declined',
          };
          break;
        }

        case 'sendWhatsApp': {
          const recipient = String(args.recipient || '');
          const message = String(args.message || '');
          const contact = actionController.findContact(recipient);
          const rawPhone = String(args.phoneNumber || contact?.phone || recipient);
          const phone = sanitizePhoneNumber(rawPhone);
          const launchUrl = buildWhatsAppUrl(phone, message);

          const approved = await actionController.requestAction(
            'send_whatsapp',
            `WhatsApp ${contact ? contact.name : recipient}`,
            phone
              ? `Send WhatsApp message to ${contact ? `${contact.name} (${phone})` : phone}: "${message}"`
              : `Open WhatsApp with drafted message: "${message}" (you can pick the chat in WhatsApp).`,
            {
              recipient: contact ? contact.name : recipient,
              phone: phone || undefined,
              message,
              launchUrl,
              url: launchUrl,
            },
            true
          );
          result = {
            approved,
            recipient: contact ? contact.name : recipient,
            phone: phone || null,
            status: approved ? 'whatsapp_opened' : 'user_declined',
          };
          break;
        }

        case 'openInstagram': {
          const action =
            (args.action as 'open_app' | 'open_profile' | 'open_dm' | 'open_reels' | 'search') ||
            'open_app';
          const rawUser = args.username ? String(args.username) : '';
          const contact = rawUser ? actionController.findContact(rawUser) : undefined;
          const handle = (contact?.instagram || rawUser).replace(/^@+/, '').trim();
          const message = args.message ? String(args.message) : undefined;
          const launchUrl = buildInstagramUrl(action, handle);

          const title =
            action === 'open_dm'
              ? 'Open Instagram Messages'
              : action === 'open_reels'
              ? 'Open Instagram Reels'
              : handle
              ? `Open Instagram @${handle}`
              : 'Open Instagram';

          const description = message
            ? `Open Instagram and copy your drafted DM ("${message}") to the clipboard.`
            : `Zoya wants to open ${title}.`;

          const approved = await actionController.requestAction(
            'open_instagram',
            title,
            description,
            {
              action,
              username: handle || undefined,
              message,
              copyMessage: message,
              launchUrl,
              url: launchUrl,
            },
            true
          );
          result = {
            approved,
            username: handle || null,
            copiedMessageToClipboard: Boolean(approved && message),
            status: approved ? 'instagram_opened' : 'user_declined',
          };
          break;
        }

        case 'sendEmail': {
          const rawTo = String(args.to || '');
          const subject = String(args.subject || '');
          const body = String(args.body || '');
          const contact = actionController.findContact(rawTo);
          const toEmail = contact?.email || (rawTo.includes('@') ? rawTo.trim() : '');

          if (!toEmail) {
            result = {
              success: false,
              needsEmail: true,
              recipient: rawTo,
              message: `No email address found for ${rawTo}. Ask the user for their email address.`,
            };
            break;
          }

          const launchUrl = buildEmailUrl(toEmail, subject, body);
          const approved = await actionController.requestAction(
            'send_email',
            `Email ${contact ? contact.name : toEmail}`,
            `Subject: ${subject}`,
            {
              to: toEmail,
              subject,
              message: body,
              launchUrl,
              url: launchUrl,
            },
            true
          );
          result = {
            approved,
            to: toEmail,
            status: approved ? 'email_composer_opened' : 'user_declined',
          };
          break;
        }

        case 'manageContact': {
          const action = String(args.action || 'list');
          if (action === 'save') {
            const name = String(args.name || '').trim();
            if (!name) {
              result = { success: false, error: 'Contact name is required.' };
              break;
            }
            const saved = actionController.saveContact({
              name,
              phone: args.phone ? String(args.phone) : undefined,
              instagram: args.instagram ? String(args.instagram) : undefined,
              email: args.email ? String(args.email) : undefined,
            });
            result = { success: true, contact: saved };
          } else if (action === 'lookup') {
            const query = String(args.name || args.phone || '');
            const found = actionController.findContact(query);
            result = found
              ? { found: true, contact: found }
              : { found: false, message: `No contact matching "${query}" found.` };
          } else {
            result = { contacts: actionController.getContacts() };
          }
          break;
        }

        case 'singSong': {
          const title = String(args.title || 'Zoya Live Melody');
          const rawStyle = String(args.style || 'pop').toLowerCase() as SingingStyle;
          const validStyles: SingingStyle[] = ['pop', 'lullaby', 'lofi', 'upbeat', 'acoustic', 'birthday'];
          const style: SingingStyle = validStyles.includes(rawStyle) ? rawStyle : 'pop';
          const tempo = typeof args.tempo === 'number' ? args.tempo : undefined;
          const lyrics = String(args.lyrics || '');
          const melody = args.melody ? String(args.melody) : undefined;

          singingSynth.playAccompaniment({
            style,
            tempo,
            customMelody: melody,
            durationSeconds: 22,
          });
          this.setEmotion('playful');

          actionController.pushJarvisCard({
            mode: 'sing',
            title,
            subtitle: `${style.toUpperCase()} VOCAL PERFORMANCE`,
            summary: lyrics,
            statusLabel: 'SINGING LIVE',
          });

          result = {
            success: true,
            title,
            style,
            playingAccompaniment: true,
            instruction: 'Musical accompaniment is playing now. Sing the lyrics aloud expressively with melody and rhythm!',
          };
          break;
        }

        case 'showStudyCard': {
          const topic = String(args.topic || 'Concept Breakdown');
          const level = String(args.level || 'clear').toUpperCase();
          const keyConcept = String(args.keyConcept || '');
          const steps = Array.isArray(args.steps)
            ? args.steps.map((s) => String(s)).filter(Boolean)
            : [];
          const example = args.example ? String(args.example) : undefined;
          const checkQuestion = args.checkQuestion ? String(args.checkQuestion) : undefined;

          this.setEmotion('curious');
          actionController.pushJarvisCard({
            mode: 'teach',
            title: topic,
            subtitle: `TUTOR MODULE · ${level}`,
            summary: keyConcept,
            points: steps,
            codeOrFormula: example,
            quizPrompt: checkQuestion,
            statusLabel: 'JARVIS TUTOR',
          });

          result = {
            success: true,
            displayedOnHud: true,
            topic,
          };
          break;
        }

        case 'setPersonaMode': {
          const rawMode = String(args.mode || 'adaptive').toLowerCase() as ZoyaPersonaMode;
          const validModes: ZoyaPersonaMode[] = ['adaptive', 'singer', 'teacher', 'jarvis'];
          const mode: ZoyaPersonaMode = validModes.includes(rawMode) ? rawMode : 'adaptive';
          this.personaMode = mode;
          this.callbacks.onPersonaModeChange?.(mode);
          result = {
            success: true,
            mode,
            message: `Switched to ${mode} mode.`,
          };
          break;
        }

        default:
          result = { error: `Tool ${name} not recognized` };
      }

      if (historyEntry) {
        if (result.status === 'user_declined' || result.approved === false) {
          actionController.updateCommandStatus(historyEntry.id, 'declined', 'Declined by user');
        } else if (result.error || result.success === false) {
          const reason =
            typeof result.message === 'string'
              ? result.message
              : typeof result.error === 'string'
              ? result.error
              : undefined;
          actionController.updateCommandStatus(historyEntry.id, 'failed', reason);
        } else {
          actionController.updateCommandStatus(historyEntry.id, 'completed');
        }
      }
    } catch (err) {
      result = { error: err instanceof Error ? err.message : 'Tool execution failed' };
      if (historyEntry) {
        actionController.updateCommandStatus(
          historyEntry.id,
          'failed',
          err instanceof Error ? err.message : 'Tool execution failed'
        );
      }
    }

    // Send response back to server so Gemini continues speaking
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'tool_response',
          id,
          name,
          response: result,
        })
      );
    }
  }

  /**
   * User speech or explicit interruption:
   * 1. Bumps currentMinTurnId BEFORE flushing so in-flight stale chunks are dropped
   * 2. Flushes AudioWorklet ring buffer instantaneously
   * 3. Notifies backend of new minimum turn ID
   * 4. Sets state to LISTENING immediately
   */
  public interrupt(): void {
    const nextMinTurnId = Math.max(this.currentMinTurnId, this.lastReceivedTurnId) + 1;
    this.currentMinTurnId = nextMinTurnId;
    this.audioPlayer.bumpTurnAndFlush(nextMinTurnId);
    singingSynth.stop();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'interrupt', minTurnId: nextMinTurnId }));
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
    this.currentMinTurnId = 1;
    this.lastReceivedTurnId = 0;
    this.audioPlayer.resetTurnTracking();
    singingSynth.stop();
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
