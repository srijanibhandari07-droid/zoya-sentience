import { ZoyaMemoryItem } from '../types/zoya';

const DEFAULT_MEMORIES: ZoyaMemoryItem[] = [
  {
    id: 'mem_seed_1',
    category: 'episodic',
    key: 'project_focus',
    value: 'User is building an advanced voice assistant web app named Zoya with real-time audio and animated character presence.',
    timestamp: Date.now() - 86400000 * 2,
    source: 'user',
  },
  {
    id: 'mem_seed_2',
    category: 'preference',
    key: 'communication_style',
    value: 'Prefers sharp, witty, intelligent conversation with natural fillers and quick reasoning instead of corporate pleasantries.',
    timestamp: Date.now() - 86400000,
    source: 'user',
  },
  {
    id: 'mem_seed_3',
    category: 'identity',
    key: 'user_vibe',
    value: 'Creative developer interested in futuristic AI, clean UX, and audio engineering.',
    timestamp: Date.now() - 86400000 * 3,
    source: 'inferred',
  },
];

const MEMORY_STORAGE_KEY = 'zoya_ai_persistent_memories_v1';
const MEMORY_ENABLED_KEY = 'zoya_ai_memory_enabled';

export class MemoryManager {
  private memories: ZoyaMemoryItem[] = [];
  private isEnabled: boolean = true;
  private listeners: Array<(memories: ZoyaMemoryItem[]) => void> = [];

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      const storedEnabled = localStorage.getItem(MEMORY_ENABLED_KEY);
      this.isEnabled = storedEnabled === null ? true : storedEnabled === 'true';

      const stored = localStorage.getItem(MEMORY_STORAGE_KEY);
      if (stored) {
        this.memories = JSON.parse(stored);
      } else {
        this.memories = [...DEFAULT_MEMORIES];
        this.save();
      }
    } catch {
      this.memories = [...DEFAULT_MEMORIES];
    }
  }

  private save(): void {
    try {
      localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(this.memories));
      localStorage.setItem(MEMORY_ENABLED_KEY, String(this.isEnabled));
      this.notify();
    } catch (e) {
      console.error('[MemoryManager] Failed to save memories to localStorage:', e);
    }
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn([...this.memories]));
  }

  public subscribe(listener: (memories: ZoyaMemoryItem[]) => void): () => void {
    this.listeners.push(listener);
    listener([...this.memories]);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public getMemories(): ZoyaMemoryItem[] {
    return [...this.memories];
  }

  public getEnabled(): boolean {
    return this.isEnabled;
  }

  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    this.save();
  }

  public addMemory(category: ZoyaMemoryItem['category'], key: string, value: string, source: ZoyaMemoryItem['source'] = 'user'): ZoyaMemoryItem {
    const existingIndex = this.memories.findIndex((m) => m.category === category && m.key.toLowerCase() === key.toLowerCase());
    const item: ZoyaMemoryItem = {
      id: `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      category,
      key,
      value,
      timestamp: Date.now(),
      source,
    };

    if (existingIndex >= 0) {
      this.memories[existingIndex] = item;
    } else {
      this.memories.unshift(item);
    }
    this.save();
    return item;
  }

  public deleteMemory(id: string): void {
    this.memories = this.memories.filter((m) => m.id !== id);
    this.save();
  }

  public clearAll(): void {
    this.memories = [];
    this.save();
  }

  public resetToDefault(): void {
    this.memories = [...DEFAULT_MEMORIES];
    this.save();
  }

  public getFormattedSummary(): string {
    if (!this.isEnabled || this.memories.length === 0) {
      return '';
    }
    return this.memories
      .map((m) => `- [${m.category.toUpperCase()}] ${m.key}: ${m.value}`)
      .join('\n');
  }
}

export const memoryManager = new MemoryManager();
