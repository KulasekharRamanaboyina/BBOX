import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Search,
  Phone,
  Mail,
  MapPin,
  UserPlus,
  Camera,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Copy,
  Check,
  Hash,
  CalendarDays,
  ShieldAlert,
  Clock,
  Users,
  AlertCircle,
  CheckCircle2,
  Send,
  Download,
  ListChecks,
  Activity,
  Pencil,
  ArrowUpRight,
  LayoutGrid,
  List as ListIcon,
  Building2,
  Plus,
  Loader2,
} from 'lucide-react';
import { Profile, OrgRole } from '@/types';
import { bboxStore } from '@/lib/store';
import { Avatar } from '@/components/ui/Avatar';
import { usePresence } from '@/lib/presence/PresenceProvider';
import { AVAILABILITY } from '@/lib/ui/availability';
import { fileToSquareDataUrl } from '@/lib/storage/client-image';
import { ACCEPT_IMAGES } from '@/lib/storage/file-rules';
import { JoinRequests } from './JoinRequests';
import { DepartmentSelect } from '@/components/DepartmentSelect';
import { createDepartment, DEFAULT_DEPARTMENTS, useDepartments } from '@/lib/data/departments';

interface TeamDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: Profile[];
  onProfilesChanged?: (profiles: Profile[]) => void;
  /** Open a topic in the main view (closes the directory). */
  onOpenTopic?: (topicId: string) => void;
  /** Open your own profile editor. */
  onEditProfile?: () => void;
  /** Live mode: someone joined, so reload the workspace from the database. */
  onWorkspaceChanged?: () => void;
}

type Person = Profile & { invited?: boolean };
type Filter = 'all' | 'available' | 'leadership' | 'team' | 'invited';
type Pane = { kind: 'person'; id: string } | { kind: 'invite' } | { kind: 'departments' } | null;

const DEMO = process.env.NEXT_PUBLIC_BYPASS_AUTH === 'true';

const ROLE_META: Record<OrgRole, { label: string; pill: string; rank: number }> = {
  CEO: { label: 'CEO', pill: 'bg-midnight-800 text-gold', rank: 0 },
  HOD: { label: 'Head of dept', pill: 'bg-gold-50 text-gold-text ring-1 ring-gold/30', rank: 1 },
  HR: { label: 'HR', pill: 'bg-navy-50 text-navy-600', rank: 2 },
  MEMBER: { label: 'Member', pill: 'bg-canvas text-ink-3', rank: 3 },
};

const SECTIONS: { id: string; title: string; match: (p: Person) => boolean }[] = [
  { id: 'lead', title: 'Leadership', match: (p) => !p.invited && (p.role === 'CEO' || p.role === 'HOD') },
  { id: 'hr', title: 'People & HR', match: (p) => !p.invited && p.role === 'HR' },
  { id: 'team', title: 'Team', match: (p) => !p.invited && p.role === 'MEMBER' },
  { id: 'invited', title: 'Invited · waiting to join', match: (p) => !!p.invited },
];

function digits(phone?: string) {
  return (phone || '').replace(/[^\d]/g, '');
}

function hasPhone(phone?: string) {
  return digits(phone).length >= 8;
}

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return days === 1 ? 'yesterday' : `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function dueLabel(due?: string): { text: string; tone: string } | null {
  if (!due) return null;
  const d = new Date(due);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  const diff = Math.round((day.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return { text: `Overdue · ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`, tone: 'text-danger' };
  if (diff === 0) return { text: 'Due today', tone: 'text-gold-text' };
  if (diff === 1) return { text: 'Due tomorrow', tone: 'text-ink-2' };
  return { text: `Due ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`, tone: 'text-ink-3' };
}

/** A vCard so people can save a colleague straight into their phone. */
function downloadVCard(p: Profile) {
  const esc = (v: string) => v.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const parts = p.full_name.trim().split(/\s+/);
  const last = parts.length > 1 ? parts[parts.length - 1] : '';
  const first = parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0];
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${esc(last)};${esc(first)};;;`,
    `FN:${esc(p.full_name)}`,
    'ORG:5M Collective',
    p.designation && `TITLE:${esc(p.designation)}`,
    p.email && `EMAIL;TYPE=WORK:${esc(p.email)}`,
    hasPhone(p.phone) && `TEL;TYPE=CELL:${esc(p.phone)}`,
    p.city && `ADR;TYPE=WORK:;;;${esc(p.city)};;;`,
    'END:VCARD',
  ].filter(Boolean);
  const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${p.full_name.replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-') || 'contact'}.vcf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function TeamDirectoryModal({
  isOpen,
  onClose,
  profiles: initialProfiles,
  onProfilesChanged,
  onOpenTopic,
  onEditProfile,
  onWorkspaceChanged,
}: TeamDirectoryModalProps) {
  const presence = usePresence();
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [invited, setInvited] = useState<Person[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [pane, setPane] = useState<Pane>(null);
  const [banner, setBanner] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);
  const [requested, setRequested] = useState<Set<string>>(new Set());
  const [requestsKey, setRequestsKey] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const orderRef = useRef<string[]>([]);
  const [groupBy, setGroupBy] = useState<'role' | 'city'>('role');
  const [view, setView] = useState<'cards' | 'list'>('cards');
  useEffect(() => {
    try {
      if (localStorage.getItem('bbox-ui:team-view') === 'list') setView('list');
    } catch {}
  }, []);
  const changeView = (v: 'cards' | 'list') => {
    setView(v);
    try {
      localStorage.setItem('bbox-ui:team-view', v);
    } catch {}
  };

  useEffect(() => {
    try {
      if (localStorage.getItem('bbox-ui:team-group') === 'city') setGroupBy('city');
    } catch {}
  }, []);
  const changeGroupBy = (g: 'role' | 'city') => {
    setGroupBy(g);
    try {
      localStorage.setItem('bbox-ui:team-group', g);
    } catch {}
  };

  useEffect(() => setProfiles(initialProfiles), [initialProfiles]);

  // Reset each time the directory opens.
  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setFilter('all');
    setBanner(null);
    setPane(null);
  }, [isOpen]);

  // Pending invitations from the server (live mode only).
  useEffect(() => {
    if (!isOpen || DEMO) return;
    fetch('/api/invitations')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json?.invitations) return;
        const known = new Set(profiles.map((p) => p.email?.toLowerCase()));
        setInvited(
          json.invitations
            .filter((inv: any) => inv.email && !known.has(String(inv.email).toLowerCase()))
            .map((inv: any) => ({
              id: inv.id,
              full_name: inv.full_name || inv.email,
              display_name: inv.full_name || inv.email,
              email: inv.email,
              role: 'MEMBER' as OrgRole,
              designation: 'Invitation sent',
              city: '',
              phone: '',
              availability_status: 'offline' as const,
              created_at: inv.created_at || new Date().toISOString(),
              updated_at: inv.created_at || new Date().toISOString(),
              invited: true,
            }))
        );
      })
      .catch(() => {});
  }, [isOpen, profiles]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pane) setPane(null);
        else onClose();
      } else if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        // Move through the list from the search box or the list itself, not from form fields.
        const el = document.activeElement as HTMLElement | null;
        const inForm = el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el !== searchRef.current));
        if (inForm || (pane && pane.kind !== 'person')) return;
        const order = orderRef.current;
        if (!order.length) return;
        e.preventDefault();
        const at = pane?.kind === 'person' ? order.indexOf(pane.id) : -1;
        const next = e.key === 'ArrowDown' ? Math.min(order.length - 1, at + 1) : Math.max(0, at === -1 ? 0 : at - 1);
        setPane({ kind: 'person', id: order[next] });
        requestAnimationFrame(() =>
          listRef.current?.querySelector(`[data-person="${CSS.escape(order[next])}"]`)?.scrollIntoView({ block: 'nearest' })
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, pane, onClose]);

  const currentUser = bboxStore.getCurrentUser();
  const statusOf = (p: Person) => (p.invited ? 'offline' : presence ? presence.statusOf(p.id) : p.availability_status);

  // Offboarding requests already waiting on the CEO.
  const pendingOffboard = useMemo(() => {
    const ids = new Set(requested);
    try {
      bboxStore
        .getLifecycleRequests()
        .filter((r) => r.status === 'pending_ceo_approval')
        .forEach((r) => ids.add(r.target_user_id));
    } catch {
      /* not visible to this role */
    }
    return ids;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested, isOpen]);

  const everyone: Person[] = useMemo(
    () =>
      ([...profiles, ...invited] as Person[]).sort((a, b) => {
        if (!!a.invited !== !!b.invited) return a.invited ? 1 : -1;
        const r = ROLE_META[a.role].rank - ROLE_META[b.role].rank;
        return r || a.full_name.localeCompare(b.full_name);
      }),
    [profiles, invited]
  );

  if (!isOpen) return null;

  const canInvite = currentUser.role === 'CEO' || currentUser.role === 'HOD';
  const canOffboard = currentUser.role === 'CEO' || currentUser.role === 'HOD' || currentUser.role === 'HR';

  const q = query.trim().toLowerCase();
  const matchesQuery = (p: Person) =>
    !q || [p.full_name, p.display_name, p.designation, p.city, p.email, ROLE_META[p.role].label].some((v) => v?.toLowerCase().includes(q));
  const matchesFilter = (p: Person) => {
    switch (filter) {
      case 'available':
        return !p.invited && statusOf(p) === 'available';
      case 'leadership':
        return !p.invited && p.role !== 'MEMBER';
      case 'team':
        return !p.invited && p.role === 'MEMBER';
      case 'invited':
        return !!p.invited;
      default:
        return true;
    }
  };
  const visible = everyone.filter((p) => matchesQuery(p) && matchesFilter(p));
  const staff = everyone.filter((p) => !p.invited);
  const availableNow = staff.filter((p) => statusOf(p) === 'available').length;
  const cities = new Set(staff.map((p) => p.city).filter(Boolean)).size;

  const chips: { id: Filter; label: string; n: number }[] = [
    { id: 'all', label: 'Everyone', n: everyone.length },
    { id: 'available', label: 'Available now', n: availableNow },
    { id: 'leadership', label: 'Leadership & HR', n: staff.filter((p) => p.role !== 'MEMBER').length },
    { id: 'team', label: 'Team', n: staff.filter((p) => p.role === 'MEMBER').length },
  ];
  if (invited.length) chips.push({ id: 'invited', label: 'Invited', n: invited.length });

  const selected = pane?.kind === 'person' ? everyone.find((p) => p.id === pane.id) || null : null;

  const refresh = () => {
    const list = bboxStore.getAllProfiles();
    setProfiles(list);
    onProfilesChanged?.(list);
  };

  const byCity = () => {
    const map = new Map<string, Person[]>();
    visible
      .filter((p) => !p.invited)
      .forEach((p) => {
        const c = p.city?.trim() || 'Location not set';
        map.set(c, [...(map.get(c) || []), p]);
      });
    const list = Array.from(map.entries())
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .map(([city, people]) => ({ id: `city:${city}`, title: city, people }));
    const inv = visible.filter((p) => p.invited);
    return inv.length ? [...list, { id: 'invited', title: 'Invited · waiting to join', people: inv }] : list;
  };
  const sections =
    groupBy === 'city'
      ? byCity()
      : filter === 'all' && !q
      ? SECTIONS.map((s) => ({ ...s, people: visible.filter(s.match) })).filter((s) => s.people.length)
      : [{ id: 'results', title: q ? `${visible.length} ${visible.length === 1 ? 'match' : 'matches'}` : '', people: visible }];
  orderRef.current = sections.flatMap((s) => s.people.map((p) => p.id));

  const openPerson = (id: string) => {
    setBanner(null);
    setPane({ kind: 'person', id });
  };
  const openInvite = () => {
    setBanner(null);
    setPane({ kind: 'invite' });
  };
  const openDepartments = () => {
    setBanner(null);
    setPane({ kind: 'departments' });
  };
  const freeNow = staff.filter((p) => statusOf(p) === 'available' && p.id !== currentUser.id);

  const toolbar = (wide: boolean) => (
    <div className={`shrink-0 ${wide ? 'px-4 sm:px-6 pt-4 pb-2' : 'px-4 pt-3 pb-2'} space-y-2.5`}>
      <div className={wide ? 'flex flex-col lg:flex-row lg:items-center gap-2.5' : ''}>
        <div className={`relative ${wide ? 'lg:w-80 shrink-0' : ''}`}>
          <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, role, city…"
            aria-label="Search people"
            className="w-full h-10 pl-9 pr-9 rounded-xl bg-canvas border border-line text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/20 transition"
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-ink-3 hover:bg-line"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden md:block absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-ink-3 border border-line rounded px-1.5 py-px bg-white">/</kbd>
          )}
        </div>
        <div className={`flex gap-1.5 overflow-x-auto scrollbar-none -mx-4 px-4 ${wide ? 'mt-2.5 lg:mt-0 lg:mx-0 lg:px-0 sm:-mx-6 sm:px-6' : 'mt-2.5'}`}>
          {chips.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilter(c.id)}
              aria-pressed={filter === c.id}
              className={`shrink-0 h-8 px-3 rounded-full text-[12.5px] font-semibold flex items-center gap-1.5 transition ${
                filter === c.id ? 'bg-midnight-800 text-white' : 'bg-canvas text-ink-2 hover:bg-line'
              }`}
            >
              {c.id === 'available' && <span className="w-1.5 h-1.5 rounded-full bg-[#30A46C]" />}
              {c.label}
              <span className={`tabular text-[11px] ${filter === c.id ? 'text-white/60' : 'text-ink-3'}`}>{c.n}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between text-[12px] text-ink-3">
        <span className="tabular">{visible.length === everyone.length ? `${everyone.length} people` : `${visible.length} of ${everyone.length}`}</span>
        <div className="flex items-center gap-1" role="group" aria-label="Group people by">
          <span className="mr-1">Group by</span>
          {(['role', 'city'] as const).map((g) => (
            <button
              key={g}
              onClick={() => changeGroupBy(g)}
              aria-pressed={groupBy === g}
              className={`h-6 px-2 rounded-md font-semibold capitalize transition ${
                groupBy === g ? 'bg-white text-ink ring-1 ring-line shadow-card' : 'text-ink-3 hover:text-ink'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const noMatches = (
    <div className="text-center px-6 py-14">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-canvas flex items-center justify-center text-ink-3">
        <Search className="w-5 h-5" />
      </div>
      <p className="mt-3 text-sm font-semibold text-ink">No one matches that</p>
      <p className="text-[13px] text-ink-3 mt-1">Try a different name, city or role.</p>
      <button
        onClick={() => {
          setQuery('');
          setFilter('all');
        }}
        className="mt-3 text-[13px] font-semibold text-gold-text hover:underline"
      >
        Show everyone
      </button>
    </div>
  );

  const sectionTitle = (s: { id: string; title: string; people: Person[] }, wide: boolean) =>
    s.title ? (
      <div className={`${wide ? 'px-1 pt-4 pb-2.5' : 'px-3 pt-2 pb-1.5'} text-[11px] font-bold uppercase tracking-wider text-ink-3 flex items-center gap-2`}>
        {s.title}
        {s.id !== 'results' && <span className="tabular font-semibold">{s.people.length}</span>}
        {wide && <span className="flex-1 h-px bg-line ml-1" />}
      </div>
    ) : null;

  const detail =
    pane?.kind === 'departments' ? (
      <DepartmentsPanel onBack={() => setPane(null)} onCreated={(name) => setBanner({ tone: 'ok', text: `${name} department created.` })} />
    ) : pane?.kind === 'invite' ? (
      <InviteForm
        onBack={() => setPane(null)}
        existingEmails={everyone.map((p) => p.email?.toLowerCase()).filter(Boolean) as string[]}
        onInvited={(person, extra) => {
          if (!person) {
            // Live: the invitation is stored in the database.
            setRequestsKey((k) => k + 1);
            onWorkspaceChanged?.();
            setBanner({ tone: 'ok', text: extra });
            setPane(null);
            return;
          }
          refresh();
          setBanner({ tone: 'ok', text: `${person.full_name} has been invited as ${ROLE_META[person.role].label}.${extra}` });
          setPane({ kind: 'person', id: person.id });
        }}
      />
    ) : selected ? (
      <PersonDetail
        key={selected.id}
        person={selected}
        currentUser={currentUser}
        status={statusOf(selected)}
        presenceLive={!!presence?.live}
        canOffboard={canOffboard}
        pendingOffboard={pendingOffboard.has(selected.id)}
        onBack={() => setPane(null)}
        onOpenTopic={
          onOpenTopic
            ? (id) => {
                onClose();
                onOpenTopic(id);
              }
            : undefined
        }
        onEditProfile={
          onEditProfile
            ? () => {
                onClose();
                onEditProfile();
              }
            : undefined
        }
        onPhotoChanged={(msg) => {
          refresh();
          setBanner({ tone: 'ok', text: msg });
        }}
        onError={(t) => setBanner({ tone: 'danger', text: t })}
        onOffboardRequested={() => {
          setRequested((prev) => new Set(prev).add(selected.id));
          setBanner({
            tone: 'ok',
            text: `Offboarding request for ${selected.full_name} sent to the CEO. Nothing changes until they approve it.`,
          });
        }}
      />
    ) : null;

  const mobileInvite = canInvite && (
    <div className="sm:hidden shrink-0 p-3 border-t border-line pb-safe bg-white">
      <button onClick={openInvite} className="w-full btn-gold h-11 rounded-xl text-sm inline-flex items-center justify-center gap-1.5">
        <UserPlus className="w-4 h-4" />
        Invite someone
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-midnight-950/50 backdrop-blur-sm sm:p-4 animate-fade-in"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Team directory"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full sm:max-w-6xl h-[94vh] sm:h-[88vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-pop flex flex-col overflow-hidden animate-slide-up"
      >
        {/* Header */}
        <div
          className="shrink-0 px-4 sm:px-6 py-3.5 text-white"
          style={{ background: 'radial-gradient(70% 220% at 0% 0%, rgba(212,160,74,0.24) 0%, transparent 60%), linear-gradient(135deg, #0A2140 0%, #071A33 60%, #04101F 100%)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center text-gold shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-[17px] font-extrabold tracking-tight leading-tight">Team directory</h3>
              <p className="text-[12px] text-white/60 mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span className="tabular">{staff.length} people</span>
                <span className="text-white/30">·</span>
                <span className="inline-flex items-center gap-1 tabular">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#30A46C]" />
                  {availableNow} available
                </span>
                <span className="hidden sm:inline text-white/30">·</span>
                <span className="hidden sm:inline tabular">
                  {cities} {cities === 1 ? 'city' : 'cities'}
                </span>
              </p>
            </div>

            {freeNow.length > 0 && (
              <button
                onClick={() => setFilter('available')}
                title="Show who’s available now"
                aria-label={`${freeNow.length} free to talk now. Show who’s available`}
                className="hidden lg:flex items-center gap-2 h-10 pl-1.5 pr-3 rounded-full bg-white/[0.06] ring-1 ring-white/10 hover:bg-white/10 transition"
              >
                <span className="flex -space-x-2">
                  {freeNow.slice(0, 5).map((p) => (
                    <span key={p.id} className="rounded-full ring-2 ring-[#0A2140]">
                      <Avatar name={p.full_name} src={p.avatar_url} size="sm" />
                    </span>
                  ))}
                </span>
                <span className="text-[12px] font-semibold text-white/80">Free to talk</span>
              </button>
            )}

            <div className="flex items-center p-0.5 rounded-xl bg-white/[0.06] ring-1 ring-white/10" role="group" aria-label="View">
              {(
                [
                  ['cards', 'Cards', LayoutGrid],
                  ['list', 'List', ListIcon],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  onClick={() => changeView(id)}
                  aria-pressed={view === id}
                  title={`${label} view`}
                  aria-label={`${label} view`}
                  className={`h-8 px-2.5 rounded-lg text-[12.5px] font-semibold flex items-center gap-1.5 transition ${
                    view === id ? 'bg-white text-ink shadow-card' : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden md:inline">{label}</span>
                </button>
              ))}
            </div>

            <button
              onClick={openDepartments}
              title="Departments"
              aria-label="Departments"
              className="h-9 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-sm font-semibold text-white/80 bg-white/[0.06] ring-1 ring-white/10 hover:bg-white/10 hover:text-white transition shrink-0"
            >
              <Building2 className="w-4 h-4" />
              <span className="hidden md:inline">Departments</span>
            </button>
            {canInvite && (
              <button onClick={openInvite} className="hidden sm:inline-flex btn-gold h-9 px-3.5 text-sm rounded-xl items-center gap-1.5">
                <UserPlus className="w-4 h-4" />
                <span className="hidden md:inline">Invite someone</span>
                <span className="md:hidden">Invite</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 -mr-1 rounded-xl flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white transition shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {banner && (
          <div
            role="status"
            className={`shrink-0 mx-4 sm:mx-6 mt-3 px-3 py-2.5 rounded-xl text-[13px] flex items-start gap-2 ${
              banner.tone === 'ok' ? 'bg-ok-50 text-ok' : 'bg-danger-50 text-danger'
            }`}
          >
            {banner.tone === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
            <span className="flex-1 break-words">{banner.text}</span>
            <button onClick={() => setBanner(null)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          {toolbar(true)}
          <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pb-6 bg-gradient-to-b from-white to-canvas/60">
            {!DEMO && canInvite && !query && filter === 'all' && (
              <JoinRequests
                myRole={currentUser.role}
                reloadKey={requestsKey}
                onChanged={() => onWorkspaceChanged?.()}
                onMessage={(tone, text) => setBanner({ tone, text })}
              />
            )}
            {visible.length === 0 ? (
              noMatches
            ) : view === 'cards' ? (
              sections.map((s) => (
                <div key={s.id}>
                  {sectionTitle(s, true)}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {s.people.map((p) => (
                      <PersonCard
                        key={p.id}
                        person={p}
                        isYou={p.id === currentUser.id}
                        active={selected?.id === p.id}
                        status={statusOf(p)}
                        pendingOffboard={pendingOffboard.has(p.id)}
                        onOpen={() => openPerson(p.id)}
                      />
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="mt-3 rounded-2xl bg-white ring-1 ring-line shadow-card overflow-clip" role="table" aria-label="People">
                <div
                  role="row"
                  className={`hidden md:grid ${LIST_COLS} sticky top-0 z-[2] items-center gap-4 px-4 h-10 bg-[#F7F8FA] border-b border-line text-[11px] font-bold uppercase tracking-wider text-ink-3`}
                >
                  <span role="columnheader">Person</span>
                  <span role="columnheader">Role</span>
                  <span role="columnheader">Status</span>
                  <span role="columnheader" className="hidden lg:block">
                    Location
                  </span>
                  <span role="columnheader" className="text-right pr-1">
                    Contact
                  </span>
                </div>
                {sections.map((s) => (
                  <div key={s.id} role="rowgroup">
                    {s.title && (
                      <div
                        role="row"
                        className="px-4 h-9 flex items-center gap-2 bg-canvas/50 border-b border-line text-[11px] font-bold uppercase tracking-wider text-ink-3"
                      >
                        <span role="cell">{s.title}</span>
                        {s.id !== 'results' && <span className="tabular font-semibold">{s.people.length}</span>}
                      </div>
                    )}
                    {s.people.map((p) => (
                      <PersonListRow
                        key={p.id}
                        person={p}
                        isYou={p.id === currentUser.id}
                        active={selected?.id === p.id}
                        status={statusOf(p)}
                        pendingOffboard={pendingOffboard.has(p.id)}
                        groupCount={p.invited ? 0 : bboxStore.getGroupNamesForUser(p.id).length}
                        onOpen={() => openPerson(p.id)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
          {mobileInvite}

          {pane && (
            <>
              <div className="hidden sm:block absolute inset-0 bg-midnight-950/25 animate-fade-in" onMouseDown={() => setPane(null)} />
              <div className="absolute inset-y-0 right-0 w-full sm:w-[460px] bg-[#F7F8FA] sm:shadow-pop sm:border-l border-line flex flex-col animate-slide-in-right">
                <button
                  onClick={() => setPane(null)}
                  aria-label="Close profile"
                  className={`hidden sm:flex absolute top-3 right-3 z-10 w-9 h-9 rounded-xl items-center justify-center transition ${
                    pane.kind !== 'person' ? 'text-ink-3 hover:bg-canvas hover:text-ink' : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <X className="w-5 h-5" />
                </button>
                {detail}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Card ───────────────────────── */

const CARD_BAND: Record<OrgRole, string> = {
  CEO: 'radial-gradient(120% 180% at 100% 0%, rgba(212,160,74,0.45) 0%, transparent 55%), linear-gradient(135deg, #0A2140 0%, #12305A 100%)',
  HOD: 'radial-gradient(120% 180% at 100% 0%, rgba(255,255,255,0.55) 0%, transparent 55%), linear-gradient(135deg, #F3DFB6 0%, #E7C98E 100%)',
  HR: 'radial-gradient(120% 180% at 100% 0%, rgba(255,255,255,0.6) 0%, transparent 55%), linear-gradient(135deg, #DCE6F7 0%, #C5D5EF 100%)',
  MEMBER: 'radial-gradient(120% 180% at 100% 0%, rgba(255,255,255,0.7) 0%, transparent 55%), linear-gradient(135deg, #EEF1F5 0%, #DFE5EC 100%)',
};

function PersonCard({
  person,
  isYou,
  active,
  status,
  pendingOffboard,
  onOpen,
}: {
  person: Person;
  isYou: boolean;
  active: boolean;
  status: Profile['availability_status'];
  pendingOffboard: boolean;
  onOpen: () => void;
}) {
  const tel = digits(person.phone);
  const links = person.invited
    ? []
    : [
        { key: 'call', label: `Call ${person.full_name}`, icon: Phone, href: tel.length >= 8 ? `tel:+${tel}` : undefined },
        { key: 'wa', label: `WhatsApp ${person.full_name}`, icon: MessageCircle, href: tel.length >= 8 ? `https://wa.me/${tel}` : undefined },
        { key: 'mail', label: `Email ${person.full_name}`, icon: Mail, href: person.email ? `mailto:${person.email}` : undefined },
      ];
  const meta = AVAILABILITY[status];

  return (
    <div
      data-person={person.id}
      className={`group relative rounded-2xl bg-white overflow-hidden flex flex-col transition duration-200 ${
        active ? 'ring-2 ring-gold shadow-lift' : 'ring-1 ring-line shadow-card hover:shadow-lift hover:-translate-y-0.5 hover:ring-gold/40'
      }`}
    >
      <button onClick={onOpen} aria-label={`${person.full_name}, ${person.invited ? 'invited' : person.designation}`} className="text-left flex-1 flex flex-col">
        <div
          className={`h-16 sm:h-[72px] shrink-0 ${person.invited ? 'bg-canvas' : ''}`}
          style={person.invited ? undefined : { background: CARD_BAND[person.role] }}
        />
        <div className="px-3 sm:px-4 -mt-10 pb-3.5 flex-1 flex flex-col items-center text-center">
          <div className="rounded-full ring-4 ring-white bg-white">
            {person.invited ? (
              <span className="w-20 h-20 rounded-full border-2 border-dashed border-line-strong flex items-center justify-center text-ink-3 bg-canvas">
                <Send className="w-6 h-6" />
              </span>
            ) : (
              <Avatar name={person.full_name} src={person.avatar_url} size="xl" presenceId={person.id} dotRing="ring-white" />
            )}
          </div>
          <div className="mt-2.5 flex items-center justify-center gap-1.5 max-w-full">
            <span className="text-[14.5px] font-bold text-ink truncate">{person.full_name}</span>
          </div>
          <p className="mt-0.5 text-[12.5px] leading-snug text-ink-3 line-clamp-2 min-h-[2.5em]">{person.invited ? person.email : person.designation}</p>
          <div className="mt-2.5 flex items-center justify-center gap-1.5 flex-wrap">
            {person.invited ? (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-canvas text-ink-3">Invited</span>
            ) : (
              <>
                {person.role !== 'MEMBER' && (
                  <span className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap ${ROLE_META[person.role].pill}`}>
                    {person.role === 'HOD' ? 'HOD' : ROLE_META[person.role].label}
                  </span>
                )}
                <span className="text-[11px] font-semibold text-ink-2 inline-flex items-center gap-1 whitespace-nowrap">
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
              </>
            )}
          </div>
          {!person.invited && person.city && (
            <p className="mt-1.5 text-[11.5px] text-ink-3 flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {person.city}
            </p>
          )}
          {pendingOffboard && (
            <span className="mt-2 text-[10.5px] font-bold px-1.5 py-0.5 rounded-md bg-danger-50 text-danger">Leaving · awaiting CEO</span>
          )}
        </div>
      </button>
      {links.length > 0 && !isYou && (
        <div className="grid grid-cols-3 border-t border-line">
          {links.map(({ key, label, icon: Icon, href }, i) =>
            href ? (
              <a
                key={key}
                href={href}
                aria-label={label}
                title={label}
                target={key === 'wa' ? '_blank' : undefined}
                rel={key === 'wa' ? 'noopener noreferrer' : undefined}
                className={`h-10 flex items-center justify-center text-ink-3 hover:text-gold-text hover:bg-gold-50/60 transition ${i ? 'border-l border-line' : ''}`}
              >
                <Icon className="w-4 h-4" />
              </a>
            ) : (
              <span key={key} aria-hidden className={`h-10 flex items-center justify-center text-line-strong ${i ? 'border-l border-line' : ''}`}>
                <Icon className="w-4 h-4" />
              </span>
            )
          )}
        </div>
      )}
      {isYou && (
        <div className="h-10 border-t border-line flex items-center justify-center text-[12px] font-semibold text-ink-3">This is you</div>
      )}
    </div>
  );
}

/* ───────────────────────── List row ───────────────────────── */

const LIST_COLS = 'md:grid-cols-[minmax(0,1fr)_128px_150px_112px] lg:grid-cols-[minmax(0,1fr)_128px_150px_140px_112px]';

function PersonListRow({
  person,
  isYou,
  active,
  status,
  pendingOffboard,
  groupCount,
  onOpen,
}: {
  person: Person;
  isYou: boolean;
  active: boolean;
  status: Profile['availability_status'];
  pendingOffboard: boolean;
  groupCount: number;
  onOpen: () => void;
}) {
  const tel = digits(person.phone);
  const meta = AVAILABILITY[status];
  const links = [
    { key: 'call', label: `Call ${person.full_name}`, icon: Phone, href: tel.length >= 8 ? `tel:+${tel}` : undefined, mobile: true },
    { key: 'wa', label: `WhatsApp ${person.full_name}`, icon: MessageCircle, href: tel.length >= 8 ? `https://wa.me/${tel}` : undefined, mobile: false },
    { key: 'mail', label: `Email ${person.full_name}`, icon: Mail, href: person.email ? `mailto:${person.email}` : undefined, mobile: true },
  ];

  return (
    <div
      role="row"
      data-person={person.id}
      className={`group relative grid grid-cols-[minmax(0,1fr)_auto] ${LIST_COLS} items-center gap-3 md:gap-4 px-4 py-3 border-b border-line last:border-b-0 transition ${
        active ? 'bg-gold-50/70' : 'hover:bg-canvas/70'
      }`}
    >
      {active && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-gold" />}
      {/* The whole row opens the profile; the contact links sit above this button. */}
      <button
        onClick={onOpen}
        aria-label={`Open ${person.full_name}’s profile`}
        aria-current={active ? 'true' : undefined}
        className="absolute inset-0 w-full h-full focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold"
      />

      {/* Person */}
      <div role="cell" className="min-w-0 flex items-center gap-3 pointer-events-none">
        {person.invited ? (
          <span className="w-11 h-11 rounded-full border-2 border-dashed border-line-strong flex items-center justify-center text-ink-3 shrink-0">
            <Send className="w-4 h-4" />
          </span>
        ) : (
          <Avatar name={person.full_name} src={person.avatar_url} size="lg" presenceId={person.id} dotRing={active ? 'ring-gold-50' : 'ring-white'} />
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[14px] font-semibold text-ink truncate group-hover:text-gold-text transition">{person.full_name}</span>
            {isYou && <span className="shrink-0 text-[9.5px] font-bold uppercase tracking-wide text-ink-3 bg-canvas rounded px-1 py-px">You</span>}
            {person.role !== 'MEMBER' && !person.invited && (
              <span className={`md:hidden shrink-0 text-[10px] font-bold px-1.5 py-px rounded-md ${ROLE_META[person.role].pill}`}>
                {person.role === 'HOD' ? 'HOD' : ROLE_META[person.role].label}
              </span>
            )}
            {pendingOffboard && (
              <span className="shrink-0 text-[10px] font-bold px-1.5 py-px rounded-md bg-danger-50 text-danger">Leaving</span>
            )}
          </div>
          <div className="text-[12.5px] text-ink-3 truncate mt-0.5">
            {person.invited ? person.email : person.designation}
            {!person.invited && groupCount > 0 && (
              <span className="hidden xl:inline">
                {' '}
                · {groupCount} {groupCount === 1 ? 'group' : 'groups'}
              </span>
            )}
          </div>
          {/* On phones the status and city fold under the name. */}
          {!person.invited && (
            <div className="md:hidden flex items-center gap-1.5 mt-0.5 text-[11.5px] text-ink-3 min-w-0">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
              <span className="text-ink-2 shrink-0">{meta.label}</span>
              {person.city && (
                <>
                  <span className="text-line-strong">·</span>
                  <span className="truncate">{person.city}</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Role */}
      <div role="cell" className="hidden md:block pointer-events-none">
        {person.invited ? (
          <span className="text-[12px] font-semibold px-2 py-1 rounded-lg bg-canvas text-ink-3">Invited</span>
        ) : person.role === 'MEMBER' ? (
          <span className="text-[13px] text-ink-2">Member</span>
        ) : (
          <span className={`text-[11.5px] font-bold px-2 py-1 rounded-lg whitespace-nowrap ${ROLE_META[person.role].pill}`}>{ROLE_META[person.role].label}</span>
        )}
      </div>

      {/* Status */}
      <div role="cell" className="hidden md:flex items-center gap-2 min-w-0 pointer-events-none">
        {person.invited ? (
          <span className="text-[13px] text-ink-3">Not joined yet</span>
        ) : (
          <>
            <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
            <span className="min-w-0">
              <span className="block text-[13px] text-ink-2 truncate">{meta.label}</span>
              {status !== 'available' && <span className="block text-[11.5px] text-ink-3 truncate">{meta.hint}</span>}
            </span>
          </>
        )}
      </div>

      {/* Location */}
      <div role="cell" className="hidden lg:flex items-center gap-1.5 text-[13px] text-ink-2 min-w-0 pointer-events-none">
        {person.city ? (
          <>
            <MapPin className="w-3.5 h-3.5 text-ink-3 shrink-0" />
            <span className="truncate">{person.city}</span>
          </>
        ) : (
          <span className="text-ink-3">—</span>
        )}
      </div>

      {/* Contact */}
      <div role="cell" className="relative z-[1] flex items-center justify-end gap-1">
        {!person.invited && !isYou ? (
          links.map(({ key, label, icon: Icon, href, mobile }) =>
            href ? (
              <a
                key={key}
                href={href}
                aria-label={label}
                title={label}
                target={key === 'wa' ? '_blank' : undefined}
                rel={key === 'wa' ? 'noopener noreferrer' : undefined}
                className={`${mobile ? 'flex' : 'hidden md:flex'} w-9 h-9 md:w-8 md:h-8 rounded-lg items-center justify-center text-ink-3 hover:text-gold-text hover:bg-gold-50 ring-1 ring-transparent hover:ring-gold/30 transition`}
              >
                <Icon className="w-4 h-4" />
              </a>
            ) : (
              <span
                key={key}
                aria-hidden
                className={`${mobile ? 'flex' : 'hidden md:flex'} w-9 h-9 md:w-8 md:h-8 items-center justify-center text-line-strong`}
              >
                <Icon className="w-4 h-4" />
              </span>
            )
          )
        ) : (
          <ChevronRight className="w-4 h-4 text-ink-3 pointer-events-none mr-2" />
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── Person detail ───────────────────────── */

function PersonDetail({
  person,
  currentUser,
  status,
  presenceLive,
  canOffboard,
  pendingOffboard,
  onBack,
  onOpenTopic,
  onEditProfile,
  onPhotoChanged,
  onError,
  onOffboardRequested,
}: {
  onOpenTopic?: (topicId: string) => void;
  onEditProfile?: () => void;
  person: Person;
  currentUser: Profile;
  status: Profile['availability_status'];
  presenceLive: boolean;
  canOffboard: boolean;
  pendingOffboard: boolean;
  onBack: () => void;
  onPhotoChanged: (msg: string) => void;
  onError: (t: string) => void;
  onOffboardRequested: () => void;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const [offboarding, setOffboarding] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isYou = person.id === currentUser.id;
  const canEditPhoto = !person.invited && (isYou || currentUser.role === 'CEO');
  const showOffboard = canOffboard && !person.invited && !isYou && person.role !== 'CEO';
  const groups = person.invited ? [] : bboxStore.getGroupNamesForUser(person.id);
  const activity = person.invited ? null : bboxStore.getPersonActivity(person.id);
  const shared = new Set(activity?.sharedGroups || []);
  const meta = AVAILABILITY[status];
  const tel = digits(person.phone);
  const joined = person.created_at ? new Date(person.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : null;

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1400);
    } catch {
      onError('Couldn’t copy. Select the text and copy it instead.');
    }
  };

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const url = await fileToSquareDataUrl(file, 320);
      bboxStore.updateProfile(person.id, { avatar_url: url });
      onPhotoChanged(isYou ? 'Your photo has been updated.' : `${person.full_name}’s photo has been updated.`);
    } catch (err: any) {
      onError(err?.message || 'Could not use that image.');
    } finally {
      setBusy(false);
    }
  };

  const submitOffboard = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 10) return;
    setBusy(true);
    try {
      bboxStore.initiateEmployeeRemoval(person.id, reason.trim());
      setOffboarding(false);
      setReason('');
      onOffboardRequested();
    } catch (err: any) {
      onError(err?.message || 'Could not send the request.');
    } finally {
      setBusy(false);
    }
  };

  const actions = [
    { key: 'call', label: 'Call', icon: Phone, href: tel.length >= 8 ? `tel:+${tel}` : undefined },
    { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, href: tel.length >= 8 ? `https://wa.me/${tel}` : undefined },
    { key: 'email', label: 'Email', icon: Mail, href: person.email ? `mailto:${person.email}` : undefined },
  ];


  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      {/* Hero */}
      <div className="relative">
        <div
          className="h-24"
          style={{ background: 'radial-gradient(120% 160% at 100% 0%, rgba(212,160,74,0.28) 0%, transparent 55%), linear-gradient(135deg, #0F2A4D 0%, #0A2140 55%, #071A33 100%)' }}
        />
        <button
          onClick={onBack}
          className="md:hidden absolute top-3 left-3 h-9 pl-1.5 pr-3 rounded-xl flex items-center gap-0.5 text-sm font-semibold text-white/85 hover:bg-white/10"
        >
          <ChevronLeft className="w-5 h-5" />
          People
        </button>
        <div className="px-5 sm:px-7 -mt-10 flex items-end gap-4">
          <div className="relative">
            <div className="rounded-full ring-4 ring-white bg-white shadow-lift">
              {person.invited ? (
                <span className="w-20 h-20 rounded-full border-2 border-dashed border-line-strong flex items-center justify-center text-ink-3 bg-canvas">
                  <Send className="w-7 h-7" />
                </span>
              ) : (
                <Avatar name={person.full_name} src={person.avatar_url} size="xl" presenceId={person.id} dotRing="ring-white" />
              )}
            </div>
            {canEditPhoto && (
              <>
                <input ref={fileRef} type="file" accept={ACCEPT_IMAGES} className="hidden" onChange={pickPhoto} aria-label="Choose a photo" />
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={busy}
                  aria-label={person.avatar_url ? 'Change photo' : 'Add photo'}
                  title={person.avatar_url ? 'Change photo' : 'Add photo'}
                  className="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-white shadow-soft ring-1 ring-line flex items-center justify-center text-ink-2 hover:text-gold-text transition disabled:opacity-60"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="px-5 sm:px-7 pt-3 pb-8 space-y-5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-xl font-extrabold tracking-tight text-ink">{person.full_name}</h3>
            {isYou && <span className="text-[10px] font-bold uppercase tracking-wide text-ink-3 bg-white ring-1 ring-line rounded px-1.5 py-0.5">You</span>}
          </div>
          <p className="text-sm text-ink-2 mt-0.5">{person.invited ? 'Invitation sent — hasn’t joined yet' : person.designation}</p>
          <div className="flex items-center gap-2 flex-wrap mt-2.5">
            {!person.invited && (
              <span className={`text-[11.5px] font-bold px-2 py-1 rounded-lg ${ROLE_META[person.role].pill}`}>
                {ROLE_META[person.role].label}
              </span>
            )}
            {!person.invited && (
              <span className="text-[12px] font-semibold px-2 py-1 rounded-lg bg-white ring-1 ring-line text-ink-2 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                {meta.label}
                {status !== 'available' && <span className="font-normal text-ink-3">· {meta.hint}</span>}
              </span>
            )}
            {pendingOffboard && (
              <span className="text-[12px] font-semibold px-2 py-1 rounded-lg bg-danger-50 text-danger flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Offboarding awaiting CEO
              </span>
            )}
          </div>
          {!person.invited && !presenceLive && !isYou && (
            <p className="text-[11.5px] text-ink-3 mt-2">Status shown as last set on their profile.</p>
          )}
        </div>

        {/* Quick actions */}
        {!isYou && (
          <div className="grid grid-cols-4 gap-2">
            {actions.map(({ key, label, icon: Icon, href }) =>
              href ? (
                <a
                  key={key}
                  href={href}
                  target={key === 'whatsapp' ? '_blank' : undefined}
                  rel={key === 'whatsapp' ? 'noopener noreferrer' : undefined}
                  className="h-[68px] rounded-2xl bg-white ring-1 ring-line shadow-card hover:ring-gold/50 hover:shadow-soft flex flex-col items-center justify-center gap-1.5 text-[12.5px] font-semibold text-ink transition"
                >
                  <Icon className="w-[18px] h-[18px] text-gold-text" />
                  {label}
                </a>
              ) : (
                <span
                  key={key}
                  aria-disabled="true"
                  className="h-[68px] rounded-2xl bg-white/60 ring-1 ring-line flex flex-col items-center justify-center gap-1.5 text-[12.5px] font-semibold text-ink-3 cursor-not-allowed"
                >
                  <Icon className="w-[18px] h-[18px]" />
                  {label}
                </span>
              )
            )}
            {!person.invited && (
              <button
                onClick={() => downloadVCard(person)}
                title="Download a contact card for your phone or Outlook"
                className="h-[68px] rounded-2xl bg-white ring-1 ring-line shadow-card hover:ring-gold/50 hover:shadow-soft flex flex-col items-center justify-center gap-1.5 text-[12.5px] font-semibold text-ink transition"
              >
                <Download className="w-[18px] h-[18px] text-gold-text" />
                Save
              </button>
            )}
          </div>
        )}

        {isYou && onEditProfile && (
          <button
            onClick={onEditProfile}
            className="w-full h-11 rounded-xl bg-white ring-1 ring-line shadow-card hover:ring-gold/50 text-sm font-semibold text-ink flex items-center justify-center gap-2 transition"
          >
            <Pencil className="w-4 h-4 text-gold-text" />
            Edit my profile
          </button>
        )}

        {/* Activity */}
        {activity && !activity.lastMessage && activity.openTasks.length === 0 && (
          <div className="rounded-2xl bg-white ring-1 ring-line px-4 py-3 flex items-center gap-3 text-[13px] text-ink-3">
            <Activity className="w-4 h-4 shrink-0" />
            No recent activity or open tasks in topics you can see.
          </div>
        )}
        {activity && (activity.lastMessage || activity.openTasks.length > 0) && (
          <div className="rounded-2xl bg-white ring-1 ring-line shadow-card overflow-hidden">
            <div className="px-4 py-3 flex items-start gap-3 border-b border-line">
              <Activity className="w-4 h-4 text-ink-3 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 text-[13px] leading-relaxed">
                {activity.lastMessage ? (
                  <>
                    <span className="text-ink">
                      Last posted <span className="font-semibold">{ago(activity.lastMessage.at)}</span>
                    </span>
                    <span className="text-ink-3"> in </span>
                    {onOpenTopic ? (
                      <button
                        onClick={() => onOpenTopic(activity.lastMessage!.topic_id)}
                        className="font-semibold text-ink hover:text-gold-text hover:underline underline-offset-2 text-left"
                      >
                        {activity.lastMessage.topic_title}
                      </button>
                    ) : (
                      <span className="font-semibold text-ink">{activity.lastMessage.topic_title}</span>
                    )}
                    <div className="text-[12px] text-ink-3">
                      {activity.lastMessage.group_name.replace(/^#?/, '#')} · {activity.messagesLast30d}{' '}
                      {activity.messagesLast30d === 1 ? 'message' : 'messages'} in the last 30 days
                    </div>
                  </>
                ) : (
                  <span className="text-ink-3">No messages in topics you can see.</span>
                )}
              </div>
            </div>
            <div className="px-4 pt-3 pb-1 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-ink-3">
              <ListChecks className="w-3.5 h-3.5" />
              {isYou ? 'On your plate' : 'Working on'}
              <span className="tabular font-semibold">{activity.openTasks.length}</span>
            </div>
            {activity.openTasks.length === 0 ? (
              <p className="px-4 pb-3 pt-1 text-[13px] text-ink-3">No open tasks in topics you can see.</p>
            ) : (
              <ul className="pb-1.5">
                {activity.openTasks.slice(0, 4).map((t) => {
                  const due = dueLabel(t.due_date);
                  const inner = (
                    <>
                      <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${t.status === 'in_progress' ? 'bg-gold' : 'bg-line-strong'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium text-ink leading-snug">{t.title}</span>
                        <span className="block text-[11.5px] text-ink-3 truncate mt-0.5">
                          {t.status === 'in_progress' ? 'In progress' : 'To do'}
                          {due && <span className={due.tone}> · {due.text}</span>}
                          <span> · {t.topic_title}</span>
                        </span>
                      </span>
                      {onOpenTopic && <ArrowUpRight className="w-4 h-4 text-ink-3 opacity-0 group-hover:opacity-100 shrink-0 mt-0.5 transition" />}
                    </>
                  );
                  return (
                    <li key={t.id}>
                      {onOpenTopic ? (
                        <button
                          onClick={() => onOpenTopic(t.topic_id)}
                          title="Open the topic"
                          className="group w-full text-left px-4 py-2 flex items-start gap-2.5 hover:bg-canvas transition"
                        >
                          {inner}
                        </button>
                      ) : (
                        <div className="px-4 py-2 flex items-start gap-2.5">{inner}</div>
                      )}
                    </li>
                  );
                })}
                {activity.openTasks.length > 4 && (
                  <li className="px-4 py-1.5 text-[12px] text-ink-3">+{activity.openTasks.length - 4} more</li>
                )}
              </ul>
            )}
          </div>
        )}

        {/* Contact */}
        <div className="rounded-2xl bg-white ring-1 ring-line shadow-card divide-y divide-line">
          <InfoRow icon={Mail} label="Email" value={person.email} onCopy={() => copy('email', person.email)} copied={copied === 'email'} />
          {!person.invited && (
            <InfoRow
              icon={Phone}
              label="Phone"
              value={hasPhone(person.phone) ? person.phone : ''}
              mono
              onCopy={hasPhone(person.phone) ? () => copy('phone', person.phone) : undefined}
              copied={copied === 'phone'}
            />
          )}
          {!person.invited && <InfoRow icon={MapPin} label="Based in" value={person.city} />}
          {!person.invited && joined && <InfoRow icon={CalendarDays} label="On 5M BBOX since" value={joined} />}
        </div>

        {/* Groups */}
        {!person.invited && (
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-ink-3 mb-2 flex items-center gap-2">
              Groups <span className="tabular font-semibold">{groups.length}</span>
            </h4>
            {groups.length ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {[...groups].sort((a, b) => Number(shared.has(b)) - Number(shared.has(a))).map((g) => (
                    <span
                      key={g}
                      title={shared.has(g) ? 'You’re both in this group' : undefined}
                      className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[12.5px] font-medium ${
                        shared.has(g) ? 'bg-gold-50 ring-1 ring-gold/40 text-gold-text' : 'bg-white ring-1 ring-line text-ink-2'
                      }`}
                    >
                      <Hash className={`w-3 h-3 ${shared.has(g) ? 'text-gold-text' : 'text-ink-3'}`} />
                      {g.replace(/^#/, '')}
                    </span>
                  ))}
                </div>
                {!isYou && (
                  <p className="text-[12px] text-ink-3 mt-2">
                    {shared.size
                      ? `You’re both in ${shared.size} ${shared.size === 1 ? 'group' : 'groups'}, shown in gold.`
                      : 'You don’t share any groups yet.'}
                  </p>
                )}
              </>
            ) : (
              <p className="text-[13px] text-ink-3">Not in any groups yet.</p>
            )}
          </div>
        )}

        {/* Offboarding */}
        {showOffboard && !pendingOffboard && (
          <div className="rounded-2xl ring-1 ring-line bg-white overflow-hidden">
            {!offboarding ? (
              <button
                onClick={() => setOffboarding(true)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-danger-50/50 transition"
              >
                <span className="w-9 h-9 rounded-xl bg-danger-50 text-danger flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-[18px] h-[18px]" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-ink">Start offboarding</span>
                  <span className="block text-[12.5px] text-ink-3">Needs the CEO’s approval before anything changes</span>
                </span>
                <ChevronRight className="w-4 h-4 text-ink-3" />
              </button>
            ) : (
              <form onSubmit={submitOffboard} className="p-4 space-y-3 bg-danger-50/40">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-danger" />
                  <span className="text-sm font-bold text-ink">Offboard {person.full_name.split(' ')[0]}?</span>
                </div>
                <p className="text-[12.5px] text-ink-2 leading-relaxed">
                  This sends a request to the CEO. {person.full_name.split(' ')[0]} keeps full access until it’s approved
                  {groups.length ? `, then is removed from ${groups.length} ${groups.length === 1 ? 'group' : 'groups'}` : ''}.
                </p>
                <div>
                  <label htmlFor="offboard-reason" className="block text-[12px] font-semibold text-ink-2 mb-1">
                    Reason
                  </label>
                  <textarea
                    id="offboard-reason"
                    rows={3}
                    autoFocus
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Resigned — last working day 31 Dec. Hand over render farm access to Vikram."
                    className="w-full rounded-xl bg-white border border-line px-3 py-2 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-danger focus:ring-2 focus:ring-danger/15 resize-none"
                  />
                  <p className="text-[11.5px] text-ink-3 mt-1">
                    {reason.trim().length < 10 ? 'A short reason helps the CEO decide (at least 10 characters).' : 'The CEO will see this.'}
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOffboarding(false);
                      setReason('');
                    }}
                    className="btn-secondary h-9 px-3.5 text-sm rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy || reason.trim().length < 10}
                    className="h-9 px-3.5 text-sm font-semibold rounded-xl bg-danger text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    Send to CEO
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
  mono,
  onCopy,
  copied,
}: {
  icon: React.ElementType;
  label: string;
  value?: string;
  mono?: boolean;
  onCopy?: () => void;
  copied?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Icon className="w-4 h-4 text-ink-3 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-[11.5px] text-ink-3">{label}</div>
        <div className={`text-sm text-ink truncate ${mono ? 'tabular' : ''} ${value ? '' : 'text-ink-3 italic'}`}>{value || 'Not added'}</div>
      </div>
      {onCopy && value && (
        <button
          onClick={onCopy}
          aria-label={`Copy ${label.toLowerCase()}`}
          title={copied ? 'Copied' : 'Copy'}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition shrink-0 ${copied ? 'text-ok bg-ok-50' : 'text-ink-3 hover:bg-canvas hover:text-ink'}`}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        </button>
      )}
    </div>
  );
}

/* ───────────────────────── Invite form ───────────────────────── */

function InviteForm({
  onBack,
  onInvited,
  existingEmails,
}: {
  onBack: () => void;
  /** Demo: the new person. Live: null, with the message to show. */
  onInvited: (p: Profile | null, extra: string) => void;
  existingEmails: string[];
}) {
  const me = bboxStore.getCurrentUser();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState<OrgRole>('MEMBER');
  const [city, setCity] = useState('Hyderabad');
  const [dept, setDept] = useState(DEFAULT_DEPARTMENTS[0].slug);
  const [phone, setPhone] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const duplicate = emailOk && existingEmails.includes(email.trim().toLowerCase());
  const ready = name.trim().length >= 2 && emailOk && !duplicate && title.trim().length >= 2;

  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setAvatar(await fileToSquareDataUrl(file, 320));
    } catch (err: any) {
      setError(err?.message || 'Could not use that image.');
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      if (!DEMO) {
        const res = await fetch('/api/invitations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fullName: name.trim(), email: email.trim(), departmentSlug: dept, role, title: title.trim() }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not send the invitation.');
        const who = name.trim();
        if (json.outcome === 'joined') onInvited(null, `${who} already had a 5M BBOX login and has been added as ${ROLE_META[role].label}.`);
        else if (json.emailSent) onInvited(null, `${who} is invited. An email is on its way to ${email.trim()}.`);
        else onInvited(null, json.warning || `${who} is invited.`);
        return;
      }
      const extra = '';
      const person = bboxStore.inviteEmployee({
        full_name: name.trim(),
        email: email.trim(),
        designation: title.trim(),
        role,
        city: city.trim() || undefined,
        phone: phone.trim() || undefined,
        avatar_url: avatar || undefined,
      });
      onInvited(person, extra);
    } catch (err: any) {
      setError(err?.message || 'Could not send the invitation.');
    } finally {
      setBusy(false);
    }
  };

  const field =
    'w-full h-11 rounded-xl bg-white border border-line px-3 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 transition';

  return (
    <form onSubmit={submit} className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 pt-4 pb-6">
        <button type="button" onClick={onBack} className="md:hidden -ml-1.5 mb-2 h-8 pr-2 flex items-center gap-0.5 text-sm font-semibold text-ink-2">
          <ChevronLeft className="w-5 h-5" />
          People
        </button>
        <div className="flex items-center gap-4">
          <input ref={fileRef} type="file" accept={ACCEPT_IMAGES} className="hidden" onChange={pickPhoto} aria-label="Choose a photo" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="relative w-20 h-20 rounded-full shrink-0 bg-white ring-1 ring-line shadow-card overflow-hidden flex items-center justify-center text-ink-3 hover:text-gold-text transition"
            aria-label={avatar ? 'Change photo' : 'Add photo'}
          >
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" className="w-full h-full object-cover" />
            ) : name.trim() ? (
              <Avatar name={name.trim()} size="xl" />
            ) : (
              <Camera className="w-5 h-5" />
            )}
          </button>
          <div className="min-w-0">
            <h3 className="text-lg font-extrabold tracking-tight text-ink">Invite someone</h3>
            <p className="text-[13px] text-ink-3">They’ll get access to 5M BBOX and join the general group. Photo is optional.</p>
          </div>
        </div>

        {error && (
          <div className="mt-4 px-3 py-2.5 rounded-xl text-[13px] bg-danger-50 text-danger flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-4">
          <Field label="Full name" htmlFor="inv-name">
            <input id="inv-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ananya Rao" className={field} />
          </Field>
          <Field
            label="Work email"
            htmlFor="inv-email"
            hint={duplicate ? 'Someone with this email is already here.' : email && !emailOk ? 'That doesn’t look like an email yet.' : undefined}
            bad={duplicate || (!!email && !emailOk)}
          >
            <input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ananya@5mcollective.in" className={field} />
          </Field>
          <Field label="Job title" htmlFor="inv-title">
            <input id="inv-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Senior Producer" className={field} />
          </Field>
          {!DEMO && (
            <Field label="Department" htmlFor="inv-dept">
              <DepartmentSelect id="inv-dept" value={dept} onChange={setDept} className={field} allowCreate />
            </Field>
          )}
          <Field label="Based in" htmlFor="inv-city">
            <input id="inv-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Hyderabad" className={field} />
          </Field>
          <Field label="Phone" htmlFor="inv-phone" hint="Optional">
            <input id="inv-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98480 12345" className={field} />
          </Field>
        </div>

        <fieldset className="mt-5">
          <legend className="text-[12.5px] font-semibold text-ink-2 mb-2">Access level</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                ['MEMBER', 'Member', 'Takes part in their groups and topics'],
                ['HOD', 'Head of department', 'Can invite people and manage groups'],
              ] as const
            ).filter(([value]) => DEMO || value === 'MEMBER' || me.role === 'CEO').map(([value, label, hint]) => (
              <label
                key={value}
                className={`cursor-pointer rounded-xl px-3.5 py-3 ring-1 transition flex items-start gap-3 ${
                  role === value ? 'ring-2 ring-gold bg-gold-50/60' : 'ring-line bg-white hover:ring-line-strong'
                }`}
              >
                <input type="radio" name="inv-role" value={value} checked={role === value} onChange={() => setRole(value)} className="mt-1 accent-[#B8862F]" />
                <span>
                  <span className="block text-sm font-semibold text-ink">{label}</span>
                  <span className="block text-[12px] text-ink-3">{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="shrink-0 px-5 sm:px-7 py-3 border-t border-line bg-white flex items-center justify-end gap-2 pb-safe">
        <button type="button" onClick={onBack} className="btn-secondary h-10 px-4 text-sm rounded-xl">
          Cancel
        </button>
        <button type="submit" disabled={!ready || busy} className="btn-primary h-10 px-4 text-sm rounded-xl inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed">
          <Send className="w-4 h-4" />
          {busy ? 'Sending…' : 'Send invite'}
        </button>
      </div>
    </form>
  );
}

/* ───────────────────────── Departments ───────────────────────── */

function DepartmentsPanel({ onBack, onCreated }: { onBack: () => void; onCreated: (name: string) => void }) {
  const { departments, loading } = useDepartments();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const field =
    'w-full h-11 rounded-xl bg-white border border-line px-3 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 transition';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || name.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      const dept = await createDepartment(name, description);
      setName('');
      setDescription('');
      onCreated(dept.name);
    } catch (err: any) {
      setError(err?.message || 'Could not create the department.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 pt-4 pb-6">
      <button type="button" onClick={onBack} className="md:hidden -ml-1.5 mb-2 h-8 pr-2 flex items-center gap-0.5 text-sm font-semibold text-ink-2">
        <ChevronLeft className="w-5 h-5" />
        People
      </button>
      <div className="flex items-center gap-3 pr-10">
        <div className="w-11 h-11 rounded-xl bg-white ring-1 ring-line shadow-card flex items-center justify-center text-gold-text shrink-0">
          <Building2 className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-lg font-extrabold tracking-tight text-ink">Departments</h3>
          <p className="text-[13px] text-ink-3">Anyone in the team can add a department. New ones appear wherever you pick a department.</p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 rounded-2xl bg-white ring-1 ring-line shadow-card p-4 space-y-3">
        <p className="text-[12.5px] font-semibold text-ink-2">New department</p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Sound & Post-production"
          aria-label="Department name"
          maxLength={150}
          className={field}
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What it does (optional)"
          aria-label="Department description"
          className={field}
        />
        {error && (
          <div className="px-3 py-2 rounded-xl text-[13px] bg-danger-50 text-danger flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={busy || name.trim().length < 2}
          className="btn-gold w-full h-11 rounded-xl text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Create department
        </button>
      </form>

      <div className="mt-5 text-[11px] font-bold uppercase tracking-wider text-ink-3 flex items-center gap-2">
        All departments <span className="tabular font-semibold">{departments.length}</span>
        {loading && <Loader2 className="w-3 h-3 animate-spin" />}
      </div>
      <ul className="mt-2 rounded-2xl bg-white ring-1 ring-line shadow-card divide-y divide-line overflow-hidden">
        {departments.map((d) => (
          <li key={d.slug} className="px-4 py-3">
            <p className="text-sm font-semibold text-ink">{d.name}</p>
            {d.description && <p className="text-[12.5px] text-ink-3 mt-0.5">{d.description}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Field({ label, htmlFor, hint, bad, children }: { label: string; htmlFor: string; hint?: string; bad?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-[12.5px] font-semibold text-ink-2 mb-1">
        {label}
      </label>
      {children}
      {hint && <p className={`text-[11.5px] mt-1 ${bad ? 'text-danger' : 'text-ink-3'}`}>{hint}</p>}
    </div>
  );
}
