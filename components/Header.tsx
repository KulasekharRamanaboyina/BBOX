import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Bell, Search, LogOut, Menu, UserCircle2, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Profile, OrgRole } from '@/types';
import { Avatar } from './ui/Avatar';
import { useSelfStatusLabel } from './Presence/StatusDialog';

interface HeaderProps {
  currentUser: Profile;
  profiles: Profile[];
  onRoleSwitch: (role: OrgRole) => void;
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
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onOpenTeamDirectory,
  onOpenEditProfile,
  onOpenStatus,
  onSearchClick,
  onOpenWorkspaces,
}: HeaderProps) {
  const statusLabel = useSelfStatusLabel();
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcut, setShortcut] = useState('Ctrl K');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)) {
      setShortcut('⌘K');
    }
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const iconBtn =
    'w-10 h-10 rounded-xl flex items-center justify-center text-ink-2 hover:bg-white hover:text-ink hover:shadow-soft transition-all relative';

  return (
    <header className="h-16 border-b border-line/80 glass px-3 md:px-5 flex items-center gap-3 shrink-0 select-none z-30 sticky top-0">
      {/* Brand (phones & tablets; on desktop the brand lives in the sidebar) */}
      <div className="flex items-center gap-2 min-w-0 shrink-0 lg:hidden">
        {onOpenWorkspaces && (
          <button type="button" onClick={onOpenWorkspaces} aria-label="Open navigation" className={iconBtn}>
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shrink-0 overflow-hidden ring-1 ring-line-strong/70 shadow-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/5m-collective-logo.png" alt="5M Collective" className="w-full h-full object-contain p-0.5" />
        </div>
        <p className="font-extrabold text-ink text-[15px] tracking-tight">BBOX</p>
      </div>

      {/* Search */}
      <div className="flex-1 flex justify-center lg:justify-start min-w-0">
        <button
          onClick={onSearchClick}
          className="hidden md:flex items-center gap-2.5 h-10 pl-3.5 pr-2 rounded-xl bg-white border border-line shadow-[0_1px_2px_rgba(11,28,48,0.04)] hover:border-line-strong hover:shadow-soft text-ink-3 text-sm w-full max-w-lg transition-all group"
        >
          <Search className="w-4 h-4 group-hover:text-navy transition" />
          <span className="flex-1 text-left truncate">Search topics, messages, files, people…</span>
          <kbd className="text-[11px] font-semibold bg-canvas border border-line px-1.5 py-0.5 rounded-md font-sans text-ink-3 shadow-[inset_0_-1px_0_rgba(11,28,48,0.06)]">
            {shortcut}
          </kbd>
        </button>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button onClick={onSearchClick} aria-label="Search" className={`${iconBtn} md:hidden`}>
          <Search className="w-5 h-5" />
        </button>

        {onOpenNotifications && (
          <button
            onClick={onOpenNotifications}
            className={iconBtn}
            aria-label={
              unreadNotificationsCount > 0
                ? `Notifications, ${unreadNotificationsCount} unread`
                : 'Notifications'
            }
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#E5484D] text-white text-[10px] font-bold leading-4 text-center ring-2 ring-white tabular">
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </button>
        )}

        {/* Account menu */}
        <div className="relative ml-1" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
            className="flex items-center gap-2.5 h-11 pl-1 pr-1.5 sm:pr-2.5 rounded-xl hover:bg-white hover:shadow-soft transition-all text-left"
          >
            <Avatar name={currentUser.full_name} src={currentUser.avatar_url} size="sm" presenceId={currentUser.id} />
            <div className="hidden lg:block min-w-0">
              <p className="text-[13px] font-semibold text-ink leading-tight truncate max-w-[140px]">
                {currentUser.full_name}
              </p>
              <p className="text-[11px] text-ink-3 leading-tight truncate max-w-[140px]">
                {currentUser.designation || currentUser.role}
              </p>
            </div>
            <ChevronDown className={`w-4 h-4 text-ink-3 transition ${menuOpen ? 'rotate-180' : ''}`} />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full mt-2 w-72 bg-white/95 backdrop-blur-xl border border-line rounded-2xl shadow-lift p-1.5 z-50 animate-slide-up"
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
                    setMenuOpen(false);
                    onOpenStatus();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-ink hover:bg-canvas transition"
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
                    setMenuOpen(false);
                    onOpenEditProfile();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-ink hover:bg-canvas transition"
                >
                  <UserCircle2 className="w-4 h-4 text-ink-3" />
                  Edit profile &amp; photo
                </button>
              )}
              <button
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenTeamDirectory();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-ink hover:bg-canvas transition"
              >
                <Users className="w-4 h-4 text-ink-3" />
                Team directory
              </button>
              <div className="my-1 border-t border-line" />
              <button
                role="menuitem"
                onClick={signOut}
                aria-label="Sign Out"
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-danger hover:bg-danger-50 transition"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
