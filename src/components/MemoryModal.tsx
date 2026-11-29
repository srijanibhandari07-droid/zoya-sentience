import React, { useState } from 'react';
import { X, Trash2, Plus, Brain, Shield, RotateCcw } from 'lucide-react';
import { ZoyaMemoryItem } from '../types/zoya';
import { memoryManager } from '../memory/MemoryManager';

interface MemoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  memories: ZoyaMemoryItem[];
}

export const MemoryModal: React.FC<MemoryModalProps> = ({ isOpen, onClose, memories }) => {
  const [activeTab, setActiveTab] = useState<'all' | 'episodic' | 'preference' | 'identity'>('all');
  const [isMemoryEnabled, setIsMemoryEnabled] = useState(memoryManager.getEnabled());
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newCategory, setNewCategory] = useState<'preference' | 'episodic' | 'identity'>('preference');
  const [isAdding, setIsAdding] = useState(false);

  if (!isOpen) return null;

  const filtered = activeTab === 'all' ? memories : memories.filter((m) => m.category === activeTab);

  const handleToggleEnable = () => {
    const next = !isMemoryEnabled;
    setIsMemoryEnabled(next);
    memoryManager.setEnabled(next);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;
    memoryManager.addMemory(newCategory, newKey.trim(), newValue.trim(), 'user');
    setNewKey('');
    setNewValue('');
    setIsAdding(false);
  };

  return (
    <div
      id="zoya-memory-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        id="zoya-memory-modal"
        className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-2xl bg-[#0c0c16] border border-violet-500/20 shadow-2xl text-white overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-violet-600/20 text-violet-400 border border-violet-500/20">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Zoya Memory Vault</h2>
              <p className="text-xs text-zinc-400">Contextual episodic & preference memory</p>
            </div>
          </div>
          <button
            id="zoya-memory-close-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-black/30 border-b border-white/5">
          <div className="flex items-center gap-1.5">
            {(['all', 'episodic', 'preference', 'identity'] as const).map((tab) => (
              <button
                key={tab}
                id={`zoya-memory-tab-${tab}`}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1 rounded-lg text-xs capitalize transition-colors cursor-pointer ${
                  activeTab === tab
                    ? 'bg-violet-600 text-white font-medium shadow-sm'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={isMemoryEnabled}
                onChange={handleToggleEnable}
                className="rounded border-zinc-700 bg-zinc-800 text-violet-600 focus:ring-0 cursor-pointer"
              />
              Memory Active
            </label>
          </div>
        </div>

        {/* Memory Items List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-10 text-zinc-500 text-sm">
              No memories in this category yet.
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                id={`zoya-memory-item-${item.id}`}
                className="group flex items-start justify-between gap-3 p-3.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.05] border border-white/5 transition-all"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-violet-950/80 text-violet-300 border border-violet-500/20">
                      {item.category}
                    </span>
                    <span className="text-xs font-semibold text-zinc-200">{item.key}</span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed break-words">{item.value}</p>
                </div>
                <button
                  id={`zoya-delete-memory-${item.id}`}
                  onClick={() => memoryManager.deleteMemory(item.id)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-950/30 transition-all cursor-pointer"
                  title="Forget memory"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}

          {isAdding && (
            <form onSubmit={handleAdd} className="p-4 rounded-xl bg-violet-950/30 border border-violet-500/30 space-y-3 animate-in fade-in">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Key (e.g. favorite_food)"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                  required
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="px-3 py-1.5 rounded-lg bg-black/50 border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
                >
                  <option value="preference">Preference</option>
                  <option value="episodic">Episodic</option>
                  <option value="identity">Identity</option>
                </select>
              </div>
              <textarea
                placeholder="What should Zoya remember?"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
                required
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-3 py-1 text-xs text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white"
                >
                  Save Memory
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-white/10 bg-white/[0.01]">
          <div className="flex items-center gap-2">
            {!isAdding && (
              <button
                id="zoya-add-memory-btn"
                onClick={() => setIsAdding(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-300 hover:text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-violet-400" />
                Add Context
              </button>
            )}
            <button
              id="zoya-reset-memory-btn"
              onClick={() => memoryManager.resetToDefault()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
              title="Reset to default seed memory"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
          </div>

          <button
            id="zoya-clear-all-memory-btn"
            onClick={() => {
              if (window.confirm('Clear all memories? Zoya will start with a fresh blank state.')) {
                memoryManager.clearAll();
              }
            }}
            className="flex items-center gap-1 px-3 py-1.5 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 rounded-xl transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        </div>
      </div>
    </div>
  );
};
