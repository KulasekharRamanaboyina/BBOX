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
  CalendarDays,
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

function dueText(t: TaskItem) {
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
  const [copied, setCopied] = useState(false);
  const d = useMemo(() => (open && topic ? buildDigest(topic, messages) : null), [open, topic, messages]);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !topic || !d) return null;

  const status = STATUS_META[topic.status] || STATUS_META.open;
  const openTasks = d.tasks.filter((t) => t.status !== 'completed');
  const doneTasks = d.tasks.length - openTasks.length;
  const pendingApprovals = d.approvals.filter((a) => a.status === 'pending');
  const approvedApprovals = d.approvals.filter((a) => a.status === 'approved');
  const starter = d.live[0]?.sender || topic.creator;

  const currentStep = (a: ApprovalRequest) =>
    [...(a.steps || [])].sort((x, y) => x.step_order - y.step_order).find((s) => s.status === 'pending');

  // ── the plain-language overview ──
  const overview: string[] = [];
  overview.push(
    `${starter ? `${starter.id === currentUser.id ? 'You' : first(starter)} started this` : 'Started'} ${ago(d.live[0]?.created_at || topic.created_at)}. ` +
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
  if (d.decisions.length || approvedApprovals.length) {
    const n = d.decisions.length;
    overview.push(`${n} ${n === 1 ? 'decision has' : 'decisions have'} been recorded.`);
  }
  if (openTasks.length) {
    const overdue = openTasks.filter((t) => dueText(t)?.tone === 'text-danger').length;
    overview.push(`${openTasks.length} open ${openTasks.length === 1 ? 'task' : 'tasks'}${overdue ? `, ${overdue} overdue` : ''}.`);
  }
  if (d.questions.length) overview.push(`${d.questions.length} ${d.questions.length === 1 ? 'question is' : 'questions are'} still waiting for a reply.`);
  if (d.live.length) {
    const last = d.live[d.live.length - 1];
    overview.push(`Last update ${ago(last.created_at)} from ${last.sender_id === currentUser.id ? 'you' : first(last.sender)}.`);
  }

  const needsAction = pendingApprovals.length + openTasks.length + d.questions.length;

  const jump = (id: string) => {
    onClose();
    window.setTimeout(() => onJumpToMessage(id), 60);
  };

  const copy = async () => {
    const lines = [
      `Summary: ${topic.title}`,
      `Status: ${status.label}`,
      '',
      ...overview,
      ...(pendingApprovals.length || openTasks.length ? ['', 'Needs action:'] : []),
      ...pendingApprovals.map((a) => `- Approval: ${a.title} (waiting on ${first(currentStep(a)?.approver)})`),
      ...openTasks.map((t) => `- Task: ${t.title} (${first(t.assignee)}${dueText(t) ? `, ${dueText(t)!.text.toLowerCase()}` : ''})`),
      ...(d.decisions.length ? ['', 'Decisions:', ...d.decisions.map((x) => `- ${x.title}`)] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-midnight-950/40 backdrop-blur-[2px] animate-fade-in" onMouseDown={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="summary-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[440px] h-full bg-canvas shadow-pop flex flex-col animate-slide-in-right"
      >
        {/* Header */}
        <header className="relative shrink-0 overflow-hidden text-white bg-[radial-gradient(120%_140%_at_100%_0%,rgba(229,169,60,0.30)_0%,transparent_55%),linear-gradient(135deg,#0A2140_0%,#071A33_60%,#04101F_100%)]">
          <div className="px-5 pt-5 pb-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-gold">
                <Sparkles className="w-3.5 h-3.5" /> Topic summary
              </span>
              <button onClick={onClose} aria-label="Close summary" className="w-9 h-9 -mr-2 rounded-xl flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white transition">
                <X className="w-5 h-5" />
              </button>
            </div>
            <h2 id="summary-title" className="mt-2 text-[17px] font-bold leading-snug line-clamp-3">
              {topic.title}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 ring-1 ring-white/15 font-semibold">
                <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} /> {status.label}
              </span>
              {topic.priority !== 'normal' && topic.priority !== 'low' && (
                <span className={`px-2 py-0.5 rounded-full font-semibold capitalize ${topic.priority === 'urgent' ? 'bg-[#E5484D]/20 text-[#FF9A9D]' : 'bg-gold/20 text-gold'}`}>
                  {topic.priority}
                </span>
              )}
              {needsAction > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-gold text-midnight font-bold">
                  {needsAction} {needsAction === 1 ? 'thing needs' : 'things need'} action
                </span>
              )}
            </div>
          </div>
          {/* Stats */}
          <dl className="grid grid-cols-4 border-t border-white/10 text-center">
            {[
              { icon: MessageSquare, label: 'Messages', value: d.live.length },
              { icon: Users, label: 'People', value: d.people.length },
              { icon: Paperclip, label: 'Files', value: d.files.length + d.voice.length },
              { icon: CalendarDays, label: d.days === 1 ? 'Day' : 'Days', value: d.days },
            ].map(({ icon: Icon, label, value }, i) => (
              <div key={label} className={`py-2.5 ${i ? 'border-l border-white/10' : ''}`}>
                <dd className="text-base font-bold tabular">{value}</dd>
                <dt className="text-[10.5px] text-white/55 flex items-center justify-center gap-1">
                  <Icon className="w-3 h-3" /> {label}
                </dt>
              </div>
            ))}
          </dl>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Overview */}
          <section className="bg-white border border-line rounded-2xl p-4 shadow-card">
            <h3 className="text-[13px] font-bold text-ink">In short</h3>
            <ul className="mt-2 space-y-1.5">
              {overview.map((line, i) => (
                <li key={i} className="flex gap-2 text-[13.5px] text-ink-2 leading-relaxed">
                  <span className="mt-[9px] w-1 h-1 rounded-full bg-ink-3 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Needs action */}
          {needsAction > 0 && (
            <Section icon={<Clock className="w-4 h-4" />} tone="gold" title="Needs action" count={needsAction}>
              {pendingApprovals.map((a) => {
                const step = currentStep(a);
                const mine = step?.approver_id === currentUser.id;
                const idx = (a.steps || []).findIndex((s) => s.id === step?.id);
                return (
                  <Row
                    key={a.id}
                    icon={<ShieldCheck className="w-4 h-4" />}
                    iconCls="bg-gold-50 text-gold-text"
                    title={a.title}
                    meta={
                      <>
                        Approval · step {idx + 1} of {a.steps?.length || 1} ·{' '}
                        <span className={mine ? 'font-semibold text-gold-text' : ''}>{mine ? 'waiting on you' : `waiting on ${first(step?.approver)}`}</span>
                      </>
                    }
                  />
                );
              })}
              {openTasks.map((t) => {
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
              {d.questions.map((m) => (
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
            <Section icon={<CheckCircle2 className="w-4 h-4" />} tone="ok" title="Decided & done" count={d.decisions.length + doneTasks}>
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
            <Section icon={<Paperclip className="w-4 h-4" />} title="Files & voice notes" count={d.files.length + d.voice.length}>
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
            <Section icon={<Users className="w-4 h-4" />} title="Who's involved" count={d.people.length}>
              <div className="px-3 py-2.5 space-y-2">
                {d.people.map(({ profile, count }) => {
                  const pct = Math.round((count / d.live.length) * 100);
                  return (
                    <div key={profile.id} className="flex items-center gap-2.5">
                      <Avatar name={profile.full_name} src={profile.avatar_url} size="xs" presenceId={profile.id} />
                      <span className="w-28 shrink-0 text-[13px] text-ink truncate">{profile.id === currentUser.id ? 'You' : profile.full_name}</span>
                      <span className="flex-1 h-1.5 rounded-full bg-canvas overflow-hidden">
                        <span className="block h-full rounded-full bg-navy/70" style={{ width: `${pct}%` }} />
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

          {d.live.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line-strong bg-white/60 p-8 text-center text-sm text-ink-3">
              Nothing to summarise yet. Once people start posting, the key points will show up here.
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="shrink-0 flex items-center gap-2 px-4 py-3 border-t border-line bg-white pb-safe">
          <p className="mr-auto text-[11px] text-ink-3 leading-snug">
            Built from this topic&apos;s messages, tasks,
            <br className="hidden sm:block" /> approvals and decisions · {when(new Date().toISOString())}
          </p>
          <button onClick={copy} className="btn-secondary h-9 px-3.5 text-sm">
            {copied ? <Check className="w-4 h-4 text-ok" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </footer>
      </aside>
    </div>
  );
}

// ── building blocks ────────────────────────────────────────────────────
function Section({
  icon,
  title,
  count,
  tone = 'neutral',
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  tone?: 'neutral' | 'gold' | 'ok';
  children: React.ReactNode;
}) {
  const head = tone === 'gold' ? 'text-gold-text' : tone === 'ok' ? 'text-ok' : 'text-ink-2';
  return (
    <section className={`bg-white border rounded-2xl shadow-card overflow-hidden ${tone === 'gold' ? 'border-gold/40' : 'border-line'}`}>
      <h3 className={`flex items-center gap-2 px-4 pt-3 pb-2 text-[13px] font-bold ${head}`}>
        {icon}
        <span className="text-ink">{title}</span>
        <span className="tabular text-[11px] font-semibold px-1.5 rounded-full bg-canvas text-ink-3">{count}</span>
      </h3>
      <div className="divide-y divide-line/70 border-t border-line/70">{children}</div>
    </section>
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
        <span className="block text-[13.5px] font-medium text-ink leading-snug line-clamp-2">{title}</span>
        {body && <span className="block mt-0.5 text-xs text-ink-2 leading-relaxed line-clamp-2">{body}</span>}
        <span className="block mt-0.5 text-[11.5px] text-ink-3">{meta}</span>
      </span>
      {onClick && <ChevronRight className="w-4 h-4 text-ink-3 shrink-0 self-center opacity-0 group-hover:opacity-100 transition" />}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="group w-full flex gap-3 px-4 py-2.5 text-left hover:bg-canvas/70 transition" title="Show in conversation">
      {inner}
    </button>
  ) : (
    <div className="flex gap-3 px-4 py-2.5">{inner}</div>
  );
}

function MessageRow({ m, currentUser, onClick }: { m: Message; currentUser: Profile; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group w-full flex gap-3 px-4 py-2.5 text-left hover:bg-canvas/70 transition" title="Show in conversation">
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
      <ChevronRight className="w-4 h-4 text-ink-3 shrink-0 self-center opacity-0 group-hover:opacity-100 transition" />
    </button>
  );
}
