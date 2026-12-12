import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  Hash,
  Plus,
  Lock,
  Inbox,
  AlertCircle,
  FolderOpen,
  Users,
  ShieldCheck,
  CheckSquare,
  History,
  Settings,
  UserCheck,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  Search,
  LogOut,
} from 'lucide-react';
import { Group, Profile } from '@/types';
import { Avatar } from './ui/Avatar';
import { GroupAvatar } from './ui/GroupAvatar';
import { bboxStore } from '@/lib/store';
import { useSelfStatusLabel } from './Presence/StatusDialog';
import { signOut } from './Header';

interface LeftRailProps {
  groups: Group[];
  allOrgGroups: Group[];
  selectedGroupId: string | null;
  activeSmartView: string | null;
  currentUser: Profile;
  onSelectGroup: (groupId: string) => void;
  onSelectSmartView: (view: string) => void;
  onOpenCreateGroup: () => void;
  onOpenTeamDirectory: () => void;
  pendingCeoApprovalsCount: number;
  attentionCount?: number;
  approvalsCount?: number;
  tasksCount?: number;
  staffCount?: number;
  /** Shown in the mobile drawer: renders a close button */
  onClose?: () => void;
  /** Desktop: icon-only rail */
  collapsed?: boolean;
  /** Desktop: true while the collapsed rail is temporarily expanded on hover */
  peeking?: boolean;
  onToggleCollapse?: () => void;
  onOpenProfile?: () => void;
  /** Per-group topic counts for the activity badges */
  groupStats?: Record<string, { open: number; attention: number }>;
}

const GROUPS_FOLD_KEY = 'bbox-ui:groups-folded';

const CollapsedCtx = createContext(false);

function NavItem({
  icon: Icon,
  label,
  active,
  onClick,
  badge,
  badgeTone = 'neutral',
}: {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick: () => void;
  badge?: number | string;
  badgeTone?: 'neutral' | 'gold' | 'danger';
}) {
  const collapsed = useContext(CollapsedCtx);
  const tones = {
    neutral: 'bg-white/10 text-white/70',
    gold: 'bg-gold text-midnight',
    danger: 'bg-[#E5484D] text-white',
  };
  const dotTones = { neutral: 'bg-white/50', gold: 'bg-gold', danger: 'bg-[#E5484D]' };
  const hasBadge = badge !== undefined && badge !== 0;

  return (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? (hasBadge ? `${label} (${badge})` : label) : undefined}
      title={collapsed ? label : undefined}
      className={`group relative w-full flex items-center h-9 rounded-lg text-[13.5px] transition-all duration-150 text-left ${
        collapsed ? 'justify-center px-0' : 'gap-3 px-3'
      } ${
        active
          ? 'bg-white/[0.09] text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
          : 'text-white/60 hover:bg-white/[0.05] hover:text-white'
      }`}
    >
      {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-gold shadow-[0_0_10px_rgba(229,169,60,0.7)]" />}
      <Icon
        className={`w-[18px] h-[18px] shrink-0 transition-colors ${active ? 'text-gold' : 'text-white/45 group-hover:text-white/80'}`}
        strokeWidth={active ? 2.2 : 1.9}
      />
      {collapsed ? (
        hasBadge && (
          <span className={`absolute top-1.5 right-2.5 w-2 h-2 rounded-full ring-2 ring-midnight ${dotTones[badgeTone]}`} />
        )
      ) : (
        <>
          <span className="flex-1 truncate">{label}</span>
          {hasBadge && (
            <span className={`tabular min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold leading-5 text-center ${tones[badgeTone]}`}>
              {badge}
            </span>
          )}
        </>
      )}
    </button>
  );
}

function SectionLabel({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  const collapsed = useContext(CollapsedCtx);
  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-1.5 mb-1.5">
        <div className="w-5 h-px bg-white/10 my-2.5" />
        {action}
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between pl-3 pr-1.5 mb-1.5 h-6">
      <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-white/35">{children}</span>
      {action}
    </div>
  );
}

export function LeftRail({
  groups,
  selectedGroupId,
  activeSmartView,
  currentUser,
  onSelectGroup,
  onSelectSmartView,
  onOpenCreateGroup,
  onOpenTeamDirectory,
  pendingCeoApprovalsCount,
  attentionCount = 0,
  approvalsCount = 0,
  tasksCount = 0,
  staffCount,
  onClose,
  collapsed = false,
  peeking = false,
  onToggleCollapse,
  onOpenProfile,
  groupStats = {},
}: LeftRailProps) {
  const statusLabel = useSelfStatusLabel();
  const [signingOut, setSigningOut] = useState(false);
  const [groupsFolded, setGroupsFolded] = useState(false);
  const [groupQuery, setGroupQuery] = useState('');
  useEffect(() => {
    try {
      setGroupsFolded(localStorage.getItem(GROUPS_FOLD_KEY) === '1');
    } catch {}
  }, []);
  const toggleGroupsFolded = () =>
    setGroupsFolded((v) => {
      try {
        localStorage.setItem(GROUPS_FOLD_KEY, v ? '0' : '1');
      } catch {}
      return !v;
    });
  const showGroupFilter = groups.length > 7;
  const q = groupQuery.trim().toLowerCase();
  const visibleGroups = q ? groups.filter((g) => g.name.toLowerCase().includes(q)) : groups;
  const groupsAttention = groups.reduce((n, g) => n + (groupStats[g.id]?.attention || 0), 0);
  const canCreateGroup = currentUser.role === 'CEO' || currentUser.role === 'HOD';
  const isLeader = currentUser.role === 'CEO' || currentUser.role === 'HOD';

  return (
    <CollapsedCtx.Provider value={collapsed}>
      <aside
        className={`${collapsed ? 'w-[72px]' : 'w-[268px]'} relative flex flex-col shrink-0 select-none h-full overflow-hidden transition-[width] duration-200 ease-out text-white
          bg-gradient-to-b from-[#0A2140] via-midnight to-midnight-950 ${peeking ? 'shadow-[8px_0_40px_-8px_rgba(4,16,31,0.55)]' : ''}`}
      >
        {/* Ambient gold glow */}
        <div aria-hidden className="pointer-events-none absolute -top-24 -left-16 w-64 h-64 rounded-full bg-gold/[0.08] blur-3xl" />

        {/* Brand */}
        <div className={`relative h-16 flex items-center shrink-0 ${collapsed ? 'justify-center' : 'px-4 gap-3'}`}>
          <button
            type="button"
            onClick={collapsed ? onToggleCollapse : undefined}
            tabIndex={collapsed && onToggleCollapse ? 0 : -1}
            aria-label={collapsed ? 'Expand sidebar' : undefined}
            className={`w-9 h-9 rounded-xl bg-white flex items-center justify-center shrink-0 overflow-hidden ring-1 ring-white/20 shadow-[0_4px_14px_-4px_rgba(229,169,60,0.5)] ${
              collapsed ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/5m-collective-logo.png" alt="5M Collective" className="w-full h-full object-contain p-0.5" />
          </button>
          {!collapsed && (
            <>
              <div className="flex-1 min-w-0 leading-tight">
                <p className="font-extrabold text-[15px] tracking-tight">BBOX</p>
                <p className="text-[11px] text-white/45 truncate">5M Collective</p>
              </div>
              {onClose ? (
                <button
                  onClick={onClose}
                  aria-label="Close navigation"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white/55 hover:bg-white/10 hover:text-white transition"
                >
                  <X className="w-[18px] h-[18px]" />
                </button>
              ) : (
                onToggleCollapse && (
                  <button
                    onClick={onToggleCollapse}
                    aria-label={peeking ? 'Expand sidebar' : 'Collapse sidebar'}
                    aria-expanded={!peeking}
                    title={`${peeking ? 'Keep sidebar open' : 'Collapse sidebar'} (Ctrl + B)`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-white/45 hover:bg-white/10 hover:text-white transition"
                  >
                    {peeking ? <PanelLeftOpen className="w-[18px] h-[18px]" /> : <PanelLeftClose className="w-[18px] h-[18px]" />}
                  </button>
                )
              )}
            </>
          )}
        </div>

        <nav
          className={`relative flex-1 overflow-y-auto overflow-x-hidden pb-4 pt-1 scrollbar-none ${collapsed ? 'px-3 space-y-1' : 'px-3 space-y-6'}`}
          aria-label="Main"
        >
          {/* Inbox */}
          <div className="space-y-0.5">
            <SectionLabel>Inbox</SectionLabel>
            <NavItem icon={Inbox} label="All topics" active={activeSmartView === 'all_topics'} onClick={() => onSelectSmartView('all_topics')} />
            <NavItem
              icon={AlertCircle}
              label="Needs attention"
              active={activeSmartView === 'action_required'}
              onClick={() => onSelectSmartView('action_required')}
              badge={attentionCount}
              badgeTone="gold"
            />
            <NavItem
              icon={ShieldCheck}
              label="Approvals"
              active={activeSmartView === 'approval_centre'}
              onClick={() => onSelectSmartView('approval_centre')}
              badge={approvalsCount}
              badgeTone="danger"
            />
            <NavItem icon={CheckSquare} label="My tasks" active={activeSmartView === 'my_actions'} onClick={() => onSelectSmartView('my_actions')} badge={tasksCount} />
            {currentUser.role === 'CEO' && (
              <NavItem
                icon={UserCheck}
                label="Offboarding sign-off"
                active={activeSmartView === 'ceo_approvals'}
                onClick={() => onSelectSmartView('ceo_approvals')}
                badge={pendingCeoApprovalsCount}
                badgeTone="danger"
              />
            )}
          </div>

          {/* Groups */}
          <div className="space-y-0.5">
            {collapsed ? (
              <SectionLabel
                action={
                  canCreateGroup ? (
                    <button
                      onClick={onOpenCreateGroup}
                      aria-label="Create group"
                      title="Create group"
                      className="w-10 h-8 rounded-md flex items-center justify-center text-white/45 border border-dashed border-white/15 hover:bg-white/10 hover:text-white transition"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  ) : null
                }
              >
                Groups
              </SectionLabel>
            ) : (
              <div className="flex items-center pl-1.5 pr-1.5 mb-1 h-7">
                <button
                  onClick={toggleGroupsFolded}
                  aria-expanded={!groupsFolded}
                  aria-controls="rail-groups"
                  className="group/fold flex items-center gap-1 h-6 pl-1.5 pr-2 -ml-0 rounded-md hover:bg-white/[0.05] transition"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-white/35 group-hover/fold:text-white/70 transition-transform duration-200 ${groupsFolded ? '-rotate-90' : ''}`}
                  />
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-white/35 group-hover/fold:text-white/70">Groups</span>
                  <span className="tabular text-[10.5px] font-semibold text-white/30 ml-0.5">{groups.length}</span>
                  {groupsFolded && groupsAttention > 0 && (
                    <span className="ml-1 w-1.5 h-1.5 rounded-full bg-gold shadow-[0_0_6px_rgba(229,169,60,0.8)]" aria-label={`${groupsAttention} need attention`} />
                  )}
                </button>
                <span className="flex-1" />
                {canCreateGroup ? (
                  <button
                    onClick={onOpenCreateGroup}
                    aria-label="Create group"
                    title="Create group"
                    className="w-6 h-6 rounded-md flex items-center justify-center text-white/45 hover:bg-white/10 hover:text-white transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                ) : (
                  <span title="Only CEO and HOD can create groups" className="text-white/30 pr-1">
                    <Lock className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>
            )}

            {!collapsed && !groupsFolded && showGroupFilter && (
              <div className="relative mx-1 mb-1.5">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/35 pointer-events-none" />
                <input
                  value={groupQuery}
                  onChange={(e) => setGroupQuery(e.target.value)}
                  placeholder="Find a group"
                  aria-label="Find a group"
                  className="w-full h-8 pl-8 pr-2 rounded-lg bg-white/[0.06] text-[13px] text-white placeholder:text-white/35 ring-1 ring-white/[0.08] focus:outline-none focus:ring-gold/50 focus:bg-white/[0.09] transition"
                />
              </div>
            )}

            <div id="rail-groups" className={!collapsed && groupsFolded ? 'hidden' : 'space-y-0.5'}>
              {groups.length === 0
                ? !collapsed && <p className="px-3 py-2 text-[13px] text-white/40">You haven&apos;t been added to any groups yet.</p>
                : visibleGroups.length === 0
                ? !collapsed && <p className="px-3 py-2 text-[13px] text-white/40">No groups match &ldquo;{groupQuery}&rdquo;.</p>
                : visibleGroups.map((group) => {
                    const isSelected = selectedGroupId === group.id && !activeSmartView;
                    const name = group.name.replace(/^#/, '');
                                        const stats = groupStats[group.id];
                    const attention = stats?.attention || 0;
                    const tip = [
                      name,
                      group.description,
                      [group.member_count ? `${group.member_count} members` : null, group.is_private ? 'Private' : 'Open to everyone']
                        .filter(Boolean)
                        .join(' · '),
                    ]
                      .filter(Boolean)
                      .join('\n');
                    const toneIndex = bboxStore.getGroupIndex(group.id);
                    const tile = (size: 'xs' | 'sm') => (
                      <GroupAvatar group={group} toneIndex={toneIndex} size={size} variant="dark" selected={isSelected} />
                    );

                    if (collapsed) {
                      return (
                        <button
                          key={group.id}
                          onClick={() => onSelectGroup(group.id)}
                          aria-current={isSelected ? 'page' : undefined}
                          aria-label={`${name} group${attention ? `, ${attention} need attention` : ''}`}
                          title={tip}
                          className="relative w-full h-10 rounded-lg flex items-center justify-center transition hover:bg-white/[0.05]"
                        >
                          {tile('sm')}
                          {attention > 0 && (
                            <span className="absolute top-0.5 right-2 w-2 h-2 rounded-full bg-gold ring-2 ring-midnight" />
                          )}
                        </button>
                      );
                    }
                    return (
                      <button
                        key={group.id}
                        onClick={() => onSelectGroup(group.id)}
                        aria-current={isSelected ? 'page' : undefined}
                        title={tip}
                        className={`group relative w-full flex items-center gap-2.5 pl-2 pr-2.5 h-10 rounded-lg text-[13.5px] transition-all duration-150 text-left ${
                          isSelected
                            ? 'bg-white/[0.09] text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                            : 'text-white/65 hover:bg-white/[0.05] hover:text-white'
                        }`}
                      >
                        {isSelected && (
                          <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-gold shadow-[0_0_10px_rgba(229,169,60,0.7)]" />
                        )}
                        {tile('xs')}
                        <span className="flex-1 min-w-0 truncate">{name}</span>
                        {attention > 0 ? (
                          <span
                            className="tabular min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold leading-5 text-center bg-gold text-midnight"
                            aria-label={`${attention} need attention`}
                          >
                            {attention}
                          </span>
                        ) : stats && stats.open > 0 ? (
                          <span className="tabular text-[11px] text-white/30 group-hover:text-white/50" aria-label={`${stats.open} open topics`}>
                            {stats.open}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
            </div>
          </div>

          {/* Workspace */}
          <div className="space-y-0.5">
            <SectionLabel>Workspace</SectionLabel>
            <NavItem
              icon={FolderOpen}
              label="Files"
              active={activeSmartView === 'file_library' || activeSmartView === 'shared_files'}
              onClick={() => onSelectSmartView('file_library')}
            />
            <NavItem icon={Users} label="Team directory" onClick={onOpenTeamDirectory} badge={staffCount} />
            {isLeader && (
              <NavItem icon={History} label="Activity log" active={activeSmartView === 'audit_logs'} onClick={() => onSelectSmartView('audit_logs')} />
            )}
            <NavItem icon={Settings} label="Settings" active={activeSmartView === 'org_settings'} onClick={() => onSelectSmartView('org_settings')} />
          </div>
        </nav>

        {/* Profile card: opens "Set your status" */}
        <div
          className={`relative shrink-0 border-t border-white/[0.07] ${
            collapsed ? 'p-3 flex flex-col items-center gap-1.5' : 'p-3 flex items-center gap-1'
          }`}
        >
          <button
            onClick={onOpenProfile}
            title={collapsed ? `${currentUser.full_name} · ${statusLabel?.label ?? ''}` : 'Set your status'}
            aria-label={`${currentUser.full_name}, ${statusLabel ? `${statusLabel.label}, ${statusLabel.detail}` : ''}. Set status`}
            className={`flex items-center rounded-xl transition hover:bg-white/[0.06] ${collapsed ? 'p-1' : 'min-w-0 flex-1 gap-3 p-2 text-left'}`}
          >
            <Avatar
              name={currentUser.full_name}
              src={currentUser.avatar_url}
              size="sm"
              className="ring-2 ring-white/10"
              presenceId={currentUser.id}
              dotRing="ring-midnight-950"
            />
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-white truncate">{currentUser.full_name}</span>
                <span className="block text-[11px] text-white/45 truncate">
                  {statusLabel ? (
                    <>
                      {statusLabel.label}
                      {statusLabel.detail !== 'automatic' && <> · {statusLabel.detail}</>}
                    </>
                  ) : (
                    currentUser.designation || currentUser.role
                  )}
                </span>
              </span>
            )}
            {!collapsed && (
              <span className="text-[10px] font-bold tracking-wider px-1.5 py-0.5 rounded-md bg-gold/15 text-gold ring-1 ring-gold/25">
                {currentUser.role}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setSigningOut(true);
              signOut();
            }}
            disabled={signingOut}
            title="Sign out"
            aria-label="Sign out"
            className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center text-white/45 hover:text-white hover:bg-white/[0.08] transition disabled:opacity-40"
          >
            {signingOut ? (
              <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
            ) : (
              <LogOut className="w-[18px] h-[18px]" />
            )}
          </button>
        </div>
      </aside>
    </CollapsedCtx.Provider>
  );
}
