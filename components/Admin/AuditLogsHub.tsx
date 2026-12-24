'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  ShieldCheck,
  Lock,
  MessageSquareX,
  UserMinus,
  UserCheck,
  UserX,
  UserPlus,
  UserCog,
  Users,
  FolderPlus,
  FolderCog,
  BadgeCheck,
  ClipboardCheck,
  Stamp,
  FileUp,
  MessagesSquare,
  Building2,
  Archive,
  Activity,
  Download,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Check,
  AlertTriangle,
  CalendarDays,
  History,
  ListChecks,
  CheckCircle2,
  RotateCcw,
  PlayCircle,
  Paperclip,
  ArrowUpRight,
  UserRound,
  BarChart3,
} from 'lucide-react';
import { AuditEvent, Profile } from '@/types';
import { bboxStore } from '@/lib/store';
import { Avatar } from '@/components/ui/Avatar';

interface AuditLogsHubProps {
  currentUser: Profile;
  onOpenTopic?: (topicId: string) => void;
  onOpenGroup?: (groupId: string) => void;
}

/* ───────────────────────── Turning events into sentences ───────────────────────── */

type Category = 'messages' | 'people' | 'groups' | 'approvals' | 'tasks' | 'files' | 'topics' | 'settings' | 'other';

const CATEGORIES: { id: Category | 'all'; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'people', label: 'People' },
  { id: 'groups', label: 'Groups' },
  { id: 'approvals', label: 'Approvals & decisions' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'messages', label: 'Messages' },
  { id: 'files', label: 'Files' },
  { id: 'topics', label: 'Topics' },
  { id: 'settings', label: 'Settings' },
];

const TONES = {
  danger: { fg: '#B42318', bg: '#FDF0EE' },
  gold: { fg: '#9A651B', bg: '#FBF2DF' },
  ok: { fg: '#1F7A4D', bg: '#E8F5EE' },
  navy: { fg: '#1E4E8C', bg: '#EAF0FA' },
  plum: { fg: '#7A2E6B', bg: '#F6E8F3' },
  slate: { fg: '#43474E', bg: '#F1F3F6' },
} as const;

interface Described {
  category: Category;
  Icon: React.ElementType;
  tone: keyof typeof TONES;
  /** What happened, written after the actor's name. */
  text: string;
  /** A quote or note shown under the sentence. */
  note?: string;
  sensitive?: boolean;
}

const roleWords = (r: unknown) =>
  r === 'HOD' ? 'a head of department' : r === 'HR' ? 'HR' : r === 'CEO' ? 'CEO' : 'a member';
const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));
const quote = (v: unknown) => (str(v) ? `“${str(v)}”` : '');

function lookupTopic(id: unknown) {
  if (!id) return '';
  for (const g of bboxStore.getGroupsForCurrentUser()) {
    try {
      const t = bboxStore.getTopicsForGroup(g.id).find((x) => x.id === id);
      if (t) return t.title;
    } catch {}
  }
  return '';
}

function lookupGroup(id: unknown) {
  return id ? bboxStore.getGroupById(String(id))?.name || '' : '';
}

function lookupApproval(id: unknown) {
  try {
    return bboxStore.getApprovalRequests().find((a) => a.id === id)?.title || '';
  } catch {
    return '';
  }
}

function lookupAttachmentTopic(id: unknown) {
  try {
    return bboxStore.getAllAttachments().find((a) => a.id === id)?.topic_id || '';
  } catch {
    return '';
  }
}

function lookupApprovalTopic(id: unknown) {
  try {
    return bboxStore.getApprovalRequests().find((a) => a.id === id)?.topic_id || '';
  } catch {
    return '';
  }
}

/** Where an entry leads: the topic or group it's about, if the viewer can open it. */
export function targetOf(e: AuditEvent): { kind: 'topic' | 'group'; id: string; label: string } | null {
  const m = e.metadata || {};
  const topicId =
    (e.resource_type === 'topic' && e.resource_id) ||
    str(m.topicId) ||
    (e.resource_type === 'attachment' ? lookupAttachmentTopic(e.resource_id) : '') ||
    (m.requestId ? lookupApprovalTopic(m.requestId) : '');
  if (topicId) {
    const title = lookupTopic(topicId);
    if (title) return { kind: 'topic', id: topicId, label: title };
  }
  if (e.resource_type === 'group') {
    const name = lookupGroup(e.resource_id);
    if (name) return { kind: 'group', id: e.resource_id, label: name };
  }
  return null;
}

const TASK_STATUS: Record<string, string> = { todo: 'To do', in_progress: 'In progress', completed: 'Done' };

function days(n: unknown) {
  const d = Number(n);
  if (!Number.isFinite(d)) return '';
  if (d >= 36500) return 'permanently';
  if (d % 365 === 0) return `${d / 365} ${d / 365 === 1 ? 'year' : 'years'}`;
  return `${d} days`;
}

function capital(v: string) {
  return v.charAt(0).toUpperCase() + v.slice(1);
}

function humanCategory(v: unknown) {
  return str(v).replace(/_/g, ' ');
}

export function describe(e: AuditEvent): Described {
  const m = e.metadata || {};
  switch (e.action) {
    case 'TOPIC_CREATED': {
      const group = str(m.group) || lookupGroup(m.groupId);
      return { category: 'topics', Icon: MessagesSquare, tone: 'navy', text: `started the topic ${quote(m.title)}${group ? ` in ${group}` : ''}` };
    }
    case 'MESSAGE_SOFT_DELETED': {
      const topic = lookupTopic(m.topicId);
      return {
        category: 'messages',
        Icon: MessageSquareX,
        tone: 'danger',
        text: `deleted a message${topic ? ` in ${quote(topic)}` : ''}`,
        note: str(m.reason) ? `Reason: ${str(m.reason)}` : undefined,
        sensitive: true,
      };
    }
    case 'OFFBOARDING_REQUESTED':
      return {
        category: 'people',
        Icon: UserMinus,
        tone: 'danger',
        text: `asked to offboard ${str(m.targetUser || m.target_user) || 'a team member'}`,
        note: str(m.reason) ? `Reason: ${str(m.reason)}` : 'Waiting for the CEO to approve.',
        sensitive: true,
      };
    case 'OFFBOARDING_VERIFIED_CEO':
      return {
        category: 'people',
        Icon: UserX,
        tone: 'danger',
        text: `approved offboarding${m.targetUser ? ` for ${str(m.targetUser)}` : ''}`,
        note: str(m.notes) && m.notes !== 'No notes provided' ? str(m.notes) : undefined,
        sensitive: true,
      };
    case 'OFFBOARDING_REJECTED_CEO':
      return {
        category: 'people',
        Icon: UserCheck,
        tone: 'ok',
        text: `declined offboarding${m.targetUser ? ` for ${str(m.targetUser)}` : ''}`,
        note: str(m.notes) && m.notes !== 'No notes provided' ? str(m.notes) : undefined,
      };
    case 'EMPLOYEE_INVITED':
      return {
        category: 'people',
        Icon: UserPlus,
        tone: 'ok',
        text: `invited ${str(m.name) || str(m.invited_email)}${m.invited_role ? ` as ${roleWords(m.invited_role)}` : ''}`,
        note: str(m.name) && str(m.invited_email) ? str(m.invited_email) : undefined,
      };
    case 'MEMBER_JOINED':
      return {
        category: 'people',
        Icon: UserCheck,
        tone: 'ok',
        text: `joined 5MCollective${m.role ? ` as ${roleWords(m.role)}` : ''}`,
        note: m.via === 'invite' ? 'Accepted an invitation' : m.via === 'request' ? 'Their request was approved' : undefined,
      };
    case 'JOIN_REQUEST_APPROVED':
      return {
        category: 'people',
        Icon: UserCheck,
        tone: 'ok',
        text: `let ${str(m.name) || 'someone'} join${m.role ? ` as ${roleWords(m.role)}` : ''}`,
        note: str(m.email) || undefined,
      };
    case 'JOIN_REQUEST_DECLINED':
      return {
        category: 'people',
        Icon: UserX,
        tone: 'danger',
        text: `declined ${str(m.name) || 'someone'}’s request to join`,
        note: str(m.email) || undefined,
        sensitive: true,
      };
    case 'PROFILE_UPDATED':
      return {
        category: 'people',
        Icon: UserCog,
        tone: 'slate',
        text: e.actor?.full_name === m.user_name ? 'updated their profile' : `updated ${str(m.user_name)}’s profile`,
        note: str(m.changed) ? `Changed: ${str(m.changed)}` : undefined,
      };
    case 'PROFILE_AVATAR_UPLOAD':
      return {
        category: 'people',
        Icon: UserCog,
        tone: 'slate',
        text: e.actor?.full_name === m.user_name ? 'changed their photo' : `changed ${str(m.user_name)}’s photo`,
      };
    case 'GROUP_CREATED':
      return { category: 'groups', Icon: FolderPlus, tone: 'gold', text: `created the group ${str(m.name)}` };
    case 'DEPARTMENT_CREATED':
      return { category: 'people', Icon: FolderPlus, tone: 'slate', text: `created the department ${str(m.name)}` };
    case 'GROUP_UPDATED':
      return {
        category: 'groups',
        Icon: FolderCog,
        tone: 'gold',
        text: `updated ${str(m.name) || lookupGroup(e.resource_id) || 'a group'}`,
        note: str(m.changed) ? `Changed: ${str(m.changed)}` : undefined,
      };
    case 'GROUP_MEMBERS_ADDED':
      return {
        category: 'groups',
        Icon: Users,
        tone: 'gold',
        text: `added ${str(m.members)} to ${lookupGroup(e.resource_id) || 'a group'}${m.role === 'admin' ? ' as admin' : ''}`,
      };
    case 'GROUP_ROLE_CHANGED':
      return {
        category: 'groups',
        Icon: UserCog,
        tone: 'gold',
        text: `made ${str(m.member)} ${m.role === 'admin' ? 'an admin' : 'a member'} of ${lookupGroup(e.resource_id) || 'a group'}`,
        sensitive: true,
      };
    case 'GROUP_MEMBER_REMOVED':
      return {
        category: 'groups',
        Icon: UserMinus,
        tone: 'danger',
        text: `removed ${str(m.member)} from ${lookupGroup(e.resource_id) || 'a group'}`,
        sensitive: true,
      };
    case 'APPROVAL_REQUEST_SUBMITTED':
      return { category: 'approvals', Icon: ClipboardCheck, tone: 'navy', text: `asked for approval: ${quote(m.title)}`, note: m.stepsCount ? `${str(m.stepsCount)} approval steps` : undefined };
    case 'APPROVAL_STEP_PROCESSED': {
      const title = lookupApproval(m.requestId);
      const verb = m.action === 'approved' ? 'approved' : m.action === 'rejected' ? 'declined' : m.action === 'changes_requested' ? 'asked for changes on' : 'reviewed';
      return {
        category: 'approvals',
        Icon: m.action === 'approved' ? BadgeCheck : ClipboardCheck,
        tone: m.action === 'approved' ? 'ok' : m.action === 'rejected' ? 'danger' : 'navy',
        text: `${verb} ${title ? quote(title) : 'an approval step'}`,
        note: str(m.comments) && m.comments !== 'No comments' ? str(m.comments) : undefined,
      };
    }
    case 'DECISION_RATIFIED':
      return { category: 'approvals', Icon: Stamp, tone: 'ok', text: `recorded the decision ${quote(m.title)}` };
    case 'FILE_NEW_VERSION_UPLOADED':
      return { category: 'files', Icon: FileUp, tone: 'plum', text: `uploaded version ${str(m.version)} of ${str(m.fileName)}`, note: str(m.summary) || undefined };
    case 'TASK_ASSIGNED': {
      const self = str(m.assignee) === e.actor?.full_name;
      const due = str(m.due) ? new Date(str(m.due)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
      return {
        category: 'tasks',
        Icon: ListChecks,
        tone: 'navy',
        text: `${self ? 'took on' : `gave ${str(m.assignee) || 'someone'}`} a task: ${quote(m.title)}`,
        note: [m.priority === 'urgent' || m.priority === 'high' ? `${capital(str(m.priority))} priority` : '', due ? `Due ${due}` : ''].filter(Boolean).join(' · ') || undefined,
      };
    }
    case 'TASK_STATUS_CHANGED': {
      const to = str(m.to);
      const from = str(m.from);
      const title = quote(m.title);
      if (to === 'completed') return { category: 'tasks', Icon: CheckCircle2, tone: 'ok', text: `completed the task ${title}` };
      if (from === 'completed') return { category: 'tasks', Icon: RotateCcw, tone: 'gold', text: `reopened the task ${title}` };
      if (to === 'in_progress') return { category: 'tasks', Icon: PlayCircle, tone: 'navy', text: `started the task ${title}` };
      return { category: 'tasks', Icon: ListChecks, tone: 'slate', text: `moved ${title} to ${TASK_STATUS[to] || to}` };
    }
    case 'FILE_SHARED': {
      const n = Number(m.count) || 1;
      const topic = lookupTopic(m.topicId);
      return {
        category: 'files',
        Icon: Paperclip,
        tone: 'plum',
        text: `shared ${n > 1 ? `${n} files` : str(m.fileName)}${topic ? ` in ${quote(topic)}` : ''}`,
        note: n > 1 ? str(m.fileName) : undefined,
      };
    }
    case 'ORG_UPDATED':
      return { category: 'settings', Icon: Building2, tone: 'slate', text: 'updated the organisation details', note: str(m.changed) ? `Changed: ${str(m.changed)}` : undefined, sensitive: true };
    case 'RETENTION_POLICY_UPDATED':
      return {
        category: 'settings',
        Icon: Archive,
        tone: 'slate',
        text: `changed how long ${humanCategory(m.category)} are kept`,
        note: `${days(m.from_days)} → ${days(m.to_days)}${m.auto_archive === false ? ' · auto-archive off' : ''}`,
        sensitive: true,
      };
    default:
      return { category: 'other', Icon: Activity, tone: 'slate', text: e.action.toLowerCase().replace(/_/g, ' ') };
  }
}

/* ───────────────────────── Helpers ───────────────────────── */

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (dayKey(iso) === dayKey(today.toISOString())) return 'Today';
  if (dayKey(iso) === dayKey(y.toISOString())) return 'Yesterday';
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }),
  });
}

function time(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const d = Math.round(hrs / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

function humanKey(k: string) {
  const s = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function csvCell(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/* ───────────────────────── Main view ───────────────────────── */

const PAGE = 40;

export function AuditLogsHub({ currentUser, onOpenTopic, onOpenGroup }: AuditLogsHubProps) {
  const canAccess = currentUser.role === 'CEO' || currentUser.role === 'HOD';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [person, setPerson] = useState('all');
  const [range, setRange] = useState<'all' | '7' | '30'>('all');
  const [sensitiveOnly, setSensitiveOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [version, setVersion] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const personRef = useRef<HTMLSelectElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // New entries appear without a reload: re-read when the count changes or the window regains focus.
  useEffect(() => {
    if (!canAccess) return;
    let last = -1;
    const check = () => {
      try {
        const n = bboxStore.getAuditEvents().length;
        if (last !== -1 && n !== last) setVersion((v) => v + 1);
        last = n;
      } catch {}
    };
    check();
    const t = window.setInterval(check, 4000);
    const onFocus = () => setVersion((v) => v + 1);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('focus', onFocus);
    };
  }, [canAccess]);

  // Back to the first page whenever the filters change.
  useEffect(() => setLimit(PAGE), [query, category, person, range, sensitiveOnly, day]);

  const events = useMemo(() => {
    if (!canAccess) return [];
    try {
      return bboxStore
        .getAuditEvents()
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((e) => ({ e, d: describe(e) }));
    } catch {
      return [];
    }
    // Re-read whenever the screen is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAccess, currentUser.id, version]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (ev.key === 'Escape' && openId) setOpenId(null);
      else if (ev.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        ev.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId]);

  if (!canAccess) {
    return (
      <div className="flex-1 bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white ring-1 ring-line shadow-card overflow-hidden text-center">
          <div
            className="h-28 flex items-center justify-center"
            style={{ background: 'radial-gradient(80% 140% at 50% 0%, rgba(212,160,74,0.3) 0%, transparent 60%), linear-gradient(135deg, #0A2140 0%, #071A33 100%)' }}
          >
            <span className="w-14 h-14 rounded-2xl bg-white/10 ring-1 ring-white/20 flex items-center justify-center text-gold">
              <Lock className="w-6 h-6" />
            </span>
          </div>
          <div className="p-6">
            <h2 className="text-lg font-extrabold tracking-tight text-ink">The activity log is for leadership</h2>
            <p className="mt-2 text-[13.5px] text-ink-3 leading-relaxed">
              The CEO and heads of department can see who did what across 5M BBOX. If you need a record of something, ask one of them.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const people = Array.from(new Map(events.filter((x) => x.e.actor).map((x) => [x.e.actor!.id, x.e.actor!])).values()).sort((a, b) =>
    a.full_name.localeCompare(b.full_name)
  );

  const q = query.trim().toLowerCase();
  const cutoff = range === 'all' ? 0 : Date.now() - Number(range) * 86400000;
  const visible = events.filter(
    ({ e, d }) =>
      (category === 'all' || d.category === category) &&
      (person === 'all' || e.actor_id === person) &&
      (!sensitiveOnly || d.sensitive) &&
      (day ? dayKey(e.created_at) === day : new Date(e.created_at).getTime() >= cutoff) &&
      (!q || [e.actor?.full_name, d.text, d.note, e.action].some((v) => v?.toLowerCase().includes(q)))
  );
  const catCount = (c: Category | 'all') => events.filter(({ d }) => c === 'all' || d.category === c).length;

  const shown = visible.slice(0, limit);
  const dayGroups: { key: string; label: string; items: typeof visible }[] = [];
  shown.forEach((x) => {
    const k = dayKey(x.e.created_at);
    const last = dayGroups[dayGroups.length - 1];
    if (last && last.key === k) last.items.push(x);
    else dayGroups.push({ key: k, label: dayLabel(x.e.created_at), items: [x] });
  });

  const weekAgo = Date.now() - 7 * 86400000;
  const thisWeek = events.filter(({ e }) => new Date(e.created_at).getTime() >= weekAgo).length;
  const activePeople = new Set(events.filter(({ e }) => new Date(e.created_at).getTime() >= Date.now() - 30 * 86400000).map(({ e }) => e.actor_id)).size;
  const sensitive = events.filter(({ d }) => d.sensitive).length;
  const filtersOn = category !== 'all' || person !== 'all' || range !== 'all' || sensitiveOnly || !!q || !!day;

  // The last 14 days, oldest first, for the activity chart.
  const chart = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (13 - i));
    const key = dayKey(d.toISOString());
    const items = events.filter(({ e }) => dayKey(e.created_at) === key);
    return { key, date: d, count: items.length, sensitive: items.filter(({ d: x }) => x.sensitive).length };
  });
  const chartMax = Math.max(1, ...chart.map((c) => c.count));
  const chartTotal = chart.reduce((n, c) => n + c.count, 0);
  const dayName = day ? dayLabel(chart.find((c) => c.key === day)?.date.toISOString() || new Date().toISOString()) : '';
  const open = events.find((x) => x.e.id === openId) || null;

  const exportCsv = () => {
    const rows = [
      ['When', 'Who', 'Role', 'What happened', 'Note', 'Action code', 'Record type', 'Record id'],
      ...visible.map(({ e, d }) => [
        new Date(e.created_at).toISOString(),
        e.actor?.full_name || 'System',
        e.actor?.role || '',
        `${e.actor?.full_name || 'System'} ${d.text}`,
        d.note || '',
        e.action,
        e.resource_type,
        e.resource_id,
      ]),
    ];
    const blob = new Blob(['﻿' + rows.map((r) => r.map((c) => csvCell(String(c))).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bbox-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const clear = () => {
    setQuery('');
    setCategory('all');
    setPerson('all');
    setRange('all');
    setSensitiveOnly(false);
    setDay(null);
  };

  // Bring the filter bar and results into view after a shortcut is used.
  const showList = () => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const goTo = (t: NonNullable<ReturnType<typeof targetOf>>) => {
    if (t.kind === 'topic') onOpenTopic?.(t.id);
    else onOpenGroup?.(t.id);
  };

  return (
    <div className="relative flex-1 min-w-0 h-full overflow-hidden flex flex-col bg-canvas">
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-10">
          {/* Title */}
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-gold-text">
                <ShieldCheck className="w-3.5 h-3.5" />
                Governance
              </div>
              <h1 className="mt-1 text-2xl sm:text-[28px] font-extrabold tracking-tight text-ink">Activity log</h1>
              <p className="text-sm text-ink-3 mt-0.5">A permanent record of important actions. Entries can’t be edited or deleted.</p>
            </div>
            <button onClick={exportCsv} disabled={!visible.length} className="btn-secondary h-10 px-4 rounded-xl text-sm inline-flex items-center gap-2 disabled:opacity-40">
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>

          {/* Stats: each one is a shortcut to a filter */}
          <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: 'Recorded events',
                value: events.length,
                hint: filtersOn ? 'Show everything' : 'Since 5M BBOX started',
                Icon: History,
                dark: true,
                active: false,
                onClick: () => {
                  clear();
                  showList();
                },
              },
              {
                label: 'This week',
                value: thisWeek,
                hint: thisWeek ? 'In the last 7 days' : 'Nothing new',
                Icon: CalendarDays,
                active: range === '7' && !day,
                onClick: () => {
                  setDay(null);
                  setRange(range === '7' ? 'all' : '7');
                  showList();
                },
              },
              {
                label: 'People active',
                value: activePeople,
                hint: 'See one person’s actions',
                Icon: Users,
                active: person !== 'all',
                onClick: () => {
                  showList();
                  window.setTimeout(() => personRef.current?.focus(), 250);
                },
              },
              {
                label: 'Sensitive actions',
                value: sensitive,
                hint: 'Deletions, removals, offboarding',
                Icon: AlertTriangle,
                active: sensitiveOnly,
                danger: true,
                onClick: () => {
                  setSensitiveOnly((v) => !v);
                  showList();
                },
              },
            ].map((s) => (
              <button
                key={s.label}
                onClick={s.onClick}
                aria-pressed={s.dark ? undefined : s.active}
                className={`group rounded-2xl p-4 ring-1 shadow-card text-left transition hover:shadow-lift hover:-translate-y-px ${
                  s.dark
                    ? 'ring-white/10'
                    : s.active
                    ? s.danger
                      ? 'bg-danger-50 ring-danger/40'
                      : 'bg-gold-50 ring-gold/50'
                    : `bg-white ring-line ${s.danger ? 'hover:ring-danger/30' : 'hover:ring-gold/50'}`
                }`}
                style={s.dark ? { background: 'radial-gradient(120% 160% at 100% 0%, rgba(212,160,74,0.28) 0%, transparent 55%), linear-gradient(135deg, #0A2140 0%, #071A33 100%)' } : undefined}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[12px] font-semibold ${s.dark ? 'text-white/65' : 'text-ink-3'}`}>{s.label}</span>
                  <s.Icon className={`w-4 h-4 ${s.dark ? 'text-gold' : s.active ? (s.danger ? 'text-danger' : 'text-gold-text') : 'text-ink-3'}`} />
                </div>
                <div className={`mt-2 text-2xl font-extrabold tabular tracking-tight ${s.dark ? 'text-white' : 'text-ink'}`}>{s.value}</div>
                <div className={`text-[11.5px] mt-0.5 flex items-center gap-1 ${s.dark ? 'text-white/50' : 'text-ink-3'}`}>
                  <span className="truncate">{s.active ? 'Filter on · click to turn off' : s.hint}</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-0 group-hover:opacity-100 transition" />
                </div>
              </button>
            ))}
          </div>

          {/* Last 14 days */}
          <section className="mt-3 rounded-2xl bg-white ring-1 ring-line shadow-card px-4 sm:px-5 pt-4 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-ink-3" />
              <h2 className="text-[13px] font-bold text-ink">Last 14 days</h2>
              <span className="text-[12px] text-ink-3 tabular">
                {chartTotal} {chartTotal === 1 ? 'event' : 'events'}
              </span>
              <span className="ml-auto text-[11.5px] text-ink-3 hidden sm:inline">Pick a day to see just that day</span>
            </div>
            <div className="mt-3 flex items-end gap-1 sm:gap-1.5 h-[72px]" role="group" aria-label="Events per day">
              {chart.map((c) => {
                const on = day === c.key;
                const label = `${dayLabel(c.date.toISOString())}: ${c.count} ${c.count === 1 ? 'event' : 'events'}`;
                return (
                  <button
                    key={c.key}
                    onClick={() => setDay(on ? null : c.key)}
                    disabled={!c.count}
                    aria-pressed={on}
                    aria-label={label}
                    title={label}
                    className="group flex-1 h-full flex flex-col justify-end items-stretch disabled:cursor-default"
                  >
                    <span
                      className={`w-full rounded-t-md transition ${
                        c.count === 0 ? 'bg-canvas' : on ? 'bg-gold' : day ? 'bg-midnight-800/25 group-hover:bg-midnight-800/50' : 'bg-midnight-800/80 group-hover:bg-gold'
                      }`}
                      style={{ height: c.count ? `${Math.max(14, (c.count / chartMax) * 100)}%` : '4px' }}
                    />
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex gap-1 sm:gap-1.5 text-[10.5px] text-ink-3 tabular" aria-hidden>
              {chart.map((c, i) => (
                <span key={c.key} className={`flex-1 text-center ${i % 2 && i !== 13 ? 'hidden sm:block' : ''} ${day === c.key ? 'font-bold text-gold-text' : ''}`}>
                  {i === 13 ? 'Today' : c.date.toLocaleDateString('en-IN', { day: 'numeric' })}
                </span>
              ))}
            </div>
          </section>

          {/* Toolbar */}
          <div ref={listRef} className="mt-6 sticky top-0 z-[5] -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-canvas/90 backdrop-blur-md">
            <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
              <div className="relative lg:w-80 shrink-0">
                <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search people, files, topics…"
                  aria-label="Search activity"
                  className="w-full h-10 pl-9 pr-9 rounded-xl bg-white border border-line text-sm text-ink placeholder:text-ink-3 shadow-card focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 transition"
                />
                {query ? (
                  <button onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-ink-3 hover:bg-canvas">
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <kbd className="hidden md:block absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-ink-3 border border-line rounded px-1.5 py-px bg-white">/</kbd>
                )}
              </div>
              <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
                {CATEGORIES.filter((c) => c.id === 'all' || catCount(c.id) > 0).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCategory(c.id)}
                    aria-pressed={category === c.id}
                    className={`shrink-0 h-8 px-3 rounded-full text-[12.5px] font-semibold flex items-center gap-1.5 transition ${
                      category === c.id ? 'bg-midnight-800 text-white' : 'bg-white ring-1 ring-line text-ink-2 hover:ring-line-strong'
                    }`}
                  >
                    {c.label}
                    <span className={`tabular text-[11px] ${category === c.id ? 'text-white/60' : 'text-ink-3'}`}>{catCount(c.id)}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-2 flex-wrap text-[12.5px]">
              <Pick
                selectRef={personRef}
                label="Person"
                value={person}
                onChange={setPerson}
                options={[{ value: 'all', label: 'Anyone' }, ...people.map((p) => ({ value: p.id, label: p.full_name }))]}
              />
              <Pick
                label="When"
                value={range}
                onChange={(v) => setRange(v as typeof range)}
                options={[
                  { value: 'all', label: 'All time' },
                  { value: '7', label: 'Last 7 days' },
                  { value: '30', label: 'Last 30 days' },
                ]}
              />
              {day && (
                <button onClick={() => setDay(null)} className="h-8 pl-3 pr-2 rounded-lg font-semibold inline-flex items-center gap-1.5 bg-gold-50 text-gold-text ring-1 ring-gold/40">
                  {dayName}
                  <X className="w-3.5 h-3.5" aria-label="Show every day" />
                </button>
              )}
              <button
                onClick={() => setSensitiveOnly((v) => !v)}
                aria-pressed={sensitiveOnly}
                className={`h-8 px-3 rounded-lg font-semibold inline-flex items-center gap-1.5 transition ${
                  sensitiveOnly ? 'bg-danger-50 text-danger ring-1 ring-danger/30' : 'bg-white ring-1 ring-line text-ink-2 hover:ring-line-strong'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Sensitive only
              </button>
              <span className="ml-auto text-ink-3 tabular">
                {visible.length === events.length ? `${events.length} events` : `${visible.length} of ${events.length}`}
              </span>
              {filtersOn && (
                <button onClick={clear} className="font-semibold text-gold-text hover:underline">
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Timeline */}
          {visible.length === 0 ? (
            <div className="mt-6 rounded-2xl bg-white ring-1 ring-line shadow-card px-6 py-16 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gold-50 text-gold-text flex items-center justify-center">
                <History className="w-6 h-6" />
              </div>
              <p className="mt-4 text-[15px] font-bold text-ink">{events.length ? 'Nothing matches' : 'No activity yet'}</p>
              <p className="mt-1 text-[13px] text-ink-3">{events.length ? 'Try a different person, date or type.' : 'Important actions will be recorded here.'}</p>
              {filtersOn && (
                <button onClick={clear} className="mt-4 btn-secondary h-9 px-4 rounded-xl text-sm">
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            dayGroups.map((day) => (
              <section key={day.key} className="mt-4">
                <div className="flex items-center gap-3 pb-2">
                  <h2 className="text-[13px] font-bold text-ink">{day.label}</h2>
                  <span className="text-[11.5px] text-ink-3 tabular">
                    {day.items.length} {day.items.length === 1 ? 'event' : 'events'}
                  </span>
                  <span className="flex-1 h-px bg-line" />
                </div>
                <ol className="rounded-2xl bg-white ring-1 ring-line shadow-card overflow-hidden divide-y divide-line">
                  {day.items.map(({ e, d }) => {
                    const tone = TONES[d.tone];
                    return (
                      <li key={e.id}>
                        <button
                          onClick={() => setOpenId(e.id)}
                          aria-current={openId === e.id ? 'true' : undefined}
                          className={`group w-full text-left flex items-start gap-3 sm:gap-4 px-4 py-3.5 transition ${openId === e.id ? 'bg-gold-50/70' : 'hover:bg-canvas/70'}`}
                        >
                          <span className="relative shrink-0 mt-0.5">
                            <Avatar name={e.actor?.full_name || 'System'} src={e.actor?.avatar_url} size="md" />
                            <span
                              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full ring-2 ring-white flex items-center justify-center"
                              style={{ background: tone.bg, color: tone.fg }}
                            >
                              <d.Icon className="w-3 h-3" />
                            </span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13.5px] text-ink-2 leading-snug">
                              <span className="font-semibold text-ink">{e.actor?.full_name || 'System'}</span> {d.text}
                            </span>
                            {d.note && <span className="block mt-1 text-[12.5px] text-ink-3 leading-snug line-clamp-2">{d.note}</span>}
                            <span className="mt-1.5 flex items-center gap-2 flex-wrap text-[11.5px] text-ink-3">
                              <span className="tabular">{time(e.created_at)}</span>
                              <span className="text-line-strong">·</span>
                              <span>{CATEGORIES.find((c) => c.id === d.category)?.label || 'Other'}</span>
                              {d.sensitive && (
                                <span className="inline-flex items-center gap-1 font-semibold text-danger bg-danger-50 rounded-md px-1.5 py-px">
                                  <AlertTriangle className="w-3 h-3" />
                                  Sensitive
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="hidden sm:block text-[11.5px] text-ink-3 tabular whitespace-nowrap mt-0.5">{ago(e.created_at)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))
          )}

          {visible.length > shown.length && (
            <div className="mt-5 flex flex-col items-center gap-1.5">
              <button onClick={() => setLimit((n) => n + PAGE)} className="btn-secondary h-10 px-5 rounded-xl text-sm inline-flex items-center gap-2">
                <ChevronDown className="w-4 h-4" />
                Show older activity
              </button>
              <span className="text-[11.5px] text-ink-3 tabular">
                Showing {shown.length} of {visible.length}
              </span>
            </div>
          )}

          <p className="mt-8 flex items-center justify-center gap-1.5 text-[12px] text-ink-3 text-center">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            Stored in an append-only table: nobody using 5M BBOX can edit or delete an entry.
          </p>
        </div>
      </div>

      {open && (
        <>
          <div className="hidden sm:block absolute inset-0 z-[20] bg-midnight-950/25 animate-fade-in" onMouseDown={() => setOpenId(null)} />
          <aside
            aria-label="Event details"
            className="absolute inset-y-0 right-0 z-[30] w-full sm:w-[440px] bg-[#F7F8FA] sm:shadow-pop sm:border-l border-line flex flex-col animate-slide-in-right"
          >
            <EventDetail
              event={open.e}
              d={open.d}
              onClose={() => setOpenId(null)}
              target={targetOf(open.e)}
              onGo={(t) => {
                setOpenId(null);
                goTo(t);
              }}
              canGo={(t) => (t.kind === 'topic' ? !!onOpenTopic : !!onOpenGroup)}
              related={(() => {
                const t = targetOf(open.e);
                if (!t) return [];
                return events.filter((x) => x.e.id !== open.e.id && targetOf(x.e)?.id === t.id).slice(0, 5);
              })()}
              onOpenEvent={setOpenId}
              onFilterPerson={
                open.e.actor_id
                  ? () => {
                      clear();
                      setPerson(open.e.actor_id);
                      setOpenId(null);
                    }
                  : undefined
              }
            />
          </aside>
        </>
      )}
    </div>
  );
}

function Pick({
  label,
  value,
  onChange,
  options,
  selectRef,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  selectRef?: React.Ref<HTMLSelectElement>;
}) {
  return (
    <label className="relative inline-flex items-center h-8 rounded-lg bg-white ring-1 ring-line hover:ring-line-strong focus-within:ring-2 focus-within:ring-gold transition">
      <span className="pl-3 text-ink-3">{label}:</span>
      <select
        ref={selectRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="appearance-none bg-transparent h-full pl-1 pr-7 font-semibold text-ink focus:outline-none cursor-pointer max-w-[170px] truncate"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-ink-3 absolute right-2.5 pointer-events-none" />
    </label>
  );
}

function EventDetail({
  event: e,
  d,
  onClose,
  target,
  onGo,
  canGo,
  related,
  onOpenEvent,
  onFilterPerson,
}: {
  event: AuditEvent;
  d: Described;
  onClose: () => void;
  target: ReturnType<typeof targetOf>;
  onGo: (t: NonNullable<ReturnType<typeof targetOf>>) => void;
  canGo: (t: NonNullable<ReturnType<typeof targetOf>>) => boolean;
  related: { e: AuditEvent; d: Described }[];
  onOpenEvent: (id: string) => void;
  onFilterPerson?: () => void;
}) {
  const [raw, setRaw] = useState(false);
  const [copied, setCopied] = useState(false);
  const tone = TONES[d.tone];
  const record = {
    id: e.id,
    action: e.action,
    actor: e.actor?.full_name,
    actor_role: e.actor?.role,
    resource_type: e.resource_type,
    resource_id: e.resource_id,
    created_at: e.created_at,
    metadata: e.metadata,
  };
  // Plain-language details: ids live in the raw record; the actor is already shown above.
  const details = Object.entries(e.metadata || {})
    .filter(([k, v]) => v !== undefined && v !== null && v !== '' && typeof v !== 'object' && !/(^id$|Id$|_id$)/.test(k) && k !== 'by')
    .map(([k, v]) => [k, (k === 'from' || k === 'to') && TASK_STATUS[String(v)] ? TASK_STATUS[String(v)] : k === 'priority' ? capital(String(v)) : v] as const);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(record, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {}
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div
        className="relative shrink-0 px-5 sm:px-6 pt-5 pb-5 text-white"
        style={{ background: 'radial-gradient(120% 160% at 100% 0%, rgba(212,160,74,0.28) 0%, transparent 55%), linear-gradient(135deg, #0F2A4D 0%, #0A2140 55%, #071A33 100%)' }}
      >
        <button onClick={onClose} aria-label="Close details" className="absolute top-3 right-3 w-9 h-9 rounded-xl flex items-center justify-center text-white/75 hover:bg-white/10 hover:text-white transition">
          <X className="w-5 h-5" />
        </button>
        <span className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ background: tone.bg, color: tone.fg }}>
          <d.Icon className="w-5 h-5" />
        </span>
        <p className="mt-3 text-[16px] leading-snug pr-8">
          <span className="font-bold">{e.actor?.full_name || 'System'}</span> <span className="text-white/80">{d.text}</span>
        </p>
        <p className="mt-1.5 text-[12.5px] text-white/55">
          {new Date(e.created_at).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })} · {ago(e.created_at)}
        </p>
        {d.sensitive && (
          <span className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#FFB4A9] bg-white/10 rounded-md px-2 py-0.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            Sensitive action
          </span>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
        {target && canGo(target) && (
          <button
            onClick={() => onGo(target)}
            className="w-full rounded-2xl bg-white ring-1 ring-line shadow-card p-4 flex items-center gap-3 text-left hover:ring-gold/50 hover:shadow-lift transition group"
          >
            <span className="w-10 h-10 rounded-xl bg-gold-50 text-gold-text flex items-center justify-center shrink-0">
              {target.kind === 'topic' ? <MessagesSquare className="w-[18px] h-[18px]" /> : <Users className="w-[18px] h-[18px]" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11.5px] font-semibold text-ink-3">{target.kind === 'topic' ? 'Open the topic' : 'Open the group'}</span>
              <span className="block text-[13.5px] font-semibold text-ink truncate">{target.label}</span>
            </span>
            <ArrowUpRight className="w-4 h-4 text-ink-3 group-hover:text-gold-text transition shrink-0" />
          </button>
        )}

        {d.note && <blockquote className="rounded-xl bg-white ring-1 ring-line px-4 py-3 text-[13.5px] text-ink-2 leading-relaxed border-l-[3px] border-l-gold">{d.note}</blockquote>}

        <div className="rounded-2xl bg-white ring-1 ring-line shadow-card p-4 flex items-center gap-3">
          <Avatar name={e.actor?.full_name || 'System'} src={e.actor?.avatar_url} size="lg" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink truncate">{e.actor?.full_name || 'System'}</div>
            <div className="text-[12.5px] text-ink-3 truncate">{e.actor?.designation || 'Automated action'}</div>
          </div>
          {e.actor?.role && <span className="ml-auto text-[10.5px] font-bold px-1.5 py-0.5 rounded-md bg-canvas text-ink-2">{e.actor.role}</span>}
        </div>
        {onFilterPerson && e.actor && (
          <button onClick={onFilterPerson} className="-mt-3 w-full h-9 rounded-xl text-[12.5px] font-semibold text-ink-2 hover:bg-white hover:ring-1 hover:ring-line inline-flex items-center justify-center gap-1.5 transition">
            <UserRound className="w-3.5 h-3.5" />
            Everything {e.actor.full_name.split(' ')[0]} has done
          </button>
        )}

        {related.length > 0 && (
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink-3 mb-2">Also on {target?.kind === 'group' ? 'this group' : 'this topic'}</h3>
            <ol className="rounded-2xl bg-white ring-1 ring-line shadow-card divide-y divide-line">
              {related.map(({ e: r, d: rd }) => (
                <li key={r.id}>
                  <button onClick={() => onOpenEvent(r.id)} className="w-full text-left flex items-start gap-3 px-4 py-2.5 hover:bg-canvas/70 transition">
                    <span className="w-6 h-6 rounded-full shrink-0 mt-0.5 flex items-center justify-center" style={{ background: TONES[rd.tone].bg, color: TONES[rd.tone].fg }}>
                      <rd.Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] text-ink-2 leading-snug line-clamp-2">
                        <span className="font-semibold text-ink">{r.actor?.full_name || 'System'}</span> {rd.text}
                      </span>
                      <span className="block text-[11px] text-ink-3 tabular mt-0.5">{ago(r.created_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}

        {details.length > 0 && (
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink-3 mb-2">Details</h3>
            <dl className="rounded-2xl bg-white ring-1 ring-line shadow-card divide-y divide-line text-[13px]">
              {details.map(([k, v]) => (
                <div key={k} className="flex items-start gap-4 px-4 py-2.5">
                  <dt className="w-28 shrink-0 text-ink-3">{humanKey(k)}</dt>
                  <dd className="min-w-0 flex-1 text-ink break-words">{String(v)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="rounded-2xl bg-white ring-1 ring-line overflow-hidden">
          <button onClick={() => setRaw((r) => !r)} aria-expanded={raw} className="w-full flex items-center gap-2 px-4 py-3 text-left text-[13px] font-semibold text-ink hover:bg-canvas/60 transition">
            <Code2 className="w-4 h-4 text-ink-3" />
            Raw record
            <span className="text-[11.5px] font-normal text-ink-3">for auditors</span>
            <ChevronDown className={`w-4 h-4 text-ink-3 ml-auto transition ${raw ? 'rotate-180' : ''}`} />
          </button>
          {raw && (
            <div className="relative border-t border-line">
              <button
                onClick={copy}
                aria-label="Copy raw record"
                className={`absolute top-2 right-2 h-7 px-2 rounded-md text-[11.5px] font-semibold inline-flex items-center gap-1 transition ${
                  copied ? 'bg-ok-50 text-ok' : 'bg-white/10 text-white/70 hover:text-white'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <pre className="bg-midnight-950 text-[#E8D3A6] text-[11.5px] leading-relaxed p-4 overflow-x-auto font-mono">{JSON.stringify(record, null, 2)}</pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
