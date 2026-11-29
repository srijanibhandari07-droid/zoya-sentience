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
  type: 'open_url' | 'send_email' | 'delete_item' | 'run_task' | 'play_media' | 'set_reminder';
  title: string;
  description: string;
  params: Record<string, unknown>;
  requiresConfirmation: boolean;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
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
