import React, { useState } from 'react';
import { X, Users, ShieldAlert } from 'lucide-react';
import { bboxStore } from '@/lib/store';
import { Group } from '@/types';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGroupCreated: (group: Group) => void;
}

export function CreateGroupModal({ isOpen, onClose, onGroupCreated }: CreateGroupModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentUser = bboxStore.getCurrentUser();
  const canCreate = currentUser.role === 'CEO' || currentUser.role === 'HOD';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Group name is required');
      return;
    }

    try {
      const formattedName = name.startsWith('#') ? name : `#${name}`;
      const newGroup = bboxStore.createGroup(formattedName, description, isPrivate);
      onGroupCreated(newGroup);
      onClose();
      setName('');
      setDescription('');
    } catch (err: any) {
      setError(err.message || 'Failed to create group');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-[#0F172A] border border-[#1E293B] rounded-xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E293B] bg-[#0A0F1D]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 text-sm">Create New Official Group</h3>
              <p className="text-[11px] text-slate-400">Scoped workspace channel with audit compliance</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!canCreate ? (
          <div className="p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="font-semibold text-slate-200 text-sm">Permission Restricted</h4>
              <p className="text-xs text-slate-400">
                Current role (<span className="text-rose-400 font-semibold">{currentUser.role}</span>) is not permitted to create groups. Only CEO and HOD roles can provision channels.
              </p>
            </div>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-lg font-medium transition"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/60 text-rose-300 text-xs">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                <span>Group Channel Name</span>
                <span className="text-[10px] text-slate-500 font-mono">e.g. #Security-Audit</span>
              </label>
              <input
                type="text"
                placeholder="#GroupName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 transition font-sans"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Description & Governance Scope</label>
              <textarea
                rows={3}
                placeholder="Briefly state the official purpose and department scope..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 transition resize-none"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-[#080D1A] border border-[#1E293B]">
              <div>
                <p className="text-xs font-medium text-slate-200">Restricted Privacy</p>
                <p className="text-[10px] text-slate-400">Only invited members and CEO can view</p>
              </div>
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="w-4 h-4 rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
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
                Create Group
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
