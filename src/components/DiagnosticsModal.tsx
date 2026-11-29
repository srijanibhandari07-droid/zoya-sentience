import React, { useState } from 'react';
import { X, Sliders, CheckSquare, Bell, Terminal, Volume2, Sparkles } from 'lucide-react';
import { actionController } from '../automation/ActionController';
import { ZoyaReminder, ZoyaTask } from '../types/zoya';

interface DiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  voice: string;
  onVoiceChange: (voice: string) => void;
  tasks: ZoyaTask[];
  reminders: ZoyaReminder[];
  logs: Array<{ text: string; sender: 'user' | 'zoya' | 'system' }>;
}

export const DiagnosticsModal: React.FC<DiagnosticsModalProps> = ({
  isOpen,
  onClose,
  voice,
  onVoiceChange,
  tasks,
  reminders,
  logs,
}) => {
  const [tab, setTab] = useState<'voice' | 'tasks' | 'reminders' | 'logs'>('voice');

  if (!isOpen) return null;

  const voices = [
    { id: 'Kore', name: 'Kore (Default)', tone: 'Youthful, warm, energetic, and expressive' },
    { id: 'Zephyr', name: 'Zephyr', tone: 'Confident, clear, slightly witty, and modern' },
    { id: 'Aoede', name: 'Aoede', tone: 'Melodic, playful, and dynamic' },
    { id: 'Puck', name: 'Puck', tone: 'Spontaneous, spirited, and playful' },
    { id: 'Fenrir', name: 'Fenrir', tone: 'Deep, calm, and grounded' },
  ];

  return (
    <div
      id="zoya-diagnostics-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        id="zoya-diagnostics-modal"
        className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-2xl bg-[#0c0c16] border border-violet-500/20 shadow-2xl text-white overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-violet-600/20 text-violet-400 border border-violet-500/20">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Zoya Control Center</h2>
              <p className="text-xs text-zinc-400">Voice settings, automation tasks & system logs</p>
            </div>
          </div>
          <button
            id="zoya-diagnostics-close-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1.5 px-6 py-3 bg-black/30 border-b border-white/5">
          <button
            onClick={() => setTab('voice')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs capitalize transition-colors cursor-pointer ${
              tab === 'voice'
                ? 'bg-violet-600 text-white font-medium shadow-sm'
                : 'text-zinc-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            Voice Profile
          </button>
          <button
            onClick={() => setTab('tasks')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs capitalize transition-colors cursor-pointer ${
              tab === 'tasks'
                ? 'bg-violet-600 text-white font-medium shadow-sm'
                : 'text-zinc-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Tasks ({tasks.length})
          </button>
          <button
            onClick={() => setTab('reminders')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs capitalize transition-colors cursor-pointer ${
              tab === 'reminders'
                ? 'bg-violet-600 text-white font-medium shadow-sm'
                : 'text-zinc-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            Reminders ({reminders.length})
          </button>
          <button
            onClick={() => setTab('logs')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs capitalize transition-colors cursor-pointer ${
              tab === 'logs'
                ? 'bg-violet-600 text-white font-medium shadow-sm'
                : 'text-zinc-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            Activity ({logs.length})
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {tab === 'voice' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-violet-950/20 border border-violet-500/20 text-xs text-zinc-300 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
                <p>
                  Zoya utilizes Gemini Live audio synthesis at 24kHz. Changing voice updates the next live session stream.
                </p>
              </div>

              <div className="space-y-2">
                {voices.map((v) => (
                  <label
                    key={v.id}
                    className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                      voice === v.id
                        ? 'bg-violet-600/15 border-violet-500/50 shadow-md'
                        : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-white">{v.name}</div>
                      <div className="text-[11px] text-zinc-400">{v.tone}</div>
                    </div>
                    <input
                      type="radio"
                      name="zoya_voice"
                      value={v.id}
                      checked={voice === v.id}
                      onChange={() => onVoiceChange(v.id)}
                      className="text-violet-600 focus:ring-0 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {tab === 'tasks' && (
            <div className="space-y-2">
              {tasks.length === 0 ? (
                <div className="text-center py-10 text-zinc-500 text-xs">
                  No automated tasks created yet. Ask Zoya: &quot;Create a study task for tomorrow&quot;
                </div>
              ) : (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={task.completed}
                        onChange={() => actionController.toggleTask(task.id)}
                        className="rounded border-zinc-700 bg-zinc-800 text-violet-600 cursor-pointer"
                      />
                      <span className={`text-xs ${task.completed ? 'line-through text-zinc-500' : 'text-zinc-200'}`}>
                        {task.title}
                      </span>
                    </div>
                    <button
                      onClick={() => actionController.deleteTask(task.id)}
                      className="text-xs text-zinc-500 hover:text-rose-400 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'reminders' && (
            <div className="space-y-2">
              {reminders.length === 0 ? (
                <div className="text-center py-10 text-zinc-500 text-xs">
                  No reminders active. Ask Zoya: &quot;Remind me in 10 minutes to drink water&quot;
                </div>
              ) : (
                reminders.map((reminder) => (
                  <div
                    key={reminder.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5"
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-zinc-200">{reminder.title}</div>
                      <div className="text-[10px] text-violet-400 font-mono">Trigger: {reminder.dueTime}</div>
                    </div>
                    <button
                      onClick={() => actionController.deleteReminder(reminder.id)}
                      className="text-xs text-zinc-500 hover:text-rose-400 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'logs' && (
            <div className="space-y-2 font-mono text-[11px]">
              {logs.length === 0 ? (
                <div className="text-center py-10 text-zinc-500 text-xs">
                  Session activity will be displayed here in real time.
                </div>
              ) : (
                logs.map((l, i) => (
                  <div
                    key={i}
                    className={`p-2 rounded-lg ${
                      l.sender === 'zoya'
                        ? 'bg-violet-950/30 text-violet-200 border border-violet-500/10'
                        : l.sender === 'user'
                        ? 'bg-blue-950/30 text-blue-200 border border-blue-500/10'
                        : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    <span className="opacity-60 uppercase mr-2">[{l.sender}]</span>
                    {l.text}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
