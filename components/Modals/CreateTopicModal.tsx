import React, { useState, useEffect } from 'react';
import { X, MessageSquarePlus, AlertCircle } from 'lucide-react';
import { bboxStore } from '@/lib/store';
import { createClient } from '@/lib/supabase/client';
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
  const [groupId, setGroupId] = useState(defaultGroupId || '');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('normal');
  const [firstMessage, setFirstMessage] = useState('');
  const [requiresAction, setRequiresAction] = useState(false);
  const [actionType, setActionType] = useState<'action' | 'decision'>('action');
  const [dueDate, setDueDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setGroupId(defaultGroupId || '');
      setError(null);
    }
  }, [isOpen, defaultGroupId]);

  if (!isOpen) return null;

  const activeGroup = groups.find((g) => g.id === (defaultGroupId || groupId));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const targetGroupId = defaultGroupId || groupId;
    if (!targetGroupId) {
      setError('Please select an authorised department');
      return;
    }

    if (title.trim().length < 3) {
      setError('Subject title must be at least 3 characters');
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        const { data: topicRow, error: topicErr } = await supabase
          .from('topics')
          .insert({
            group_id: targetGroupId,
            organisation_id: activeGroup?.organisation_id,
            title: title.trim(),
            priority,
            status: requiresAction && actionType === 'decision' ? 'pending_approval' : 'open',
            created_by: user.id,
            due_date: requiresAction && dueDate ? dueDate : null,
          })
          .select()
          .single();

        if (topicErr || !topicRow) {
          throw new Error(topicErr?.message || 'Failed to create topic');
        }

        if (firstMessage.trim()) {
          const { error: msgErr } = await supabase.from('messages').insert({
            topic_id: topicRow.id,
            sender_id: user.id,
            content: firstMessage.trim(),
            message_type: 'text',
          });
          if (msgErr) {
            onTopicCreated(topicRow as Topic);
            setError(`Topic created, but first message failed to send: ${msgErr.message}`);
            setIsSubmitting(false);
            return;
          }
        }

        onTopicCreated(topicRow as Topic);
        onClose();
        setTitle('');
        setFirstMessage('');
        setRequiresAction(false);
        setDueDate('');
        setPriority('normal');
        return;
      }

      const newTopic = bboxStore.createTopic(
        targetGroupId,
        title.trim(),
        priority,
        firstMessage.trim() || undefined
      );
      onTopicCreated(newTopic);
      onClose();
      setTitle('');
      setFirstMessage('');
    } catch (err: any) {
      setError(err?.message || 'Failed to create topic');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EFF4FF] flex items-center justify-center text-[#022448]">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-[#0B1C30] text-sm">New Topic</h3>
              {activeGroup && (
                <p className="text-[11px] text-[#43474E]">in {activeGroup.name}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#43474E] hover:text-[#0B1C30] p-1 rounded-md hover:bg-[#EFF4FF] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#FEE2E2] text-[#B91C1C] text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!defaultGroupId && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#43474E]">
                Department <span className="text-[#B91C1C]">*</span>
              </label>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full bg-[#FFFFFF] border border-[#C4C6CF] rounded-lg px-3 py-2 text-xs text-[#0B1C30] focus:outline-none focus:border-[#022448] transition"
              >
                <option value="">Select department...</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#43474E]">
              Subject Title <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Q3 Server Budget Review"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#FFFFFF] border border-[#C4C6CF] rounded-lg px-3 py-2 text-sm text-[#0B1C30] placeholder-[#74777F] focus:outline-none focus:border-[#022448] transition font-medium"
              autoFocus
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#43474E]">Priority</label>
            <div className="grid grid-cols-3 gap-2">
              {(['normal', 'high', 'urgent'] as PriorityLevel[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium capitalize border transition ${
                    priority === p
                      ? p === 'urgent'
                        ? 'bg-[#FEE2E2] border-[#FCA5A5] text-[#B91C1C]'
                        : p === 'high'
                        ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#B45309]'
                        : 'bg-[#EFF4FF] border-[#022448] text-[#022448]'
                      : 'bg-[#FFFFFF] border-[#C4C6CF] text-[#43474E] hover:text-[#0B1C30]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#43474E]">First Message (optional)</label>
            <textarea
              rows={2}
              placeholder="Write the opening message..."
              value={firstMessage}
              onChange={(e) => setFirstMessage(e.target.value)}
              className="w-full bg-[#FFFFFF] border border-[#C4C6CF] rounded-lg px-3 py-2 text-xs text-[#0B1C30] placeholder-[#74777F] focus:outline-none focus:border-[#022448] transition resize-none"
            />
          </div>

          <div className="pt-1">
            <label className="flex items-center gap-2 text-xs text-[#43474E] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={requiresAction}
                onChange={(e) => setRequiresAction(e.target.checked)}
                className="rounded border-[#C4C6CF]"
              />
              <span>Action or Decision Required</span>
            </label>
          </div>

          {requiresAction && (
            <div className="grid grid-cols-2 gap-2.5 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#43474E]">Type</label>
                <select
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value as 'action' | 'decision')}
                  className="w-full bg-[#FFFFFF] border border-[#C4C6CF] rounded-md px-2 py-1.5 text-xs text-[#0B1C30]"
                >
                  <option value="action">Action</option>
                  <option value="decision">Decision</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#43474E]">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full bg-[#FFFFFF] border border-[#C4C6CF] rounded-md px-2 py-1.5 text-xs text-[#0B1C30]"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs text-[#43474E] hover:text-[#0B1C30] rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-1.5 bg-[#022448] hover:bg-[#1E3A5F] text-white text-xs font-semibold rounded-lg shadow-sm transition disabled:opacity-50"
            >
              {isSubmitting ? 'Creating...' : 'Create Topic'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
