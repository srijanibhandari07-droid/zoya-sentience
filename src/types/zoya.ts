export type ZoyaAudioState =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'INTERRUPTED'
  | 'ERROR';

export type ZoyaEmotion =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'confused'
  | 'frustrated'
  | 'curious'
  | 'serious'
  | 'concerned'
  | 'playful';

export type ZoyaPersonaMode = 'adaptive' | 'singer' | 'teacher' | 'jarvis';

export interface ZoyaMemoryItem {
  id: string;
  category: 'short_term' | 'episodic' | 'preference' | 'identity';
  key: string;
  value: string;
  timestamp: number;
  source?: 'user' | 'inferred' | 'system';
}

export interface ZoyaActionRequest {
  id: string;
  type:
    | 'open_url'
    | 'open_app'
    | 'make_call'
    | 'send_sms'
    | 'send_whatsapp'
    | 'open_instagram'
    | 'send_email'
    | 'sing_song'
    | 'teach_topic'
    | 'delete_item'
    | 'run_task'
    | 'play_media'
    | 'set_reminder';
  title: string;
  description: string;
  params: Record<string, unknown>;
  requiresConfirmation: boolean;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  timestamp: number;
}

export interface JarvisCard {
  id: string;
  mode: 'teach' | 'action' | 'sing' | 'system';
  title: string;
  subtitle?: string;
  summary?: string;
  points?: string[];
  codeOrFormula?: string;
  quizPrompt?: string;
  launchUrl?: string;
  statusLabel?: string;
  timestamp: number;
}

export interface ZoyaContact {
  id: string;
  name: string;
  phone?: string;
  instagram?: string;
  email?: string;
  createdAt: number;
}

export interface ZoyaCommandHistoryItem {
  id: string;
  command: string;
  toolName: string;
  detail?: string;
  status: 'completed' | 'pending' | 'declined' | 'failed';
  timestamp: number;
}

export interface ZoyaTask {
  id: string;
  title: string;
  priority: 'low' | 'medium' | 'high';
  dueDate?: string;
  completed: boolean;
  createdAt: number;
}

export interface ZoyaReminder {
  id: string;
  title: string;
  dueTime: string;
  active: boolean;
  createdAt: number;
}

export interface ZoyaLogMessage {
  id: string;
  timestamp: number;
  sender: 'user' | 'zoya' | 'system';
  text?: string;
  audioDurationMs?: number;
  emotion?: ZoyaEmotion;
  interrupted?: boolean;
}

export interface AudioSettings {
  voice: 'Kore' | 'Zephyr' | 'Puck' | 'Fenrir' | 'Aoede';
  inputGain: number;
  noiseSuppression: boolean;
  echoCancellation: boolean;
  vadSensitivity: number; // 0.0 to 1.0 (threshold for user speech detection)
}
