'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  List,
  Columns3,
  Check,
  ChevronDown,
  ChevronRight,
  Calendar,
  Hash,
  X,
  CheckCircle2,
  Undo2,
  GripVertical,
  ArrowUpRight,
} from 'lucide-react';
import { TaskItem, Profile, Topic, PriorityLevel } from '@/types';
import { bboxStore } from '@/lib/store';
import { Avatar } from '../ui/Avatar';

interface MyActionsProps {
  tasks: TaskItem[];
  currentUser: Profile;
  onRefresh: () => void;
  onNavigateToTopic?: (topicId: string) => void;
}

type Status = TaskItem['status'];
type View = 'list' | 'board';
type Scope = 'mine' | 'by_me' | 'all';

const VIEW_KEY = 'bbox-ui:tasks-view';
const DAY = 86400000;

const STATUS_META: Record<Status, { label: string; dot: string; soft: string }> = {
  todo: { label: 'To do', dot: 'bg-ink-3', soft: 'bg-line/60' },
  in_progress: { label: 'In progress', dot: 'bg-navy', soft: 'bg-navy-50' },
  completed: { label: 'Done', dot: 'bg-ok', soft: 'bg-ok-50' },
};
const STATUSES: Status[] = ['todo', 'in_progress', 'completed'];

const PRIORITY_RANK: Record<PriorityLevel, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

// ---------------------------------------------------------------- date helpers
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
type Bucket = 'overdue' | 'today' | 'week' | 'later' | 'none';
const BUCKETS: { key: Bucket; label: string; tone: string }[] = [
  { key: 'overdue', label: 'Overdue', tone: 'text-danger' },
  { key: 'today', label: 'Today', tone: 'text-gold-text' },
  { key: 'week', label: 'Next 7 days', tone: 'text-ink' },
  { key: 'later', label: 'Later', tone: 'text-ink' },
  { key: 'none', label: 'No due date', tone: 'text-ink-2' },
];
function bucketOf(t: TaskItem): Bucket {
  if (!t.due_date) return 'none';
  const due = new Date(t.due_date);
  const today = startOfDay(new Date());
  const dueDay = startOfDay(due);
  if (dueDay < today) return 'overdue';
  if (dueDay === today) return due.getTime() < Date.now() ? 'overdue' : 'today';
  if (dueDay - today <= 7 * DAY) return 'week';
  return 'later';
}
function dueLabel(iso: string) {
  const d = new Date(iso);
  const days = Math.round((startOfDay(d) - startOfDay(new Date())) / DAY);
  if (days === 0) return `Today, ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days > 1 && days < 7) return d.toLocaleDateString([], { weekday: 'long' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
function sortTasks(a: TaskItem, b: TaskItem) {
  const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (p !== 0) return p;
  const ad = a.due_date ? new Date(a.due_date).getTime() : Infinity;
  const bd = b.due_date ? new Date(b.due_date).getTime() : Infinity;
  return ad - bd;
}

// ---------------------------------------------------------------- small pieces
function PriorityChip({ p }: { p: PriorityLevel }) {
  if (p === 'urgent') return <span className="px-2 h-5 leading-5 rounded-full text-[11px] font-semibold bg-danger-50 text-danger">Urgent</span>;
  if (p === 'high') return <span className="px-2 h-5 leading-5 rounded-full text-[11px] font-semibold bg-gold-50 text-gold-text">High</span>;
  if (p === 'low') return <span className="px-2 h-5 leading-5 rounded-full text-[11px] font-medium bg-line/70 text-ink-3">Low</span>;
  return null;
}

function DueChip({ task }: { task: TaskItem }) {
  if (!task.due_date) return null;
  const b = task.status === 'completed' ? 'done' : bucketOf(task);
  const cls =
    b === 'overdue' ? 'bg-danger-50 text-danger' : b === 'today' ? 'bg-gold-50 text-gold-text' : 'bg-canvas text-ink-2 border border-line';
  return (
    <span className={`inline-flex items-center gap-1 px-2 h-5 rounded-full text-[11px] font-medium ${cls}`}>
      <Calendar className="w-3 h-3" />
      {dueLabel(task.due_date)}
    </span>
  );
}

function StatusSelect({ value, onChange, compact }: { value: Status; onChange: (s: Status) => void; compact?: boolean }) {
  return (
    <label className="relative inline-flex items-center shrink-0" onPointerDown={(e) => e.stopPropagation()}>
      <span className="sr-only">Task status</span>
      <span className={`absolute left-2.5 w-2 h-2 rounded-full pointer-events-none ${STATUS_META[value].dot}`} />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Status)}
        className={`appearance-none pl-6 pr-7 rounded-lg border border-line bg-white font-medium text-ink hover:border-line-strong focus:outline-none focus:border-navy/40 cursor-pointer transition ${
          compact ? 'h-7 text-xs' : 'h-8 text-[13px]'
        }`}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_META[s].label}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-2 w-3.5 h-3.5 text-ink-3 pointer-events-none" />
    </label>
  );
}

// ---------------------------------------------------------------- main
export function MyActions({ tasks, currentUser, onRefresh, onNavigateToTopic }: MyActionsProps) {
  const isLeader = currentUser.role === 'CEO' || currentUser.role === 'HOD';
  const [view, setView] = useState<View>('list');
  const [scope, setScope] = useState<Scope>('mine');
  const [showCompleted, setShowCompleted] = useState(false);
  const [showOlderDone, setShowOlderDone] = useState(false);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [undo, setUndo] = useState<{ id: string; prev: Status; label: string } | null>(null);
  const undoTimer = useRef<number | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(VIEW_KEY);
    if (saved === 'board' || saved === 'list') setView(saved);
  }, []);
  const chooseView = (v: View) => {
    setView(v);
    window.localStorage.setItem(VIEW_KEY, v);
  };

  // Topic names for labels & the "New task" form
  const topics = useMemo(() => {
    const out: Topic[] = [];
    try {
      bboxStore.getGroupsForCurrentUser().forEach((g) => {
        try {
          out.push(...bboxStore.getTopicsForGroup(g.id));
        } catch {}
      });
    } catch {}
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id, currentUser.role]);
  const topicName = (id: string) => topics.find((t) => t.id === id)?.title;

  const scoped = useMemo(() => {
    if (scope === 'mine') return tasks.filter((t) => t.assignee_id === currentUser.id);
    if (scope === 'by_me') return tasks.filter((t) => t.creator_id === currentUser.id && t.assignee_id !== currentUser.id);
    return tasks;
  }, [tasks, scope, currentUser.id]);

  const open = scoped.filter((t) => t.status !== 'completed').sort(sortTasks);
  const done = scoped
    .filter((t) => t.status === 'completed')
    .sort((a, b) => new Date(b.completed_at || 0).getTime() - new Date(a.completed_at || 0).getTime());
  const overdueCount = open.filter((t) => bucketOf(t) === 'overdue').length;

  const changeStatus = (task: TaskItem, next: Status) => {
    if (task.status === next) return;
    const prev = task.status;
    bboxStore.updateTaskStatus(task.id, next);
    onRefresh();
    if (undoTimer.current) window.clearTimeout(undoTimer.current);
    setUndo({ id: task.id, prev, label: next === 'completed' ? 'Task completed' : `Moved to ${STATUS_META[next].label}` });
    undoTimer.current = window.setTimeout(() => setUndo(null), 5000);
  };
  const doUndo = () => {
    if (!undo) return;
    bboxStore.updateTaskStatus(undo.id, undo.prev);
    onRefresh();
    setUndo(null);
  };

  // ------------------------------------------------ drag & drop (mouse + press-and-hold touch)
  const bodyRef = useRef<HTMLDivElement>(null);
  // Mobile only: columns stack vertically and can be folded; Done starts folded.
  const [foldedCols, setFoldedCols] = useState<Set<Status>>(() => new Set<Status>(['completed']));
  const toggleFold = (s: Status) =>
    setFoldedCols((prev) => {
      const next = new Set(prev);
      next.has(s) ? next.delete(s) : next.add(s);
      return next;
    });
  const [drag, setDrag] = useState<{ task: TaskItem; x: number; y: number; dx: number; dy: number; w: number; over: Status | null } | null>(null);

  const colAt = (x: number, y: number) =>
    ((document.elementFromPoint(x, y) as HTMLElement | null)?.closest('[data-col]')?.getAttribute('data-col') as Status | null) ?? null;

  const onCardPointerDown = (e: React.PointerEvent<HTMLElement>, task: TaskItem) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button,select,a,input,label')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const touch = e.pointerType !== 'mouse';
    let dragging = false;
    let timer = 0;
    let raf = 0;
    let lastX = startX;
    let lastY = startY;

    // Scroll the board when the pointer nears the top/bottom edge while dragging.
    const autoScroll = () => {
      const el = bodyRef.current;
      if (dragging && el) {
        const r = el.getBoundingClientRect();
        const edge = 80;
        let v = 0;
        if (lastY < r.top + edge) v = -Math.ceil((r.top + edge - lastY) / 5);
        else if (lastY > r.bottom - edge) v = Math.ceil((lastY - (r.bottom - edge)) / 5);
        if (v) {
          const before = el.scrollTop;
          el.scrollTop += v;
          if (el.scrollTop !== before) setDrag((d) => d && { ...d, over: colAt(lastX, lastY) });
        }
      }
      raf = requestAnimationFrame(autoScroll);
    };

    const begin = (x: number, y: number) => {
      dragging = true;
      if (touch && 'vibrate' in navigator) navigator.vibrate?.(12);
      setDrag({ task, x, y, dx: startX - rect.left, dy: startY - rect.top, w: rect.width, over: colAt(x, y) });
      raf = requestAnimationFrame(autoScroll);
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('touchmove', blockScroll);
    };
    const move = (ev: PointerEvent) => {
      lastX = ev.clientX;
      lastY = ev.clientY;
      if (!dragging) {
        const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        if (touch) {
          if (dist > 8) cleanup(); // the user is scrolling, not dragging
          return;
        }
        if (dist < 5) return;
        begin(ev.clientX, ev.clientY);
      }
      setDrag((d) => d && { ...d, x: ev.clientX, y: ev.clientY, over: colAt(ev.clientX, ev.clientY) });
    };
    const up = (ev: PointerEvent) => {
      if (dragging) {
        const col = colAt(ev.clientX, ev.clientY);
        if (col) changeStatus(task, col);
      }
      cleanup();
      setDrag(null);
    };
    const cancel = () => {
      cleanup();
      setDrag(null);
    };
    const blockScroll = (ev: TouchEvent) => {
      if (dragging) ev.preventDefault();
    };

    if (touch) timer = window.setTimeout(() => begin(startX, startY), 320);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('touchmove', blockScroll, { passive: false });
  };

  // ------------------------------------------------ renderers
  const renderPerson = (task: TaskItem) => {
    const mine = task.assignee_id === currentUser.id;
    const person = mine ? task.creator : task.assignee;
    if (!person) return null;
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-3 min-w-0">
        <Avatar name={person.full_name} src={person.avatar_url} size="xs" />
        <span className="truncate">
          {mine ? (task.creator_id === currentUser.id ? 'You' : `From ${person.full_name.split(' ')[0]}`) : `To ${person.full_name.split(' ')[0]}`}
        </span>
      </span>
    );
  };

  const renderTopic = (task: TaskItem) => {
    const name = topicName(task.topic_id);
    if (!name) return null;
    return (
      <button
        onClick={() => onNavigateToTopic?.(task.topic_id)}
        className="inline-flex items-center gap-1 text-[11px] text-ink-3 hover:text-navy min-w-0 max-w-full transition"
        title={`Open topic: ${name}`}
      >
        <Hash className="w-3 h-3 shrink-0" />
        <span className="truncate">{name}</span>
      </button>
    );
  };

  const renderListRow = (task: TaskItem) => {
    const isDone = task.status === 'completed';
    return (
      <div key={task.id} className="group flex items-start gap-3 px-4 py-3 hover:bg-canvas/70 transition">
        <button
          onClick={() => changeStatus(task, isDone ? 'todo' : 'completed')}
          aria-label={isDone ? `Mark "${task.title}" as not done` : `Complete "${task.title}"`}
          className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
            isDone ? 'bg-ok border-ok text-white' : 'border-line-strong hover:border-ok hover:bg-ok-50 text-transparent hover:text-ok'
          }`}
        >
          <Check className="w-3 h-3" strokeWidth={3} />
        </button>
        <div className="min-w-0 flex-1">
          <p className={`text-sm leading-snug ${isDone ? 'text-ink-3 line-through' : 'text-ink font-medium'}`}>{task.title}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1.5">
            {!isDone && <PriorityChip p={task.priority} />}
            {!isDone && <DueChip task={task} />}
            {isDone && task.completed_at && (
              <span className="text-[11px] text-ok font-medium">Done {dueLabel(task.completed_at).replace(/^Today, /, 'today, ')}</span>
            )}
            {renderTopic(task)}
            {renderPerson(task)}
          </div>
        </div>
        {!isDone && (
          <>
            <div className="hidden sm:block">
              <StatusSelect value={task.status} onChange={(s) => changeStatus(task, s)} />
            </div>
            <div className="sm:hidden shrink-0">
              <StatusSelect compact value={task.status} onChange={(s) => changeStatus(task, s)} />
            </div>
          </>
        )}
      </div>
    );
  };

  const renderBoardCard = (task: TaskItem, ghost = false) => {
    const isDone = task.status === 'completed';
    const strip = task.priority === 'urgent' ? 'bg-danger' : task.priority === 'high' ? 'bg-gold' : 'bg-transparent';
    return (
      <div
        key={task.id}
        onPointerDown={ghost ? undefined : (e) => onCardPointerDown(e, task)}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative group bg-white rounded-xl border border-line p-3 pl-3.5 select-none touch-pan-y [-webkit-touch-callout:none] transition-shadow ${
          ghost ? 'shadow-lift rotate-[1.5deg] cursor-grabbing' : 'shadow-[0_1px_2px_rgba(11,28,48,0.05)] hover:shadow-soft cursor-grab'
        } ${drag && !ghost && drag.task.id === task.id ? 'opacity-30' : ''}`}
      >
        <span className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full ${strip}`} />
        <div className="flex items-start gap-2">
          <p className={`flex-1 text-[13px] leading-snug ${isDone ? 'text-ink-3 line-through' : 'text-ink font-semibold'}`}>{task.title}</p>
          <GripVertical className="w-4 h-4 text-ink-3/50 shrink-0 hidden md:block group-hover:text-ink-3" aria-hidden />
        </div>
        <div className="mt-2">{renderTopic(task)}</div>
        <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
          {!isDone && <PriorityChip p={task.priority} />}
          {!isDone && <DueChip task={task} />}
        </div>
        <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-line/70">
          {renderPerson(task)}
          {!ghost && <StatusSelect compact value={task.status} onChange={(s) => changeStatus(task, s)} />}
        </div>
      </div>
    );
  };

  const recentDone = done.filter((t) => !t.completed_at || Date.now() - new Date(t.completed_at).getTime() < 7 * DAY);
  const olderDone = done.length - recentDone.length;
  const columns: Record<Status, TaskItem[]> = {
    todo: open.filter((t) => t.status === 'todo'),
    in_progress: open.filter((t) => t.status === 'in_progress'),
    completed: showOlderDone ? done : recentDone,
  };

  const scopeTabs: { key: Scope; label: string; n: number }[] = [
    { key: 'mine', label: 'Assigned to me', n: tasks.filter((t) => t.assignee_id === currentUser.id && t.status !== 'completed').length },
    { key: 'by_me', label: 'Assigned by me', n: tasks.filter((t) => t.creator_id === currentUser.id && t.assignee_id !== currentUser.id && t.status !== 'completed').length },
    ...(isLeader ? [{ key: 'all' as Scope, label: 'All tasks', n: tasks.filter((t) => t.status !== 'completed').length }] : []),
  ];

  return (
    <div className="flex-1 bg-canvas overflow-hidden flex flex-col min-w-0">
      {/* Header */}
      <div className="px-4 md:px-8 pt-6 pb-4 shrink-0">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-extrabold tracking-tight text-ink">My tasks</h2>
              <p className="text-sm text-ink-2 mt-0.5">
                {open.length === 0 ? 'Nothing open. Nice work.' : `${open.length} open`}
                {overdueCount > 0 && <span className="text-danger font-semibold"> · {overdueCount} overdue</span>}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex p-1 rounded-xl bg-white border border-line shadow-[0_1px_2px_rgba(11,28,48,0.04)]" role="tablist" aria-label="View">
                {(
                  [
                    ['list', 'List', List],
                    ['board', 'Board', Columns3],
                  ] as const
                ).map(([v, label, Icon]) => (
                  <button
                    key={v}
                    role="tab"
                    aria-selected={view === v}
                    onClick={() => chooseView(v)}
                    className={`flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] font-semibold transition ${
                      view === v ? 'bg-midnight text-white shadow-[0_2px_8px_-2px_rgba(7,26,51,0.5)]' : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                ))}
              </div>
              <button onClick={() => setIsNewOpen(true)} className="btn-primary h-10 px-4 text-sm">
                <Plus className="w-4 h-4" /> New task
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 mt-4 overflow-x-auto scrollbar-none -mx-1 px-1">
            {scopeTabs.map((s) => (
              <button
                key={s.key}
                onClick={() => setScope(s.key)}
                className={`h-8 px-3 rounded-full text-[13px] font-medium whitespace-nowrap border transition flex items-center gap-1.5 ${
                  scope === s.key ? 'bg-white border-line-strong text-ink shadow-soft' : 'border-transparent text-ink-2 hover:text-ink hover:bg-white/60'
                }`}
              >
                {s.label}
                <span className={`tabular text-[11px] font-semibold px-1.5 rounded-full ${scope === s.key ? 'bg-gold-100 text-gold-text' : 'bg-line text-ink-3'}`}>{s.n}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Body */}
      <div ref={bodyRef} className="flex-1 overflow-y-auto px-4 md:px-8 pb-10">
        <div className="max-w-6xl mx-auto">
          {scoped.length === 0 ? (
            <div className="bg-white border border-line rounded-2xl p-12 text-center shadow-soft">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-[#173D6B] to-navy text-gold flex items-center justify-center mx-auto mb-4 shadow-lift">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <p className="text-base font-bold text-ink">
                {scope === 'by_me' ? "You haven't assigned any tasks" : 'No tasks here yet'}
              </p>
              <p className="text-sm text-ink-3 mt-1">Create a task and link it to a topic so everyone knows the context.</p>
              <button onClick={() => setIsNewOpen(true)} className="btn-primary h-10 px-4 text-sm mt-5">
                <Plus className="w-4 h-4" /> New task
              </button>
            </div>
          ) : view === 'list' ? (
            <div className="space-y-4">
              {BUCKETS.map(({ key, label, tone }) => {
                const items = open.filter((t) => bucketOf(t) === key);
                if (items.length === 0) return null;
                return (
                  <section key={key} className="bg-white border border-line rounded-2xl shadow-soft overflow-hidden">
                    <header className="flex items-center gap-2 px-4 py-2.5 border-b border-line/70 bg-[#FAFBFD]">
                      <h3 className={`text-[13px] font-bold ${tone}`}>{label}</h3>
                      <span className="tabular text-[11px] font-semibold text-ink-3">{items.length}</span>
                    </header>
                    <div className="divide-y divide-line/70">
                      {items.map((t) => renderListRow(t))}
                    </div>
                  </section>
                );
              })}
              {open.length === 0 && (
                <div className="bg-white border border-line rounded-2xl p-8 text-center shadow-soft">
                  <CheckCircle2 className="w-8 h-8 text-ok mx-auto mb-2" />
                  <p className="text-sm font-semibold text-ink">All caught up</p>
                </div>
              )}
              {done.length > 0 && (
                <section className="bg-white/70 border border-line rounded-2xl overflow-hidden">
                  <button
                    onClick={() => setShowCompleted((v) => !v)}
                    aria-expanded={showCompleted}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-left hover:bg-white transition"
                  >
                    {showCompleted ? <ChevronDown className="w-4 h-4 text-ink-3" /> : <ChevronRight className="w-4 h-4 text-ink-3" />}
                    <h3 className="text-[13px] font-bold text-ok">Completed</h3>
                    <span className="tabular text-[11px] font-semibold text-ink-3">{done.length}</span>
                  </button>
                  {showCompleted && (
                    <div className="divide-y divide-line/70 border-t border-line/70 bg-white">
                      {done.map((t) => renderListRow(t))}
                    </div>
                  )}
                </section>
              )}
            </div>
          ) : (
            <>
              <p className="text-xs text-ink-3 mb-3 hidden md:block">Drag cards between columns to update their status.</p>
              <p className="text-xs text-ink-3 mb-3 md:hidden">Press and hold a card, then drag it up or down to another column.</p>
              <div className="flex flex-col md:grid md:grid-cols-3 gap-3 md:gap-4 md:items-start">
                {STATUSES.map((s) => {
                  const items = columns[s];
                  const isOver = drag?.over === s && drag.task.status !== s;
                  const folded = foldedCols.has(s);
                  return (
                    <section
                      key={s}
                      data-col={s}
                      className={`rounded-2xl border p-2.5 transition-all ${
                        isOver ? 'border-gold bg-gold-50/60 ring-4 ring-gold/15' : 'border-line bg-[#EEF1F6]/70'
                      }`}
                    >
                      <header>
                        <button
                          type="button"
                          onClick={() => toggleFold(s)}
                          aria-expanded={!folded}
                          className={`w-full flex items-center gap-2 px-1.5 pt-1 text-left md:pointer-events-none md:pb-2.5 ${folded ? 'pb-1 md:pb-2.5' : 'pb-2.5'}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${STATUS_META[s].dot}`} />
                          <h3 className="text-[13px] font-bold text-ink">{STATUS_META[s].label}</h3>
                          <span className="tabular text-[11px] font-semibold text-ink-3 bg-white px-1.5 rounded-full border border-line">{items.length}</span>
                          {folded && isOver && <span className="md:hidden text-[11px] font-semibold text-gold-text">Drop here</span>}
                          <ChevronDown className={`md:hidden ml-auto w-4 h-4 text-ink-3 transition-transform ${folded ? '-rotate-90' : ''}`} />
                        </button>
                      </header>
                      <div className={`space-y-2 md:min-h-[120px] ${folded ? 'hidden md:block' : ''}`}>
                        {items.map((t) => renderBoardCard(t))}
                        {items.length === 0 && (
                          <div className={`h-16 md:h-24 rounded-xl border-2 border-dashed flex items-center justify-center text-xs ${isOver ? 'border-gold text-gold-text' : 'border-line text-ink-3'}`}>
                            {isOver ? 'Drop here' : s === 'completed' ? 'Finished tasks land here' : 'No tasks'}
                          </div>
                        )}
                        {s === 'completed' && olderDone > 0 && (
                          <button
                            onClick={() => setShowOlderDone((v) => !v)}
                            className="w-full h-8 rounded-lg text-xs font-medium text-ink-3 hover:text-ink hover:bg-white/70 transition"
                          >
                            {showOlderDone ? 'Hide older' : `Show ${olderDone} older`}
                          </button>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Drag ghost */}
      {drag && (
        <div
          className="fixed z-[80] pointer-events-none"
          style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}
          aria-hidden
        >
          {renderBoardCard(drag.task, true)}
        </div>
      )}

      {/* Undo toast */}
      {undo && !drag && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] animate-slide-up pb-safe" role="status">
          <div className="flex items-center gap-3 pl-4 pr-2 py-2 rounded-xl bg-ink text-white shadow-pop text-sm whitespace-nowrap">
            <CheckCircle2 className="w-4 h-4 text-gold" />
            <span>{undo.label}</span>
            <button onClick={doUndo} className="flex items-center gap-1 h-8 px-3 rounded-lg font-semibold text-gold hover:bg-white/10 transition">
              <Undo2 className="w-4 h-4" /> Undo
            </button>
          </div>
        </div>
      )}

      {isNewOpen && (
        <NewTaskModal
          topics={topics}
          currentUser={currentUser}
          canAssignOthers={isLeader}
          onClose={() => setIsNewOpen(false)}
          onCreated={() => {
            setIsNewOpen(false);
            onRefresh();
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- New task form
function NewTaskModal({
  topics,
  currentUser,
  canAssignOthers,
  onClose,
  onCreated,
}: {
  topics: Topic[];
  currentUser: Profile;
  canAssignOthers: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const profiles = useMemo(() => bboxStore.getAllProfiles(), []);
  const [title, setTitle] = useState('');
  const [topicId, setTopicId] = useState(topics[0]?.id ?? '');
  const [assigneeId, setAssigneeId] = useState(currentUser.id);
  const [due, setDue] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('normal');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Give the task a title.');
    if (!topicId) return setError('Pick the topic this task belongs to.');
    try {
      const dueIso = due ? new Date(`${due}T18:00:00`).toISOString() : undefined;
      bboxStore.createTask(topicId, assigneeId, title.trim(), priority, dueIso);
      onCreated();
    } catch (err: any) {
      setError(err?.message || "Couldn't create the task.");
    }
  };

  const field = 'w-full h-11 px-3 bg-white border border-line rounded-xl text-base md:text-sm text-ink focus:outline-none focus:border-navy/40 focus:ring-4 focus:ring-navy/[0.06] transition';
  const label = 'block text-[13px] font-semibold text-ink mb-1.5';

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="New task">
      <div className="absolute inset-0 bg-ink/40 animate-fade-in" onClick={onClose} />
      <form
        onSubmit={submit}
        className="relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-lift p-5 sm:p-6 animate-slide-up pb-safe"
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-extrabold tracking-tight text-ink">New task</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-3 hover:bg-canvas hover:text-ink">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="task-title" className={label}>What needs to be done?</label>
            <input id="task-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Approve vendor contract" className={field} />
          </div>

          <div>
            <label htmlFor="task-topic" className={label}>Topic</label>
            <select id="task-topic" value={topicId} onChange={(e) => setTopicId(e.target.value)} className={field}>
              {topics.length === 0 && <option value="">No topics available</option>}
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-assignee" className={label}>Assign to</label>
              <select
                id="task-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                disabled={!canAssignOthers}
                className={`${field} disabled:bg-canvas disabled:text-ink-2`}
              >
                {(canAssignOthers ? profiles : [currentUser]).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id === currentUser.id ? `Me (${p.full_name})` : `${p.full_name} · ${p.role}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="task-due" className={label}>Due date <span className="font-normal text-ink-3">(optional)</span></label>
              <input id="task-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className={field} />
            </div>
          </div>

          <div>
            <span className={label}>Priority</span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-canvas border border-line" role="radiogroup" aria-label="Priority">
              {(['low', 'normal', 'high', 'urgent'] as PriorityLevel[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={priority === p}
                  onClick={() => setPriority(p)}
                  className={`h-9 rounded-lg text-[13px] font-semibold capitalize transition ${
                    priority === p
                      ? p === 'urgent'
                        ? 'bg-danger text-white shadow-card'
                        : p === 'high'
                        ? 'bg-gold text-midnight shadow-card'
                        : 'bg-white text-ink shadow-card'
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 mt-6">
          <button type="button" onClick={onClose} className="btn-secondary h-10 px-4 text-sm">Cancel</button>
          <button type="submit" className="btn-primary h-10 px-5 text-sm">
            <ArrowUpRight className="w-4 h-4" /> Create task
          </button>
        </div>
      </form>
    </div>
  );
}
