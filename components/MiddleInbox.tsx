import React, { useMemo, useState } from 'react';
import { Search, Plus, Mic, Paperclip, Hash, X, MessagesSquare } from 'lucide-react';
import { Topic, Group, Profile } from '@/types';
import { bboxStore } from '@/lib/store';
import { GroupAvatar } from './ui/GroupAvatar';
import { Avatar } from './ui/Avatar';

interface MiddleInboxProps {
  topics: Topic[];
  selectedTopicId: string | null;
  selectedGroup: Group | null;
  currentUser: Profile;
  onSelectTopic: (topicId: string) => void;
  onOpenCreateTopic: () => void;
  heading?: string;
  /** Opens the group profile (About / Members). */
  onOpenGroupInfo?: (tab: 'about' | 'members') => void;
}

export const STATUS_META: Record<string, { label: string; dot: string; chip: string }> = {
  open: { label: 'Open', dot: 'bg-navy', chip: 'bg-navy-50 text-navy' },
  pending_approval: { label: 'Awaiting approval', dot: 'bg-gold', chip: 'bg-gold-50 text-gold-text' },
  resolved: { label: 'Resolved', dot: 'bg-ok', chip: 'bg-ok-50 text-ok' },
  closed: { label: 'Closed', dot: 'bg-ink-3', chip: 'bg-line text-ink-2' },
};

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'pending_approval', label: 'Awaiting approval' },
  { key: 'resolved', label: 'Resolved' },
];

/** "5:15 pm" today, "Yesterday", weekday this week, otherwise "17 Nov". */
export function shortTime(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startD = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startToday - startD) / 86400000);
  if (days === 0) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (days === 1) return 'Yesterday';
  if (days > 1 && days < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (
    <>
      {text.split(new RegExp(`(${escaped})`, 'gi')).map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="bg-gold-100 text-ink rounded px-0.5">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export function MiddleInbox({
  topics,
  selectedTopicId,
  selectedGroup,
  onSelectTopic,
  onOpenCreateTopic,
  heading,
  onOpenGroupInfo,
}: MiddleInboxProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: topics.length };
    topics.forEach((t) => (c[t.status] = (c[t.status] || 0) + 1));
    return c;
  }, [topics]);

  const q = searchQuery.trim().toLowerCase();
  const filteredTopics = topics.filter((topic) => {
    const matchesSearch =
      !q ||
      topic.title.toLowerCase().includes(q) ||
      (topic.latest_message && topic.latest_message.toLowerCase().includes(q));
    const matchesStatus = statusFilter === 'all' || topic.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const title = heading || (selectedGroup ? selectedGroup.name.replace(/^#/, '') : 'All topics');

  return (
    <section className="w-full bg-[#FAFBFD] border-r border-line flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-4 pt-5 pb-3.5 border-b border-line/80 space-y-3.5 bg-white/60">
        <div className="flex items-start justify-between gap-3">
          {!heading && selectedGroup ? (
            <GroupHeader group={selectedGroup} onOpen={onOpenGroupInfo} />
          ) : (
            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 text-[17px] font-extrabold tracking-tight text-ink truncate">
                <span className="truncate">{title}</span>
              </h2>
              <p className="text-xs text-ink-3 mt-0.5 truncate">{`${topics.length} ${topics.length === 1 ? 'topic' : 'topics'}`}</p>
            </div>
          )}
          <button
            onClick={onOpenCreateTopic}
            className="btn-primary h-9 px-3.5 text-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New topic</span>
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Filter topics"
            placeholder="Filter topics"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 bg-white border border-line rounded-xl pl-9 pr-8 text-base md:text-sm text-ink placeholder:text-ink-3 shadow-[0_1px_2px_rgba(11,28,48,0.04)] focus:outline-none focus:border-navy/40 focus:ring-4 focus:ring-navy/[0.06] transition [&::-webkit-search-cancel-button]:hidden"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              aria-label="Clear filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-ink-3 hover:bg-line hover:text-ink"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1" role="tablist">
          {FILTERS.map(({ key, label }) => {
            const active = statusFilter === key;
            const n = counts[key] || 0;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(key)}
                className={`h-7 px-2.5 rounded-full text-xs font-medium whitespace-nowrap transition flex items-center gap-1.5 border ${
                  active
                    ? 'bg-midnight text-white border-midnight shadow-[0_2px_8px_-2px_rgba(7,26,51,0.5)]'
                    : 'bg-white text-ink-2 border-line hover:border-line-strong hover:text-ink'
                }`}
              >
                {label}
                <span className={`tabular text-[11px] ${active ? 'text-gold' : 'text-ink-3'}`}>{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {filteredTopics.length === 0 ? (
          <div className="px-6 py-14 text-center flex flex-col items-center">
            <div className="w-14 h-14 rounded-2xl bg-white border border-line shadow-soft text-navy flex items-center justify-center mb-4">
              <MessagesSquare className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-ink">
              {topics.length === 0 ? 'No topics yet' : 'Nothing matches'}
            </p>
            <p className="text-[13px] text-ink-3 mt-1 max-w-[240px]">
              {topics.length === 0
                ? 'Start the first topic to get the conversation going.'
                : 'Try a different word or switch the filter back to All.'}
            </p>
            {topics.length === 0 ? (
              <button
                onClick={onOpenCreateTopic}
                className="mt-4 btn-primary h-9 px-4 text-sm"
              >
                Start a topic
              </button>
            ) : (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
                className="mt-4 btn-secondary h-9 px-4 text-sm"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          filteredTopics.map((topic) => {
            const isSelected = selectedTopicId === topic.id;
            const status = STATUS_META[topic.status] || STATUS_META.open;
            const when = topic.last_activity_at || topic.latest_message_at || topic.created_at;
            return (
              <button
                key={topic.id}
                onClick={() => onSelectTopic(topic.id)}
                aria-current={isSelected ? 'true' : undefined}
                className={`w-full text-left px-3.5 py-3.5 rounded-2xl transition-all duration-150 relative block border ${
                  isSelected
                    ? 'bg-white border-line shadow-lift'
                    : 'bg-transparent border-transparent hover:bg-white hover:border-line/70 hover:shadow-soft'
                }`}
              >
                {isSelected && <span className="absolute left-0 top-4 bottom-4 w-[3px] rounded-r-full bg-gradient-to-b from-[#F2C46E] to-gold" />}

                <div className="flex items-start gap-2">
                  <h3
                    className={`flex-1 text-sm leading-snug line-clamp-2 text-ink ${
                      topic.unread ? 'font-bold' : 'font-semibold'
                    }`}
                  >
                    <Highlight text={topic.title} query={searchQuery} />
                  </h3>
                  <span className="text-[11px] text-ink-3 whitespace-nowrap pt-0.5">{shortTime(when)}</span>
                </div>

                {topic.latest_message && (
                  <p className="text-[13px] text-ink-2 line-clamp-2 leading-relaxed mt-1">
                    {topic.latest_message}
                  </p>
                )}

                <div className="flex items-center gap-2 mt-2 text-[11px] text-ink-3">
                  <span className={`inline-flex items-center gap-1.5 px-2 h-5 rounded-full font-medium ${status.chip}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                    {status.label}
                  </span>
                  {topic.priority === 'urgent' && (
                    <span className="px-2 h-5 leading-5 rounded-full font-semibold bg-danger-50 text-danger">
                      Urgent
                    </span>
                  )}
                  {topic.priority === 'high' && (
                    <span className="px-2 h-5 leading-5 rounded-full font-semibold bg-gold-50 text-gold-text">
                      High
                    </span>
                  )}
                  <span className="flex-1" />
                  {topic.has_voice && (
                    <span className="inline-flex items-center" title="Has voice notes">
                      <Mic className="w-3.5 h-3.5" />
                    </span>
                  )}
                  {(topic.attachment_count || 0) > 0 && (
                    <span className="inline-flex items-center gap-0.5" title={`${topic.attachment_count} files`}>
                      <Paperclip className="w-3.5 h-3.5" />
                      {topic.attachment_count}
                    </span>
                  )}
                  {topic.unread && <span className="w-2 h-2 rounded-full bg-gold" aria-label="Unread" />}
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}

/** Group photo, name and member stack. Clicking opens the group profile. */
function GroupHeader({ group, onOpen }: { group: Group; onOpen?: (tab: 'about' | 'members') => void }) {
  const members = bboxStore.getGroupMembers(group.id);
  const stack = members.slice(0, 3);
  return (
    <div className="min-w-0 flex-1">
      <button
        type="button"
        onClick={() => onOpen?.('about')}
        className="group/gh flex items-center gap-2.5 min-w-0 max-w-full text-left rounded-xl -ml-1 p-1 pr-2 hover:bg-white transition"
        aria-label={`${group.name.replace(/^#/, '')} group info`}
      >
        <GroupAvatar group={group} toneIndex={bboxStore.getGroupIndex(group.id)} size="md" />
        <span className="min-w-0">
          <span className="flex items-center gap-1 text-[16px] font-extrabold tracking-tight text-ink truncate">
            <Hash className="w-3.5 h-3.5 text-ink-3 shrink-0" />
            <span className="truncate group-hover/gh:underline underline-offset-4 decoration-line-strong">{group.name.replace(/^#/, '')}</span>
          </span>
          <span className="block text-xs text-ink-3 truncate">{group.description || 'Add a description'}</span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => onOpen?.('members')}
        className="mt-1.5 inline-flex items-center gap-2 h-7 pl-1 pr-2.5 rounded-full hover:bg-white transition text-xs text-ink-2"
        aria-label={`${members.length} members. Manage members`}
      >
        <span className="flex -space-x-1.5">
          {stack.map((m) => (
            <Avatar key={m.profile.id} name={m.profile.full_name} src={m.profile.avatar_url} size="xs" className="ring-2 ring-[#FAFBFD]" />
          ))}
        </span>
        <span className="font-medium">
          {members.length} {members.length === 1 ? 'member' : 'members'}
        </span>
      </button>
    </div>
  );
}
