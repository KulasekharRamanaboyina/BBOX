import React, { useEffect, useMemo, useState } from 'react';
import {
  UserMinus,
  UserCheck,
  Check,
  X,
  Loader2,
  AlertTriangle,
  ShieldAlert,
  ListTodo,
  Users,
  FileSignature,
  MapPin,
  Mail,
  CalendarDays,
  Clock,
  History,
  Info,
} from 'lucide-react';
import { ApprovalRequest, EmployeeLifecycleRequest, Profile, TaskItem } from '@/types';
import { bboxStore } from '@/lib/store';
import { Avatar } from '@/components/ui/Avatar';

interface OffboardingSignoffProps {
  requests: EmployeeLifecycleRequest[];
  currentUser: Profile;
  tasks: TaskItem[];
  approvals: ApprovalRequest[];
  onDecide: (requestId: string, approve: boolean, notes?: string) => boolean;
}

type Tab = 'waiting' | 'history';

const ROLE_LABEL: Record<string, string> = { CEO: 'CEO', HOD: 'Head of department', HR: 'HR', MEMBER: 'Team member' };

function fmtDate(iso: string, withTime = false) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
  return withTime ? `${date}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : date;
}

function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return fmtDate(iso);
}

function tenure(iso?: string) {
  if (!iso) return null;
  const months = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / (30.44 * 86400000)));
  if (months < 1) return 'Joined this month';
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} with the team`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return `${y} yr${y === 1 ? '' : 's'}${m ? ` ${m} mo` : ''} with the team`;
}

export function OffboardingSignoff({ requests, currentUser, tasks, approvals, onDecide }: OffboardingSignoffProps) {
  const isCeo = currentUser.role === 'CEO';
  const pending = useMemo(
    () => requests.filter((r) => r.status === 'pending_ceo_approval').sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at)),
    [requests]
  );
  const history = useMemo(
    () =>
      requests
        .filter((r) => r.status !== 'pending_ceo_approval')
        .sort((a, b) => +new Date(b.ceo_verified_at || b.updated_at) - +new Date(a.ceo_verified_at || a.updated_at)),
    [requests]
  );
  const [tab, setTab] = useState<Tab>(pending.length ? 'waiting' : 'history');

  return (
    <div className="flex-1 bg-canvas overflow-y-auto">
      <div className="max-w-3xl mx-auto p-4 md:p-8">
        {/* Header */}
        <div className="flex items-start gap-4">
          <span className="hidden sm:flex w-12 h-12 rounded-2xl bg-gradient-to-b from-[#173D6B] to-navy text-gold items-center justify-center shadow-lift shrink-0">
            <UserMinus className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[22px] font-extrabold tracking-tight text-ink">Offboarding sign-off</h2>
            <p className="text-sm text-ink-2 mt-0.5">
              {isCeo
                ? 'HR and department heads can request to remove someone. Nobody loses access until you sign off.'
                : 'Requests to remove a team member. Only the CEO can approve them.'}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-1.5" role="tablist" aria-label="Offboarding requests">
          {(
            [
              ['waiting', isCeo ? 'Waiting for you' : 'Waiting for CEO', pending.length, Clock],
              ['history', 'History', history.length, History],
            ] as const
          ).map(([id, label, n, Icon]) => {
            const on = tab === id;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={on}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-medium transition ${
                  on ? 'bg-midnight text-white shadow-soft' : 'text-ink-2 hover:bg-white hover:text-ink'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
                <span
                  className={`tabular text-[11px] font-semibold px-1.5 rounded-full ${
                    on ? 'bg-white/15 text-gold' : id === 'waiting' && n > 0 ? 'bg-gold-100 text-gold-text' : 'bg-line/70 text-ink-3'
                  }`}
                >
                  {n}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 space-y-4">
          {tab === 'waiting' ? (
            pending.length === 0 ? (
              <EmptyState
                icon={<UserCheck className="w-6 h-6" />}
                title="You're all caught up"
                body="When HR or a department head asks to remove someone, the request will appear here."
              />
            ) : (
              pending.map((r) => (
                <PendingCard key={r.id} req={r} isCeo={isCeo} tasks={tasks} approvals={approvals} onDecide={onDecide} />
              ))
            )
          ) : history.length === 0 ? (
            <EmptyState icon={<History className="w-6 h-6" />} title="No decisions yet" body="Approved and declined requests will be listed here." />
          ) : (
            <section className="bg-white border border-line rounded-2xl shadow-card divide-y divide-line/70 overflow-hidden">
              {history.map((r) => (
                <HistoryRow key={r.id} req={r} />
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

// ── pieces ─────────────────────────────────────────────────────────────

function EmptyState({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-white/60 p-10 text-center">
      <span className="w-12 h-12 mx-auto rounded-full bg-ok-50 text-ok flex items-center justify-center">{icon}</span>
      <p className="mt-3 text-[15px] font-semibold text-ink">{title}</p>
      <p className="mt-1 text-[13px] text-ink-3 max-w-sm mx-auto">{body}</p>
    </div>
  );
}

function PendingCard({
  req,
  isCeo,
  tasks,
  approvals,
  onDecide,
}: {
  req: EmployeeLifecycleRequest;
  isCeo: boolean;
  tasks: TaskItem[];
  approvals: ApprovalRequest[];
  onDecide: OffboardingSignoffProps['onDecide'];
}) {
  const person = req.target_user;
  const first = (person?.full_name || 'this person').split(' ')[0];
  const [mode, setMode] = useState<'idle' | 'confirm-approve' | 'decline'>('idle');
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setErr(null);
  }, [mode]);

  const openTasks = tasks.filter((t) => t.assignee_id === req.target_user_id && t.status !== 'completed');
  const pendingSignoffs = approvals.filter(
    (a) => a.status === 'pending' && a.steps?.some((s) => s.approver_id === req.target_user_id && s.status === 'pending')
  );
  const groupNames = bboxStore.getGroupNamesForUser(req.target_user_id);

  const submit = (approve: boolean) => {
    if (!approve && !note.trim()) {
      setErr(`Add a reason so ${req.requester?.full_name?.split(' ')[0] || 'the requester'} knows why.`);
      return;
    }
    setBusy(true);
    const ok = onDecide(req.id, approve, note.trim() || undefined);
    if (!ok) setBusy(false);
  };

  const impact = [
    {
      icon: ListTodo,
      label: 'Open tasks',
      value: openTasks.length,
      hint: openTasks.length ? 'Reassign these so nothing is dropped.' : 'Nothing to hand over.',
      warn: openTasks.length > 0,
    },
    {
      icon: FileSignature,
      label: 'Pending sign-offs',
      value: pendingSignoffs.length,
      hint: pendingSignoffs.length ? 'Approvals waiting on them will stall.' : 'No approvals waiting on them.',
      warn: pendingSignoffs.length > 0,
    },
    {
      icon: Users,
      label: 'Groups',
      value: groupNames.length,
      hint: groupNames.length ? groupNames.join(', ') : 'Not in any group.',
      warn: false,
    },
  ];

  return (
    <article className="bg-white border border-line rounded-2xl shadow-card overflow-hidden animate-fade-in">
      {/* Person */}
      <div className="relative p-5 md:p-6 bg-gradient-to-br from-[#F7F9FD] to-white border-b border-line/70">
        <div className="flex items-start gap-4">
          <div className="relative shrink-0 self-start">
            <Avatar name={person?.full_name || '?'} src={person?.avatar_url} size="lg" />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-danger text-white ring-2 ring-white flex items-center justify-center">
              <UserMinus className="w-3 h-3" />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-ink">{person?.full_name}</h3>
              <span className="text-[11px] font-medium text-ink-2 px-2 py-0.5 rounded-full bg-white border border-line">
                {ROLE_LABEL[person?.role || ''] || person?.role}
              </span>
            </div>
            <p className="text-sm text-ink-2 mt-0.5">{person?.designation}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
              {person?.city && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {person.city}
                </span>
              )}
              {tenure(person?.created_at) && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5" /> {tenure(person?.created_at)}
                </span>
              )}
              {person?.email && (
                <span className="inline-flex items-center gap-1 min-w-0">
                  <Mail className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{person.email}</span>
                </span>
              )}
            </div>
          </div>
          <span className="hidden sm:inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-gold-50 text-gold-text ring-1 ring-inset ring-gold-100">
            <span className="w-1.5 h-1.5 rounded-full bg-gold" />
            {isCeo ? 'Needs your sign-off' : 'Waiting for CEO'}
          </span>
        </div>
      </div>

      <div className="p-5 md:p-6 space-y-5">
        {/* Request */}
        <div>
          <div className="flex items-center gap-2 text-xs text-ink-3">
            <Avatar name={req.requester?.full_name || '?'} src={req.requester?.avatar_url} size="xs" />
            <span>
              <span className="font-semibold text-ink-2">{req.requester?.full_name}</span>
              {req.requester?.role && <> ({ROLE_LABEL[req.requester.role] || req.requester.role})</>} asked {ago(req.created_at)}
            </span>
          </div>
          <blockquote className="mt-2.5 text-[14px] text-ink leading-relaxed bg-canvas rounded-xl rounded-tl-sm px-4 py-3 border-l-[3px] border-line-strong">
            {req.reason}
          </blockquote>
        </div>

        {/* Impact */}
        <div>
          <h4 className="text-[13px] font-bold text-ink">If you approve</h4>
          <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {impact.map(({ icon: Icon, label, value, hint, warn }) => (
              <div key={label} className={`rounded-xl border p-3 ${warn ? 'border-gold/40 bg-gold-50/50' : 'border-line bg-white'}`}>
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 ${warn ? 'text-gold-text' : 'text-ink-3'}`} />
                  <span className="text-xs text-ink-2">{label}</span>
                  <span className={`ml-auto text-base font-bold tabular ${warn ? 'text-gold-text' : 'text-ink'}`}>{value}</span>
                </div>
                <p className="mt-1.5 text-[11.5px] text-ink-3 leading-snug line-clamp-2" title={hint}>
                  {hint}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-2.5 flex items-start gap-1.5 text-xs text-ink-3">
            <Info className="w-3.5 h-3.5 mt-px shrink-0" />
            {first}&apos;s profile will be deactivated. Their messages and files stay in the topics, and your decision is saved to the
            activity log.
          </p>
        </div>

        {/* Decision */}
        {isCeo ? (
          mode === 'idle' ? (
            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 pt-1">
              <button
                onClick={() => setMode('decline')}
                className="btn-secondary h-10 px-4 text-sm rounded-xl justify-center"
              >
                <X className="w-4 h-4" /> Decline request
              </button>
              <button
                onClick={() => setMode('confirm-approve')}
                className="sm:ml-auto inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl text-sm font-semibold text-white bg-danger hover:bg-[#9E1515] shadow-soft transition active:scale-[0.98]"
              >
                <UserMinus className="w-4 h-4" /> Approve offboarding
              </button>
            </div>
          ) : (
            <div
              className={`rounded-xl border p-4 animate-slide-up ${
                mode === 'confirm-approve' ? 'border-danger/30 bg-danger-50/60' : 'border-line bg-canvas/60'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {mode === 'confirm-approve' ? (
                  <ShieldAlert className="w-5 h-5 text-danger shrink-0 mt-0.5" />
                ) : (
                  <X className="w-5 h-5 text-ink-2 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink">
                    {mode === 'confirm-approve' ? `Deactivate ${person?.full_name}?` : 'Decline this request?'}
                  </p>
                  <p className="text-[13px] text-ink-2 mt-0.5">
                    {mode === 'confirm-approve'
                      ? `${first} will be signed out and lose access to 5M BBOX.${openTasks.length ? ` Remember to reassign their ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'}.` : ''}`
                      : `${first} keeps their access. ${req.requester?.full_name?.split(' ')[0] || 'The requester'} will see your reason.`}
                  </p>
                </div>
              </div>
              <label htmlFor={`note-${req.id}`} className="sr-only">
                Note
              </label>
              <textarea
                id={`note-${req.id}`}
                rows={2}
                autoFocus
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  if (err) setErr(null);
                }}
                placeholder={mode === 'confirm-approve' ? 'Add a note for the record (optional)' : 'Reason for declining (required)'}
                className={`mt-3 w-full resize-none rounded-xl border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:ring-4 transition ${
                  err ? 'border-danger focus:ring-danger/10' : 'border-line focus:border-navy focus:ring-navy/10'
                }`}
              />
              {err && (
                <p role="alert" className="mt-1.5 text-xs text-danger flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> {err}
                </p>
              )}
              <div className="mt-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  onClick={() => {
                    setMode('idle');
                    setNote('');
                  }}
                  disabled={busy}
                  className="h-10 px-4 rounded-xl text-sm font-medium text-ink-2 hover:bg-white transition"
                >
                  Cancel
                </button>
                {mode === 'confirm-approve' ? (
                  <button
                    onClick={() => submit(true)}
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl text-sm font-semibold text-white bg-danger hover:bg-[#9E1515] shadow-soft transition disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" strokeWidth={2.5} />}
                    Yes, deactivate {first}
                  </button>
                ) : (
                  <button
                    onClick={() => submit(false)}
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl text-sm font-semibold text-white bg-midnight hover:bg-midnight-800 shadow-soft transition disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                    Decline request
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="flex items-center gap-2.5 rounded-xl bg-gold-50/60 border border-gold/30 px-4 py-3 text-[13px] text-ink-2">
            <Clock className="w-4 h-4 text-gold-text shrink-0" />
            Waiting for the CEO to review. You&apos;ll be notified of the decision.
          </div>
        )}
      </div>
    </article>
  );
}

function HistoryRow({ req }: { req: EmployeeLifecycleRequest }) {
  const approved = req.status === 'approved';
  return (
    <div className="p-4 md:p-5 flex gap-3.5">
      <div className="relative shrink-0 self-start">
        <Avatar name={req.target_user?.full_name || '?'} src={req.target_user?.avatar_url} size="md" />
        <span
          className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full ring-2 ring-white flex items-center justify-center text-white ${
            approved ? 'bg-danger' : 'bg-ok'
          }`}
        >
          {approved ? <UserMinus className="w-2.5 h-2.5" /> : <UserCheck className="w-2.5 h-2.5" />}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm font-semibold text-ink">{req.target_user?.full_name}</p>
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              approved ? 'bg-danger-50 text-danger' : 'bg-ok-50 text-ok'
            }`}
          >
            {approved ? 'Offboarded' : 'Kept on'}
          </span>
          <span className="ml-auto text-[11px] text-ink-3 tabular">
            {req.ceo_verified_at ? fmtDate(req.ceo_verified_at, true) : fmtDate(req.updated_at)}
          </span>
        </div>
        <p className="text-xs text-ink-3 mt-0.5">
          Requested by {req.requester?.full_name} · {approved ? 'Approved' : 'Declined'} by {req.ceo_verifier?.full_name || 'CEO'}
        </p>
        <p className="mt-2 text-[13px] text-ink-2 leading-relaxed">
          <span className="text-ink-3">Reason: </span>
          {req.reason}
        </p>
        {req.notes && (
          <p className="mt-2 text-[13px] text-ink-2 leading-relaxed bg-canvas rounded-xl rounded-tl-sm px-3.5 py-2.5">{req.notes}</p>
        )}
      </div>
    </div>
  );
}
