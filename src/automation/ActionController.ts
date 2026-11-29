import { ZoyaActionRequest, ZoyaReminder, ZoyaTask } from '../types/zoya';

type ActionCallback = (action: ZoyaActionRequest) => void;

export class ActionController {
  private tasks: ZoyaTask[] = [];
  private reminders: ZoyaReminder[] = [];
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
    } catch {
      // ignore
    }
  }

  private saveState(): void {
    try {
      localStorage.setItem('zoya_tasks', JSON.stringify(this.tasks));
      localStorage.setItem('zoya_reminders', JSON.stringify(this.reminders));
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

  public getTasks(): ZoyaTask[] {
    return [...this.tasks];
  }

  public getReminders(): ZoyaReminder[] {
    return [...this.reminders];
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
    return new Promise((resolve) => {
      const action: ZoyaActionRequest = {
        id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        type,
        title,
        description,
        params,
        requiresConfirmation,
        status: requiresConfirmation ? 'pending' : 'approved',
        timestamp: Date.now(),
      };

      if (!requiresConfirmation) {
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
        case 'open_url': {
          const url = String(action.params.url || '');
          if (url && (url.startsWith('https://') || url.startsWith('http://'))) {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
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
