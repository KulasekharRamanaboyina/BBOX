'use client';

import { navigateDropdown } from '@/components/ui/dropdownKeys';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  SlidersHorizontal,
  KeyRound,
  Archive,
  HardDrive,
  ShieldCheck,
  Check,
  X,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Lock,
  Globe2,
  MapPin,
  Users,
  Hash,
  CalendarDays,
  PanelLeftClose,
  PanelLeft,
  LayoutGrid,
  List as ListIcon,
  RotateCcw,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  AudioLines,
  Scale,
  Fingerprint,
  MessageSquareX,
  UserX,
  Link2,
  EyeOff,
  ChevronRight,
  LogOut,
  Plus,
  FlaskConical,
  Search,
  UserCircle2,
} from 'lucide-react';
import { OrgRole, Profile, RetentionPolicy } from '@/types';
import { bboxStore } from '@/lib/store';
import { BBOX_GOVERNANCE } from '@/lib/permissions';
import { Avatar } from '@/components/ui/Avatar';
import { GroupAvatar } from '@/components/ui/GroupAvatar';
import { useSelfStatusLabel } from '@/components/Presence/StatusDialog';
import { signOut } from '@/components/Header';
import { formatBytes, MAX_DOC_BYTES, MAX_IMAGE_BYTES, MAX_FILES_PER_MESSAGE, ALLOWED_TYPES_LABEL } from '@/lib/storage/file-rules';

interface OrgSettingsProps {
  currentUser: Profile;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onEditProfile?: () => void;
  onOpenStatus?: () => void;
  onOpenGroup?: (groupId: string, tab: 'about' | 'members') => void;
  onCreateGroup?: () => void;
}

const DEMO = process.env.NEXT_PUBLIC_BYPASS_AUTH === 'true';

type SectionId = 'account' | 'organisation' | 'groups' | 'preferences' | 'roles' | 'retention' | 'storage' | 'security';

const SECTIONS: { id: SectionId; label: string; hint: string; Icon: React.ElementType }[] = [
  { id: 'account', label: 'Your account', hint: 'Profile, status, sign out', Icon: UserCircle2 },
  { id: 'organisation', label: 'Organisation', hint: 'Name, address and size', Icon: Building2 },
  { id: 'groups', label: 'Groups', hint: 'Members and admins', Icon: Hash },
  { id: 'preferences', label: 'Your preferences', hint: 'How 5M BBOX looks for you', Icon: SlidersHorizontal },
  { id: 'roles', label: 'Roles & permissions', hint: 'Who can do what', Icon: KeyRound },
  { id: 'retention', label: 'Data retention', hint: 'How long records are kept', Icon: Archive },
  { id: 'storage', label: 'Storage', hint: 'Files and upload limits', Icon: HardDrive },
  { id: 'security', label: 'Security', hint: 'Protections that are on', Icon: ShieldCheck },
];

const DARK_BG = 'radial-gradient(120% 160% at 100% 0%, rgba(212,160,74,0.28) 0%, transparent 55%), linear-gradient(135deg, #0A2140 0%, #071A33 100%)';

export function OrgSettings({
  currentUser,
  sidebarCollapsed,
  onToggleSidebar,
  onEditProfile,
  onOpenStatus,
  onOpenGroup,
  onCreateGroup,
}: OrgSettingsProps) {
  const [section, setSectionState] = useState<SectionId>('account');
  const [find, setFind] = useState('');

  // Remember the open section in the address bar, so a reload or a shared link lands in the same place.
  useEffect(() => {
    const m = /^#settings-([a-z]+)$/.exec(window.location.hash);
    if (m && SECTIONS.some((s) => s.id === m[1])) setSectionState(m[1] as SectionId);
  }, []);
  const setSection = (id: SectionId) => {
    setSectionState(id);
    setFind('');
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#settings-${id}`);
    } catch {}
  };
  const fq = find.trim().toLowerCase();
  const results = fq ? SEARCH_INDEX.filter((r) => `${r.label} ${r.words}`.toLowerCase().includes(fq)) : [];
  const [toast, setToast] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const searchBox = (
    <div className="relative" data-dropdown
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFind('');
      }}
      onKeyDown={event => {
        navigateDropdown(event);
        if (event.key === 'Escape') {
          event.stopPropagation();
          event.currentTarget.querySelector('input')?.focus();
          setFind('');
        }
      }}
    >
      <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        value={find}
        onChange={(e) => setFind(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) setSection(results[0].section);
        }}
        placeholder="Find a setting…"
        aria-label="Find a setting"
        className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-line text-sm text-ink placeholder:text-ink-3 shadow-card focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 transition"
      />
      {fq && (
        <div className="dropdown-panel absolute z-[10] left-0 right-0 top-full mt-1.5 max-h-[min(20rem,45dvh)] motion-safe:animate-fade-in" role="listbox" aria-label="Matching settings">
          {results.length === 0 ? (
            <p className="px-3 py-2.5 text-[12.5px] text-ink-3">No setting matches “{find.trim()}”.</p>
          ) : (
            results.map((r) => {
              const sec = SECTIONS.find((s) => s.id === r.section)!;
              return (
                <button
                  key={r.label}
                  role="option"
                  aria-selected={false}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => setSection(r.section)}
                  className="dropdown-item"
                >
                  <sec.Icon className="w-4 h-4 text-ink-3 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-ink truncate">{r.label}</span>
                    {r.label !== sec.label && <span className="block text-[11.5px] text-ink-3">in {sec.label}</span>}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );

  const notify = (text: string) => setToast({ tone: 'ok', text });
  const fail = (text: string) => setToast({ tone: 'danger', text });
  const isCeo = currentUser.role === 'CEO';
  const active = SECTIONS.find((s) => s.id === section)!;

  return (
    <div className="relative flex-1 min-w-0 h-full overflow-hidden flex flex-col bg-canvas">
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-12">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-gold-text">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Workspace
          </div>
          <h1 className="mt-1 text-2xl sm:text-[28px] font-extrabold tracking-tight text-ink">Settings</h1>
          <p className="text-sm text-ink-3 mt-0.5">
            {isCeo ? 'Run your workspace: organisation details, access rules and record keeping.' : 'Your preferences, plus how your workspace is set up.'}
          </p>

          <div className="lg:hidden mt-5">{searchBox}</div>

          {/* Mobile section picker */}
          <div className="lg:hidden mt-3 -mx-4 sm:-mx-6 px-4 sm:px-6 flex gap-1.5 overflow-x-auto scrollbar-none">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                onClick={() => setSection(s.id)}
                aria-pressed={section === s.id}
                className={`shrink-0 h-9 px-3 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition ${
                  section === s.id ? 'bg-midnight-800 text-white' : 'bg-white ring-1 ring-line text-ink-2'
                }`}
              >
                <s.Icon className="w-3.5 h-3.5" />
                {s.label}
              </button>
            ))}
          </div>

          <div className="mt-5 lg:mt-7 grid grid-cols-1 lg:grid-cols-[250px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
            {/* Desktop nav */}
            <nav aria-label="Settings sections" className="hidden lg:block sticky top-4">
              {searchBox}
              <ul className="mt-3 rounded-2xl bg-white ring-1 ring-line shadow-card p-1.5">
                {SECTIONS.map((s) => {
                  const on = section === s.id;
                  return (
                    <li key={s.id}>
                      <button
                        onClick={() => setSection(s.id)}
                        aria-current={on ? 'page' : undefined}
                        className={`relative w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl transition ${on ? 'bg-gold-50' : 'hover:bg-canvas'}`}
                      >
                        {on && <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-gold" />}
                        <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${on ? 'bg-midnight-800 text-gold' : 'bg-canvas text-ink-3'}`}>
                          <s.Icon className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className={`block text-[13.5px] font-semibold ${on ? 'text-ink' : 'text-ink-2'}`}>{s.label}</span>
                          <span className="block text-[11.5px] text-ink-3 truncate">{s.hint}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 px-2 text-[11.5px] text-ink-3 leading-relaxed">
                Signed in as <span className="font-semibold text-ink-2">{currentUser.full_name}</span> ({currentUser.role === 'HOD' ? 'Head of department' : currentUser.role === 'MEMBER' ? 'Member' : currentUser.role}).
              </p>
            </nav>

            {/* Section */}
            <div key={section} className="min-w-0 animate-fade-in">
              <div className="mb-4">
                <h2 className="text-lg font-extrabold tracking-tight text-ink flex items-center gap-2">
                  <active.Icon className="w-5 h-5 text-gold-text" />
                  {active.label}
                </h2>
              </div>
              {section === 'account' && (
                <AccountSection currentUser={currentUser} onEditProfile={onEditProfile} onOpenStatus={onOpenStatus} goTo={setSection} />
              )}
              {section === 'organisation' && <OrganisationSection isCeo={isCeo} onSaved={notify} onError={fail} />}
              {section === 'groups' && <GroupsSection currentUser={currentUser} onOpenGroup={onOpenGroup} onCreateGroup={onCreateGroup} />}
              {section === 'preferences' && (
                <PreferencesSection sidebarCollapsed={sidebarCollapsed} onToggleSidebar={onToggleSidebar} onSaved={notify} />
              )}
              {section === 'roles' && <RolesSection role={currentUser.role} />}
              {section === 'retention' && <RetentionSection isCeo={isCeo} onSaved={notify} onError={fail} />}
              {section === 'storage' && <StorageSection />}
              {section === 'security' && <SecuritySection />}
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="pointer-events-none absolute bottom-5 inset-x-0 z-[40] flex justify-center px-4">
          <div
            role="status"
            className={`pointer-events-auto max-w-md px-4 py-3 rounded-xl shadow-pop text-[13px] flex items-start gap-2 animate-slide-up ${
              toast.tone === 'ok' ? 'bg-midnight-800 text-white' : 'bg-white text-danger ring-1 ring-danger/20'
            }`}
          >
            {toast.tone === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-gold" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
            <span>{toast.text}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Shared bits ───────────────────────── */

function Card({ title, hint, action, children, className = '' }: { title?: string; hint?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-white ring-1 ring-line shadow-card ${className}`}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div>
            {title && <h3 className="text-[14.5px] font-bold text-ink">{title}</h3>}
            {hint && <p className="text-[12.5px] text-ink-3 mt-0.5">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function ReadOnlyNote({ who }: { who: string }) {
  return (
    <p className="mt-3 flex items-center gap-1.5 text-[12px] text-ink-3">
      <Lock className="w-3.5 h-3.5" />
      Only {who} can change these.
    </p>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; Icon?: React.ElementType }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex p-0.5 rounded-xl bg-canvas ring-1 ring-line">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`h-8 px-3 rounded-lg text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition ${
            value === o.value ? 'bg-white text-ink shadow-card ring-1 ring-line' : 'text-ink-3 hover:text-ink'
          }`}
        >
          {o.Icon && <o.Icon className="w-3.5 h-3.5" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative w-10 h-6 rounded-full transition shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${on ? 'bg-midnight-800' : 'bg-line-strong'}`}
    >
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-card transition-all ${on ? 'left-[18px]' : 'left-0.5'}`}>
        {on && <Check className="w-3 h-3 m-1 text-midnight-800" />}
      </span>
    </button>
  );
}

/* ───────────────────────── Organisation ───────────────────────── */

function OrganisationSection({ isCeo, onSaved, onError }: { isCeo: boolean; onSaved: (t: string) => void; onError: (t: string) => void }) {
  const [org, setOrg] = useState(() => bboxStore.getOrganisation());
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(org.name);
  const [hq, setHq] = useState(org.hq_location);

  const people = bboxStore.getAllProfiles();
  const groups = bboxStore.getGroupsForCurrentUser();
  const roleCount = (r: OrgRole) => people.filter((p) => p.role === r).length;
  const cities = new Set(people.map((p) => p.city).filter(Boolean));
  const dirty = name.trim() !== org.name || hq.trim() !== org.hq_location;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const next = bboxStore.updateOrganisation({ name, hq_location: hq });
      setOrg(next);
      setName(next.name);
      setHq(next.hq_location);
      setEditing(false);
      onSaved('Organisation details saved. The change is in the activity log.');
    } catch (err: any) {
      onError(err?.message || 'Could not save.');
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl overflow-hidden ring-1 ring-line shadow-card bg-white">
        <div className="relative h-28 sm:h-32" style={{ background: DARK_BG }}>
          <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '18px 18px' }} />
        </div>
        <div className="relative px-5 sm:px-6 pb-5 -mt-10 sm:-mt-12">
          <div className="flex items-end justify-between gap-3 flex-wrap">
            <span className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white ring-4 ring-white shadow-lift flex items-center justify-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/5m-collective-logo.png" alt={`${org.name} logo`} className="w-full h-full object-contain p-2" />
            </span>
            {isCeo && !editing && (
              <button onClick={() => setEditing(true)} className="btn-secondary h-9 px-3.5 rounded-xl text-sm inline-flex items-center gap-1.5">
                <Pencil className="w-3.5 h-3.5" />
                Edit details
              </button>
            )}
          </div>

          {editing ? (
            <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-[12.5px] font-semibold text-ink-2 mb-1">Organisation name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  autoFocus
                  className="w-full h-11 rounded-xl bg-white border border-line px-3 text-sm text-ink focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
                />
              </label>
              <label className="block">
                <span className="block text-[12.5px] font-semibold text-ink-2 mb-1">Headquarters</span>
                <input
                  value={hq}
                  onChange={(e) => setHq(e.target.value)}
                  maxLength={140}
                  className="w-full h-11 rounded-xl bg-white border border-line px-3 text-sm text-ink focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
                />
              </label>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setName(org.name);
                    setHq(org.hq_location);
                  }}
                  className="btn-secondary h-10 px-4 rounded-xl text-sm"
                >
                  Cancel
                </button>
                <button type="submit" disabled={!dirty || name.trim().length < 2} className="btn-primary h-10 px-4 rounded-xl text-sm disabled:opacity-40 disabled:cursor-not-allowed">
                  Save changes
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-3">
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-ink">{org.name}</h3>
              <div className="mt-2 flex flex-col sm:flex-row sm:flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-ink-2">
                <span className="inline-flex items-center gap-1.5">
                  <Globe2 className="w-4 h-4 text-ink-3" />
                  {org.domain}
                </span>
                <span className="inline-flex items-start gap-1.5">
                  <MapPin className="w-4 h-4 text-ink-3 shrink-0 mt-0.5" />
                  {org.hq_location || 'No address yet'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-ink-3" />
                  On 5M BBOX since {new Date(org.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </span>
              </div>
              {lastChange('ORG_UPDATED') && (
                <p className="mt-2 text-[11.5px] text-ink-3">Last changed by {lastChange('ORG_UPDATED')}</p>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'People', value: people.length, Icon: Users },
          { label: 'Groups you see', value: groups.length, Icon: Hash },
          { label: 'Cities', value: cities.size, Icon: MapPin },
          { label: 'Heads of dept', value: roleCount('HOD'), Icon: KeyRound },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl bg-white ring-1 ring-line shadow-card p-4">
            <div className="flex items-center justify-between text-[12px] font-semibold text-ink-3">
              {s.label}
              <s.Icon className="w-4 h-4" />
            </div>
            <div className="mt-2 text-2xl font-extrabold tabular tracking-tight text-ink">{s.value}</div>
          </div>
        ))}
      </div>

      <Card title="Team by role" hint="Everyone with access to this workspace">
        <div className="px-5 pb-5">
          <div className="flex h-2.5 rounded-full overflow-hidden bg-canvas">
            {(['CEO', 'HOD', 'HR', 'MEMBER'] as OrgRole[]).map((r, i) => (
              <span
                key={r}
                style={{ width: `${(roleCount(r) / Math.max(1, people.length)) * 100}%`, background: ['#0A2140', '#D4A04A', '#5B7FB8', '#C9CFD8'][i] }}
              />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12.5px]">
            {(['CEO', 'HOD', 'HR', 'MEMBER'] as OrgRole[]).map((r, i) => (
              <span key={r} className="flex items-center gap-2 text-ink-2">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: ['#0A2140', '#D4A04A', '#5B7FB8', '#C9CFD8'][i] }} />
                {ROLE_NAMES[r]}
                <span className="ml-auto sm:ml-0 font-semibold tabular text-ink">{roleCount(r)}</span>
              </span>
            ))}
          </div>
        </div>
      </Card>
      {!isCeo && <ReadOnlyNote who="the CEO" />}
    </div>
  );
}

/* ───────────────────────── Preferences ───────────────────────── */

const PREF_KEYS = ['bbox-ui:sidebar', 'bbox-ui:team-view', 'bbox-ui:team-group', 'bbox-ui:files-view', 'bbox-ui:tasks-view', 'bbox-ui:groups-folded'];

function usePref(key: string, fallback: string) {
  const [v, setV] = useState(fallback);
  useEffect(() => {
    try {
      setV(localStorage.getItem(key) || fallback);
    } catch {}
  }, [key, fallback]);
  const set = (next: string) => {
    setV(next);
    try {
      localStorage.setItem(key, next);
    } catch {}
  };
  return [v, set] as const;
}

function PreferencesSection({ sidebarCollapsed, onToggleSidebar, onSaved }: { sidebarCollapsed?: boolean; onToggleSidebar?: () => void; onSaved: (t: string) => void }) {
  const [teamView, setTeamView] = usePref('bbox-ui:team-view', 'cards');
  const [teamGroup, setTeamGroup] = usePref('bbox-ui:team-group', 'role');
  const [filesView, setFilesView] = usePref('bbox-ui:files-view', 'grid');
  const [tasksView, setTasksView] = usePref('bbox-ui:tasks-view', 'list');

  const reset = () => {
    try {
      PREF_KEYS.filter((k) => k !== 'bbox-ui:sidebar').forEach((k) => localStorage.removeItem(k));
    } catch {}
    setTeamView('cards');
    setTeamGroup('role');
    setFilesView('grid');
    setTasksView('list');
    if (!sidebarCollapsed && onToggleSidebar) onToggleSidebar();
    onSaved('Layout preferences reset to the defaults.');
  };

  const rows: { title: string; hint: string; control: React.ReactNode; hideOnMobile?: boolean }[] = [
    {
      title: 'Sidebar',
      hint: 'Compact shows icons only. Hover to peek.',
      hideOnMobile: true,
      control: (
        <Segmented
          label="Sidebar"
          value={sidebarCollapsed ? 'compact' : 'full'}
          onChange={(v) => {
            if ((v === 'compact') !== !!sidebarCollapsed) onToggleSidebar?.();
          }}
          options={[
            { value: 'full', label: 'Full', Icon: PanelLeft },
            { value: 'compact', label: 'Compact', Icon: PanelLeftClose },
          ]}
        />
      ),
    },
    {
      title: 'Team directory',
      hint: 'How people are shown when you open the directory',
      control: (
        <Segmented
          label="Team directory view"
          value={teamView}
          onChange={setTeamView}
          options={[
            { value: 'cards', label: 'Cards', Icon: LayoutGrid },
            { value: 'list', label: 'List', Icon: ListIcon },
          ]}
        />
      ),
    },
    {
      title: 'Group people by',
      hint: 'Sections in the team directory',
      control: (
        <Segmented
          label="Group people by"
          value={teamGroup}
          onChange={setTeamGroup}
          options={[
            { value: 'role', label: 'Role' },
            { value: 'city', label: 'City' },
          ]}
        />
      ),
    },
    {
      title: 'Files',
      hint: 'Default layout of the file library',
      control: (
        <Segmented
          label="Files view"
          value={filesView}
          onChange={setFilesView}
          options={[
            { value: 'grid', label: 'Grid', Icon: LayoutGrid },
            { value: 'list', label: 'List', Icon: ListIcon },
          ]}
        />
      ),
    },
    {
      title: 'My tasks',
      hint: 'List, or a board with To do, In progress and Done',
      control: (
        <Segmented
          label="My tasks view"
          value={tasksView}
          onChange={setTasksView}
          options={[
            { value: 'list', label: 'List', Icon: ListIcon },
            { value: 'board', label: 'Board', Icon: LayoutGrid },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Card title="Layout" hint="Saved on this device. Changes apply straight away.">
        <ul className="divide-y divide-line border-t border-line">
          {rows.map((r) => (
            <li key={r.title} className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 ${r.hideOnMobile ? 'hidden lg:flex' : ''}`}>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold text-ink">{r.title}</div>
                <div className="text-[12.5px] text-ink-3">{r.hint}</div>
              </div>
              {r.control}
            </li>
          ))}
        </ul>
      </Card>
      <div className="hidden md:block">
        <ShortcutsCard />
      </div>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-white ring-1 ring-line px-5 py-3.5">
        <div className="text-[13px] text-ink-2">Put your layout back the way it was when you first opened 5M BBOX.</div>
        <button onClick={reset} className="btn-secondary h-9 px-3.5 rounded-xl text-sm inline-flex items-center gap-1.5 shrink-0">
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────── Roles & permissions ───────────────────────── */

const ROLE_NAMES: Record<OrgRole, string> = { CEO: 'CEO', HOD: 'Head of dept', HR: 'HR', MEMBER: 'Member' };
const ROLES: OrgRole[] = ['CEO', 'HOD', 'HR', 'MEMBER'];

function RolesSection({ role }: { role: OrgRole }) {
  // Read straight from the same rules the app enforces, so this table can't drift.
  const caps = useMemo(
    () =>
      [
        { group: 'Groups', label: 'Create groups', check: (r: OrgRole) => BBOX_GOVERNANCE.canCreateGroup(r).allowed },
        { group: 'Groups', label: 'Add or remove group members', note: 'Heads of dept: groups they admin', check: (r: OrgRole) => BBOX_GOVERNANCE.canManageGroupMembership(r, true).allowed },
        { group: 'Groups', label: 'Read open groups they’re not in', check: (r: OrgRole) => BBOX_GOVERNANCE.canAccessGroupContent(r, false, false).allowed },
        { group: 'Groups', label: 'Read private groups they’re not in', check: (r: OrgRole) => BBOX_GOVERNANCE.canAccessGroupContent(r, false, true).allowed },
        { group: 'Messages', label: 'Delete messages', note: 'A reason is required and recorded', check: (r: OrgRole) => BBOX_GOVERNANCE.canDeleteMessage(r).allowed },
        { group: 'People', label: 'Invite people', check: (r: OrgRole) => r === 'CEO' || r === 'HOD' },
        { group: 'People', label: 'Start offboarding', check: (r: OrgRole) => BBOX_GOVERNANCE.canInitiateEmployeeRemoval(r).allowed },
        { group: 'People', label: 'Approve offboarding', check: (r: OrgRole) => BBOX_GOVERNANCE.canApproveEmployeeRemoval(r).allowed },
        { group: 'Oversight', label: 'See the activity log', check: (r: OrgRole) => BBOX_GOVERNANCE.canViewAuditLogs(r).allowed },
        { group: 'Oversight', label: 'Change retention & organisation details', check: (r: OrgRole) => r === 'CEO' },
      ] as { group: string; label: string; note?: string; check: (r: OrgRole) => boolean }[],
    []
  );
  const mine = caps.filter((c) => c.check(role)).length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-5 text-white ring-1 ring-white/10 shadow-card flex items-center gap-4" style={{ background: DARK_BG }}>
        <span className="w-12 h-12 rounded-2xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center text-gold shrink-0">
          <Fingerprint className="w-6 h-6" />
        </span>
        <div className="min-w-0">
          <div className="text-[12px] text-white/60">Your role</div>
          <div className="text-lg font-extrabold tracking-tight">{ROLE_NAMES[role]}</div>
          <div className="text-[12.5px] text-white/60">
            You can do {mine} of the {caps.length} things below.
          </div>
        </div>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-[11px] font-bold uppercase tracking-wider text-ink-3 bg-[#F7F8FA] border-b border-line">
                <th className="text-left font-bold pl-4 sm:pl-5 pr-2 py-3 rounded-tl-2xl">Permission</th>
                {ROLES.map((r) => (
                  <th key={r} className={`px-0.5 sm:px-2 py-3 w-11 sm:w-[88px] text-center font-bold text-[10px] sm:text-[11px] ${r === role ? 'text-gold-text bg-gold-50' : ''}`}>
                    <span className="sm:hidden">{r === 'MEMBER' ? 'Team' : r}</span>
                    <span className="hidden sm:inline">{r === 'HOD' ? 'HOD' : ROLE_NAMES[r]}</span>
                    {r === role && <span className="block text-[9.5px] tracking-normal normal-case font-semibold">You</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {caps.map((c, i) => (
                <React.Fragment key={c.label}>
                  {(i === 0 || caps[i - 1].group !== c.group) && (
                    <tr>
                      <td colSpan={5} className="pl-4 sm:pl-5 pt-4 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-3">
                        {c.group}
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-line/70">
                    <td className="pl-4 sm:pl-5 pr-2 py-2.5">
                      <div className="text-ink">{c.label}</div>
                      {c.note && <div className="text-[11.5px] text-ink-3">{c.note}</div>}
                    </td>
                    {ROLES.map((r) => {
                      const ok = c.check(r);
                      return (
                        <td key={r} className={`text-center py-2.5 ${r === role ? 'bg-gold-50/60' : ''}`}>
                          {ok ? (
                            <span className="inline-flex w-6 h-6 rounded-full bg-ok-50 text-ok items-center justify-center" aria-label="Allowed">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span className="inline-flex w-6 h-6 rounded-full text-line-strong items-center justify-center" aria-label="Not allowed">
                              <X className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="text-[12px] text-ink-3 flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5" />
        These rules are built in and enforced by the database. Everyone can always read groups they’re a member of.
      </p>
    </div>
  );
}

/* ───────────────────────── Data retention ───────────────────────── */

const PERIODS = [
  { days: 365, label: '1 year' },
  { days: 1095, label: '3 years' },
  { days: 1825, label: '5 years' },
  { days: 2920, label: '8 years' },
  { days: 3650, label: '10 years' },
  { days: 36500, label: 'Permanently' },
];

function periodLabel(d: number) {
  return PERIODS.find((p) => p.days === d)?.label || (d >= 36500 ? 'Permanently' : d % 365 === 0 ? `${d / 365} years` : `${d} days`);
}

function RetentionSection({ isCeo, onSaved, onError }: { isCeo: boolean; onSaved: (t: string) => void; onError: (t: string) => void }) {
  const [policies, setPolicies] = useState<RetentionPolicy[]>(() => bboxStore.getRetentionPolicies());

  const update = (p: RetentionPolicy, changes: { retention_days?: number; auto_archive?: boolean }) => {
    try {
      bboxStore.updateRetentionPolicy(p.id, changes);
      setPolicies(bboxStore.getRetentionPolicies());
      const what = p.entity_type.replace(/_/g, ' ');
      onSaved(
        changes.retention_days !== undefined
          ? `${capitalise(what)} will now be kept ${periodLabel(changes.retention_days).toLowerCase() === 'permanently' ? 'permanently' : `for ${periodLabel(changes.retention_days)}`}.`
          : `Auto-archive ${changes.auto_archive ? 'turned on' : 'turned off'} for ${what}.`
      );
    } catch (err: any) {
      onError(err?.message || 'Could not save.');
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-ink-3 -mt-2">
        How long each kind of record is kept before it’s archived. Legal minimums are noted on each rule.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {policies.map((p) => {
          const permanent = p.retention_days >= 36500;
          const years = Math.min(10, p.retention_days / 365);
          return (
            <section key={p.id} className="rounded-2xl bg-white ring-1 ring-line shadow-card p-5 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-[14.5px] font-bold text-ink">{capitalise(p.entity_type.replace(/_/g, ' '))}</h3>
                  {p.legal_reference && (
                    <p className="mt-1 text-[12px] text-ink-3 flex items-start gap-1.5">
                      <Scale className="w-3.5 h-3.5 shrink-0 mt-px" />
                      {p.legal_reference}
                    </p>
                  )}
                </div>
                <span className={`shrink-0 text-[11.5px] font-bold px-2 py-1 rounded-lg ${permanent ? 'bg-midnight-800 text-gold' : 'bg-gold-50 text-gold-text'}`}>
                  {periodLabel(p.retention_days)}
                </span>
              </div>

              <div className="mt-4 flex items-center gap-2" aria-hidden>
                <div className="flex-1 h-1.5 rounded-full bg-canvas overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: permanent ? '100%' : `${(years / 10) * 100}%`, background: permanent ? '#0A2140' : '#D4A04A' }} />
                </div>
                <span className="text-[11px] text-ink-3 tabular w-14 text-right">{permanent ? '∞' : `${Math.round(p.retention_days / 365)} yr`}</span>
              </div>

              <div className="mt-auto pt-4"><div className="mt-4 pt-4 border-t border-line flex items-center gap-3 flex-wrap">
                <label className="flex items-center gap-2 text-[12.5px] text-ink-2">
                  Keep for
                  <select
                    value={PERIODS.some((x) => x.days === p.retention_days) ? p.retention_days : ''}
                    disabled={!isCeo}
                    onChange={(e) => update(p, { retention_days: Number(e.target.value) })}
                    aria-label={`Keep ${p.entity_type.replace(/_/g, ' ')} for`}
                    className="h-8 rounded-lg bg-white ring-1 ring-line px-2 font-semibold text-ink focus:outline-none focus:ring-gold disabled:bg-canvas disabled:text-ink-3 disabled:cursor-not-allowed"
                  >
                    {!PERIODS.some((x) => x.days === p.retention_days) && <option value="">{periodLabel(p.retention_days)}</option>}
                    {PERIODS.map((x) => (
                      <option key={x.days} value={x.days}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="ml-auto flex items-center gap-2 text-[12.5px] text-ink-2">
                  Auto-archive
                  <Switch on={p.auto_archive} disabled={!isCeo} onChange={(v) => update(p, { auto_archive: v })} label={`Auto-archive ${p.entity_type.replace(/_/g, ' ')}`} />
                </span>
              </div>
              {lastChange('RETENTION_POLICY_UPDATED', p.id) && (
                <p className="mt-2.5 text-[11.5px] text-ink-3">Last changed by {lastChange('RETENTION_POLICY_UPDATED', p.id)}</p>
              )}
              </div>
            </section>
          );
        })}
      </div>
      {isCeo ? (
        <p className="text-[12px] text-ink-3 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" />
          Every change is saved straight away and recorded in the activity log.
        </p>
      ) : (
        <ReadOnlyNote who="the CEO" />
      )}
    </div>
  );
}

function capitalise(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ───────────────────────── Storage ───────────────────────── */

function StorageSection() {
  const files = bboxStore.getAllAttachments();
  const kinds = [
    { id: 'docs', label: 'Documents', Icon: FileText, color: '#1E4E8C', match: (m: string, n: string) => /pdf|word|text\/plain/.test(m) || /\.(pdf|docx?|txt)$/i.test(n) },
    { id: 'sheets', label: 'Spreadsheets', Icon: FileSpreadsheet, color: '#1F7A4D', match: (m: string, n: string) => /spreadsheet|csv/.test(m) || /\.(xlsx?|csv)$/i.test(n) },
    { id: 'images', label: 'Images', Icon: ImageIcon, color: '#7A2E6B', match: (m: string) => m.startsWith('image/') },
    { id: 'voice', label: 'Voice notes', Icon: AudioLines, color: '#D4A04A', match: (m: string) => m.startsWith('audio/') },
  ];
  const rows = kinds.map((k) => {
    const list = files.filter((f) => k.match(f.mime_type || '', f.file_name));
    return { ...k, count: list.length, bytes: list.reduce((n, f) => n + (f.file_size || 0), 0) };
  });
  const total = files.reduce((n, f) => n + (f.file_size || 0), 0);
  const other = total - rows.reduce((n, r) => n + r.bytes, 0);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl p-5 sm:p-6 text-white ring-1 ring-white/10 shadow-card" style={{ background: DARK_BG }}>
        <div className="text-[12px] text-white/60">Files in groups you can see</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-3xl font-extrabold tabular tracking-tight">{formatBytes(total)}</span>
          <span className="text-[13px] text-white/60">
            across {files.length} {files.length === 1 ? 'file' : 'files'}
          </span>
        </div>
        <div className="mt-4 flex h-3 rounded-full overflow-hidden bg-white/10">
          {rows.map((r) => (r.bytes ? <span key={r.id} title={`${r.label}: ${formatBytes(r.bytes)}`} style={{ width: `${(r.bytes / Math.max(1, total)) * 100}%`, background: r.color }} /> : null))}
          {other > 0 && <span style={{ width: `${(other / total) * 100}%` }} className="bg-white/40" />}
        </div>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {rows.map((r) => (
            <div key={r.id} className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/10" style={{ color: r.color === '#1E4E8C' ? '#9DB8E5' : r.color === '#1F7A4D' ? '#86D3A9' : r.color === '#7A2E6B' ? '#E3A6D6' : '#F2C97A' }}>
                <r.Icon className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[12.5px] font-semibold">{r.label}</span>
                <span className="block text-[11.5px] text-white/55 tabular">
                  {r.count} · {formatBytes(r.bytes)}
                </span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <Card title="Upload limits" hint="Applied to every upload in chat and in the file library">
        <dl className="grid sm:grid-cols-3 border-t border-line divide-y sm:divide-y-0 sm:divide-x divide-line">
          {[
            { label: 'Images', value: formatBytes(MAX_IMAGE_BYTES), hint: 'per file' },
            { label: 'Documents', value: formatBytes(MAX_DOC_BYTES), hint: 'per file' },
            { label: 'Attachments', value: String(MAX_FILES_PER_MESSAGE), hint: 'per message' },
          ].map((l) => (
            <div key={l.label} className="px-5 py-4">
              <dt className="text-[12px] text-ink-3">{l.label}</dt>
              <dd className="mt-1 text-xl font-extrabold tabular text-ink">
                {l.value} <span className="text-[12px] font-medium text-ink-3">{l.hint}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="px-5 py-3 border-t border-line text-[12.5px] text-ink-3">Allowed types: {ALLOWED_TYPES_LABEL}.</p>
      </Card>

      <Card title="Where files live" hint="Separate private storage areas, each with its own access rules">
        <ul className="border-t border-line divide-y divide-line">
          {[
            { name: 'Documents', hint: 'PDFs, spreadsheets and Word files' },
            { name: 'Chat attachments', hint: 'Images and files posted in topics' },
            { name: 'Voice notes', hint: 'Recorded audio messages' },
          ].map((b) => (
            <li key={b.name} className="px-5 py-3 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-canvas text-ink-3 flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold text-ink">{b.name}</span>
                <span className="block text-[12px] text-ink-3">{b.hint}</span>
              </span>
              <span className="text-[11.5px] font-semibold text-ok bg-ok-50 rounded-md px-2 py-0.5">Private</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/* ───────────────────────── Security ───────────────────────── */

function SecuritySection() {
  const items = [
    {
      Icon: ShieldCheck,
      title: 'Row-level security on every table',
      body: 'All 29 database tables check who you are before returning a single row, so people only see what their role and groups allow.',
    },
    {
      Icon: EyeOff,
      title: 'HR can’t read groups they’re not in',
      body: 'HR only sees conversations and files in groups they’ve been added to.',
    },
    {
      Icon: MessageSquareX,
      title: 'Deleted messages leave a record',
      body: 'Only the CEO and heads of department can delete, a reason is required, and the database keeps the record.',
    },
    {
      Icon: UserX,
      title: 'Offboarding needs the CEO',
      body: 'A database rule blocks anyone else from finalising someone’s removal.',
    },
    {
      Icon: Archive,
      title: 'Activity log can’t be changed',
      body: 'Entries can be added but never edited or deleted by anyone using 5M BBOX.',
    },
    {
      Icon: Link2,
      title: 'Expiring file links',
      body: 'Files are never public. Download links are signed and stop working after 30 minutes.',
    },
  ];
  return (
    <div className="space-y-4">
      <section className="rounded-2xl p-5 sm:p-6 text-white ring-1 ring-white/10 shadow-card flex items-center gap-4" style={{ background: DARK_BG }}>
        <span className="relative w-14 h-14 rounded-2xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center text-gold shrink-0">
          <ShieldCheck className="w-7 h-7" />
          <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#30A46C] ring-2 ring-[#0A2140] flex items-center justify-center">
            <Check className="w-3 h-3 text-white" />
          </span>
        </span>
        <div>
          <div className="text-lg font-extrabold tracking-tight">{items.length} protections on</div>
          <div className="text-[13px] text-white/60">Built into the database, not just the app. Nothing to configure.</div>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((it) => (
          <div key={it.title} className="rounded-2xl bg-white ring-1 ring-line shadow-card p-4 flex gap-3">
            <span className="w-9 h-9 rounded-xl bg-ok-50 text-ok flex items-center justify-center shrink-0">
              <it.Icon className="w-[18px] h-[18px]" />
            </span>
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold text-ink flex items-center gap-1.5">
                {it.title}
              </div>
              <p className="mt-0.5 text-[12.5px] text-ink-3 leading-relaxed">{it.body}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="text-[12px] text-ink-3 flex items-center gap-1.5">
        <ChevronRight className="w-3.5 h-3.5" />
        Want to see who did what? Open the activity log from the sidebar.
      </p>
    </div>
  );
}

/* ───────────────────────── Account ───────────────────────── */

function AccountSection({
  currentUser,
  onEditProfile,
  onOpenStatus,
  goTo,
}: {
  currentUser: Profile;
  onEditProfile?: () => void;
  onOpenStatus?: () => void;
  goTo: (s: SectionId) => void;
}) {
  const status = useSelfStatusLabel();
  const groups = bboxStore.getGroupNamesForUser(currentUser.id).map((n) => n.replace(/^#/, ''));
  const [signingOut, setSigningOut] = useState(false);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl overflow-hidden ring-1 ring-line shadow-card bg-white">
        <div className="relative h-24" style={{ background: DARK_BG }}>
          <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '18px 18px' }} />
        </div>
        <div className="relative px-5 sm:px-6 pb-5 -mt-10">
          <div className="flex items-end justify-between gap-3 flex-wrap">
            <span className="rounded-full ring-4 ring-white bg-white shadow-lift">
              <Avatar name={currentUser.full_name} src={currentUser.avatar_url} size="xl" presenceId={currentUser.id} dotRing="ring-white" />
            </span>
            {onEditProfile && (
              <button onClick={onEditProfile} className="btn-secondary h-9 px-3.5 rounded-xl text-sm inline-flex items-center gap-1.5">
                <Pencil className="w-3.5 h-3.5" />
                Edit profile
              </button>
            )}
          </div>
          <h3 className="mt-3 text-xl font-extrabold tracking-tight text-ink">{currentUser.full_name}</h3>
          <p className="text-[13.5px] text-ink-2">{currentUser.designation}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="text-[11.5px] font-bold px-2 py-1 rounded-lg bg-midnight-800 text-gold">{ROLE_NAMES[currentUser.role]}</span>
            {status && (
              <button
                onClick={onOpenStatus}
                className="text-[12px] font-semibold px-2 py-1 rounded-lg bg-white ring-1 ring-line text-ink-2 inline-flex items-center gap-1.5 hover:ring-gold/50 transition"
              >
                <span className={`w-2 h-2 rounded-full ${status.dot}`} />
                {status.label}
                {status.detail && <span className="font-normal text-ink-3">· {status.detail}</span>}
                <span className="text-gold-text">Change</span>
              </button>
            )}
          </div>
        </div>
        <dl className="border-t border-line grid sm:grid-cols-2 divide-y sm:divide-y-0 divide-line text-[13px]">
          <div className="px-5 sm:px-6 py-3 sm:border-r border-line">
            <dt className="text-[12px] text-ink-3">Email</dt>
            <dd className="text-ink truncate">{currentUser.email}</dd>
          </div>
          <div className="px-5 sm:px-6 py-3">
            <dt className="text-[12px] text-ink-3">Phone</dt>
            <dd className="text-ink tabular">{currentUser.phone || 'Not added'}</dd>
          </div>
        </dl>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Your groups', value: String(groups.length), hint: groups.slice(0, 2).join(', ') + (groups.length > 2 ? ` +${groups.length - 2}` : ''), go: 'groups' as SectionId, Icon: Hash },
          { label: 'Your access', value: ROLE_NAMES[currentUser.role], hint: 'See what your role can do', go: 'roles' as SectionId, Icon: KeyRound },
          { label: 'Layout', value: 'Preferences', hint: 'Sidebar, default views', go: 'preferences' as SectionId, Icon: SlidersHorizontal },
        ].map((c) => (
          <button
            key={c.label}
            onClick={() => goTo(c.go)}
            className="group text-left rounded-2xl bg-white ring-1 ring-line shadow-card p-4 hover:ring-gold/50 hover:shadow-lift transition"
          >
            <div className="flex items-center justify-between text-[12px] font-semibold text-ink-3">
              {c.label}
              <c.Icon className="w-4 h-4" />
            </div>
            <div className="mt-1.5 text-[17px] font-extrabold tracking-tight text-ink">{c.value}</div>
            <div className="mt-0.5 text-[12px] text-ink-3 truncate flex items-center gap-1">
              <span className="truncate">{c.hint || '—'}</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-0 group-hover:opacity-100 transition" />
            </div>
          </button>
        ))}
      </div>

      <section className="rounded-2xl bg-white ring-1 ring-line shadow-card px-5 py-4 flex items-center gap-4 flex-wrap">
        <span className="w-10 h-10 rounded-xl bg-danger-50 text-danger flex items-center justify-center shrink-0">
          <LogOut className="w-[18px] h-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold text-ink">Sign out of this device</div>
          <div className="text-[12.5px] text-ink-3">Your layout preferences stay; everything else on this device is cleared.</div>
        </div>
        <button
          onClick={() => {
            setSigningOut(true);
            signOut();
          }}
          disabled={signingOut}
          className="h-9 px-4 rounded-xl text-sm font-semibold text-danger ring-1 ring-danger/30 hover:bg-danger-50 transition disabled:opacity-50"
        >
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </section>

      {DEMO && <DemoCard />}
    </div>
  );
}

/* ───────────────────────── Groups ───────────────────────── */

function GroupsSection({
  currentUser,
  onOpenGroup,
  onCreateGroup,
}: {
  currentUser: Profile;
  onOpenGroup?: (id: string, tab: 'about' | 'members') => void;
  onCreateGroup?: () => void;
}) {
  const [filter, setFilter] = useState<'all' | 'mine' | 'admin'>('all');
  const groups = bboxStore.getGroupsForCurrentUser();
  const canCreate = BBOX_GOVERNANCE.canCreateGroup(currentUser.role).allowed;
  const rows = groups.map((g) => {
    const members = bboxStore.getGroupMembers(g.id);
    const me = members.find((m) => m.profile.id === currentUser.id);
    return { g, members, me, admins: members.filter((m) => m.role_in_group === 'admin'), canManage: bboxStore.canManageGroup(g.id) };
  });
  const shown = rows.filter((r) => filter === 'all' || (filter === 'mine' ? !!r.me : r.me?.role_in_group === 'admin'));
  const privateCount = groups.filter((g) => g.is_private).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <Segmented
          label="Show groups"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `All ${rows.length}` },
            { value: 'mine', label: `I’m in ${rows.filter((r) => r.me).length}` },
            { value: 'admin', label: `I admin ${rows.filter((r) => r.me?.role_in_group === 'admin').length}` },
          ]}
        />
        <span className="text-[12.5px] text-ink-3 ml-1">
          {privateCount} private · {groups.length - privateCount} open
        </span>
        {canCreate && onCreateGroup && (
          <button onClick={onCreateGroup} className="ml-auto btn-primary h-9 px-3.5 rounded-xl text-sm inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            New group
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-white ring-1 ring-line shadow-card divide-y divide-line overflow-hidden">
        {shown.length === 0 && <p className="px-5 py-10 text-center text-[13px] text-ink-3">No groups here yet.</p>}
        {shown.map(({ g, members, me, admins, canManage }) => (
          <div key={g.id} className="px-4 sm:px-5 py-3.5 flex items-center gap-3 sm:gap-4">
            <GroupAvatar group={g} toneIndex={bboxStore.getGroupIndex(g.id)} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[14px] font-semibold text-ink truncate">{g.name.replace(/^#/, '')}</span>
                {me?.role_in_group === 'admin' ? (
                  <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gold-50 text-gold-text">Admin</span>
                ) : me ? (
                  <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-canvas text-ink-3">Member</span>
                ) : (
                  <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-canvas text-ink-3">Not joined</span>
                )}
              </div>
              <div className="text-[12.5px] text-ink-3 truncate">{g.description || 'No description'}</div>
              <div className="mt-1 flex items-center gap-2 text-[11.5px] text-ink-3">
                {g.is_private ? <Lock className="w-3 h-3" /> : <Globe2 className="w-3 h-3" />}
                {g.is_private ? 'Private' : 'Open'}
                <span className="text-line-strong">·</span>
                {members.length} {members.length === 1 ? 'member' : 'members'}
                {admins.length > 0 && (
                  <span className="hidden sm:inline truncate">
                    · Admin{admins.length > 1 ? 's' : ''}: {admins.map((a) => a.profile.full_name.split(' ')[0]).join(', ')}
                  </span>
                )}
              </div>
            </div>
            <span className="hidden md:flex -space-x-2 shrink-0">
              {members.slice(0, 4).map((m) => (
                <span key={m.profile.id} className="rounded-full ring-2 ring-white">
                  <Avatar name={m.profile.full_name} src={m.profile.avatar_url} size="sm" />
                </span>
              ))}
              {members.length > 4 && (
                <span className="w-8 h-8 rounded-full ring-2 ring-white bg-canvas text-[11px] font-semibold text-ink-2 flex items-center justify-center">
                  +{members.length - 4}
                </span>
              )}
            </span>
            {onOpenGroup && (
              <button
                onClick={() => onOpenGroup(g.id, canManage ? 'members' : 'about')}
                className={`shrink-0 h-9 px-3 rounded-xl text-[13px] font-semibold transition ${
                  canManage ? 'btn-secondary' : 'text-ink-2 hover:bg-canvas'
                }`}
              >
                {canManage ? 'Manage' : 'View'}
              </button>
            )}
          </div>
        ))}
      </div>
      <p className="text-[12px] text-ink-3 flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5" />
        {currentUser.role === 'CEO'
          ? 'As CEO you can manage every group.'
          : currentUser.role === 'HOD'
          ? 'You can manage groups where you’re an admin.'
          : 'Group admins and the CEO manage membership.'}
      </p>
    </div>
  );
}

/* ───────────────────────── Shortcuts & demo ───────────────────────── */

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded-md bg-white ring-1 ring-line-strong shadow-[0_1px_0_rgba(0,0,0,0.08)] text-[11.5px] font-semibold text-ink-2">{children}</kbd>;
}

function ShortcutsCard() {
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const mod = mac ? '⌘' : 'Ctrl';
  const list: { keys: string[]; what: string }[] = [
    { keys: [mod, 'K'], what: 'Search everything' },
    { keys: [mod, 'B'], what: 'Show or hide the sidebar' },
    { keys: ['/'], what: 'Search in Files, Activity log or the directory' },
    { keys: ['↑', '↓'], what: 'Move between people in the directory' },
    { keys: ['Esc'], what: 'Close a panel or window' },
  ];
  return (
    <Card title="Keyboard shortcuts" hint="Work faster on a computer">
      <ul className="border-t border-line divide-y divide-line">
        {list.map((s) => (
          <li key={s.what} className="px-5 py-2.5 flex items-center gap-4 text-[13px] text-ink-2">
            <span className="flex-1">{s.what}</span>
            <span className="flex items-center gap-1">
              {s.keys.map((k) => (
                <Kbd key={k}>{k}</Kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function DemoCard() {
  const [confirm, setConfirm] = useState(false);
  return (
    <section className="rounded-2xl bg-white ring-1 ring-gold/40 shadow-card px-5 py-4 flex items-center gap-4 flex-wrap">
      <span className="w-10 h-10 rounded-xl bg-gold-50 text-gold-text flex items-center justify-center shrink-0">
        <FlaskConical className="w-[18px] h-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-ink">Demo data</div>
        <div className="text-[12.5px] text-ink-3">You’re in demo mode. Put every topic, task, file and setting back to the starting example.</div>
      </div>
      {confirm ? (
        <div className="flex items-center gap-2">
          <button onClick={() => setConfirm(false)} className="btn-secondary h-9 px-3 rounded-xl text-sm">
            Keep
          </button>
          <button
            onClick={() => {
              bboxStore.resetToSeed();
              window.location.reload();
            }}
            className="h-9 px-3.5 rounded-xl text-sm font-semibold bg-danger text-white hover:opacity-90"
          >
            Reset demo
          </button>
        </div>
      ) : (
        <button onClick={() => setConfirm(true)} className="btn-secondary h-9 px-3.5 rounded-xl text-sm inline-flex items-center gap-1.5">
          <RotateCcw className="w-3.5 h-3.5" />
          Reset demo data
        </button>
      )}
    </section>
  );
}

/** Who last changed a setting, from the activity log (only visible to leadership). */
function lastChange(action: string, resourceId?: string) {
  try {
    const e = bboxStore
      .getAuditEvents()
      .filter((x) => x.action === action && (!resourceId || x.resource_id === resourceId))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    if (!e) return null;
    return `${e.actor?.full_name || 'Someone'} · ${new Date(e.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
  } catch {
    return null;
  }
}

/* ───────────────────────── Settings search ───────────────────────── */

const SEARCH_INDEX: { section: SectionId; label: string; words: string }[] = [
  { section: 'account', label: 'Profile & photo', words: 'profile photo name phone email account me' },
  { section: 'account', label: 'Your status', words: 'status available meeting away do not disturb dnd' },
  { section: 'account', label: 'Sign out', words: 'sign out log out logout' },
  { section: 'organisation', label: 'Organisation name & address', words: 'organisation organization company name address headquarters hq domain' },
  { section: 'groups', label: 'Groups & members', words: 'groups members admins private open channels manage' },
  { section: 'preferences', label: 'Sidebar', words: 'sidebar compact collapse navigation menu' },
  { section: 'preferences', label: 'Default views', words: 'cards list grid board view team files tasks layout' },
  { section: 'preferences', label: 'Keyboard shortcuts', words: 'keyboard shortcuts keys hotkeys' },
  { section: 'roles', label: 'Roles & permissions', words: 'roles permissions access ceo hod hr member who can' },
  { section: 'retention', label: 'Data retention', words: 'retention archive keep delete records years legal compliance gst' },
  { section: 'storage', label: 'Storage & upload limits', words: 'storage space upload limit size files mb' },
  { section: 'security', label: 'Security', words: 'security rls encryption privacy protections audit' },
];
