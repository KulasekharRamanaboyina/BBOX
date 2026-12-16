import { navigateDropdown } from '@/components/ui/dropdownKeys';
import React, { useEffect, useRef, useState } from 'react';
import { BriefcaseBusiness, LayoutGrid, SlidersHorizontal, AlertCircle, ShieldCheck, CheckSquare, UserCheck, FolderOpen, History, Settings, ChevronDown, Bell, Search, LogOut, Menu, UserCircle2, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Profile, OrgRole } from '@/types';
import { Avatar } from './ui/Avatar';
import { useSelfStatusLabel } from './Presence/StatusDialog';

interface HeaderProps {
  currentUser: Profile;
  profiles: Profile[];
  onRoleSwitch: (role: OrgRole) => void;
  activeSmartView: string | null;
  onSelectSmartView: (view: string) => void;
  attentionCount: number;
  approvalsCount: number;
  tasksCount: number;
  pendingCeoApprovalsCount: number;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  onOpenTeamDirectory: () => void;
  onOpenEditProfile?: () => void;
  onOpenStatus?: () => void;
  onSearchClick: () => void;
  onOpenWorkspaces?: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

export async function signOut() {
  try {
    const supabase = createClient();
    await supabase.auth.signOut();
  } finally {
    if (typeof window !== 'undefined') {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith('sb-') || k.startsWith('bbox_'))
        .forEach((k) => window.localStorage.removeItem(k));
      window.location.href = '/login';
    }
  }
}

export function Header({
  currentUser,
  profiles,
  activeSmartView,
  onSelectSmartView,
  attentionCount,
  approvalsCount,
  tasksCount,
  pendingCeoApprovalsCount,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onOpenTeamDirectory,
  onOpenEditProfile,
  onOpenStatus,
  onSearchClick,
  onOpenWorkspaces,
  sidebarCollapsed,
  onToggleSidebar,
}: HeaderProps) {
  const statusLabel = useSelfStatusLabel();
  const [open, setOpen] = useState<string | null>(null);
  const menuOpen = open === 'account';
  const [shortcut, setShortcut] = useState('Ctrl K');
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)) {
      setShortcut('⌘K');
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const trigger = headerRef.current?.querySelector<HTMLButtonElement>('[data-dropdown] > button[aria-expanded="true"]');
    const dismiss = (e: Event) => {
      if (!trigger?.closest('[data-dropdown]')?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(null);
        trigger?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const sections = [
    {
      label: 'My Work',
      icon: BriefcaseBusiness,
      badge: attentionCount + approvalsCount + tasksCount,
      items: [
        { view: 'action_required', label: 'Needs attention', icon: AlertCircle, count: attentionCount },
        { view: 'approval_centre', label: 'Approvals', icon: ShieldCheck, count: approvalsCount },
        { view: 'my_actions', label: 'My tasks', icon: CheckSquare, count: tasksCount },
      ],
    },
    {
      label: 'Workspace',
      icon: LayoutGrid,
      badge: 0,
      items: [
        { view: 'file_library', label: 'Files', icon: FolderOpen },
        { view: 'directory', label: 'Team directory', icon: Users, count: profiles.length },
      ],
    },
    {
      label: 'Admin',
      icon: SlidersHorizontal,
      badge: currentUser.role === 'CEO' ? pendingCeoApprovalsCount : 0,
      items: [
        ...(currentUser.role === 'CEO' || currentUser.role === 'HOD' ? [
          { view: 'audit_logs', label: 'Activity log', icon: History },
        ] : []),
        { view: 'org_settings', label: 'Settings', icon: Settings },
        ...(currentUser.role === 'CEO' ? [
          { view: 'ceo_approvals', label: 'Offboarding sign-off', icon: UserCheck, count: pendingCeoApprovalsCount },
        ] : []),
      ],
    },
  ];

  const currentView = activeSmartView === 'shared_files' ? 'file_library' : activeSmartView;
  function dropdown(label: string, groups: typeof sections, mobile = false) {
    const expanded = open === label;
    const Icon = groups[0].icon;
    const active = groups.some(group => group.items.some(item => item.view === currentView));
    const highlighted = expanded || (active && !sections.some(section => section.label === open));
    const badge = groups.reduce((total, group) => total + group.badge, 0);
    return (
      <div key={label} data-dropdown className={mobile ? 'md:hidden' : 'relative hidden md:block'}>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setOpen(expanded ? null : label)}
          className={`flex items-center gap-1.5 rounded-[10px] h-10 md:h-9 px-2 lg:px-3 xl:gap-2 text-[13px] font-semibold transition-colors ${
            highlighted
              ? 'bg-[#F7AD3F] text-midnight shadow-[0_1px_3px_rgba(121,76,0,0.18)]'
              : 'text-white/90 hover:bg-white/10 hover:text-white max-md:bg-white/10'
          }`}
        >
          {!mobile && <Icon className="hidden min-[1160px]:block w-4 h-4" />}
          {label}
          {badge > 0 && (
            <span className={`rounded-full text-[11px] font-bold leading-[18px] min-w-[18px] px-1 text-center tabular ${highlighted ? "bg-navy text-white" : "bg-[#F7AD3F]/15 text-[#FFCA73]"}`}>
              {badge > 99 ? '99+' : badge}
            </span>
          )}
          <ChevronDown className={`w-3.5 h-3.5 opacity-70 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
        {expanded && (
          <div className={`dropdown-panel absolute top-full z-50 max-h-[calc(100dvh-5rem)] motion-safe:animate-slide-up ${
            mobile ? 'inset-x-3 mt-1' : 'left-0 mt-4 w-[268px]'
          }`}>
            {groups.map(group => (
              <div key={group.label}>
                {mobile && <h3 className="px-3 pt-3 pb-1 text-[11px] tracking-wider uppercase font-bold text-ink-3">{group.label}</h3>}
                {group.items.map(item => {
                  const selected = currentView === item.view;
                  const count = 'count' in item ? item.count : 0;
                  return (
                    <button
                      key={item.view}
                      type="button"
                      aria-current={selected ? 'page' : undefined}
                      onClick={() => {
                        setOpen(null);
                        if (item.view === 'directory') onOpenTeamDirectory();
                        else onSelectSmartView(item.view);
                      }}
                      className="dropdown-item"
                    >
                      <span className={`grid place-items-center w-8 h-8 rounded-lg ${selected ? "bg-[#F7AD3F]" : "bg-navy/5"}`}>
                        <item.icon className="w-4 h-4" />
                      </span>
                      {item.label}
                      {!!count && <span className="ml-auto rounded-full bg-navy/5 px-2 text-[11px] font-semibold leading-5 tabular">{count}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const iconBtn =
    'w-10 h-10 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 hover:text-white transition-colors relative';

  return (
    <header ref={headerRef} onKeyDown={navigateDropdown} className="bg-midnight [&_button:focus-visible]:outline-gold shrink-0 select-none z-30 sticky top-0 min-w-0">
      <div className="h-16 md:h-[68px] px-1.5 sm:px-3 md:px-4 lg:pl-0 xl:pr-6 flex items-center gap-0 sm:gap-2 md:gap-4 xl:gap-6">
        <div className="hidden lg:flex items-center shrink-0 w-[252px] xl:w-[244px]">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={`${sidebarCollapsed ? 'Expand' : 'Collapse'} sidebar (Ctrl + B)`}
            className="mx-[18px] grid h-9 w-9 place-items-center rounded-xl bg-white focus-visible:outline-offset-4"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/5m-collective-logo.png" alt="5M Collective" className="w-8 h-8 object-contain" />
          </button>
          <span className="font-extrabold text-[17px] text-white tracking-tight">5M BBOX</span>
        </div>
        <div className="flex items-center gap-2 min-w-0 shrink-0 lg:hidden max-md:mr-2">
          {onOpenWorkspaces && (
            <button type="button" onClick={onOpenWorkspaces} aria-label="Open navigation" className={iconBtn}>
              <Menu className="w-5 h-5" />
            </button>
          )}
          <div className="w-8 h-8 rounded-lg bg-white hidden min-[360px]:flex items-center justify-center shrink-0 overflow-hidden ring-1 ring-line-strong/70 shadow-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/5m-collective-logo.png" alt="5M Collective" className="w-full h-full object-contain p-0.5" />
          </div>
          <p className="hidden sm:block md:hidden min-[940px]:block whitespace-nowrap font-extrabold text-white text-[15px] tracking-tight">5M BBOX</p>
        </div>

        <nav aria-label="Workspace navigation" className="flex shrink-0 items-center gap-1 md:rounded-[14px] md:bg-white/[0.055] md:p-1 md:ring-1 md:ring-inset md:ring-white/10">
          {sections.map(section => dropdown(section.label, [section]))}
          {dropdown('Menu', sections, true)}
        </nav>

        {/* Search */}
        <div className="flex-1 flex md:justify-end min-w-0 [container-type:inline-size]">
          <button
            aria-label="Search workspace"
            aria-haspopup="dialog"
            onClick={onSearchClick}
            className="hidden md:flex items-center gap-2.5 h-11 pl-3.5 pr-2 rounded-xl bg-white border border-white hover:border-gold hover:ring-2 hover:ring-gold/30 text-navy/80 text-[13px] w-full min-w-0 max-w-md transition-colors group"
          >
            <Search className="w-[18px] h-[18px] shrink-0 text-navy" />
            <span className="flex-1 text-left truncate">Search<span className="hidden [@container(min-width:232px)]:inline"> 5M BBOX</span>…</span>
            <kbd className="hidden [@container(min-width:196px)]:block text-[11px] font-semibold bg-canvas border border-line px-2 py-1 rounded-lg font-sans text-navy">
              {shortcut}
            </kbd>
          </button>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1 shrink-0 md:pl-2 xl:pl-4 md:relative md:before:absolute md:before:left-0 md:before:h-6 md:before:w-px md:before:bg-white/15">
          <button onClick={onSearchClick} aria-label="Search" className={`${iconBtn} md:hidden text-[#F7AD3F]`}>
            <Search className="w-5 h-5" />
          </button>

          {onOpenNotifications && (
            <button
              onClick={onOpenNotifications}
              className={`${iconBtn} md:bg-white/[0.075] md:ring-1 md:ring-inset md:ring-white/10 md:rounded-full`}
              aria-label={
                unreadNotificationsCount > 0
                  ? `Notifications, ${unreadNotificationsCount} unread`
                  : 'Notifications'
              }
              title="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-0 right-0 min-w-[16px] h-4 px-1 rounded-full bg-[#E5484D] text-white text-[10px] font-bold leading-4 text-center ring-2 ring-midnight tabular">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>
          )}

          {/* Account menu */}
          <div className="relative ml-1 xl:ml-2" data-dropdown>
            <button
              onClick={() => setOpen(menuOpen ? null : 'account')}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account menu"
              className="flex items-center gap-2.5 h-11 pl-1 pr-1.5 sm:pr-2.5 rounded-xl hover:bg-white/10 aria-expanded:bg-white/10 transition-colors text-left"
            >
              <Avatar name={currentUser.full_name} src={currentUser.avatar_url} size="sm" className="ring-2 ring-white/20" dotRing="ring-midnight" presenceId={currentUser.id} />
              <div className="hidden xl:block min-w-0">
                <p className="text-[13px] font-semibold text-white leading-tight truncate max-w-[140px]">
                  {currentUser.full_name}
                </p>
                <p className="text-[11px] text-white/70 leading-tight truncate max-w-[140px]">
                  {currentUser.designation || currentUser.role}
                </p>
              </div>
              <ChevronDown className={`hidden sm:block w-4 h-4 text-white/65 transition ${menuOpen ? 'rotate-180' : ''}`} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-3 w-72 max-h-[calc(100dvh-5rem)] dropdown-panel z-50 motion-safe:animate-slide-up"
              >
                <div className="flex items-center gap-3 px-2.5 py-2.5 mb-1 border-b border-line">
                  <Avatar name={currentUser.full_name} src={currentUser.avatar_url} size="md" presenceId={currentUser.id} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">{currentUser.full_name}</p>
                    <p className="text-xs text-ink-3 truncate">{currentUser.email}</p>
                    <span className="inline-block mt-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-navy-50 text-navy">
                      {currentUser.role}
                    </span>
                  </div>
                </div>
                {onOpenStatus && statusLabel && (
                  <button
                    role="menuitem"
                    onClick={() => {
                      setOpen(null);
                      onOpenStatus();
                    }}
                    className="dropdown-item"
                  >
                    <span className="w-4 h-4 flex items-center justify-center">
                      <span className={`w-2.5 h-2.5 rounded-full ${statusLabel.dot}`} />
                    </span>
                    <span className="flex-1 text-left">
                      {statusLabel.label}
                      <span className="text-ink-3"> · {statusLabel.detail}</span>
                    </span>
                    <span className="text-xs font-medium text-navy">Change</span>
                  </button>
                )}
                {onOpenEditProfile && (
                  <button
                    role="menuitem"
                    onClick={() => {
                      setOpen(null);
                      onOpenEditProfile();
                    }}
                    className="dropdown-item"
                  >
                    <UserCircle2 className="w-4 h-4 text-ink-3" />
                    Edit profile &amp; photo
                  </button>
                )}
                <div className="my-1 border-t border-line" />
                <button
                  role="menuitem"
                  onClick={signOut}
                  aria-label="Sign Out"
                  className="dropdown-item text-danger"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
