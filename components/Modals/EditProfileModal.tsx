import React, { useEffect, useRef, useState } from 'react';
import { X, Camera, Trash2, Loader2, AlertTriangle, MapPin, Phone, Mail, Briefcase, Lock, ShieldCheck, AtSign } from 'lucide-react';
import { Profile } from '@/types';
import { bboxStore } from '@/lib/store';
import { Avatar } from '@/components/ui/Avatar';
import { fileToSquareDataUrl } from '@/lib/storage/client-image';
import { ACCEPT_IMAGES } from '@/lib/storage/file-rules';
import { useSelfStatusLabel } from '@/components/Presence/StatusDialog';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: Profile;
  onProfileUpdated?: (updatedProfile: Profile) => void;
  onOpenStatus?: () => void;
}

const ROLE_LABEL: Record<string, string> = { CEO: 'CEO', HOD: 'Head of department', HR: 'HR', MEMBER: 'Team member' };
const NAME_MAX = 32;

function phoneError(v: string) {
  const t = v.trim();
  if (!t) return null;
  if (!/^\+?[\d\s()-]+$/.test(t)) return 'Use digits, spaces and an optional + only.';
  const digits = t.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return 'Enter a full number, e.g. +91 98765 43210.';
  return null;
}

export function EditProfileModal({ isOpen, onClose, currentUser, onProfileUpdated, onOpenStatus }: EditProfileModalProps) {
  const statusLabel = useSelfStatusLabel();
  const [avatar, setAvatar] = useState<string | undefined>();
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Reset the form from the latest profile every time the window opens.
  useEffect(() => {
    if (!isOpen) return;
    setAvatar(currentUser.avatar_url || undefined);
    setDisplayName(currentUser.display_name || currentUser.full_name);
    setCity(currentUser.city || '');
    setPhone(currentUser.phone || '');
    setError(null);
    setSaving(false);
  }, [isOpen, currentUser]);

  const dirty =
    isOpen &&
    ((avatar || undefined) !== (currentUser.avatar_url || undefined) ||
      displayName.trim() !== (currentUser.display_name || currentUser.full_name) ||
      city.trim() !== (currentUser.city || '') ||
      phone.trim() !== (currentUser.phone || ''));

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const phoneErr = phoneError(phone);
  const nameErr = displayName.trim() ? null : 'Add the name people should see.';

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    setPhotoBusy(true);
    setError(null);
    try {
      setAvatar(await fileToSquareDataUrl(file, 320));
    } catch (e: any) {
      setError(e?.message || 'Could not use that image.');
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneErr || nameErr) return;
    setSaving(true);
    setError(null);
    try {
      const updated = bboxStore.updateProfile(currentUser.id, {
        avatar_url: avatar ?? '',
        display_name: displayName,
        city,
        phone,
      });
      onProfileUpdated?.(updated);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not save your profile.');
      setSaving(false);
    }
  };

  const shownName = displayName.trim() || currentUser.full_name;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-midnight-950/50 backdrop-blur-sm sm:p-4 animate-fade-in"
      onMouseDown={() => !dirty && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[94vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-pop flex flex-col overflow-hidden animate-slide-up"
      >
        <form onSubmit={save} className="flex flex-col min-h-0 flex-1">
          {/* Hero: live preview of how others see you */}
          <div className="relative shrink-0">
            <div className="h-24 bg-[radial-gradient(120%_140%_at_0%_0%,rgba(229,169,60,0.35)_0%,transparent_55%),linear-gradient(135deg,#0A2140_0%,#071A33_60%,#04101F_100%)]" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-3 right-3 w-9 h-9 rounded-xl flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="px-5 -mt-11">
              <div className="relative inline-block">
                <Avatar name={currentUser.full_name} src={avatar} size="lg" className="!w-[88px] !h-[88px] !text-2xl ring-4 ring-white shadow-lift" />
                {statusLabel && (
                  <span
                    className={`absolute bottom-1 right-1 w-5 h-5 rounded-full ring-[3px] ring-white ${statusLabel.dot}`}
                    aria-label={statusLabel.label}
                  />
                )}
                <input ref={fileRef} type="file" accept={ACCEPT_IMAGES} className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={photoBusy}
                  aria-label={avatar ? 'Change profile photo' : 'Add profile photo'}
                  title={avatar ? 'Change photo' : 'Add photo'}
                  className="absolute -bottom-1 -left-1 w-8 h-8 rounded-full bg-midnight text-white ring-[3px] ring-white flex items-center justify-center shadow-soft hover:bg-midnight-800 transition"
                >
                  {photoBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                </button>
                {avatar && (
                  <button
                    type="button"
                    onClick={() => setAvatar(undefined)}
                    aria-label="Remove profile photo"
                    title="Remove photo"
                    className="absolute top-0 -right-1 w-6 h-6 rounded-full bg-white text-ink-3 ring-1 ring-line flex items-center justify-center shadow-sm hover:text-danger transition"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="mt-2.5 min-w-0">
                <h3 id="profile-title" className="text-xl font-extrabold tracking-tight text-ink truncate">
                  {shownName}
                </h3>
                <p className="text-[13px] text-ink-3 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate">{currentUser.designation || ROLE_LABEL[currentUser.role]}</span>
                  <span className="text-[10px] font-bold tracking-wider px-1.5 py-0.5 rounded-md bg-gold-50 text-gold-text ring-1 ring-gold-100">
                    {currentUser.role}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-5 pb-5 space-y-6">
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-xl bg-danger-50 text-danger text-sm px-3.5 py-2.5">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {error}
              </div>
            )}

            {/* Status (applies immediately, managed in its own dialog) */}
            {statusLabel && (
              <div className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3">
                <span className={`w-3 h-3 rounded-full shrink-0 ${statusLabel.dot}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">
                    {statusLabel.label} <span className="font-normal text-ink-3">· {statusLabel.detail}</span>
                  </p>
                  <p className="text-xs text-ink-3">Your status updates automatically. Set one to show you&apos;re busy or away.</p>
                </div>
                {onOpenStatus && (
                  <button type="button" onClick={onOpenStatus} className="btn-secondary h-9 px-3.5 text-sm shrink-0">
                    Change
                  </button>
                )}
              </div>
            )}

            {/* Editable details */}
            <section className="space-y-4">
              <h4 className="text-[13px] font-bold text-ink">Your details</h4>
              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="pf-display" className="text-[13px] font-semibold text-ink-2">
                    Display name
                  </label>
                  <span className="text-[11px] text-ink-3 tabular">
                    {displayName.length}/{NAME_MAX}
                  </span>
                </div>
                <div className="mt-1.5 relative">
                  <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3 pointer-events-none" />
                  <input
                    id="pf-display"
                    value={displayName}
                    maxLength={NAME_MAX}
                    onChange={(e) => setDisplayName(e.target.value)}
                    aria-invalid={!!nameErr}
                    aria-describedby="pf-display-hint"
                    className={`w-full h-11 pl-9 pr-3 rounded-xl border bg-white text-[15px] text-ink focus:outline-none focus:ring-4 transition ${
                      nameErr ? 'border-danger focus:ring-danger/10' : 'border-line focus:border-navy focus:ring-navy/10'
                    }`}
                  />
                </div>
                <p id="pf-display-hint" className={`mt-1.5 text-xs ${nameErr ? 'text-danger' : 'text-ink-3'}`}>
                  {nameErr || 'How your name appears in chats, tasks and approvals.'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pf-city" className="text-[13px] font-semibold text-ink-2">
                    City
                  </label>
                  <div className="mt-1.5 relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3 pointer-events-none" />
                    <input
                      id="pf-city"
                      value={city}
                      maxLength={40}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Hyderabad"
                      className="w-full h-11 pl-9 pr-3 rounded-xl border border-line bg-white text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-navy focus:ring-4 focus:ring-navy/10 transition"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="pf-phone" className="text-[13px] font-semibold text-ink-2">
                    Phone
                  </label>
                  <div className="mt-1.5 relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3 pointer-events-none" />
                    <input
                      id="pf-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      aria-invalid={!!phoneErr}
                      className={`w-full h-11 pl-9 pr-3 rounded-xl border bg-white text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:ring-4 transition tabular ${
                        phoneErr ? 'border-danger focus:ring-danger/10' : 'border-line focus:border-navy focus:ring-navy/10'
                      }`}
                    />
                  </div>
                  {phoneErr && <p className="mt-1.5 text-xs text-danger">{phoneErr}</p>}
                </div>
              </div>
            </section>

            {/* Managed by the organisation */}
            <section>
              <div className="flex items-center gap-1.5">
                <h4 className="text-[13px] font-bold text-ink">Managed by your organisation</h4>
                <Lock className="w-3.5 h-3.5 text-ink-3" />
              </div>
              <dl className="mt-2.5 rounded-xl border border-line divide-y divide-line/70 overflow-hidden text-[13px]">
                {[
                  { icon: ShieldCheck, label: 'Full name', value: currentUser.full_name },
                  { icon: Briefcase, label: 'Job title', value: currentUser.designation || '—' },
                  { icon: ShieldCheck, label: 'Role', value: ROLE_LABEL[currentUser.role] || currentUser.role },
                  { icon: Mail, label: 'Work email', value: currentUser.email },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-center gap-3 px-3.5 py-2.5 bg-canvas/40">
                    <Icon className="w-4 h-4 text-ink-3 shrink-0" />
                    <dt className="w-24 shrink-0 text-ink-3">{label}</dt>
                    <dd className="min-w-0 flex-1 font-medium text-ink truncate">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-ink-3">To change these, ask HR or your department head.</p>
            </section>
          </div>

          <div className="shrink-0 flex items-center gap-2 px-5 py-4 border-t border-line bg-[#FAFBFD] pb-safe">
            <span className="text-xs text-ink-3 mr-auto">{dirty ? 'Unsaved changes' : ''}</span>
            <button type="button" onClick={onClose} className="h-10 px-4 rounded-xl text-sm font-medium text-ink-2 hover:bg-white transition">
              Cancel
            </button>
            <button type="submit" disabled={!dirty || saving || !!phoneErr || !!nameErr} className="btn-primary h-10 px-5 text-sm disabled:opacity-50">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
