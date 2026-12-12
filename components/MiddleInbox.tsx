import React, { useMemo, useState } from 'react';
import { Search, Plus, Mic, Paperclip, X, MessagesSquare } from 'lucide-react';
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
  { key: 'pending_approval', label: 'Awaiting' },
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
    <section className="w-full bg-[#F8F9FB] border-r border-line flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-4 pt-4 shrink-0">
        <div className="flex items-center justify-between gap-2 min-h-[44px]">
          {!heading && selectedGroup ? (
            <GroupHeader group={selectedGroup} onOpen={onOpenGroupInfo} />
          ) : (
            <div className="min-w-0">
              <h2 className="text-[17px] font-extrabold tracking-tight text-ink truncate">{title}</h2>
              <p className="text-xs text-ink-3 truncate">{`${topics.length} ${topics.length === 1 ? 'topic' : 'topics'}`}</p>
            </div>
          )}
          <button
            onClick={onOpenCreateTopic}
            title="New topic"
            aria-label="New topic"
            className="shrink-0 h-9 pl-2.5 pr-3 rounded-xl bg-midnight-800 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-midnight-950 transition shadow-[0_1px_2px_rgba(7,26,51,0.2)]"
          >
            <Plus className="w-4 h-4" />
            New
          </button>
        </div>

        <div className="relative mt-3">
          <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Filter topics"
            placeholder="Search topics"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 bg-white border border-line/80 rounded-xl pl-9 pr-8 text-base md:text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:bg-white focus:border-line-strong focus:ring-4 focus:ring-navy/[0.05] transition [&::-webkit-search-cancel-button]:hidden"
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

        {/* Status tabs */}
        <div className="mt-2 flex items-center gap-4 border-b border-line overflow-x-auto scrollbar-none" role="tablist">
          {FILTERS.map(({ key, label }) => {
            const active = statusFilter === key;
            const n = counts[key] || 0;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(key)}
                className={`relative h-9 text-[13px] whitespace-nowrap transition flex items-center gap-1 ${
                  active ? 'text-ink font-semibold' : 'text-ink-3 hover:text-ink-2'
                }`}
              >
                {label}
                {n > 0 && <span className={`tabular text-[11px] ${active ? 'text-gold-text' : 'text-ink-3/80'}`}>{n}</span>}
                {active && <span className="absolute left-0 right-0 -bottom-px h-[2px] rounded-full bg-midnight-800" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2.5">
        {filteredTopics.length === 0 ? (
          <div className="px-6 py-14 text-center flex flex-col items-center">
            <div className="w-12 h-12 rounded-2xl bg-canvas text-ink-3 flex items-center justify-center mb-3">
              <MessagesSquare className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-ink">
              {topics.length === 0 ? 'No topics yet' : 'Nothing matches'}
            </p>
            <p className="text-[13px] text-ink-3 mt-1 max-w-[240px]">
              {topics.length === 0
                ? 'Start the first topic to get the conversation going.'
                : 'Try a different word or switch back to All.'}
            </p>
            {topics.length === 0 ? (
              <button onClick={onOpenCreateTopic} className="mt-4 btn-primary h-9 px-4 text-sm">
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
          <ul className="space-y-1">
            {filteredTopics.map((topic) => {
              const isSelected = selectedTopicId === topic.id;
              const status = STATUS_META[topic.status] || STATUS_META.open;
              const when = topic.last_activity_at || topic.latest_message_at || topic.created_at;
              const files = topic.attachment_count || 0;
              return (
                <li key={topic.id}>
                  <button
                    onClick={() => onSelectTopic(topic.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-full text-left px-3.5 py-3 rounded-2xl transition relative block ${
                      isSelected
                        ? 'bg-white shadow-[0_1px_2px_rgba(11,28,48,0.05),0_6px_16px_-8px_rgba(11,28,48,0.14)] ring-1 ring-line'
                        : 'hover:bg-white/70'
                    }`}
                  >
                    {isSelected && <span className="absolute left-0 top-4 bottom-4 w-[3px] rounded-r-full bg-gradient-to-b from-[#F2C46E] to-gold" />}

                    <div className="flex items-baseline gap-2">
                      <h3 className={`flex-1 min-w-0 text-[13.5px] leading-snug line-clamp-2 text-ink ${topic.unread ? 'font-bold' : 'font-semibold'}`}>
                        <Highlight text={topic.title} query={searchQuery} />
                      </h3>
                      <span className={`text-[11px] whitespace-nowrap tabular ${topic.unread ? 'text-gold-text font-semibold' : 'text-ink-3'}`}>{shortTime(when)}</span>
                    </div>

                    {topic.latest_message && (
                      <p className="text-[12.5px] text-ink-3 line-clamp-1 mt-0.5">{topic.latest_message}</p>
                    )}

                    <div className="flex items-center gap-2.5 mt-1.5 text-[11px] text-ink-3">
                      <span className="inline-flex items-center gap-1.5 font-medium text-ink-2">
                        <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                        {status.label}
                      </span>
                      {(topic.priority === 'urgent' || topic.priority === 'high') && (
                        <span className={`font-semibold ${topic.priority === 'urgent' ? 'text-danger' : 'text-gold-text'}`}>
                          {topic.priority === 'urgent' ? 'Urgent' : 'High'}
                        </span>
                      )}
                      <span className="flex-1" />
                      {topic.has_voice && <Mic className="w-3.5 h-3.5" aria-label="Has voice notes" />}
                      {files > 0 && (
                        <span className="inline-flex items-center gap-0.5" title={`${files} files`}>
                          <Paperclip className="w-3.5 h-3.5" />
                          {files}
                        </span>
                      )}
                      {topic.unread && <span className="w-2 h-2 rounded-full bg-gold" aria-label="Unread" />}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Group photo, name and member count on one line. Clicking opens the group profile. */
function GroupHeader({ group, onOpen }: { group: Group; onOpen?: (tab: 'about' | 'members') => void }) {
  const members = bboxStore.getGroupMembers(group.id);
  const stack = members.slice(0, 3);
  const name = group.name.replace(/^#/, '');
  return (
    <div className="min-w-0 flex-1 flex items-center gap-2.5">
      <button type="button" onClick={() => onOpen?.('about')} aria-label={`${name} group info`} className="shrink-0 rounded-xl hover:opacity-90 transition">
        <GroupAvatar group={group} toneIndex={bboxStore.getGroupIndex(group.id)} size="md" />
      </button>
      <div className="min-w-0">
        <button
          type="button"
          onClick={() => onOpen?.('about')}
          title={group.description || undefined}
          className="block max-w-full text-left text-[16px] font-extrabold tracking-tight text-ink truncate hover:underline underline-offset-4 decoration-line-strong"
        >
          {name}
        </button>
        <button
          type="button"
          onClick={() => onOpen?.('members')}
          className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink-2 transition"
          aria-label={`${members.length} members. Manage members`}
        >
          <span className="flex -space-x-1.5">
            {stack.map((m) => (
              <Avatar key={m.profile.id} name={m.profile.full_name} src={m.profile.avatar_url} size="xs" className="ring-2 ring-white" />
            ))}
          </span>
          {members.length} {members.length === 1 ? 'member' : 'members'}
          {group.is_private && <span className="text-ink-3/80">· Private</span>}
        </button>
      </div>
    </div>
  );
}
