'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Sparkles,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ListTodo,
  HelpCircle,
  Pin,
  Mic,
  Image as ImageIcon,
  MessageSquare,
  Users,
  Paperclip,
  Copy,
  Check,
  ChevronRight,
  Gavel,
} from 'lucide-react';
import { ApprovalRequest, Decision, Message, Profile, TaskItem, Topic } from '@/types';
import { bboxStore } from '@/lib/store';
import { Avatar } from '@/components/ui/Avatar';
import { fileVisual } from '@/components/AttachmentView';
import { formatBytes, isImageMime } from '@/lib/storage/file-rules';
import { STATUS_META } from '@/components/MiddleInbox';

interface TopicSummaryPanelProps {
  open: boolean;
  onClose: () => void;
  topic: Topic | null;
  messages: Message[];
  currentUser: Profile;
  /** Scrolls the conversation to a message. */
  onJumpToMessage: (messageId: string) => void;
}

// ── helpers ────────────────────────────────────────────────────────────
const first = (p?: Profile) => (p?.full_name || 'Someone').split(' ')[0];
const DAY = 86400000;

function ago(iso: string) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return `${d} days ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function when(iso: string) {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

function snippet(text: string, max = 140) {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function dueText(t: Pick<TaskItem, 'due_date'>) {
  if (!t.due_date) return null;
  const due = new Date(t.due_date);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(due) - start(new Date())) / DAY);
  if (days < 0) return { text: `Overdue · ${due.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`, tone: 'text-danger' };
  if (days === 0) return { text: 'Due today', tone: 'text-gold-text' };
  if (days === 1) return { text: 'Due tomorrow', tone: 'text-gold-text' };
  return { text: `Due ${due.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`, tone: 'text-ink-3' };
}

interface Digest {
  live: Message[];
  people: { profile: Profile; count: number }[];
  files: { att: NonNullable<Message['attachments']>[number]; message: Message }[];
  voice: Message[];
  key: Message[];
  questions: Message[];
  tasks: TaskItem[];
  approvals: ApprovalRequest[];
  decisions: Decision[];
  days: number;
}

function buildDigest(topic: Topic, messages: Message[]): Digest {
  const live = messages.filter((m) => !m.is_deleted);
  const counts = new Map<string, { profile: Profile; count: number }>();
  live.forEach((m) => {
    if (!m.sender) return;
    const c = counts.get(m.sender_id) || { profile: m.sender, count: 0 };
    c.count++;
    counts.set(m.sender_id, c);
  });
  const files = live.flatMap((m) => (m.attachments || []).filter((a) => a.bucket_name !== 'voice-notes').map((att) => ({ att, message: m })));
  const voice = live.filter((m) => m.message_type === 'voice');
  const key = live.filter((m) => m.is_pinned || m.is_important);
  // Questions nobody has replied to yet: a "?" message followed by no reply quoting it and no later message from someone else.
  const questions = live.filter((m, i) => {
    if (!m.content.includes('?')) return false;
    const later = live.slice(i + 1);
    const quoted = later.some((x) => (x.reply_to_id || x.reply_to_message_id) === m.id);
    const answeredByOther = later.some((x) => x.sender_id !== m.sender_id);
    return !quoted && !answeredByOther;
  });
  let tasks: TaskItem[] = [];
  let approvals: ApprovalRequest[] = [];
  let decisions: Decision[] = [];
  try {
    tasks = bboxStore.getTasks(topic.id);
    approvals = bboxStore.getApprovalRequests(topic.id);
    decisions = bboxStore.getDecisionsForTopic(topic.id).filter((d) => d.status !== 'revoked');
  } catch {}
  const startIso = live[0]?.created_at || topic.created_at;
  const endIso = live[live.length - 1]?.created_at || topic.last_activity_at || topic.created_at;
  const days = Math.max(1, Math.ceil((new Date(endIso).getTime() - new Date(startIso).getTime()) / DAY));
  return {
    live,
    people: Array.from(counts.values()).sort((a, b) => b.count - a.count),
    files,
    voice,
    key,
    questions,
    tasks,
    approvals,
    decisions,
    days,
  };
}

// ── component ──────────────────────────────────────────────────────────
export function TopicSummaryPanel({ open, onClose, topic, messages, currentUser, onJumpToMessage }: TopicSummaryPanelProps) {
  const [mineOnly, setMineOnly] = useState(false);
  const content = React.useRef<HTMLDivElement>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const d = useMemo(() => (open && topic ? buildDigest(topic, messages) : null), [open, topic, messages]);

  useEffect(() => {
    if (!open) return;
    setCopyState('idle');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    setMineOnly(false);
  }, [open, topic?.id]);

  if (!open || !topic || !d) return null;

  const status = STATUS_META[topic.status] || STATUS_META.open;
  const openTasks = d.tasks.filter((t) => t.status !== 'completed');
  const doneTasks = d.tasks.length - openTasks.length;
  const pendingApprovals = d.approvals.filter((a) => a.status === 'pending');
  const starter = topic.creator || d.live[0]?.sender;

  const currentStep = (a: ApprovalRequest) =>
    [...(a.steps || [])].sort((x, y) => x.step_order - y.step_order).find((s) => s.status === 'pending');

  // ── the plain-language overview ──
  const overview: string[] = [];
  overview.push(
    `${starter ? `${starter.id === currentUser.id ? 'You' : first(starter)} started this` : 'Started'} ${ago(topic.created_at)}. ` +
      (d.live.length === 0
        ? 'No messages yet'
        : `${d.live.length} ${d.live.length === 1 ? 'message' : 'messages'} from ${d.people.length} ${d.people.length === 1 ? 'person' : 'people'}`) +
      (d.files.length || d.voice.length
        ? `, with ${[d.files.length && `${d.files.length} ${d.files.length === 1 ? 'file' : 'files'}`, d.voice.length && `${d.voice.length} voice ${d.voice.length === 1 ? 'note' : 'notes'}`]
            .filter(Boolean)
            .join(' and ')}`
        : '') +
      '.'
  );
  pendingApprovals.forEach((a) => {
    const step = currentStep(a);
    const who = step ? (step.approver_id === currentUser.id ? 'you' : first(step.approver)) : 'an approver';
    overview.push(`“${snippet(a.title, 70)}” is waiting on ${who} to approve.`);
  });
  if (d.decisions.length) {
    const n = d.decisions.length;
    overview.push(`${n} ${n === 1 ? 'decision has' : 'decisions have'} been recorded.`);
  }
  const overdue = openTasks.filter(t => dueText(t)?.tone === 'text-danger').length;
  if (openTasks.length) {
    overview.push(`${openTasks.length} open ${openTasks.length === 1 ? 'task' : 'tasks'}${overdue ? `, ${overdue} overdue` : ''}.`);
  }
  if (d.questions.length) overview.push(`${d.questions.length} ${d.questions.length === 1 ? 'question is' : 'questions are'} still waiting for a reply.`);
  if (d.live.length) {
    const last = d.live[d.live.length - 1];
    overview.push(`Last update ${ago(last.created_at)} from ${last.sender_id === currentUser.id ? 'you' : first(last.sender)}.`);
  }

  const latest = d.live[d.live.length - 1];
  const needsAction = pendingApprovals.length + openTasks.length + d.questions.length;

  const myTasks = openTasks.filter(t => t.assignee_id === currentUser.id);
  const myApprovals = pendingApprovals.filter(a => currentStep(a)?.approver_id === currentUser.id);
  const mineCount = myTasks.length + myApprovals.length;
  // Show the viewer's earliest deadline first, then undated requests and tasks.
  const work = [
    ...pendingApprovals.map(item => {
      const step = currentStep(item);
      return {
        item, kind: 'Approval', mine: step?.approver_id === currentUser.id,
        owner: step?.approver?.full_name || (step?.approver_id === currentUser.id ? currentUser.full_name : 'Approver pending'),
      };
    }),
    ...openTasks.map(item => ({
      item, kind: 'Task', mine: item.assignee_id === currentUser.id,
      owner: item.assignee?.full_name || (item.assignee_id === currentUser.id ? currentUser.full_name : 'Assignee unavailable'),
    })),
  ].sort((a, b) => Number(b.mine) - Number(a.mine) ||
    (a.item.due_date || '9999').localeCompare(b.item.due_date || '9999'));
  const next = work[0];
  const nextDue = next && dueText(next.item);
  const lastDecision = [...d.decisions].sort((a, b) =>
    Date.parse(b.ratified_at || b.created_at) - Date.parse(a.ratified_at || a.created_at))[0];
  const question = work.length === 0 && d.questions[0];
  const onlyMine = mineOnly && mineCount > 0;
  const reveal = (section: string, mine = false) => {
    if (section === 'actions') setMineOnly(mine);
    const target = content.current?.querySelector<HTMLDetailsElement>(`[data-section="${section}"]`);
    if (!target) return;
    target.open = true;
    requestAnimationFrame(() => {
      target.querySelector('summary')?.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
  };

  const jump = (id: string) => {
    onClose();
    window.setTimeout(() => onJumpToMessage(id), 60);
  };

  const copy = async () => {
    const lines = [
      topic.title,
      [status.label, `${d.live.length} ${d.live.length === 1 ? 'message' : 'messages'}`,
        d.tasks.length ? `${doneTasks} of ${d.tasks.length} tasks complete` : null].filter(Boolean).join(' \u00b7 '),
      ...(work.length ? ['', 'Open work'] : []),
      ...work.map(({ item, owner, kind }) =>
        `- ${kind} · ${item.title} — ${owner}${item.due_date ? ', due ' + new Date(item.due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}`),
      ...(d.questions.length ? ['', 'Questions awaiting a reply'] : []),
      ...d.questions.map(m => `- ${m.sender?.full_name || 'Team member'}: ${m.content}`),
      ...(d.decisions.length ? ['', 'Decisions'] : []),
      ...d.decisions.map(x => `- ${x.title}${x.description ? ' — ' + x.description : ''}`),
      ...(latest && !d.questions.includes(latest) ? ['', `Latest message · ${when(latest.created_at)}`, latest.content || 'Attachment'] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    window.setTimeout(() => setCopyState('idle'), 2500);
  };

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-midnight-950/40 backdrop-blur-[2px] animate-fade-in" onMouseDown={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="summary-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[496px] h-full bg-canvas shadow-pop flex flex-col animate-slide-in-right"
      >
        <header className="shrink-0 bg-midnight text-white px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[13px] font-bold">
              <span className="grid place-items-center w-8 h-8 rounded-xl bg-[#F7AD3F] text-midnight">
                <Sparkles className="w-[17px] h-[17px]" />
              </span>
              Topic summary
            </div>
            <button onClick={onClose} aria-label="Close summary" className="grid place-items-center w-9 h-9 rounded-full bg-white/10 hover:bg-white/20">
              <X className="w-[18px] h-[18px]" />
            </button>
          </div>
          <h2 id="summary-title" title={topic.title} className="mt-3 mb-1.5 [@media(max-height:540px)]:mt-0 [@media(max-height:540px)]:line-clamp-1 text-xl font-bold tracking-tight leading-tight break-words line-clamp-2">
            {topic.title}
          </h2>
          <div className="flex items-center flex-wrap gap-2 text-xs py-1 [@media(max-height:540px)]:hidden">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-semibold ${status.chip}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />{status.label}
            </span>
            {(topic.priority === 'urgent' || topic.priority === 'high') && (
              <span className={`font-bold capitalize ${topic.priority === 'urgent' ? 'text-[#FFB1AE]' : 'text-[#FFCB7C]'}`}>
                {topic.priority} priority
              </span>
            )}
            <span className="ml-auto text-white/75">Started {ago(topic.created_at)}</span>
          </div>
        </header>

        <div ref={content} className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div className="sticky top-0 z-10 grid grid-cols-4 bg-white border-b border-line p-2 gap-1 [@media(max-height:540px)]:static" aria-label="Summary shortcuts">
            {[
              { icon: Clock, label: 'Actions', value: needsAction, section: 'actions' },
              { icon: Gavel, label: 'Decisions', value: d.decisions.length, section: 'outcomes' },
              { icon: Paperclip, label: 'Files', value: d.files.length + d.voice.length, section: 'files' },
              { icon: Users, label: 'People', value: d.people.length, section: 'people' },
            ].map(({ icon: Icon, label, value, section }) => (
              <button key={label} type="button" disabled={!value} onClick={() => reveal(section)}
                className="group flex flex-col items-center gap-0.5 py-2 rounded-xl enabled:hover:bg-gold-50 disabled:text-ink-3 text-navy transition-colors">
                <span className="inline-flex items-center gap-1.5 text-lg font-bold tabular leading-6">
                  <Icon className={`w-4 h-4 ${section === 'actions' && value ? 'text-gold-text' : 'opacity-65'}`} /> {value}
                </span>
                <span className="text-[11px] font-semibold">{label}</span>
              </button>
            ))}
          </div>
          <div className="p-3 sm:p-5 space-y-3">
            {(next || question || lastDecision || d.tasks.length > 0) && (
              <section aria-label="Topic highlights" className="rounded-2xl bg-white border border-line divide-y divide-line overflow-hidden shadow-sm">
                {(next || question) && (
                  <button type="button" onClick={() => reveal('actions', !!next?.mine)}
                    className="group flex w-full gap-3 items-start text-left p-4 bg-gradient-to-r from-gold-50 to-white hover:to-gold-50">
                    <span className="grid place-items-center w-9 h-9 shrink-0 bg-[#F7AD3F] text-navy rounded-xl">
                      {question ? <HelpCircle size={18} /> : next.kind === 'Approval' ? <ShieldCheck size={18} /> : <ListTodo size={18} />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[11px] font-bold tracking-wide text-gold-text uppercase">
                        {question ? 'Awaiting a reply' : next.mine ? 'Next for you' : 'Next for the team'}
                      </span>
                      <span className="block mt-1 text-[15px] font-bold leading-snug text-navy break-words line-clamp-2">
                        {question ? question.content : next.item.title}
                      </span>
                      <span className="block mt-1 text-xs text-ink-2 break-words">
                        {question ? question.sender?.full_name || 'Team member' : `${next.kind} · ${next.mine ? 'You' : next.owner}`}
                        {nextDue && <span className={`font-semibold ${nextDue.tone}`}> · {nextDue.text}</span>}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 self-center text-ink-3 group-hover:text-navy" />
                  </button>
                )}
                {lastDecision && (
                  <button type="button" onClick={() => reveal('outcomes')}
                    className="flex w-full items-start gap-3 text-left p-4 hover:bg-ok-50">
                    <span className="grid place-items-center w-9 h-9 shrink-0 bg-ok-50 text-ok rounded-xl"><Gavel size={18} /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[11px] uppercase tracking-wide text-ok font-bold">Latest decision</span>
                      <span className="block text-sm font-semibold text-navy mt-1 break-words line-clamp-2">{lastDecision.title}</span>
                      <span className="block text-xs text-ink-3 mt-1">
                        {lastDecision.decider && `${lastDecision.decider.full_name} · `}{when(lastDecision.ratified_at || lastDecision.created_at)}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 self-center text-ink-3" />
                  </button>
                )}
                {(d.tasks.length > 0 || mineCount > 0) && (
                  <div className="px-4 py-3">
                    <div className="flex items-center gap-2 flex-wrap text-xs font-semibold text-navy">
                      {d.tasks.length > 0 && <span>{doneTasks} of {d.tasks.length} {d.tasks.length === 1 ? 'task' : 'tasks'} done</span>}
                      {overdue > 0 && <span className="text-danger">{overdue} overdue</span>}
                      {mineCount > 0 && (
                        <button type="button" onClick={() => reveal('actions', true)}
                          className="ml-auto inline-flex gap-1 items-center hover:underline">
                          {mineCount} for you <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {d.tasks.length > 0 && (
                      <div role="progressbar" aria-label="Completed tasks" aria-valuetext={`${doneTasks} complete, ${overdue} overdue`} aria-valuenow={doneTasks} aria-valuemax={d.tasks.length}
                        className="mt-2 flex h-2 rounded-full bg-line overflow-hidden">
                        <div className="bg-ok" style={{ width: `${100 * doneTasks / d.tasks.length}%` }} />
                        <div className="bg-danger" style={{ width: `${100 * overdue / d.tasks.length}%` }} />
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
            {latest && (
              <div className="rounded-2xl bg-white border border-line overflow-hidden">
                <details className="group/overview border-b border-line">
                  <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer list-none text-sm text-navy font-bold hover:bg-canvas [&::-webkit-details-marker]:hidden">
                    <Sparkles className="w-4 h-4 text-gold-text" />
                    Topic overview
                    <span className="font-medium text-[11px] text-ink-3 truncate">{d.live.length} {d.live.length === 1 ? 'message' : 'messages'} · {d.days} {d.days === 1 ? 'day' : 'days'}</span>
                    <ChevronRight className="ml-auto w-4 h-4 group-open/overview:rotate-90 transition-transform" />
                  </summary>
                  <ul className="list-disc pl-8 pr-4 pb-3 space-y-1.5 text-[13px] leading-relaxed text-ink-2 marker:text-gold">
                    {overview.map((line, i) => <li key={i}>{line}</li>)}
                  </ul>
                </details>
                <button type="button" onClick={() => jump(latest.id)} title="Show latest message in conversation"
                  className="w-full text-left px-4 py-3 hover:bg-canvas transition-colors">
                  <span className="flex items-center gap-2 text-xs text-ink-3">
                    <Avatar name={latest.sender?.full_name || 'Team member'} src={latest.sender?.avatar_url} size="xs" />
                    <span className="min-w-0 truncate font-semibold text-navy">
                      {latest.sender_id === currentUser.id ? 'You' : latest.sender?.full_name || 'Team member'}
                    </span>
                    <span className="ml-auto shrink-0">Latest · {ago(latest.created_at)}</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </span>
                  <span className="block mt-2 text-sm leading-relaxed text-ink break-words line-clamp-3">
                    {latest.content || (latest.message_type === 'voice' ? 'Voice note' : 'Attachment')}
                  </span>
                </button>
              </div>
            )}

            {/* Needs action */}
            {needsAction > 0 && (
              <Section icon={<Clock className="w-4 h-4" />} tone="gold" section="actions" title="Needs action" count={onlyMine ? mineCount : needsAction}>
                {mineCount > 0 && mineCount < needsAction && (
                  <div className="flex gap-1 px-3 py-2">
                    {[false, true].map(mine => (
                      <button type="button" key={String(mine)} aria-pressed={mine === onlyMine} onClick={() => setMineOnly(mine)}
                        className="rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-2 hover:bg-canvas aria-pressed:bg-navy aria-pressed:text-white">
                        {mine ? `Assigned to me (${mineCount})` : `All (${needsAction})`}
                      </button>
                    ))}
                  </div>
                )}
                {(onlyMine ? myApprovals : pendingApprovals).map((a) => {
                  const step = currentStep(a);
                  const mine = step?.approver_id === currentUser.id;
                  const idx = [...(a.steps || [])].sort((x, y) => x.step_order - y.step_order).findIndex((s) => s.id === step?.id);
                  return (
                    <Row
                      key={a.id}
                      icon={<ShieldCheck className="w-4 h-4" />}
                      iconCls="bg-gold-50 text-gold-text"
                      title={a.title}
                      meta={
                        <>
                          Approval{idx >= 0 && ` · step ${idx + 1} of ${a.steps?.length}`} ·{' '}
                          <span className={mine ? 'font-semibold text-gold-text' : ''}>{mine ? 'waiting on you' : `waiting on ${first(step?.approver)}`}</span>
                        </>
                      }
                    />
                  );
                })}
                {(onlyMine ? myTasks : openTasks).map((t) => {
                  const due = dueText(t);
                  return (
                    <Row
                      key={t.id}
                      icon={<ListTodo className="w-4 h-4" />}
                      iconCls="bg-navy-50 text-navy"
                      title={t.title}
                      meta={
                        <>
                          Task · {t.assignee_id === currentUser.id ? 'you' : first(t.assignee)}
                          {t.status === 'in_progress' && ' · in progress'}
                          {due && (
                            <>
                              {' '}
                              · <span className={due.tone}>{due.text}</span>
                            </>
                          )}
                        </>
                      }
                    />
                  );
                })}
                {!onlyMine && d.questions.map((m) => (
                  <Row
                    key={m.id}
                    onClick={() => jump(m.id)}
                    icon={<HelpCircle className="w-4 h-4" />}
                    iconCls="bg-danger-50 text-danger"
                    title={`“${snippet(m.content, 110)}”`}
                    meta={`Unanswered question · ${m.sender_id === currentUser.id ? 'you' : first(m.sender)} · ${ago(m.created_at)}`}
                  />
                ))}
              </Section>
            )}

            {/* Decisions */}
            {(d.decisions.length > 0 || doneTasks > 0) && (
              <Section icon={<CheckCircle2 className="w-4 h-4" />} tone="ok" section="outcomes" title="Decisions & completed tasks" count={d.decisions.length + doneTasks}>
                {d.decisions.map((x) => (
                  <Row
                    key={x.id}
                    icon={<Gavel className="w-4 h-4" />}
                    iconCls="bg-ok-50 text-ok"
                    title={x.title}
                    body={x.description ? snippet(x.description, 160) : undefined}
                    meta={`Decision · ${first(x.decider)} · ${ago(x.ratified_at || x.created_at)}`}
                  />
                ))}
                {d.tasks
                  .filter((t) => t.status === 'completed')
                  .map((t) => (
                    <Row
                      key={t.id}
                      icon={<Check className="w-4 h-4" strokeWidth={2.5} />}
                      iconCls="bg-ok-50 text-ok"
                      title={t.title}
                      meta={`Task done · ${first(t.assignee)}`}
                    />
                  ))}
              </Section>
            )}

            {/* Key messages */}
            {d.key.length > 0 && (
              <Section icon={<Pin className="w-4 h-4" />} title="Key messages" count={d.key.length}>
                {d.key.map((m) => (
                  <MessageRow key={m.id} m={m} currentUser={currentUser} onClick={() => jump(m.id)} />
                ))}
              </Section>
            )}

            {/* Files */}
            {(d.files.length > 0 || d.voice.length > 0) && (
              <Section icon={<Paperclip className="w-4 h-4" />} section="files" title="Files & voice notes" count={d.files.length + d.voice.length}>
                {d.files.map(({ att, message }) => {
                  const img = isImageMime(att.mime_type);
                  const v = fileVisual(att.file_name);
                  const Icon = img ? ImageIcon : v.Icon;
                  return (
                    <Row
                      key={att.id || att.file_name + message.id}
                      onClick={() => jump(message.id)}
                      icon={<Icon className="w-4 h-4" />}
                      iconCls={img ? 'bg-gold-50 text-gold-text' : v.cls}
                      title={att.file_name}
                      meta={`${formatBytes(att.file_size)} · ${first(message.sender)} · ${ago(message.created_at)}`}
                    />
                  );
                })}
                {d.voice.map((m) => {
                  const dur = m.attachments?.[0]?.duration_seconds;
                  return (
                    <Row
                      key={m.id}
                      onClick={() => jump(m.id)}
                      icon={<Mic className="w-4 h-4" />}
                      iconCls="bg-navy-50 text-navy"
                      title={`Voice note${dur ? ` · ${Math.floor(dur / 60)}:${String(Math.round(dur % 60)).padStart(2, '0')}` : ''}`}
                      meta={`${first(m.sender)} · ${ago(m.created_at)}`}
                    />
                  );
                })}
              </Section>
            )}

            {/* People */}
            {d.people.length > 0 && (
              <Section icon={<Users className="w-4 h-4" />} section="people" title="Who's involved" count={d.people.length}>
                <div className="px-3 py-2.5 space-y-2">
                  {d.people.map(({ profile, count }) => {
                    const pct = Math.round((count / d.live.length) * 100);
                    return (
                      <div key={profile.id} className="flex items-center gap-2.5">
                        <Avatar name={profile.full_name} src={profile.avatar_url} size="xs" presenceId={profile.id} />
                        <span className="w-28 shrink-0 text-[13px] text-ink truncate">{profile.id === currentUser.id ? 'You' : profile.full_name}</span>
                        <span className="flex-1 h-1.5 rounded-full bg-canvas overflow-hidden">
                          <span className="block h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="w-14 text-right text-[11px] text-ink-3 tabular">
                          {count} {count === 1 ? 'msg' : 'msgs'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Section>
            )}

            {!latest && !needsAction && !d.decisions.length && !doneTasks && (
              <div className="rounded-2xl border border-dashed border-line-strong bg-white/60 p-8 text-center text-sm text-ink-3">
                <MessageSquare className="w-7 h-7 mx-auto mb-3 text-navy/60" />
                <p className="font-semibold text-navy mb-1">No updates yet</p>
                Messages, tasks and decisions will appear here as the topic develops.
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="shrink-0 flex items-center gap-2 px-4 py-3 border-t border-line bg-white pb-safe">
          <p className="mr-auto text-[11px] text-ink-3 leading-snug">
            <span className="block font-semibold text-ink-2">{latest ? 'Last message' : 'Topic created'}</span>
            {when(latest?.created_at || topic.created_at)}
          </p>
          <button aria-live="polite" onClick={copy} className="inline-flex items-center gap-2 shrink-0 rounded-xl bg-navy text-white hover:bg-midnight h-10 px-4 text-[13px] font-semibold">
            {copyState === 'copied' ? <Check className="w-4 h-4 text-gold" /> : <Copy className="w-4 h-4" />}
            {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy summary'}
          </button>
        </footer>
      </aside>
    </div>
  );
}

// ── building blocks ────────────────────────────────────────────────────
function Section({
  section,
  icon,
  title,
  count,
  tone = 'neutral',
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  section?: string;
  tone?: 'neutral' | 'gold' | 'ok';
  children: React.ReactNode;
}) {
  const header = tone === 'gold' ? 'bg-gold-50 text-gold-text' : tone === 'ok' ? 'bg-ok-50 text-ok' : 'bg-white text-navy';
  return (
    <details open data-section={section} className={`scroll-mt-[88px] [@media(max-height:540px)]:scroll-mt-3 group/section bg-white border rounded-2xl overflow-hidden ${tone === 'gold' ? 'border-gold/40' : 'border-line'}`}>
      <summary className={`flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-bold list-none [&::-webkit-details-marker]:hidden ${header}`}>
        {icon}
        <span>{title}</span>
        <span className="tabular text-[11px] font-semibold px-2 rounded-full bg-white ring-1 ring-line">{count}</span>
        <ChevronRight className="ml-auto w-4 h-4 group-open/section:rotate-90 transition-transform" />
      </summary>
      <div className="divide-y divide-line/70 border-t border-line/70">{children}</div>
    </details>
  );
}

function Row({
  icon,
  iconCls,
  title,
  body,
  meta,
  onClick,
}: {
  icon: React.ReactNode;
  iconCls: string;
  title: string;
  body?: string;
  meta: React.ReactNode;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconCls}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-semibold text-ink break-words leading-snug line-clamp-2">{title}</span>
        {body && <span className="block mt-0.5 text-xs text-ink-2 leading-relaxed line-clamp-2">{body}</span>}
        <span className="block mt-0.5 text-[11.5px] text-ink-3">{meta}</span>
      </span>
      {onClick && <ChevronRight className="w-4 h-4 text-ink-3 shrink-0 self-center opacity-60 group-hover:opacity-100 transition" />}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="group w-full flex gap-3 px-4 py-3 text-left hover:bg-gold-50 transition" title="Show in conversation">
      {inner}
    </button>
  ) : (
    <div className="flex gap-3 px-4 py-2.5">{inner}</div>
  );
}

function MessageRow({ m, currentUser, onClick }: { m: Message; currentUser: Profile; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group w-full flex gap-3 px-4 py-2.5 text-left hover:bg-gold-50 transition" title="Show in conversation">
      <Avatar name={m.sender?.full_name || '?'} src={m.sender?.avatar_url} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[11.5px] text-ink-3">
          <span className="font-semibold text-ink-2">{m.sender_id === currentUser.id ? 'You' : m.sender?.full_name}</span>
          {m.is_pinned && (
            <span className="inline-flex items-center gap-0.5 text-gold-text font-semibold">
              <Pin className="w-3 h-3" /> Pinned
            </span>
          )}
          · {ago(m.created_at)}
        </span>
        <span className="block mt-0.5 text-[13.5px] text-ink leading-relaxed line-clamp-3">{m.content || '📎 Attachment'}</span>
      </span>
      <ChevronRight className="w-4 h-4 text-ink-3 shrink-0 self-center opacity-60 group-hover:opacity-100 transition" />
    </button>
  );
}
