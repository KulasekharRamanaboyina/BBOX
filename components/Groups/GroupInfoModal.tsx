import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X,
  Lock,
  Globe2,
  Users,
  Info,
  Crown,
  UserPlus,
  UserMinus,
  AlertTriangle,
  CheckCircle2,
  Search,
  Loader2,
  CalendarDays,
} from 'lucide-react';
import { bboxStore, DEMO_MODE } from '@/lib/store';
import { liveGroups } from '@/lib/data/live-groups';
import { GroupMember, GroupRole, Profile } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { toneFor } from '@/components/ui/GroupAvatar';
import { GroupPhotoInput } from './GroupPhotoInput';
import { PeopleSearch, RoleSwitch } from './MemberPicker';

export type GroupInfoTab = 'about' | 'members';

interface GroupInfoModalProps {
  groupId: string;
  initialTab?: GroupInfoTab;
  currentUser: Profile;
  onClose: () => void;
  /** Called after any change so the workspace can refresh. */
  onChanged: () => void;
  /** Live mode: reload the workspace from the database. */
  reloadLive?: () => Promise<void>;
}

const DESC_MAX = 200;

/** Same tidy-up the store applies on save: no leading #, spaces become dashes. */
const tidyName = (v: string) => v.trim().replace(/^#+/, '').replace(/\s+/g, '-');
const ROLE_LABEL: Record<string, string> = { CEO: 'CEO', HOD: 'Head of dept', HR: 'HR', MEMBER: 'Team member' };

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function GroupInfoModal({ groupId, initialTab = 'about', currentUser, onClose, onChanged, reloadLive }: GroupInfoModalProps) {
  const [version, setVersion] = useState(0);
  const group = useMemo(() => bboxStore.getGroupById(groupId), [groupId, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const members = useMemo(() => bboxStore.getGroupMembers(groupId), [groupId, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const canManage = bboxStore.canManageGroup(groupId);
  const toneIndex = bboxStore.getGroupIndex(groupId);

  const [tab, setTab] = useState<GroupInfoTab>(initialTab);
  const [banner, setBanner] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  // About form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!group) return;
    setName(group.name.replace(/^#/, ''));
    setDescription(group.description || '');
    setIsPrivate(group.is_private);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Changes show at once; in live mode they're also saved to the database,
  // and if that fails the screen goes back to what's stored.
  const run = useCallback(
    (fn: () => void, okText?: string, save?: () => Promise<unknown>) => {
      try {
        fn();
        setVersion((v) => v + 1);
        onChanged();
        setBanner(okText ? { tone: 'ok', text: okText } : null);
      } catch (e: any) {
        setBanner({ tone: 'danger', text: e?.message || 'Something went wrong.' });
        return false;
      }
      if (!DEMO_MODE && save) {
        const settle = async () => {
          await reloadLive?.();
          setVersion((v) => v + 1);
          onChanged();
        };
        save()
          .then(settle)
          .catch(async (e: any) => {
            setBanner({ tone: 'danger', text: `Not saved: ${e?.message || 'something went wrong.'}` });
            await settle();
          });
      }
      return true;
    },
    [onChanged, reloadLive]
  );

  if (!group) return null;

  const savedName = group.name.replace(/^#/, '');
  const dirty = tidyName(name) !== savedName || description.trim() !== (group.description || '') || isPrivate !== group.is_private;
  const creator = bboxStore.getAllProfiles().find((p) => p.id === group.created_by);
  const admins = members.filter((m) => m.role_in_group === 'admin');
  const tone = toneFor(toneIndex);

  const save = () => {
    if (!dirty) return;
    setSaving(true);
    run(() => {
      const saved = bboxStore.updateGroup(groupId, { name, description, is_private: isPrivate });
      // Show exactly what was stored, so the form is clean again.
      setName(saved.name.replace(/^#/, ''));
      setDescription(saved.description || '');
      setIsPrivate(saved.is_private);
    }, 'Group details saved.', () => liveGroups.update(groupId, { name: bboxStore.normaliseGroupName(name), description, is_private: isPrivate }));
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-midnight-950/50 backdrop-blur-sm sm:p-4 animate-fade-in" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${group.name.replace(/^#/, '')} group info`}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg h-[92vh] sm:h-auto sm:max-h-[90vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-pop flex flex-col overflow-hidden animate-slide-up"
      >
        {/* Hero */}
        <div className="relative shrink-0">
          <div
            className="h-24"
            style={{
              background: `radial-gradient(120% 140% at 0% 0%, ${tone.fg}55 0%, transparent 55%), linear-gradient(135deg, #0A2140 0%, #071A33 60%, #04101F 100%)`,
            }}
          />
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 w-9 h-9 rounded-xl flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="px-5 -mt-10">
            <GroupPhotoInput
              name={group.name}
              isPrivate={group.is_private}
              toneIndex={toneIndex}
              value={group.avatar_url}
              editable={canManage && DEMO_MODE}
              onChange={(v) => run(() => bboxStore.updateGroup(groupId, { avatar_url: v }), v ? 'Group photo updated.' : 'Group photo removed.')}
              onError={(t) => setBanner({ tone: 'danger', text: t })}
            />
            <div className="min-w-0 mt-3">
              <h3 className="text-xl font-extrabold tracking-tight text-ink truncate">{group.name.replace(/^#/, '')}</h3>
              <p className="text-[13px] text-ink-3 flex items-center gap-1.5">
                {group.is_private ? <Lock className="w-3.5 h-3.5" /> : <Globe2 className="w-3.5 h-3.5" />}
                {group.is_private ? 'Private' : 'Open'} · {members.length} {members.length === 1 ? 'member' : 'members'}
              </p>
            </div>
          </div>
          <div className="px-5 mt-4 flex gap-1 border-b border-line" role="tablist">
            {(
              [
                ['about', 'About', Info, null],
                ['members', 'Members', Users, members.length],
              ] as const
            ).map(([id, label, Icon, n]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => {
                  setTab(id);
                  setBanner(null);
                }}
                className={`relative h-10 px-3 text-sm font-semibold flex items-center gap-1.5 transition ${
                  tab === id ? 'text-ink' : 'text-ink-3 hover:text-ink'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
                {n !== null && <span className="tabular text-[11px] font-semibold px-1.5 rounded-full bg-canvas text-ink-3">{n}</span>}
                {tab === id && <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-gold" />}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-4">
          {banner && (
            <div
              role={banner.tone === 'danger' ? 'alert' : 'status'}
              className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm ${banner.tone === 'ok' ? 'bg-ok-50 text-ok' : 'bg-danger-50 text-danger'}`}
            >
              {banner.tone === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
              <span className="flex-1">{banner.text}</span>
            </div>
          )}

          {tab === 'about' ? (
            canManage ? (
              <AboutForm
                savedName={savedName}
                name={name}
                setName={setName}
                description={description}
                setDescription={setDescription}
                isPrivate={isPrivate}
                setIsPrivate={setIsPrivate}
              />
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-3">Description</p>
                  <p className="mt-1 text-sm text-ink leading-relaxed">{group.description || 'No description yet.'}</p>
                </div>
                <p className="text-xs text-ink-3 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" /> Only the CEO and group admins who are department heads can edit this group.
                </p>
              </div>
            )
          ) : (
            <MembersTab
              groupId={groupId}
              members={members}
              adminCount={admins.length}
              canManage={canManage}
              currentUser={currentUser}
              run={run}
            />
          )}

          {tab === 'about' && (
            <dl className="grid grid-cols-2 gap-px rounded-xl overflow-hidden bg-line border border-line text-[13px]">
              <div className="bg-white p-3">
                <dt className="text-[11px] text-ink-3">Created by</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-semibold text-ink min-w-0">
                  {creator && <Avatar name={creator.full_name} src={creator.avatar_url} size="xs" />}
                  <span className="truncate">{creator?.full_name || 'Unknown'}</span>
                </dd>
              </div>
              <div className="bg-white p-3">
                <dt className="text-[11px] text-ink-3">Created on</dt>
                <dd className="mt-1 font-semibold text-ink flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-ink-3" /> {fmtDate(group.created_at)}
                </dd>
              </div>
              <div className="bg-white p-3 col-span-2">
                <dt className="text-[11px] text-ink-3">Admins</dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {admins.map((a) => (
                    <span key={a.profile.id} className="inline-flex items-center gap-1.5 h-7 pl-1 pr-2.5 rounded-full bg-gold-50 text-gold-text text-xs font-semibold">
                      <Avatar name={a.profile.full_name} src={a.profile.avatar_url} size="xs" className="!w-5 !h-5" />
                      {a.profile.full_name}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
          )}
        </div>

        {tab === 'about' && canManage && (
          <div className="shrink-0 flex items-center justify-end gap-2 px-5 py-4 border-t border-line bg-[#FAFBFD] pb-safe">
            <button
              onClick={() => {
                setName(group.name.replace(/^#/, ''));
                setDescription(group.description || '');
                setIsPrivate(group.is_private);
              }}
              disabled={!dirty}
              className="h-10 px-4 rounded-xl text-sm font-medium text-ink-2 hover:bg-white transition disabled:opacity-40"
            >
              Discard
            </button>
            <button onClick={save} disabled={!dirty || saving || !name.trim()} className="btn-primary h-10 px-5 text-sm disabled:opacity-50">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save changes
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── About form ─────────────────────────────────────────────────────────
function AboutForm({
  savedName,
  name,
  setName,
  description,
  setDescription,
  isPrivate,
  setIsPrivate,
}: {
  savedName: string;
  name: string;
  setName: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  isPrivate: boolean;
  setIsPrivate: (v: boolean) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="gi-name" className="text-[13px] font-semibold text-ink">
          Group name
        </label>
        <div className="mt-1.5 relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3 font-semibold">#</span>
          <input
            id="gi-name"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value.replace(/^#+/, ''))}
            aria-describedby="gi-name-hint"
            className="w-full h-11 pl-7 pr-3 rounded-xl border border-line bg-white text-[15px] text-ink focus:outline-none focus:border-navy focus:ring-4 focus:ring-navy/10 transition"
          />
        </div>
        <p id="gi-name-hint" className={`mt-1.5 text-xs ${name.trim() ? 'text-ink-3' : 'text-danger'}`}>
          {!name.trim()
            ? 'A group needs a name.'
            : tidyName(name) !== name.trim()
            ? <>Will be saved as <span className="font-semibold text-ink-2">#{tidyName(name)}</span></>
            : tidyName(name) !== savedName
            ? 'Members will see the new name straight away.'
            : 'Spaces become dashes, like #Brand-Launch.'}
        </p>
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="gi-desc" className="text-[13px] font-semibold text-ink">
            Description
          </label>
          <span className="text-[11px] text-ink-3 tabular">
            {description.length}/{DESC_MAX}
          </span>
        </div>
        <textarea
          id="gi-desc"
          rows={3}
          maxLength={DESC_MAX}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What is this group for?"
          className="mt-1.5 w-full resize-none rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-navy focus:ring-4 focus:ring-navy/10 transition"
        />
      </div>
      <fieldset>
        <legend className="text-[13px] font-semibold text-ink">Who can see it</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {(
            [
              [true, Lock, 'Private', 'Only members and the CEO'],
              [false, Globe2, 'Open', 'Whole team can view (HR only if added)'],
            ] as const
          ).map(([val, Icon, label, hint]) => {
            const on = isPrivate === val;
            return (
              <label
                key={label}
                className={`flex gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                  on ? 'border-navy bg-navy-50/60 ring-4 ring-navy/[0.06]' : 'border-line hover:border-line-strong'
                }`}
              >
                <input type="radio" name="gi-privacy" className="sr-only" checked={on} onChange={() => setIsPrivate(val)} />
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${on ? 'text-navy' : 'text-ink-3'}`} />
                <span>
                  <span className="block text-sm font-semibold text-ink">{label}</span>
                  <span className="block text-xs text-ink-3">{hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

// ── Members tab ────────────────────────────────────────────────────────
function MembersTab({
  groupId,
  members,
  adminCount,
  canManage,
  currentUser,
  run,
}: {
  groupId: string;
  members: GroupMember[];
  adminCount: number;
  canManage: boolean;
  currentUser: Profile;
  run: (fn: () => void, okText?: string, save?: () => Promise<unknown>) => boolean;
}) {
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  const memberIds = new Set(members.map((m) => m.profile.id));
  const candidates = bboxStore.getAllProfiles().filter((p) => !memberIds.has(p.id));
  const t = q.trim().toLowerCase();
  const shown = members.filter(
    (m) => !t || m.profile.full_name.toLowerCase().includes(t) || (m.profile.designation || '').toLowerCase().includes(t)
  );

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3 pointer-events-none" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a member"
            aria-label="Find a member"
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-line bg-white text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-navy focus:ring-4 focus:ring-navy/10 transition"
          />
        </div>
        {canManage && (
          <button onClick={() => setAdding((v) => !v)} className={adding ? 'btn-secondary h-10 px-3.5 text-sm' : 'btn-primary h-10 px-3.5 text-sm'}>
            {adding ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            {adding ? 'Done' : 'Add people'}
          </button>
        )}
      </div>

      {adding && (
        <div className="rounded-xl border border-gold/40 bg-gold-50/40 p-3 animate-slide-up">
          <p className="text-xs font-semibold text-ink-2 mb-2">Add someone to this group</p>
          <PeopleSearch
            autoFocus
            candidates={candidates}
            onPick={(p) => run(() => bboxStore.addGroupMembers(groupId, [p.id]), `${p.full_name} added to the group.`, () => liveGroups.addMembers(groupId, [p.id]))}
          />
        </div>
      )}

      <ul className="rounded-xl border border-line divide-y divide-line/70 overflow-hidden">
        {shown.map((m) => {
          const p = m.profile;
          const isMe = p.id === currentUser.id;
          const isAdmin = m.role_in_group === 'admin';
          const lastAdmin = isAdmin && adminCount === 1;
          return (
            <li key={p.id} className="bg-white">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
                <Avatar name={p.full_name} src={p.avatar_url} size="md" presenceId={p.id} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink truncate">
                    {p.full_name}
                    {isMe && <span className="font-normal text-ink-3"> (you)</span>}
                  </p>
                  <p className="text-xs text-ink-3 truncate">
                    {p.designation || ROLE_LABEL[p.role]} · joined {fmtDate(m.joined_at)}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex items-center gap-1 w-full sm:w-auto pl-12 sm:pl-0">
                    <RoleSwitch
                      label={p.full_name}
                      value={m.role_in_group}
                      disabled={lastAdmin}
                      onChange={(r: GroupRole) =>
                        run(
                          () => bboxStore.setGroupMemberRole(groupId, p.id, r),
                          r === 'admin' ? `${p.full_name} is now an admin.` : `${p.full_name} is now a member.`,
                          () => liveGroups.setRole(groupId, p.id, r)
                        )
                      }
                    />
                    <button
                      onClick={() => setConfirmRemove(confirmRemove === p.id ? null : p.id)}
                      disabled={lastAdmin}
                      aria-label={`Remove ${p.full_name} from group`}
                      title={lastAdmin ? 'A group needs at least one admin' : 'Remove from group'}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-3 hover:bg-danger-50 hover:text-danger transition disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink-3"
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  isAdmin && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gold-50 text-gold-text">
                      <Crown className="w-3 h-3" /> Admin
                    </span>
                  )
                )}
              </div>
              {confirmRemove === p.id && (
                <div className="mx-3 mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-danger-50/70 px-3 py-2 text-[13px] text-ink-2 animate-fade-in">
                  <span className="flex-1 min-w-[10rem]">
                    Remove <span className="font-semibold text-ink">{isMe ? 'yourself' : p.full_name}</span> from this group?
                  </span>
                  <button onClick={() => setConfirmRemove(null)} className="h-8 px-3 rounded-lg text-ink-2 hover:bg-white">
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      if (run(() => bboxStore.removeGroupMember(groupId, p.id), `${p.full_name} removed from the group.`, () => liveGroups.remove(groupId, p.id))) setConfirmRemove(null);
                    }}
                    className="h-8 px-3 rounded-lg bg-danger text-white font-semibold hover:bg-[#9E1515]"
                  >
                    Remove
                  </button>
                </div>
              )}
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-ink-3 bg-white">No members match &ldquo;{q}&rdquo;.</li>}
      </ul>

      <p className="text-xs text-ink-3 flex items-start gap-1.5">
        <Crown className="w-3.5 h-3.5 mt-px shrink-0 text-gold-text" />
        Admins who are department heads can edit the group and manage people. The CEO can manage every group.
      </p>
    </div>
  );
}
