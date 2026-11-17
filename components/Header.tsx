import React from 'react';
import { ChevronDown, Bell, Search, UserCheck, Camera } from 'lucide-react';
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
    <header className="h-14 border-b border-[#1E293B] bg-[#0A0F1D] px-4 md:px-6 flex items-center justify-between shrink-0 select-none z-20">
      {/* Brand & 5M Collective Logo */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-white p-0.5 flex items-center justify-center shadow-md shadow-amber-500/10 border border-amber-500/20 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/5m-collective-logo.png"
            alt="5M Collective"
            className="w-full h-full object-contain"
          />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-100 text-sm tracking-tight font-sans">
              5MC BBOX
            </span>
            <span className="text-[10px] text-amber-400 font-mono px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/40 font-semibold tracking-wider">
              5M COLLECTIVE
            </span>
          </div>
          <p className="text-[10px] text-slate-400 leading-none truncate max-w-[150px] md:max-w-none">
            Official Communication, Decisions & Document Vault
          </p>
        </div>
      </div>

      {/* Global Search Trigger */}
      <div className="hidden md:flex items-center">
        <button
          onClick={onSearchClick}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#080D1A] border border-[#1E293B] hover:border-slate-700 text-slate-400 hover:text-slate-200 text-xs w-64 transition"
        >
          <Search className="w-3.5 h-3.5 text-slate-500" />
          <span className="flex-1 text-left">Search subjects, files or tags...</span>
          <kbd className="text-[10px] bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded text-slate-400 font-mono">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Governance & Role Switcher */}
      <div className="flex items-center gap-3">
        {/* CEO Pending Approvals Alert Badge */}
        {currentUser.role === 'CEO' && pendingCeoApprovalsCount > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-950/80 border border-amber-800/60 text-amber-300 text-xs font-mono animate-pulse">
            <UserCheck className="w-3.5 h-3.5" />
            <span>{pendingCeoApprovalsCount} Removal Req</span>
          </div>
        )}

        {/* Quick Role Switcher Pill */}
        <div className="relative flex items-center bg-[#080D1A] border border-[#1E293B] rounded-lg p-1 gap-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase px-1.5 hidden sm:inline">Role:</span>
          {(['CEO', 'HOD', 'HR', 'MEMBER'] as OrgRole[]).map((r) => (
            <button
              key={r}
              onClick={() => onRoleSwitch(r)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition ${
                currentUser.role === r
                  ? r === 'CEO'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                    : r === 'HOD'
                    ? 'bg-slate-700 text-amber-300 border border-amber-500/40 font-bold shadow-sm'
                    : r === 'HR'
                    ? 'bg-rose-950 text-rose-300 border border-rose-800 font-bold shadow-sm'
                    : 'bg-slate-800 text-slate-200 border border-slate-700 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Notification Bell */}
        {onOpenNotifications && (
          <button
            onClick={onOpenNotifications}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 relative transition"
            title="Open Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount !== undefined && unreadNotificationsCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 absolute top-1 right-1"></span>
            )}
          </button>
        )}

        {/* Current User Identity & Profile Upload Action */}
        <div className="flex items-center gap-1">
          <button
            onClick={onOpenEditProfile || onOpenTeamDirectory}
            className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-lg hover:bg-slate-800/60 transition group text-left border border-transparent hover:border-slate-800"
            title="Edit Profile & Photo"
          >
            <div className="relative w-7 h-7 rounded-full bg-slate-800 border border-slate-700 overflow-hidden shrink-0 group-hover:border-amber-500/50 transition">
              {currentUser.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={currentUser.avatar_url} alt={currentUser.full_name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs font-bold text-slate-300 flex items-center justify-center h-full">
                  {currentUser.full_name[0]}
                </span>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                <Camera className="w-3 h-3 text-amber-300" />
              </div>
            </div>
            <div className="hidden lg:block">
              <p className="text-xs font-semibold text-slate-200 leading-tight group-hover:text-amber-300 transition">
                {currentUser.full_name}
              </p>
              <p className="text-[10px] text-slate-400 leading-none">{currentUser.designation}</p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-300 ml-0.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
