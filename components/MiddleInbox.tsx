import React, { useState } from 'react';
import {
  Search,
  Plus,
  Filter,
  Mic,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Hash,
  ChevronRight,
} from 'lucide-react';
import { Topic, TopicStatus, Group, Profile } from '@/types';

interface MiddleInboxProps {
  topics: Topic[];
  selectedTopicId: string | null;
  selectedGroup: Group | null;
  currentUser: Profile;
  onSelectTopic: (topicId: string) => void;
  onOpenCreateTopic: () => void;
}

export function MiddleInbox({
  topics,
  selectedTopicId,
  selectedGroup,
  currentUser,
  onSelectTopic,
  onOpenCreateTopic,
}: MiddleInboxProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Filter topics
  const filteredTopics = topics.filter((topic) => {
    const matchesSearch =
      topic.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (topic.latest_message && topic.latest_message.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || topic.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <section className="w-80 md:w-96 bg-[#090E18] border-r border-[#151D2D] flex flex-col shrink-0 select-none h-full overflow-hidden">
      {/* Top Header */}
      <div className="p-3 border-b border-[#151D2D] space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 truncate">
            <Hash className="w-4 h-4 text-slate-400 shrink-0" />
            <h2 className="text-xs font-bold text-slate-100 truncate tracking-tight">
              {selectedGroup ? selectedGroup.name : 'All Official Topics'}
            </h2>
            <span className="text-[10px] text-slate-400 font-mono ml-1">
              ({filteredTopics.length})
            </span>
          </div>

          <button
            onClick={onOpenCreateTopic}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold shadow-sm transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Topic</span>
          </button>
        </div>

        {/* Search & Status Filters */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
            <input
              type="text"
              placeholder="Filter topics by subject..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#05080F] border border-[#1E293B] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500 transition font-sans"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[11px] font-mono scrollbar-none">
            {['all', 'open', 'pending_approval', 'resolved'].map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-2 py-0.5 rounded capitalize whitespace-nowrap transition ${
                  statusFilter === status
                    ? 'bg-amber-500/10 text-amber-300 font-bold border border-amber-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                {status.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Topic Cards List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#151D2D]/60 p-1.5 space-y-1">
        {filteredTopics.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-xs text-slate-400 font-medium">No official topics found</p>
            <p className="text-[11px] text-slate-500">
              Create a new subject topic to initiate official team collaboration.
            </p>
          </div>
        ) : (
          filteredTopics.map((topic) => {
            const isSelected = selectedTopicId === topic.id;
            return (
              <div
                key={topic.id}
                onClick={() => onSelectTopic(topic.id)}
                className={`p-3 rounded-lg cursor-pointer transition relative space-y-2 ${
                  isSelected
                    ? 'bg-[#121B2E] border-l-4 border-l-amber-500 border border-slate-700 shadow-sm'
                    : 'hover:bg-[#0E1524] border border-transparent'
                }`}
              >
                {/* Badges & Timestamp */}
                <div className="flex items-center justify-between text-[10px]">
                  <div className="flex items-center gap-1.5">
                    {/* Status Badge */}
                    <span
                      className={`px-1.5 py-0.2 rounded font-mono font-medium uppercase border ${
                        topic.status === 'open'
                          ? 'bg-slate-800 text-slate-300 border-slate-700'
                          : topic.status === 'pending_approval'
                          ? 'bg-amber-950/60 text-amber-300 border-amber-800/50'
                          : 'bg-emerald-950/60 text-emerald-300 border-emerald-800/50'
                      }`}
                    >
                      {topic.status.replace('_', ' ')}
                    </span>

                    {/* Priority Badge */}
                    {topic.priority === 'urgent' && (
                      <span className="px-1.5 py-0.2 rounded font-mono font-bold bg-rose-950/80 text-rose-300 border border-rose-800/60">
                        URGENT
                      </span>
                    )}
                  </div>

                  <span className="text-slate-400 font-mono text-[10px]">
                    {topic.last_activity_at ? new Date(topic.last_activity_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'}
                  </span>
                </div>

                {/* Subject Title */}
                <h3
                  className={`text-xs leading-snug line-clamp-2 ${
                    isSelected ? 'font-bold text-white' : 'font-semibold text-slate-200'
                  }`}
                >
                  {topic.title}
                </h3>

                {/* Latest Message Preview */}
                {topic.latest_message && (
                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                    {topic.latest_message}
                  </p>
                )}

                {/* Footer Metadata: Avatars & Attachments */}
                <div className="flex items-center justify-between pt-1 border-t border-[#1E293B]/40 text-[10px] text-slate-400">
                  <div className="flex items-center gap-2">
                    {/* Creator Role */}
                    {topic.creator && (
                      <span className="font-mono text-slate-300">
                        by {topic.creator.display_name || topic.creator.full_name}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Voice Note Icon */}
                    {topic.has_voice && (
                      <span className="flex items-center gap-0.5 text-amber-400 font-mono">
                        <Mic className="w-3 h-3" />
                        <span>Voice</span>
                      </span>
                    )}

                    {/* Attachment Count */}
                    {(topic.attachment_count || 0) > 0 && (
                      <span className="flex items-center gap-0.5 text-slate-400 font-mono">
                        <FileText className="w-3 h-3 text-slate-400" />
                        <span>{topic.attachment_count}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
