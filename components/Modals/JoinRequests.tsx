'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Inbox, Loader2, Mail, X } from 'lucide-react';
import { OrgRole } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { departmentName, useDepartments } from '@/lib/data/departments';

type Row = {
  id: string;
  full_name: string;
  email: string;
  department_slug: string;
  status: 'pending' | 'approved' | 'rejected';
  kind: 'request' | 'invite';
  role: OrgRole;
  created_at: string;
  has_login: boolean;
  joined: boolean;
};


function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/**
 * Live mode only. People asking to join, and invitations not yet accepted,
 * for the CEO and heads of department.
 */
export function JoinRequests({
  myRole,
  reloadKey,
  onChanged,
  onMessage,
}: {
  myRole: OrgRole;
  /** Change it to fetch again (after sending an invite). */
  reloadKey: number;
  onChanged: () => void;
  onMessage: (tone: 'ok' | 'danger', text: string) => void;
}) {
  const { departments } = useDepartments();
  const deptName = (slug: string) => departmentName(departments, slug);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [roles, setRoles] = useState<Record<string, OrgRole>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/invitations', { cache: 'no-store' });
    const json = await res.json().catch(() => ({}));
    setRows(res.ok ? (json.invitations as Row[]) : []);
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const review = async (row: Row, approve: boolean) => {
    setBusy(row.id);
    const role = roles[row.id] || 'MEMBER';
    const res = await fetch('/api/invitations', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, approve, role }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return onMessage('danger', json.error || 'That didn’t work. Try again.');
    if (!approve) onMessage('ok', `${row.full_name}’s request was declined.`);
    else if (json.outcome === 'joined') onMessage('ok', `${row.full_name} is now a member of 5MCollective.`);
    else onMessage('ok', `${row.full_name} is approved and will be let in when they sign in.`);
    await load();
    if (approve) onChanged();
  };

  if (!rows) return null;
  const requests = rows.filter((r) => r.kind === 'request' && r.status === 'pending');
  const waiting = rows.filter((r) => r.status === 'approved' && !r.joined);
  if (!requests.length && !waiting.length) return null;

  const roleChoices: [OrgRole, string][] =
    myRole === 'CEO'
      ? [
          ['MEMBER', 'Member'],
          ['HOD', 'Head of department'],
          ['HR', 'HR'],
        ]
      : [['MEMBER', 'Member']];

  return (
    <section className="mt-4 rounded-2xl bg-white ring-1 ring-line shadow-card overflow-hidden" aria-label="Join requests">
      {requests.length > 0 && (
        <>
          <div className="px-4 h-10 flex items-center gap-2 border-b border-line bg-gold-50/50 text-[11px] font-bold uppercase tracking-wider text-gold-text">
            <Inbox className="w-3.5 h-3.5" />
            Asking to join
            <span className="tabular">{requests.length}</span>
          </div>
          <ul className="divide-y divide-line">
            {requests.map((r) => (
              <li key={r.id} className="px-4 py-3 flex flex-wrap items-center gap-3">
                <Avatar name={r.full_name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink truncate">{r.full_name}</p>
                  <p className="text-[12px] text-ink-3 truncate">
                    {r.email} · {deptName(r.department_slug)} · {ago(r.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {roleChoices.length > 1 && (
                    <select
                      aria-label={`Role for ${r.full_name}`}
                      value={roles[r.id] || 'MEMBER'}
                      onChange={(e) => setRoles((m) => ({ ...m, [r.id]: e.target.value as OrgRole }))}
                      className="h-9 px-2 rounded-lg border border-line bg-white text-[13px]"
                    >
                      {roleChoices.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    onClick={() => review(r, false)}
                    disabled={busy === r.id}
                    className="btn-secondary h-9 px-3 rounded-lg text-[13px] inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Decline
                  </button>
                  <button
                    onClick={() => review(r, true)}
                    disabled={busy === r.id}
                    className="btn-primary h-9 px-3 rounded-lg text-[13px] inline-flex items-center gap-1"
                  >
                    {busy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Approve
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {waiting.length > 0 && (
        <>
          <div className="px-4 h-10 flex items-center gap-2 border-y border-line first:border-t-0 bg-canvas/50 text-[11px] font-bold uppercase tracking-wider text-ink-3">
            <Mail className="w-3.5 h-3.5" />
            Invited · not signed in yet
            <span className="tabular">{waiting.length}</span>
          </div>
          <ul className="divide-y divide-line">
            {waiting.map((r) => (
              <li key={r.id} className="px-4 py-2.5 flex items-center gap-3">
                <Avatar name={r.full_name} size="sm" />
                <p className="min-w-0 flex-1 text-[13px] text-ink truncate">
                  <span className="font-semibold">{r.full_name}</span>
                  <span className="text-ink-3"> · {r.email} · {deptName(r.department_slug)}</span>
                </p>
                <span className="text-[12px] text-ink-3 shrink-0">{ago(r.created_at)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
