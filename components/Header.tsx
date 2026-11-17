import React from 'react';
import { ChevronDown, Bell, Search, UserCheck, Camera, Shield } from 'lucide-react';
import { Profile, OrgRole } from '@/types';

interface HeaderProps {
  currentUser: Profile;
  profiles: Profile[];
  onRoleSwitch: (role: OrgRole) => void;
  pendingCeoApprovalsCount: number;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  onOpenTeamDirectory: () => void;
  onOpenEditProfile?: () => void;
  onSearchClick: () => void;
}

export function Header({
  currentUser,
  profiles,
  onRoleSwitch,
  pendingCeoApprovalsCount,
  unreadNotificationsCount,
  onOpenNotifications,
  onOpenTeamDirectory,
  onOpenEditProfile,
  onSearchClick,
}: HeaderProps) {
  return (
    <header className="h-15 border-b border-slate-800/80 bg-[#080D18]/95 backdrop-blur-md px-4 md:px-6 flex items-center justify-between shrink-0 select-none z-30 shadow-sm">
      {/* Brand & Organization Identity */}
      <div className="flex items-center gap-3.5">
        <div className="relative group">
          <div className="w-9 h-9 rounded-full bg-white p-0.5 ring-2 ring-amber-500/30 flex items-center justify-center shadow-md shadow-amber-500/10 shrink-0 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/5m-collective-logo.png"
              alt="5M Collective"
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-[#080D18]" title="Enterprise Workspace Online" />
        </div>

        <div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-slate-100 text-sm tracking-tight font-sans">
              5MC BBOX
            </span>
            <span className="text-[10px] font-mono tracking-wider font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
              5M COLLECTIVE
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium leading-none mt-0.5 flex items-center gap-1.5">
            <span>Official Communication & Decision Hub</span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">Hyderabad HQ</span>
          </p>
        </div>
      </div>

      {/* Global Search Bar (Linear / Superhuman style) */}
      <div className="hidden md:flex items-center">
        <button
          onClick={onSearchClick}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#050811] border border-slate-800/80 hover:border-slate-700 text-slate-400 hover:text-slate-200 text-xs w-72 transition shadow-inner group"
        >
          <Search className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400 transition" />
          <span className="flex-1 text-left text-[11px]">Search subjects, decisions, files...</span>
          <kbd className="text-[10px] bg-slate-900 border border-slate-700/80 px-1.5 py-0.5 rounded text-slate-400 font-mono">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Controls: Alerts, Governance Role Switcher, Notifications, User */}
      <div className="flex items-center gap-3">
        {/* CEO Pending Offboard Verification Alert */}
        {currentUser.role === 'CEO' && pendingCeoApprovalsCount > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-950/70 border border-amber-500/40 text-amber-300 text-xs font-mono animate-pulse">
            <UserCheck className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-semibold">{pendingCeoApprovalsCount} Req</span>
          </div>
        )}

        {/* Role Switcher Pill Container */}
        <div className="relative flex items-center bg-[#050811] border border-slate-800/80 rounded-lg p-0.5 gap-0.5 shadow-inner">
          <span className="text-[10px] font-mono text-slate-400 uppercase px-1.5 hidden sm:inline">
            Role:
          </span>
          {(['CEO', 'HOD', 'HR', 'MEMBER'] as OrgRole[]).map((r) => {
            const isCurrent = currentUser.role === r;
            return (
              <button
                key={r}
                onClick={() => onRoleSwitch(r)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition ${
                  isCurrent
                    ? r === 'CEO'
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : r === 'HOD'
                      ? 'bg-slate-800 text-amber-300 border border-amber-500/40 shadow-sm'
                      : r === 'HR'
                      ? 'bg-rose-950 text-rose-300 border border-rose-800/80 shadow-sm'
                      : 'bg-slate-800 text-slate-200 border border-slate-700 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>

        {/* Notification Bell */}
        {onOpenNotifications && (
          <button
            onClick={onOpenNotifications}
            className="w-8 h-8 rounded-lg bg-[#050811] border border-slate-800/80 hover:border-slate-700 hover:bg-slate-800/50 flex items-center justify-center text-slate-400 hover:text-amber-400 relative transition"
            title="Open Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount !== undefined && unreadNotificationsCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 absolute top-1.5 right-1.5 ring-2 ring-[#080D18]" />
            )}
          </button>
        )}

        {/* User Identity Pill (Click opens Edit Profile & Photo) */}
        <button
          onClick={onOpenEditProfile || onOpenTeamDirectory}
          className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg bg-[#050811] border border-slate-800/80 hover:border-amber-500/40 hover:bg-slate-800/40 transition group text-left shadow-sm"
          title="Edit Profile & Photo"
        >
          <div className="relative w-7 h-7 rounded-full bg-slate-800 ring-1 ring-slate-700 group-hover:ring-amber-500/50 overflow-hidden shrink-0 transition">
            {currentUser.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentUser.avatar_url}
                alt={currentUser.full_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-amber-400 flex items-center justify-center h-full">
                {currentUser.full_name[0]}
              </span>
            )}
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
              <Camera className="w-3 h-3 text-amber-300" />
            </div>
          </div>

          <div className="hidden lg:block">
            <p className="text-xs font-semibold text-slate-200 leading-tight group-hover:text-amber-300 transition truncate max-w-[120px]">
              {currentUser.full_name}
            </p>
            <div className="flex items-center gap-1 leading-none mt-0.5">
              <span className="text-[10px] text-slate-400 font-mono truncate max-w-[90px]">
                {currentUser.designation}
              </span>
            </div>
          </div>

          <ChevronDown className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400 ml-0.5 transition" />
        </button>
      </div>
    </header>
  );
}
