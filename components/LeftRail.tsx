import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  Hash,
  Plus,
  Lock,
  Inbox,
  X,
  ChevronDown,
  Search,
} from 'lucide-react';
import { Group, Profile, PriorityLevel } from '@/types';
import { GroupAvatar } from './ui/GroupAvatar';
import { bboxStore } from '@/lib/store';

interface LeftRailProps {
  groups: Group[];
  selectedGroupId: string | null;
  activeSmartView: string | null;
  currentUser: Profile;
  onSelectGroup: (groupId: string) => void;
  onSelectSmartView: (view: string) => void;
  onOpenCreateGroup: () => void;
  /** Shown in the mobile drawer: renders a close button */
  onClose?: () => void;
  /** Desktop: icon-only rail */
  collapsed?: boolean;
  /** Desktop: true while the collapsed rail is temporarily expanded on hover */
  peeking?: boolean;
  /** Per-group topic counts for the activity badges */
  groupStats?: Record<string, { open: number; attention: number; priority?: PriorityLevel }>;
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
      className={`group relative w-full flex items-center h-9 rounded-[10px] text-[13px] transition-all duration-150 text-left ${
        collapsed ? 'justify-center px-0' : 'gap-3 px-3'
      } ${
        active
          ? 'bg-[#F7AD3F] text-midnight font-semibold'
          : 'text-white/60 hover:bg-white/10 hover:text-white'
      }`}
    >
      <Icon
        className={`w-[18px] h-[18px] shrink-0 transition-colors ${active ? 'text-midnight' : 'text-white/45 group-hover:text-white/80'}`}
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
      <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-white/60">{children}</span>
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
  onClose,
  collapsed = false,
  peeking = false,
  groupStats = {},
}: LeftRailProps) {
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

  return (
    <CollapsedCtx.Provider value={collapsed}>
      <aside
        className={`${collapsed ? 'w-[72px]' : 'w-[268px]'} relative flex flex-col shrink-0 select-none h-full overflow-hidden transition-[width] duration-200 ease-out text-white
          bg-midnight ${peeking ? 'shadow-[8px_0_40px_-8px_rgba(4,16,31,0.55)]' : ''}`}
      >
        {onClose && (
          <div className="h-16 flex items-center gap-3 px-4 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/5m-collective-logo.png" alt="5M Collective" className="w-9 h-9 bg-white rounded-xl p-0.5 object-contain" />
            <span className="flex-1 font-extrabold text-[17px] tracking-tight">5M BBOX</span>
            <button onClick={onClose} aria-label="Close navigation" className="w-9 h-9 rounded-xl grid place-items-center text-white/80 hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <nav
          className={`relative flex-1 overflow-y-auto overflow-x-hidden pb-4 pt-2 scrollbar-none ${collapsed ? 'px-3 space-y-1' : 'px-3 space-y-6'}`}
          aria-label="Groups and topics"
        >
          {/* Topics */}
          <div className="space-y-0.5">
            <SectionLabel>Topics</SectionLabel>
            <NavItem icon={Inbox} label="All topics" active={activeSmartView === 'all_topics'} onClick={() => onSelectSmartView('all_topics')} />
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
                  className="group/fold flex items-center gap-1 h-6 pl-1.5 pr-2 -ml-0 rounded-md hover:bg-white/10 transition"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-white/60 group-hover/fold:text-white/70 transition-transform duration-200 ${groupsFolded ? '-rotate-90' : ''}`}
                  />
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-white/60 group-hover/fold:text-white/70">Groups</span>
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
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/60 pointer-events-none" />
                <input
                  value={groupQuery}
                  onChange={(e) => setGroupQuery(e.target.value)}
                  placeholder="Find a group"
                  aria-label="Find a group"
                  className="w-full h-8 pl-8 pr-2 rounded-lg bg-white/[0.06] text-[13px] text-white placeholder:text-white/60 ring-1 ring-white/[0.08] focus:outline-none focus:ring-gold/50 focus:bg-white/[0.09] transition"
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
                    const priority = stats?.priority === 'urgent' ? 'Urgent' : stats?.priority === 'high' ? 'High' : null;
                    const attention = stats?.attention || 0;
                    const tip = [
                      name,
                      priority && `${priority} priority`,
                      group.description,
                      [group.member_count ? `${group.member_count} members` : null, group.is_private ? 'Private' : 'Open to everyone']
                        .filter(Boolean)
                        .join(' · '),
                    ]
                      .filter(Boolean)
                      .join('\n');
                    const toneIndex = bboxStore.getGroupIndex(group.id);
                    const tile = (size: 'xs' | 'sm') => (
                      <GroupAvatar group={group} toneIndex={toneIndex} size={size} variant={isSelected ? 'light' : 'dark'} />
                    );

                    if (collapsed) {
                      return (
                        <button
                          key={group.id}
                          onClick={() => onSelectGroup(group.id)}
                          aria-current={isSelected ? 'page' : undefined}
                          aria-label={`${name} group${priority ? ', ' + priority + ' priority' : ''}${attention ? `, ${attention} need attention` : ''}`}
                          title={tip}
                          className="relative w-full h-10 rounded-[10px] flex items-center justify-center transition hover:bg-white/10 aria-[current=page]:bg-[#F7AD3F]"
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
                        className={`group relative w-full flex items-center gap-2.5 pl-2 pr-2.5 h-10 rounded-[10px] text-[13px] transition-all duration-150 text-left ${
                          isSelected
                            ? 'bg-[#F7AD3F] text-midnight font-semibold'
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {tile('xs')}
                        <span className="flex-1 min-w-0 truncate">{name}</span>
                        {priority && (
                          <span className={`text-[10px] font-semibold rounded-md px-1.5 py-0.5 ${
                            priority === 'Urgent' ? 'bg-danger-50 text-danger' : 'bg-gold-50 text-gold-text'
                          }`}>{priority}</span>
                        )}
                        {attention > 0 ? (
                          <span
                            className="tabular min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold leading-5 text-center bg-gold text-midnight group-aria-[current=page]:bg-midnight group-aria-[current=page]:text-white"
                            aria-label={`${attention} need attention`}
                          >
                            {attention}
                          </span>
                        ) : stats && stats.open > 0 ? (
                          <span className="tabular text-[11px] text-white/55 group-hover:text-white/80 group-aria-[current=page]:text-midnight" aria-label={`${stats.open} open topics`}>
                            {stats.open}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
            </div>
          </div>
        </nav>
      </aside>
    </CollapsedCtx.Provider>
  );
}
