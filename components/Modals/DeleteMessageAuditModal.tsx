import React, { useState } from 'react';
import { X, ShieldAlert, AlertTriangle } from 'lucide-react';
import { Message } from '@/types';
import { bboxStore } from '@/lib/store';

interface DeleteMessageAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  message: Message | null;
  onMessageDeleted: (updatedMessage: Message) => void;
}

export function DeleteMessageAuditModal({
  isOpen,
  onClose,
  message,
  onMessageDeleted,
}: DeleteMessageAuditModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !message) return null;

  const currentUser = bboxStore.getCurrentUser();

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (reason.trim().length < 6) {
      setError('Audit compliance requires a clear reason of at least 6 characters');
      return;
    }

    try {
      const updated = bboxStore.softDeleteMessage(message.id, reason.trim());
      onMessageDeleted(updated);
      onClose();
      setReason('');
    } catch (err: any) {
      setError(err.message || 'Failed to archive message');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#0F172A] border border-rose-900/50 rounded-xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E293B] bg-rose-950/20">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded bg-rose-500/20 text-rose-400">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-rose-200 text-sm">Privileged Message Archival</h3>
              <p className="text-[11px] text-slate-400">Immutable Audit Trail Governance</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-5 space-y-4">
          <div className="p-3 rounded-lg bg-[#080D1A] border border-[#1E293B] space-y-1.5">
            <span className="text-[10px] font-mono uppercase text-slate-500">Target Message Snippet</span>
            <p className="text-xs text-slate-300 italic line-clamp-2">
              "{message.content}"
            </p>
          </div>

          <div className="p-3 rounded-lg bg-amber-950/20 border border-amber-800/40 text-amber-300 text-[11px] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              In BBOX, regular members cannot delete messages. As <span className="font-semibold">{currentUser.role}</span>, this action will soft-delete the content and log an irreversible audit trail entry with your identity and reason.
            </p>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-200">
              Mandatory Audit Reason <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Superseded vendor rate card / Duplicate invoice"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-500 transition"
              autoFocus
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
              className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
            >
              Archive & Log Audit Event
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
