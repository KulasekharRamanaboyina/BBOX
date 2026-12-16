'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  ChevronRight,
  Hash,
  LayoutGrid,
  LockKeyhole,
  SearchX,
  X,
  MessageSquare,
  FileText,
  Users,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { fileVisual } from '@/components/AttachmentView';
import { shortTime, STATUS_META } from '@/components/MiddleInbox';
import { Topic, Message } from '@/types';
import { createClient } from '@/lib/supabase/client';
import {
  searchWorkspaceWithClient,
  WorkspaceSearchResults,
} from '@/lib/data/bbox-repository';

interface UniversalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  topics: Topic[];
  messages?: Message[];
  onSelectTopic: (topicId: string) => void;
}

function highlightMatch(text: string, query: string) {
  if (!query.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark key={i} className="bg-[#FFE2A6] text-midnight font-bold rounded-sm">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

const categories = ['All', 'Topics', 'Messages', 'Files', 'People', 'Decisions'] as const;
type Category = typeof categories[number];
const empty: WorkspaceSearchResults = { topics: [], messages: [], files: [], people: [], decisions: [] };

export function UniversalSearchModal({ isOpen, ...props }: UniversalSearchModalProps) {
  return isOpen ? <WorkspaceSearch {...props} /> : null;
}

function WorkspaceSearch({ onClose, topics, messages = [], onSelectTopic }: Omit<UniversalSearchModalProps, 'isOpen'>) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('All');
  const [response, setResponse] = useState<{ query: string; data: WorkspaceSearchResults; failed?: boolean }>();
  const term = query.trim();
  const q = term.toLowerCase();
  const loading = term.length >= 2 && response?.query !== term;
  const remote = response?.query === term ? response.data : empty;

  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    input.current?.focus();
    return () => panel.close();
  }, []);

  useEffect(() => {
    if (term.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await searchWorkspaceWithClient(createClient(), term, 8);
        if (!cancelled) setResponse({ query: term, data });
      } catch {
        if (!cancelled) setResponse({ query: term, data: empty, failed: true });
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term]);

  const localTopics = q ? topics.filter(t => t.title.toLowerCase().includes(q)) : topics.slice(0, 6);
  const localMessages = q ? messages.filter(m => !m.is_deleted &&
    (m.content.toLowerCase().includes(q) || m.sender?.full_name.toLowerCase().includes(q))).slice(0, 6) : [];
  const topicById = new Map(topics.map(t => [t.id, t]));
  const topicNames = new Map([...topics, ...remote.topics].map(t => [t.id, t.title]));
  type Result = { id: string; topic?: string; title: string; detail?: string; status?: string; date?: string };
  const groups: { label: Category; icon: typeof Search; tone: string; rows: Result[] }[] = [
    { label: 'Topics', icon: Hash, tone: 'bg-navy-50 text-navy',
      rows: (remote.topics.length ? remote.topics : localTopics).map(t => ({
        id: t.id, topic: t.id, title: t.title, status: t.status, date: t.updated_at,
        detail: topicById.get(t.id)?.group?.name || topicById.get(t.id)?.latest_message,
      })) },
    { label: 'Messages', icon: MessageSquare, tone: 'bg-violet-50 text-violet-700',
      rows: (remote.messages.length ? remote.messages : localMessages).map(m => {
        const start = Math.max(0, m.content.toLowerCase().indexOf(q) - 32);
        return { id: m.id, topic: m.topic_id, title: (start ? '…' : '') + m.content.slice(start) || 'Attachment', date: m.created_at, detail: topicNames.get(m.topic_id) };
      }) },
    { label: 'Files', icon: FileText, tone: 'bg-ok-50 text-ok',
      rows: remote.files.map(f => ({ id: f.id, topic: f.topic_id, title: f.file_name, date: f.created_at,
        detail: [f.file_name.includes('.') && f.file_name.split('.').pop()?.toUpperCase(), topicNames.get(f.topic_id)].filter(Boolean).join(' · ') })) },
    { label: 'People', icon: Users, tone: 'bg-gold-50 text-gold-text',
      rows: remote.people.map(p => ({ id: p.id, title: p.full_name, detail: [p.designation, p.city].filter(Boolean).join(' · ') })) },
    { label: 'Decisions', icon: CheckCircle2, tone: 'bg-ok-50 text-ok',
      rows: remote.decisions.map(d => ({ id: d.id, topic: d.topic_id, title: d.title, date: d.created_at, detail: d.summary || topicNames.get(d.topic_id) })) },
  ];
  const visible = groups.filter(g => g.rows.length && (category === 'All' || category === g.label));
  const totalCount = groups.reduce((n, group) => n + group.rows.length, 0);
  const count = visible.reduce((total, g) => total + g.rows.length, 0);
  const prompt = !q && category !== 'All' && category !== 'Topics';
  const failed = response?.query === term && response.failed;

  return (
    <dialog ref={dialog} aria-label="Search 5M BBOX" onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        const rows = Array.from(list.current?.querySelectorAll('button') || []);
        const index = rows.indexOf(document.activeElement as HTMLButtonElement);
        if (event.target !== input.current && index < 0) return;
        if (event.key === 'Enter' && index < 0) {
          event.preventDefault();
          rows[0]?.click();
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const next = event.key === 'ArrowDown' ? index + 1 : index === -1 ? rows.length - 1 : index - 1;
          (rows[next] || input.current)?.focus();
        }
      }}
      className="fixed inset-x-0 top-3 sm:top-[8dvh] bottom-auto mx-auto my-0 w-[calc(100%-1.5rem)] max-w-[840px] rounded-[22px] bg-white text-navy shadow-pop p-0 backdrop:bg-midnight/50 backdrop:backdrop-blur-sm">
      <div className={`flex flex-col max-h-[calc(100dvh-2rem)] sm:max-h-[84dvh] ${count > 3 || loading ? "h-[620px]" : "h-[420px]"}`}>
        <div className="shrink-0 bg-midnight p-3 sm:p-5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex flex-1 min-w-0 items-center gap-2.5 pl-3.5 pr-2 rounded-xl bg-white ring-2 ring-transparent focus-within:ring-[#F7AD3F] transition-shadow">
              {loading ? <Loader2 size={19} className="animate-spin shrink-0" /> : <Search className="shrink-0" size={19} />}
              <input ref={input} aria-label="Search workspace" autoComplete="off" value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder={category === 'All' ? 'Search 5M BBOX…' : `Search ${category.toLowerCase()}…`}
                className="flex-1 min-w-0 h-11 sm:h-12 font-medium text-base text-navy bg-transparent placeholder:text-ink-3 focus:outline-none" />
              {query && <button type="button" onClick={() => { setQuery(''); input.current?.focus(); }}
                className="rounded-lg bg-canvas px-2 py-1.5 text-xs font-semibold text-ink-2 hover:bg-gold-100">Clear</button>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close universal search"
              className="grid place-items-center w-8 h-8 rounded-full text-white/80 bg-white/10 hover:bg-white/20 hover:text-white"><X size={17} /></button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <div role="group" aria-label="Search categories" className="grid grid-cols-3 shrink-0 sm:flex sm:flex-col sm:w-[176px] gap-1 p-2 sm:px-3 sm:py-5 bg-canvas border-b sm:border-b-0 sm:border-r border-line sm:overflow-y-auto">
            <span className="hidden sm:block text-[11px] font-bold uppercase tracking-wider text-ink-3 px-3 mb-2">Search in</span>
            {categories.map(label => {
              const group = groups.find(item => item.label === label);
              const Icon = group?.icon ?? LayoutGrid;
              const total = group?.rows.length ?? totalCount;
              return (
                <button key={label} type="button" aria-pressed={label === category}
                  onClick={() => { setCategory(label); input.current?.focus(); }}
                  className="inline-flex shrink-0 items-center justify-center sm:justify-start sm:px-3 gap-1.5 sm:gap-2.5 h-8 sm:h-10 rounded-[10px] text-xs sm:text-[13px] font-semibold text-ink-2 hover:bg-white aria-pressed:bg-[#F7AD3F] aria-pressed:text-midnight">
                  <Icon size={16} className="hidden min-[380px]:block" /> {label}
                  {q && !loading && <span aria-hidden className="hidden sm:block ml-auto text-[11px] tabular">{total}</span>}
                </button>
              );
            })}
          </div>
          <div key={category + term} ref={list} className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-2 sm:px-4 py-2">
            <p role="status" className="sr-only">{loading ? 'Searching' : `${count} results`}</p>
            {failed && <p role="alert" className="rounded-xl p-3 text-xs text-danger bg-danger-50">Workspace search is unavailable. Only loaded topics and messages can be searched.</p>}
            {!count && !failed && (
              <div className="h-full min-h-40 flex flex-col items-center justify-center text-center px-4">
                <div className="mx-auto mb-3 w-14 h-14 grid place-items-center rounded-2xl bg-gold-50 text-gold-text">
                  {q.length >= 2 && !loading ? <SearchX size={25} /> : <Search size={25} />}
                </div>
                <p className="text-sm font-semibold">{loading ? 'Searching…' : prompt ? `Search ${category.toLowerCase()}` : q.length < 2 ? 'Search your workspace' : 'No matches found'}</p>
                {!loading && <p className="mt-1 text-xs text-ink-3">{q.length < 2 ? 'Enter at least two characters to search across 5M BBOX.' : 'Try another keyword or category.'}</p>}
                {!loading && totalCount > 0 && q && (
                  <button type="button" className="mt-4 rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-midnight"
                    onClick={() => { setCategory('All'); input.current?.focus(); }}>
                    Show all results ({totalCount})
                  </button>
                )}
              </div>
            )}
            {visible.map(({ label, rows, icon: Icon, tone }) => (
              <section key={label} className="mb-2 last:mb-0">
                <h3 className="flex items-center gap-2 px-3 pt-2 pb-1.5 text-[11px] uppercase tracking-wider font-bold text-ink-2 after:h-px after:flex-1 after:bg-line">
                  {q ? label : 'Topics in view'} <span className="tabular text-navy bg-canvas rounded-full px-1.5 leading-[18px]">{rows.length}</span>
                </h3>
                {rows.map(row => {
                  const file = label === 'Files' ? fileVisual(row.title) : null;
                  const RowIcon = file?.Icon || Icon;
                  const status = row.status && STATUS_META[row.status];
                  const body = (
                    <>
                      <span className={`grid place-items-center shrink-0 w-9 h-9 ${file?.cls || tone} ${label === 'People' ? 'rounded-full' : 'rounded-xl'}`}>{label === 'People' ? (
                        <span className="text-xs font-bold">{row.title.trim().split(/\s+/).slice(0, 2).map(name => name[0]).join('').toUpperCase()}</span>
                      ) : <RowIcon size={18} />}</span>
                      <span className="flex-1 min-w-0">
                        <span className="line-clamp-2 break-words text-[13px] sm:text-sm font-semibold text-ink">{highlightMatch(row.title, term)}</span>
                        {row.detail && <span className="block truncate mt-0.5 text-xs text-ink-3">{highlightMatch(row.detail, term)}</span>}
                      </span>
                      {(status || row.date) && (
                        <span className="hidden sm:flex shrink-0 flex-col items-end gap-1">
                          {status && <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold rounded-full px-2 py-0.5 ${status.chip}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />{status.label}
                          </span>}
                          {row.date && <time dateTime={row.date} className="text-[11px] text-ink-3 tabular">{shortTime(row.date)}</time>}
                        </span>
                      )}
                      {row.topic && <ChevronRight size={16} className="text-ink-3/60 group-hover:text-navy group-focus-visible:text-navy shrink-0" />}
                    </>
                  );
                  const topicId = row.topic;
                  return topicId ? (
                    <button key={row.id} type="button" title={row.title} className="dropdown-item group focus-visible:bg-gold-50"
                      onClick={() => { onSelectTopic(topicId); onClose(); }}>{body}</button>
                  ) : <div key={row.id} className="flex items-center gap-2.5 px-3 py-2">{body}</div>;
                })}
              </section>
            ))}
          </div>
        </div>
        <footer className="flex justify-between gap-2 items-center bg-canvas border-t border-line px-5 py-2.5 text-[11px] text-ink-3">
          <span className="flex items-center gap-1.5"><LockKeyhole size={13} /> Only items you can access</span>
          <span className="hidden sm:flex gap-4">
            {[['↑ ↓', 'Navigate'], ['Enter', 'Open'], ['Esc', 'Close']].map(([key, label]) => (
              <span key={key} className="flex items-center gap-1.5">
                <kbd className="font-sans font-semibold text-ink-2 bg-white rounded-md border border-line px-1.5 py-0.5 shadow-sm">{key}</kbd>{label}
              </span>
            ))}
          </span>
        </footer>
      </div>
    </dialog>
  );
}
