import React, { useState } from 'react';
import { X, MessageSquarePlus, AlertCircle } from 'lucide-react';
import { bboxStore } from '@/lib/store';
import { Group, Topic, PriorityLevel } from '@/types';

interface CreateTopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  groups: Group[];
  defaultGroupId?: string;
  onTopicCreated: (topic: Topic) => void;
}

export function CreateTopicModal({
  isOpen,
  onClose,
  groups,
  defaultGroupId,
  onTopicCreated,
}: CreateTopicModalProps) {
  const [groupId, setGroupId] = useState(defaultGroupId || (groups[0]?.id || ''));
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('normal');
  const [initialMessage, setInitialMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!groupId) {
      setError('Please select an authorized group channel');
      return;
    }

    if (title.trim().length < 5) {
      setError('Subject title must be at least 5 characters');
      return;
    }

    try {
      const newTopic = bboxStore.createTopic(groupId, title.trim(), priority, initialMessage.trim() || undefined);
      onTopicCreated(newTopic);
      onClose();
      setTitle('');
      setInitialMessage('');
    } catch (err: any) {
      setError(err.message || 'Failed to create topic');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-[#0F172A] border border-[#1E293B] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E293B] bg-[#0A0F1D]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 text-sm">Create New Official Topic</h3>
              <p className="text-[11px] text-slate-400">Gmail-style subject thread inside authorized workspace</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-950/50 border border-rose-800/60 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Group Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              Department / Channel Group <span className="text-rose-400">*</span>
            </label>
            <select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500 transition font-sans"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} {g.is_private ? '(Private)' : '(Org-wide)'}
                </option>
              ))}
            </select>
          </div>

          {/* Subject Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>Subject Title <span className="text-rose-400">*</span></span>
              <span className="text-[10px] text-slate-500">Be clear and searchable</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Q3 Server Infrastructure Budget Review & Capex Sign-off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 transition font-sans font-medium"
              autoFocus
            />
          </div>

          {/* Priority */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Governance Priority</label>
            <div className="grid grid-cols-4 gap-2">
              {(['low', 'normal', 'high', 'urgent'] as PriorityLevel[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium capitalize border transition ${
                    priority === p
                      ? p === 'urgent'
                        ? 'bg-rose-950/70 border-rose-600 text-rose-300 shadow-sm'
                        : p === 'high'
                        ? 'bg-amber-950/70 border-amber-600 text-amber-300 shadow-sm'
                        : p === 'normal'
                        ? 'bg-amber-500/10 border-amber-500/50 text-amber-300 shadow-sm'
                        : 'bg-slate-800 border-slate-700 text-slate-300 shadow-sm'
                      : 'bg-[#080D1A] border-[#1E293B] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Initial Message */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Initial Briefing / Message</label>
            <textarea
              rows={3}
              placeholder="Provide background context, required decisions, or team tags..."
              value={initialMessage}
              onChange={(e) => setInitialMessage(e.target.value)}
              className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 transition resize-none font-sans"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1E293B]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg shadow-sm transition"
            >
              Initialize Topic
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
