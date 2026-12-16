import { navigateDropdown } from '@/components/ui/dropdownKeys';
import React, { useMemo, useRef, useState } from 'react';
import { Search, X, Crown, UserPlus } from 'lucide-react';
import { GroupRole, Profile } from '@/types';
import { Avatar } from '@/components/ui/Avatar';

export interface PickedMember {
  userId: string;
  role: GroupRole;
}

const ROLE_LABEL: Record<string, string> = { CEO: 'CEO', HOD: 'Head of dept', HR: 'HR', MEMBER: 'Team member' };

/** Small Admin / Member switch used in member lists. */
export function RoleSwitch({
  value,
  onChange,
  disabled,
  label,
}: {
  value: GroupRole;
  onChange: (r: GroupRole) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={`Role for ${label}`} className={`inline-flex p-0.5 rounded-lg bg-canvas border border-line ${disabled ? 'opacity-60' : ''}`}>
      {(['admin', 'member'] as const).map((r) => {
        const on = value === r || (r === 'member' && value === 'viewer');
        return (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(r)}
            className={`h-7 px-2.5 rounded-md text-xs font-semibold transition flex items-center gap-1 ${
              on ? (r === 'admin' ? 'bg-gold-50 text-gold-text shadow-sm ring-1 ring-gold-100' : 'bg-white text-ink shadow-sm') : 'text-ink-3 hover:text-ink'
            } disabled:cursor-not-allowed`}
          >
            {r === 'admin' && <Crown className="w-3 h-3" />}
            {r === 'admin' ? 'Admin' : 'Member'}
          </button>
        );
      })}
    </div>
  );
}

/** Searchable list of people that are not yet picked. */
export function PeopleSearch({
  candidates,
  onPick,
  placeholder = 'Search people by name or job title',
  autoFocus,
}: {
  candidates: Profile[];
  onPick: (p: Profile) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    return candidates
      .filter((p) => !t || p.full_name.toLowerCase().includes(t) || (p.designation || '').toLowerCase().includes(t))
      .slice(0, 8);
  }, [q, candidates]);

  return (
    <div className="relative" data-dropdown
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        navigateDropdown(event);
        if (event.key === 'Escape') {
          event.stopPropagation();
          event.currentTarget.querySelector('input')?.focus();
          setOpen(false);
        }
      }}
    >
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3 pointer-events-none" />
      <input
        ref={inputRef}
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) {
            e.preventDefault();
            onPick(results[0]);
            setQ('');
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        aria-label="Search people"
        className="w-full h-10 pl-9 pr-3 rounded-xl border border-line bg-white text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 transition"
      />
      {open && (
        <div className="dropdown-panel absolute z-20 left-0 right-0 mt-1.5 max-h-[min(18rem,45dvh)]">
          {candidates.length === 0 ? (
            <p className="px-3.5 py-3 text-[13px] text-ink-3">Everyone is already in this group.</p>
          ) : results.length === 0 ? (
            <p className="px-3.5 py-3 text-[13px] text-ink-3">No one matches &ldquo;{q}&rdquo;.</p>
          ) : (
            results.map((p) => (
              <button
                key={p.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(p);
                  setQ('');
                  setOpen(false);
                }}
                className="dropdown-item"
              >
                <Avatar name={p.full_name} src={p.avatar_url} size="sm" presenceId={p.id} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink truncate">{p.full_name}</span>
                  <span className="block text-xs text-ink-3 truncate">{p.designation || ROLE_LABEL[p.role]}</span>
                </span>
                <UserPlus className="w-4 h-4 text-ink-3" />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** Pick members (with Admin/Member role) while creating a group. */
export function MemberPicker({
  people,
  value,
  onChange,
  lockedUserId,
}: {
  people: Profile[];
  value: PickedMember[];
  onChange: (v: PickedMember[]) => void;
  /** The creator: always an admin, can't be removed. */
  lockedUserId: string;
}) {
  const picked = new Set(value.map((v) => v.userId));
  const candidates = people.filter((p) => !picked.has(p.id) && p.id !== lockedUserId);
  const rows: PickedMember[] = [{ userId: lockedUserId, role: 'admin' }, ...value.filter((v) => v.userId !== lockedUserId)];

  return (
    <div className="space-y-2.5">
      <PeopleSearch candidates={candidates} onPick={(p) => onChange([...value, { userId: p.id, role: 'member' }])} />
      <ul className="rounded-xl border border-line divide-y divide-line/70 overflow-hidden">
        {rows.map((m) => {
          const p = people.find((x) => x.id === m.userId);
          if (!p) return null;
          const locked = m.userId === lockedUserId;
          return (
            <li key={m.userId} className="flex items-center gap-3 px-3 py-2 bg-white">
              <Avatar name={p.full_name} src={p.avatar_url} size="sm" presenceId={p.id} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-ink truncate">
                  {p.full_name}
                  {locked && <span className="text-ink-3 font-normal"> (you)</span>}
                </span>
                <span className="block text-xs text-ink-3 truncate">{p.designation || ROLE_LABEL[p.role]}</span>
              </span>
              <RoleSwitch
                label={p.full_name}
                value={m.role}
                disabled={locked}
                onChange={(r) => onChange(value.map((v) => (v.userId === m.userId ? { ...v, role: r } : v)))}
              />
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v.userId !== m.userId))}
                disabled={locked}
                aria-label={`Remove ${p.full_name}`}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-ink-3 hover:bg-danger-50 hover:text-danger transition disabled:invisible"
              >
                <X className="w-4 h-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
