import React, { useEffect, useMemo, useState } from 'react';
import { X, Lock, Globe2, ShieldAlert, AlertTriangle, Users, Loader2 } from 'lucide-react';
import { bboxStore, DEMO_MODE } from '@/lib/store';
import { liveGroups } from '@/lib/data/live-groups';
import { Group } from '@/types';
import { GroupPhotoInput } from '@/components/Groups/GroupPhotoInput';
import { MemberPicker, PickedMember } from '@/components/Groups/MemberPicker';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGroupCreated: (group: Group) => void;
  /** Live mode: reload the workspace from the database. */
  reloadLive?: () => Promise<void>;
}

const DESC_MAX = 200;

export function CreateGroupModal({ isOpen, onClose, onGroupCreated, reloadLive }: CreateGroupModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [photo, setPhoto] = useState<string | undefined>();
  const [members, setMembers] = useState<PickedMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setDescription('');
    setIsPrivate(true);
    setPhoto(undefined);
    setMembers([]);
    setError(null);
    setBusy(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const people = useMemo(() => (isOpen ? bboxStore.getAllProfiles() : []), [isOpen]);
  if (!isOpen) return null;

  const currentUser = bboxStore.getCurrentUser();
  const canCreate = currentUser.role === 'CEO' || currentUser.role === 'HOD';
  const nextToneIndex = bboxStore.getGroupsForCurrentUser().length + 1;
  const admins = 1 + members.filter((m) => m.role === 'admin').length;
  const total = 1 + members.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Give the group a name.');
      return;
    }
    setBusy(true);
    if (!DEMO_MODE) {
      try {
        const id = await liveGroups.create(bboxStore.normaliseGroupName(name), description, isPrivate, members);
        await reloadLive?.();
        const g = bboxStore.getGroupById(id);
        if (g) onGroupCreated(g);
        onClose();
      } catch (err: any) {
        setError(err?.message || 'Could not create the group.');
        setBusy(false);
      }
      return;
    }
    try {
      const g = bboxStore.createGroup(name, description, isPrivate, { avatarUrl: photo, members });
      onGroupCreated(g);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not create the group.');
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-midnight-950/50 backdrop-blur-sm sm:p-4 animate-fade-in" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-group-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[94vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-pop flex flex-col overflow-hidden animate-slide-up"
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div>
            <h3 id="create-group-title" className="text-lg font-bold text-ink">
              New group
            </h3>
            <p className="text-[13px] text-ink-3">A shared space for a team, project or department.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-xl flex items-center justify-center text-ink-3 hover:bg-canvas hover:text-ink transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!canCreate ? (
          <div className="px-6 pb-6 pt-2 text-center">
            <span className="w-12 h-12 mx-auto rounded-full bg-danger-50 text-danger flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </span>
            <p className="mt-3 text-sm font-semibold text-ink">Only the CEO and department heads can create groups</p>
            <p className="mt-1 text-[13px] text-ink-3">Ask your department head to set one up and add you.</p>
            <button onClick={onClose} className="btn-secondary h-10 px-5 text-sm mt-5">
              Got it
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-5">
              {error && (
                <div role="alert" className="flex items-start gap-2 rounded-xl bg-danger-50 text-danger text-sm px-3.5 py-2.5">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {error}
                </div>
              )}

              {/* Photo + name */}
              <div className="flex items-center gap-4 pt-1">
                <GroupPhotoInput
                  name={name}
                  isPrivate={isPrivate}
                  toneIndex={nextToneIndex}
                  value={photo}
                  onChange={(v) => setPhoto(v || undefined)}
                  onError={setError}
                  editable={DEMO_MODE}
                  size="lg"
                />
                <div className="flex-1 min-w-0">
                  <label htmlFor="group-name" className="text-[13px] font-semibold text-ink">
                    Group name
                  </label>
                  <div className="mt-1.5 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3 font-semibold">#</span>
                    <input
                      id="group-name"
                      autoFocus
                      value={name}
                      maxLength={40}
                      onChange={(e) => setName(e.target.value.replace(/^#+/, ''))}
                      placeholder="e.g. Brand-Launch"
                      className="w-full h-11 pl-7 pr-3 rounded-xl border border-line bg-white text-[15px] text-ink placeholder:text-ink-3 focus:outline-none focus:border-navy focus:ring-4 focus:ring-navy/10 transition"
                    />
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="group-desc" className="text-[13px] font-semibold text-ink">
                    Description <span className="font-normal text-ink-3">(optional)</span>
                  </label>
                  <span className="text-[11px] text-ink-3 tabular">
                    {description.length}/{DESC_MAX}
                  </span>
                </div>
                <textarea
                  id="group-desc"
                  rows={2}
                  maxLength={DESC_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What is this group for?"
                  className="mt-1.5 w-full resize-none rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-navy focus:ring-4 focus:ring-navy/10 transition"
                />
              </div>

              {/* Privacy */}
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
                        className={`relative flex gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                          on ? 'border-navy bg-navy-50/60 ring-4 ring-navy/[0.06]' : 'border-line hover:border-line-strong'
                        }`}
                      >
                        <input type="radio" name="privacy" className="sr-only" checked={on} onChange={() => setIsPrivate(val)} />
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

              {/* Members */}
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-[13px] font-semibold text-ink flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-ink-3" /> People
                  </p>
                  <span className="text-[11px] text-ink-3">
                    {total} {total === 1 ? 'person' : 'people'} · {admins} {admins === 1 ? 'admin' : 'admins'}
                  </span>
                </div>
                <div className="mt-1.5">
                  <MemberPicker people={people} value={members} onChange={setMembers} lockedUserId={currentUser.id} />
                </div>
                <p className="mt-2 text-xs text-ink-3">Admins can edit the group and add or remove people. You can change this later.</p>
              </div>
            </div>

            <div className="shrink-0 flex items-center justify-end gap-2 px-5 py-4 border-t border-line bg-[#FAFBFD] pb-safe">
              <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl text-sm font-medium text-ink-2 hover:bg-white transition">
                Cancel
              </button>
              <button type="submit" disabled={busy || !name.trim()} className="btn-primary h-10 px-5 text-sm disabled:opacity-50">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Create group
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
