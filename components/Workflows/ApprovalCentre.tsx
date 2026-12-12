import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  X,
  RotateCcw,
  Clock,
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  ShieldCheck,
  Inbox,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Gavel,
} from 'lucide-react';
import { ApprovalRequest, ApprovalStatus, ApprovalStep, Profile } from '@/types';
import { bboxStore } from '@/lib/store';
import { Avatar } from '@/components/ui/Avatar';

interface ApprovalCentreProps {
  approvals: ApprovalRequest[];
  currentUser: Profile;
  onRefresh: () => void;
  onNavigateToTopic?: (topicId: string) => void;
}

type Filter = 'mine' | 'review' | 'done' | 'all';
type Action = 'approved' | 'rejected' | 'changes_requested';

const STATUS: Record<ApprovalStatus, { label: string; pill: string; dot: string }> = {
  pending: { label: 'In review', pill: 'bg-gold-50 text-gold-text ring-gold-100', dot: 'bg-gold' },
  approved: { label: 'Approved', pill: 'bg-ok-50 text-ok ring-ok/15', dot: 'bg-ok' },
  rejected: { label: 'Declined', pill: 'bg-danger-50 text-danger ring-danger/15', dot: 'bg-danger' },
  changes_requested: { label: 'Changes requested', pill: 'bg-[#FFF3E8] text-[#9A4A00] ring-[#F6D7B8]', dot: 'bg-[#D9822B]' },
};

const ROLE_LABEL: Record<string, string> = { CEO: 'CEO', HOD: 'Head of department', HR: 'HR', MEMBER: 'Team member' };

// ── helpers ────────────────────────────────────────────────────────────
const sortedSteps = (a: ApprovalRequest) => [...(a.steps || [])].sort((x, y) => x.step_order - y.step_order);

/** The step whose turn it is: first pending step of a request that is still in review. */
const currentStepOf = (a: ApprovalRequest): ApprovalStep | undefined =>
  a.status === 'pending' ? sortedSteps(a).find((s) => s.status === 'pending') : undefined;

const canActOn = (step: ApprovalStep | undefined, user: Profile) =>
  !!step && (step.approver_id === user.id || (!!step.required_role && step.required_role === user.role) || user.role === 'CEO');

const firstName = (p?: Profile) => (p?.display_name || p?.full_name || 'Approver').split(' ')[0];

function fmtDate(iso: string, withTime = false) {
  const d = new Date(iso);
  const now = new Date();
  const sameYear = d.getFullYear() === now.getFullYear();
  const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
  return withTime ? `${date}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : date;
}

function relative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return fmtDate(iso);
}

function dueInfo(a: ApprovalRequest): { label: string; tone: string } | null {
  if (!a.due_date || a.status !== 'pending') return null;
  const due = new Date(a.due_date);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(due) - startOf(new Date())) / 86400000);
  if (due.getTime() < Date.now()) return { label: days === 0 ? 'Overdue today' : `Overdue · ${fmtDate(a.due_date)}`, tone: 'bg-danger-50 text-danger' };
  if (days === 0) return { label: 'Due today', tone: 'bg-gold-50 text-gold-text' };
  if (days === 1) return { label: 'Due tomorrow', tone: 'bg-gold-50 text-gold-text' };
  if (days < 7) return { label: `Due ${due.toLocaleDateString('en-IN', { weekday: 'long' })}`, tone: 'bg-canvas text-ink-2' };
  return { label: `Due ${fmtDate(a.due_date)}`, tone: 'bg-canvas text-ink-2' };
}

function StatusPill({ status, size = 'sm' }: { status: ApprovalStatus; size?: 'sm' | 'md' }) {
  const m = STATUS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full ring-1 ring-inset font-semibold whitespace-nowrap ${m.pill} ${
        size === 'md' ? 'text-xs px-2.5 py-1' : 'text-[11px] px-2 py-0.5'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

/** Segmented progress bar — one segment per step. */
function StepBar({ steps, current }: { steps: ApprovalStep[]; current?: ApprovalStep }) {
  return (
    <div className="flex gap-1">
      {steps.map((s) => (
        <span
          key={s.id}
          className={`h-1 flex-1 rounded-full ${
            s.status === 'approved'
              ? 'bg-ok'
              : s.status === 'rejected'
              ? 'bg-danger'
              : s.status === 'changes_requested'
              ? 'bg-[#D9822B]'
              : current?.id === s.id
              ? 'bg-gold animate-pulse'
              : 'bg-line'
          }`}
        />
      ))}
    </div>
  );
}

// ── component ──────────────────────────────────────────────────────────
export function ApprovalCentre({ approvals, currentUser, onRefresh, onNavigateToTopic }: ApprovalCentreProps) {
  const waitingOnMe = useMemo(
    () => approvals.filter((a) => currentStepOf(a)?.approver_id === currentUser.id),
    [approvals, currentUser]
  );
  const inReview = approvals.filter((a) => a.status === 'pending');
  const done = approvals.filter((a) => a.status !== 'pending');

  const [filter, setFilter] = useState<Filter>(() => (waitingOnMe.length > 0 ? 'mine' : 'all'));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Action | null>(null);
  const [banner, setBanner] = useState<{ tone: 'ok' | 'warn' | 'danger'; text: string } | null>(null);
  const [override, setOverride] = useState(false);

  const visible = useMemo(() => {
    const list = filter === 'mine' ? waitingOnMe : filter === 'review' ? inReview : filter === 'done' ? done : approvals;
    return [...list].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, approvals, waitingOnMe]);

  const selected = approvals.find((a) => a.id === selectedId) || visible[0] || null;

  useEffect(() => {
    setNote('');
    setNoteError(null);
    setOverride(false);
  }, [selected?.id]);

  const select = (id: string) => {
    setSelectedId(id);
    setBanner(null);
    setMobileDetail(true);
  };

  const decide = (step: ApprovalStep, action: Action) => {
    if (action !== 'approved' && !note.trim()) {
      setNoteError(action === 'rejected' ? 'Add a short reason before declining.' : 'Tell the requester what needs to change.');
      return;
    }
    setNoteError(null);
    setBusy(action);
    try {
      const req = bboxStore.processApprovalStep(step.id, action, note.trim() || undefined);
      const next = currentStepOf(req);
      const requesterName = firstName(approvals.find((a) => a.id === req.id)?.requester);
      if (action === 'approved') {
        if (req.status === 'approved') {
          setBanner({ tone: 'ok', text: 'Fully approved. It has been recorded as an official decision on the topic.' });
        } else {
          const nextName = firstName(bboxStore.getApprovalRequests().find((a) => a.id === req.id)?.steps?.find((s) => s.id === next?.id)?.approver);
          setBanner({ tone: 'ok', text: `Approved. It has moved on to ${nextName} for the next sign-off.` });
        }
      } else if (action === 'changes_requested') {
        setBanner({ tone: 'warn', text: `Sent back to ${requesterName} with your notes.` });
      } else {
        setBanner({ tone: 'danger', text: `Declined. ${requesterName} will see your reason.` });
      }
      setNote('');
      setSelectedId(req.id);
      onRefresh();
    } catch (err: any) {
      setBanner({ tone: 'danger', text: err?.message || 'Something went wrong. Please try again.' });
    } finally {
      setBusy(null);
    }
  };

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: 'mine', label: 'For you', count: waitingOnMe.length },
    { id: 'review', label: 'In review', count: inReview.length },
    { id: 'done', label: 'Done', count: done.length },
    { id: 'all', label: 'All', count: approvals.length },
  ];

  // ── list ────────────────────────────────────────────────────────────
  const renderCard = (a: ApprovalRequest) => {
    const steps = sortedSteps(a);
    const current = currentStepOf(a);
    const approved = steps.filter((s) => s.status === 'approved').length;
    const mine = current?.approver_id === currentUser.id;
    const isSel = selected?.id === a.id;
    const due = dueInfo(a);
    return (
      <button
        key={a.id}
        onClick={() => select(a.id)}
        className={`relative w-full text-left rounded-2xl p-4 transition-all border ${
          isSel ? 'bg-white border-line shadow-lift' : 'bg-white/60 border-transparent hover:bg-white hover:border-line hover:shadow-card'
        }`}
      >
        {isSel && <span className="absolute left-0 top-4 bottom-4 w-[3px] rounded-r-full bg-gold" />}
        <div className="flex items-center justify-between gap-2">
          <StatusPill status={a.status} />
          <span className="text-[11px] text-ink-3 tabular">{relative(a.created_at)}</span>
        </div>
        <h4 className="mt-2.5 text-[14px] font-semibold text-ink leading-snug line-clamp-2">{a.title}</h4>
        <div className="mt-2 flex items-center gap-2 text-xs text-ink-2">
          <Avatar name={a.requester?.full_name || '?'} src={a.requester?.avatar_url} size="xs" />
          <span className="truncate">{a.requester?.display_name || a.requester?.full_name}</span>
          {due && <span className={`ml-auto shrink-0 text-[11px] font-medium px-1.5 py-0.5 rounded-md ${due.tone}`}>{due.label}</span>}
        </div>
        <div className="mt-3 space-y-1.5">
          <StepBar steps={steps} current={current} />
          <p className="text-[11px] text-ink-3">
            {a.status === 'pending' && current ? (
              mine ? (
                <span className="font-semibold text-gold-text">Your sign-off needed</span>
              ) : (
                <>
                  Step {steps.indexOf(current) + 1} of {steps.length} · waiting on {firstName(current.approver)}
                </>
              )
            ) : (
              <>
                {approved} of {steps.length} approved
              </>
            )}
          </p>
        </div>
      </button>
    );
  };

  // ── detail ──────────────────────────────────────────────────────────
  const renderTimeline = (a: ApprovalRequest) => {
    const steps = sortedSteps(a);
    const current = currentStepOf(a);
    const finished = a.status === 'approved';
    return (
      <ol className="relative">
        {steps.map((s, i) => {
          const isCurrent = current?.id === s.id;
          const upcoming = s.status === 'pending' && !isCurrent;
          const last = i === steps.length - 1 && !finished;
          const node =
            s.status === 'approved'
              ? { cls: 'bg-ok text-white', icon: <Check className="w-3.5 h-3.5" strokeWidth={3} /> }
              : s.status === 'rejected'
              ? { cls: 'bg-danger text-white', icon: <X className="w-3.5 h-3.5" strokeWidth={3} /> }
              : s.status === 'changes_requested'
              ? { cls: 'bg-[#D9822B] text-white', icon: <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.5} /> }
              : isCurrent
              ? { cls: 'bg-gold-50 text-gold-text ring-4 ring-gold-100', icon: <Clock className="w-3.5 h-3.5" strokeWidth={2.5} /> }
              : { cls: 'bg-white text-ink-3 ring-1 ring-line-strong', icon: <span className="text-[11px] font-bold">{i + 1}</span> };
          const lineDone = s.status === 'approved';
          const who = s.approver_id === currentUser.id ? 'You' : s.approver?.full_name || ROLE_LABEL[s.required_role || ''] || 'Approver';
          return (
            <li key={s.id} className="relative flex gap-4 pb-6 last:pb-0">
              {!last && (
                <span className={`absolute left-[13px] top-8 bottom-0 w-[2px] rounded-full ${lineDone ? 'bg-ok/40' : 'bg-line'}`} />
              )}
              <span className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${node.cls}`}>{node.icon}</span>
              <div className={`min-w-0 flex-1 ${upcoming ? 'opacity-60' : ''}`}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Avatar name={s.approver?.full_name || '?'} src={s.approver?.avatar_url} size="xs" presenceId={s.approver_id} />
                  <span className="text-sm font-semibold text-ink">{who}</span>
                  <span className="text-[11px] text-ink-3 px-1.5 py-0.5 rounded-md bg-canvas">
                    {ROLE_LABEL[s.required_role || s.approver?.role || ''] || s.required_role}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-3">
                  {s.status === 'approved' && <>Approved{s.decided_at && ` · ${fmtDate(s.decided_at, true)}`}</>}
                  {s.status === 'rejected' && <>Declined{s.decided_at && ` · ${fmtDate(s.decided_at, true)}`}</>}
                  {s.status === 'changes_requested' && <>Asked for changes{s.decided_at && ` · ${fmtDate(s.decided_at, true)}`}</>}
                  {isCurrent && <span className="font-medium text-gold-text">Waiting for sign-off</span>}
                  {upcoming && a.status === 'pending' && 'Up next after the step above'}
                  {upcoming && a.status !== 'pending' && 'Not reached'}
                </p>
                {s.comments && (
                  <p className="mt-2 text-[13px] text-ink-2 leading-relaxed bg-canvas rounded-xl rounded-tl-sm px-3.5 py-2.5">
                    {s.comments}
                  </p>
                )}
              </div>
            </li>
          );
        })}
        {finished && (
          <li className="relative flex gap-4">
            <span className="relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-midnight text-gold">
              <Gavel className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="text-sm font-semibold text-ink">Recorded as an official decision</p>
              <p className="text-xs text-ink-3 mt-0.5">Pinned to the topic&apos;s decision log.</p>
            </div>
          </li>
        )}
      </ol>
    );
  };

  const renderDecisionCard = (a: ApprovalRequest, step: ApprovalStep, onBehalf: boolean) => {
    const steps = sortedSteps(a);
    const isLast = steps[steps.length - 1]?.id === step.id;
    const nextName = firstName(steps[steps.indexOf(step) + 1]?.approver);
    return (
      <section className="relative overflow-hidden rounded-2xl bg-white border border-gold/40 shadow-card">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold via-[#F2C66D] to-gold" />
        <div className="p-5 md:p-6">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-gold-50 text-gold-text flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-[15px] font-bold text-ink">
                {onBehalf ? `Decide on behalf of ${step.approver?.full_name || 'the approver'}` : 'Your decision'}
              </h3>
              <p className="text-[13px] text-ink-2 mt-0.5">
                {onBehalf
                  ? 'Your decision will be logged under your name as an override.'
                  : isLast
                  ? 'You are the final approver. Approving records this as an official decision.'
                  : `Step ${steps.indexOf(step) + 1} of ${steps.length}. Approving passes it to ${nextName}.`}
              </p>
            </div>
            {onBehalf && (
              <button onClick={() => setOverride(false)} aria-label="Cancel" className="ml-auto p-1.5 rounded-lg text-ink-3 hover:bg-canvas hover:text-ink">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <label htmlFor="approval-note" className="sr-only">
            Note
          </label>
          <textarea
            id="approval-note"
            rows={2}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              if (noteError) setNoteError(null);
            }}
            placeholder="Add a note (required if you decline or ask for changes)"
            className={`mt-4 w-full resize-none rounded-xl border bg-canvas/60 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:bg-white focus:ring-4 transition ${
              noteError ? 'border-danger focus:ring-danger/10' : 'border-line focus:border-navy focus:ring-navy/10'
            }`}
          />
          {noteError && (
            <p role="alert" className="mt-1.5 text-xs text-danger flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> {noteError}
            </p>
          )}

          <div className="mt-4 flex flex-col-reverse sm:flex-row sm:items-center gap-2">
            <button
              onClick={() => decide(step, 'rejected')}
              disabled={!!busy}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl text-sm font-semibold text-danger hover:bg-danger-50 transition disabled:opacity-50"
            >
              {busy === 'rejected' ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
              Decline
            </button>
            <div className="sm:ml-auto flex flex-col-reverse sm:flex-row gap-2">
              <button onClick={() => decide(step, 'changes_requested')} disabled={!!busy} className="btn-secondary h-10 px-4 text-sm rounded-xl justify-center">
                {busy === 'changes_requested' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                Ask for changes
              </button>
              <button
                onClick={() => decide(step, 'approved')}
                disabled={!!busy}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl text-sm font-semibold text-white bg-ok hover:bg-[#00574F] shadow-soft transition active:scale-[0.98] disabled:opacity-50"
              >
                {busy === 'approved' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" strokeWidth={2.5} />}
                Approve
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderDetail = (a: ApprovalRequest) => {
    const steps = sortedSteps(a);
    const current = currentStepOf(a);
    const approved = steps.filter((s) => s.status === 'approved').length;
    const isMine = !!current && current.approver_id === currentUser.id;
    const canOverride = !isMine && canActOn(current, currentUser);
    const due = dueInfo(a);
    return (
      <div className="max-w-3xl mx-auto p-4 md:p-8 space-y-5 animate-fade-in" key={a.id}>
        <button
          onClick={() => setMobileDetail(false)}
          className="md:hidden -ml-1 inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink"
        >
          <ArrowLeft className="w-4 h-4" /> All approvals
        </button>

        {banner && (
          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm animate-slide-up ${
              banner.tone === 'ok'
                ? 'bg-ok-50 text-ok'
                : banner.tone === 'warn'
                ? 'bg-[#FFF3E8] text-[#9A4A00]'
                : 'bg-danger-50 text-danger'
            }`}
          >
            {banner.tone === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
            <span className="flex-1">{banner.text}</span>
            <button onClick={() => setBanner(null)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Summary */}
        <section className="bg-white border border-line rounded-2xl shadow-card p-5 md:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={a.status} size="md" />
            {due && <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${due.tone}`}>{due.label}</span>}
            {onNavigateToTopic && (
              <button
                onClick={() => onNavigateToTopic(a.topic_id)}
                className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-navy-600 hover:underline underline-offset-4"
              >
                Open topic <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <h2 className="mt-3 text-xl md:text-[22px] font-bold text-ink leading-snug">{a.title}</h2>
          {a.description && <p className="mt-2 text-sm text-ink-2 leading-relaxed">{a.description}</p>}

          <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-px rounded-xl overflow-hidden bg-line border border-line">
            <div className="bg-white p-3">
              <dt className="text-[11px] text-ink-3">Requested by</dt>
              <dd className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-ink min-w-0">
                <Avatar name={a.requester?.full_name || '?'} src={a.requester?.avatar_url} size="xs" />
                <span className="truncate">{a.requester?.display_name || a.requester?.full_name}</span>
              </dd>
            </div>
            <div className="bg-white p-3">
              <dt className="text-[11px] text-ink-3">Submitted</dt>
              <dd className="mt-1 text-[13px] font-semibold text-ink tabular">{fmtDate(a.created_at, true)}</dd>
            </div>
            <div className="bg-white p-3">
              <dt className="text-[11px] text-ink-3">Deadline</dt>
              <dd className="mt-1 text-[13px] font-semibold text-ink tabular flex items-center gap-1">
                <CalendarClock className="w-3.5 h-3.5 text-ink-3" />
                {a.due_date ? fmtDate(a.due_date) : 'None'}
              </dd>
            </div>
            <div className="bg-white p-3">
              <dt className="text-[11px] text-ink-3">Progress</dt>
              <dd className="mt-1.5 space-y-1.5">
                <span className="text-[13px] font-semibold text-ink tabular">
                  {approved} of {steps.length} approved
                </span>
                <StepBar steps={steps} current={current} />
              </dd>
            </div>
          </dl>
        </section>

        {current && (isMine || override) && renderDecisionCard(a, current, !isMine)}

        {current && !isMine && !override && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-white border border-line px-5 py-4 text-sm text-ink-2">
            <Clock className="w-4 h-4 text-gold-text shrink-0" />
            <span className="flex-1 min-w-[12rem]">
              Waiting on{' '}
              <span className="font-semibold text-ink">{current.approver?.full_name || ROLE_LABEL[current.required_role || '']}</span>.
            </span>
            {canOverride && (
              <button onClick={() => setOverride(true)} className="text-[13px] font-semibold text-navy hover:underline underline-offset-4">
                Decide on their behalf
              </button>
            )}
          </div>
        )}

        {/* Chain */}
        <section className="bg-white border border-line rounded-2xl shadow-card p-5 md:p-6">
          <h3 className="text-[13px] font-bold text-ink">Approval chain</h3>
          <p className="text-xs text-ink-3 mt-0.5 mb-5">Each person signs off in order. Every decision is saved to the activity log.</p>
          {renderTimeline(a)}
        </section>
      </div>
    );
  };

  // ── layout ──────────────────────────────────────────────────────────
  return (
    <div className="flex-1 flex h-full overflow-hidden bg-canvas">
      {/* List */}
      <aside
        className={`w-full md:w-[360px] lg:w-[380px] shrink-0 md:border-r border-line flex-col h-full overflow-hidden bg-canvas ${
          mobileDetail ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="px-4 md:px-5 pt-5 md:pt-6 pb-3">
          <h2 className="text-xl font-bold text-ink">Approvals</h2>
          <p className="text-sm text-ink-2 mt-0.5">
            {waitingOnMe.length > 0 ? (
              <>
                <span className="font-semibold text-gold-text">{waitingOnMe.length} waiting on you</span> · {inReview.length} in review
              </>
            ) : (
              <>You&apos;re all caught up · {inReview.length} in review</>
            )}
          </p>
          <div className="mt-4 flex gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1 pb-1">
            {filters.map((f) => {
              const on = filter === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => {
                    setFilter(f.id);
                    setSelectedId(null);
                  }}
                  className={`shrink-0 inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-[13px] font-medium transition ${
                    on ? 'bg-midnight text-white shadow-soft' : 'text-ink-2 hover:bg-white hover:text-ink'
                  }`}
                >
                  {f.label}
                  <span
                    className={`tabular text-[11px] font-semibold px-1.5 rounded-full ${
                      on ? 'bg-white/15 text-gold' : f.id === 'mine' && f.count > 0 ? 'bg-gold-100 text-gold-text' : 'bg-line/70 text-ink-3'
                    }`}
                  >
                    {f.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 md:px-4 pb-6 space-y-2">
          {visible.length === 0 ? (
            <div className="mt-6 mx-1 rounded-2xl border border-dashed border-line-strong bg-white/60 p-8 text-center">
              <span className="w-11 h-11 mx-auto rounded-full bg-ok-50 text-ok flex items-center justify-center">
                {filter === 'mine' ? <CheckCircle2 className="w-5 h-5" /> : <Inbox className="w-5 h-5" />}
              </span>
              <p className="mt-3 text-sm font-semibold text-ink">{filter === 'mine' ? 'Nothing needs your sign-off' : 'No requests here'}</p>
              <p className="mt-1 text-xs text-ink-3">
                {filter === 'mine' ? 'New requests that need you will show up here.' : 'Try a different filter.'}
              </p>
            </div>
          ) : (
            visible.map(renderCard)
          )}
        </div>
      </aside>

      {/* Detail */}
      <main className={`flex-1 h-full overflow-y-auto ${mobileDetail ? 'block' : 'hidden md:block'}`}>
        {selected ? (
          renderDetail(selected)
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center p-8">
            <span className="w-14 h-14 rounded-2xl bg-white border border-line shadow-card flex items-center justify-center text-ink-3">
              <ShieldCheck className="w-6 h-6" />
            </span>
            <p className="mt-4 text-sm font-semibold text-ink">Select a request</p>
            <p className="mt-1 text-xs text-ink-3">Its details and approval chain will appear here.</p>
          </div>
        )}
      </main>
    </div>
  );
}
