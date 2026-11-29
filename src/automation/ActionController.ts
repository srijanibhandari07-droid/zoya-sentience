import {
  JarvisCard,
  ZoyaActionRequest,
  ZoyaCommandHistoryItem,
  ZoyaContact,
  ZoyaReminder,
  ZoyaTask,
} from '../types/zoya';
import { launchUri } from './appLauncher';

type ActionCallback = (action: ZoyaActionRequest) => void;

export class ActionController {
  private tasks: ZoyaTask[] = [];
  private reminders: ZoyaReminder[] = [];
  private contacts: ZoyaContact[] = [];
  private commandHistory: ZoyaCommandHistoryItem[] = [];
  private jarvisCards: JarvisCard[] = [];
  private autoExecute: boolean = true;
  private pendingAction: ZoyaActionRequest | null = null;
  private actionListeners: ActionCallback[] = [];
  private stateChangeListeners: Array<() => void> = [];

  constructor() {
    this.loadState();
  }

  private loadState(): void {
    try {
      const savedTasks = localStorage.getItem('zoya_tasks');
      if (savedTasks) this.tasks = JSON.parse(savedTasks);

      const savedReminders = localStorage.getItem('zoya_reminders');
      if (savedReminders) this.reminders = JSON.parse(savedReminders);

      const savedContacts = localStorage.getItem('zoya_contacts');
      if (savedContacts) this.contacts = JSON.parse(savedContacts);

      const savedHistory = localStorage.getItem('zoya_command_history');
      if (savedHistory) this.commandHistory = JSON.parse(savedHistory);

      const savedAuto = localStorage.getItem('zoya_auto_execute');
      if (savedAuto !== null) {
        this.autoExecute = savedAuto === 'true';
      }
    } catch {
      // ignore
    }
  }

  private saveState(): void {
    try {
      localStorage.setItem('zoya_tasks', JSON.stringify(this.tasks));
      localStorage.setItem('zoya_reminders', JSON.stringify(this.reminders));
      localStorage.setItem('zoya_contacts', JSON.stringify(this.contacts));
      localStorage.setItem('zoya_command_history', JSON.stringify(this.commandHistory));
      localStorage.setItem('zoya_auto_execute', String(this.autoExecute));
    } catch (e) {
      console.error('Failed to save action state:', e);
    }
    this.notifyStateChange();
  }

  public subscribePendingAction(cb: ActionCallback): () => void {
    this.actionListeners.push(cb);
    return () => {
      this.actionListeners = this.actionListeners.filter((l) => l !== cb);
    };
  }

  public subscribeStateChange(cb: () => void): () => void {
    this.stateChangeListeners.push(cb);
    return () => {
      this.stateChangeListeners = this.stateChangeListeners.filter((l) => l !== cb);
    };
  }

  private notifyStateChange(): void {
    this.stateChangeListeners.forEach((fn) => fn());
  }

  public getAutoExecute(): boolean {
    return this.autoExecute;
  }

  public setAutoExecute(enabled: boolean): void {
    this.autoExecute = enabled;
    this.saveState();
  }

  public getCommandHistory(): ZoyaCommandHistoryItem[] {
    return [...this.commandHistory];
  }

  public recordCommand(
    item: Omit<ZoyaCommandHistoryItem, 'id' | 'timestamp'>
  ): ZoyaCommandHistoryItem {
    const entry: ZoyaCommandHistoryItem = {
      ...item,
      id: `cmd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
    };
    this.commandHistory = [entry, ...this.commandHistory].slice(0, 50);
    this.saveState();
    return entry;
  }

  public updateCommandStatus(
    id: string,
    status: ZoyaCommandHistoryItem['status'],
    detail?: string
  ): void {
    const target = this.commandHistory.find((item) => item.id === id);
    if (!target) return;
    target.status = status;
    if (detail !== undefined) {
      target.detail = detail;
    }
    this.saveState();
  }

  public clearCommandHistory(): void {
    this.commandHistory = [];
    this.saveState();
  }

  public getJarvisCards(): JarvisCard[] {
    return [...this.jarvisCards];
  }

  public pushJarvisCard(card: Omit<JarvisCard, 'id' | 'timestamp'>): JarvisCard {
    const newCard: JarvisCard = {
      ...card,
      id: `jvs_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
    };
    // Keep only latest 3 cards (replacing prior card of same sing/teach mode so stage stays clean)
    const filtered =
      card.mode === 'teach' || card.mode === 'sing'
        ? this.jarvisCards.filter((c) => c.mode !== card.mode)
        : this.jarvisCards;
    this.jarvisCards = [newCard, ...filtered].slice(0, 3);
    this.notifyStateChange();
    return newCard;
  }

  public dismissJarvisCard(cardId: string): void {
    this.jarvisCards = this.jarvisCards.filter((c) => c.id !== cardId);
    this.notifyStateChange();
  }

  public getTasks(): ZoyaTask[] {
    return [...this.tasks];
  }

  public getReminders(): ZoyaReminder[] {
    return [...this.reminders];
  }

  public getContacts(): ZoyaContact[] {
    return [...this.contacts];
  }

  public findContact(query: string): ZoyaContact | undefined {
    const q = query.trim().toLowerCase();
    if (!q) return undefined;
    return this.contacts.find(
      (c) =>
        c.name.toLowerCase() === q ||
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.replace(/\D/g, '').endsWith(q.replace(/\D/g, '')) && q.replace(/\D/g, '').length >= 4)
    );
  }

  public saveContact(input: {
    name: string;
    phone?: string;
    instagram?: string;
    email?: string;
  }): ZoyaContact {
    const cleanName = input.name.trim();
    const existing = this.contacts.find(
      (c) => c.name.toLowerCase() === cleanName.toLowerCase()
    );

    if (existing) {
      if (input.phone !== undefined && input.phone.trim()) existing.phone = input.phone.trim();
      if (input.instagram !== undefined && input.instagram.trim()) {
        existing.instagram = input.instagram.trim().replace(/^@+/, '');
      }
      if (input.email !== undefined && input.email.trim()) existing.email = input.email.trim();
      this.saveState();
      return existing;
    }

    const created: ZoyaContact = {
      id: `cnt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: cleanName,
      phone: input.phone?.trim() || undefined,
      instagram: input.instagram?.trim().replace(/^@+/, '') || undefined,
      email: input.email?.trim() || undefined,
      createdAt: Date.now(),
    };
    this.contacts.unshift(created);
    this.saveState();
    return created;
  }

  public deleteContact(contactId: string): void {
    this.contacts = this.contacts.filter((c) => c.id !== contactId);
    this.saveState();
  }

  public getPendingAction(): ZoyaActionRequest | null {
    return this.pendingAction;
  }

  public requestAction(
    type: ZoyaActionRequest['type'],
    title: string,
    description: string,
    params: Record<string, unknown>,
    requiresConfirmation: boolean = false
  ): Promise<boolean> {
    const needsModal = requiresConfirmation && !this.autoExecute;

    return new Promise((resolve) => {
      const action: ZoyaActionRequest = {
        id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        type,
        title,
        description,
        params,
        requiresConfirmation: needsModal,
        status: needsModal ? 'pending' : 'approved',
        timestamp: Date.now(),
      };

      if (!needsModal) {
        this.executeAction(action);
        resolve(true);
        return;
      }

      this.pendingAction = action;
      this.actionListeners.forEach((fn) => fn(action));
      this.notifyStateChange();

      // We resolve when user accepts or rejects via resolvePendingAction
      (action as unknown as { _resolve: (v: boolean) => void })._resolve = resolve;
    });
  }

  public resolvePendingAction(approved: boolean): void {
    if (!this.pendingAction) return;

    const action = this.pendingAction;
    const resolver = (action as unknown as { _resolve?: (v: boolean) => void })._resolve;

    if (approved) {
      action.status = 'approved';
      this.executeAction(action);
      resolver?.(true);
    } else {
      action.status = 'rejected';
      resolver?.(false);
    }

    this.pendingAction = null;
    this.notifyStateChange();
  }

  public executeAction(action: ZoyaActionRequest): void {
    try {
      action.status = 'executed';
      switch (action.type) {
        case 'open_url':
        case 'open_app':
        case 'make_call':
        case 'send_sms':
        case 'send_whatsapp':
        case 'open_instagram':
        case 'send_email': {
          const url = String(action.params.launchUrl || action.params.url || '');
          const draftMessage = action.params.copyMessage
            ? String(action.params.copyMessage)
            : '';
          if (draftMessage && navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(draftMessage).catch(() => {});
          }
          if (url) {
            launchUri(url);
          }
          const statusLabels: Record<string, string> = {
            open_url: 'WEB LINK DISPATCHED',
            open_app: 'APP LAUNCHED',
            make_call: 'DIALING CALL',
            send_sms: 'SMS COMPOSER READY',
            send_whatsapp: 'WHATSAPP DISPATCHED',
            open_instagram: 'INSTAGRAM ACTIVE',
            send_email: 'EMAIL COMPOSER READY',
          };
          this.pushJarvisCard({
            mode: 'action',
            title: action.title,
            subtitle: statusLabels[action.type] || 'EXECUTED',
            summary: action.description,
            launchUrl: url || undefined,
            statusLabel: this.autoExecute ? 'AUTO-EXECUTED' : 'APPROVED',
          });
          break;
        }
        case 'set_reminder': {
          const title = String(action.params.title || 'Reminder');
          const time = String(action.params.time || 'Soon');
          this.reminders.unshift({
            id: `rem_${Date.now()}`,
            title,
            dueTime: time,
            active: true,
            createdAt: Date.now(),
          });
          this.saveState();
          break;
        }
        case 'run_task': {
          const title = String(action.params.title || 'Task');
          const priority = (action.params.priority as 'low' | 'medium' | 'high') || 'medium';
          const due = action.params.due ? String(action.params.due) : undefined;
          this.tasks.unshift({
            id: `task_${Date.now()}`,
            title,
            priority,
            dueDate: due,
            completed: false,
            createdAt: Date.now(),
          });
          this.saveState();
          break;
        }
        default:
          console.log('[ActionController] Executed:', action);
      }
    } catch (e) {
      console.error('[ActionController] Failed to execute action:', e);
    }
  }

  public toggleTask(taskId: string): void {
    const task = this.tasks.find((t) => t.id === taskId);
    if (task) {
      task.completed = !task.completed;
      this.saveState();
    }
  }

  public deleteTask(taskId: string): void {
    this.tasks = this.tasks.filter((t) => t.id !== taskId);
    this.saveState();
  }

  public deleteReminder(reminderId: string): void {
    this.reminders = this.reminders.filter((r) => r.id !== reminderId);
    this.saveState();
  }
}

export const actionController = new ActionController();
