import React from 'react';
import {
  Hash,
  Plus,
  Lock,
  Layers,
  AlertCircle,
  FileText,
  Users,
  ShieldCheck,
  CheckSquare,
  Sparkles,
  TrendingUp,
  History,
  Settings,
} from 'lucide-react';
import { Group, Profile } from '@/types';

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
}

export function LeftRail({
  groups,
  allOrgGroups,
  selectedGroupId,
  activeSmartView,
  currentUser,
  onSelectGroup,
  onSelectSmartView,
  onOpenCreateGroup,
  onOpenTeamDirectory,
  pendingCeoApprovalsCount,
}: LeftRailProps) {
  const canCreateGroup = currentUser.role === 'CEO' || currentUser.role === 'HOD';

  // For HR user, check which groups are unjoined to show security indicators
  const isHR = currentUser.role === 'HR';
  const joinedGroupIds = new Set(groups.map((g) => g.id));

  return (
    <aside className="w-64 bg-[#070B13] border-r border-[#151D2D] flex flex-col shrink-0 select-none h-full overflow-hidden">
      {/* Workspace Subheader & "+ Create Group" */}
      <div className="p-3 border-b border-[#151D2D] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-semibold text-slate-200 tracking-tight">Workspaces</span>
        </div>

        {canCreateGroup ? (
          <button
            onClick={onOpenCreateGroup}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/10 hover:bg-amber-500 text-amber-400 hover:text-slate-950 text-[11px] font-medium border border-amber-500/30 transition"
            title="Create Official Group (CEO / HOD Only)"
          >
            <Plus className="w-3 h-3" />
            <span>Group</span>
          </button>
        ) : (
          <div
            className="text-[10px] text-slate-500 font-mono flex items-center gap-1"
            title="Group creation restricted to CEO and HOD roles"
          >
            <Lock className="w-2.5 h-2.5" />
            <span>Protected</span>
          </div>
        )}
      </div>

      {/* Nav List */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5 text-xs">
        {/* Smart Views */}
        <div className="space-y-1">
          <p className="px-2 text-[10px] font-mono uppercase text-slate-400 font-semibold tracking-wider">
            Smart Views
          </p>

          <button
            onClick={() => onSelectSmartView('all_topics')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
              activeSmartView === 'all_topics'
                ? 'bg-amber-500/10 text-amber-300 font-medium border-l-2 border-l-amber-500'
                : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2">
              <Layers className="w-3.5 h-3.5" />
              <span>All Official Topics</span>
            </span>
          </button>

          <button
            onClick={() => onSelectSmartView('action_required')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
              activeSmartView === 'action_required'
                ? 'bg-amber-600/20 text-amber-400 font-medium'
                : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>Action Required</span>
            </span>
            <span className="text-[10px] bg-amber-950 text-amber-300 px-1.5 py-0.2 rounded border border-amber-800/60 font-mono">
              2
            </span>
          </button>

          <button
            onClick={() => onSelectSmartView('approval_centre')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
              activeSmartView === 'approval_centre'
                ? 'bg-amber-600/20 text-amber-300 font-medium'
                : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Approval Centre</span>
            </span>
            <span className="text-[10px] bg-amber-950 text-amber-300 px-1.5 py-0.2 rounded border border-amber-800/60 font-mono">
              Workflows
            </span>
          </button>

          <button
            onClick={() => onSelectSmartView('my_actions')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
              activeSmartView === 'my_actions'
                ? 'bg-emerald-600/20 text-emerald-300 font-medium'
                : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2">
              <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
              <span>My Actions</span>
            </span>
          </button>

          <button
            onClick={() => onSelectSmartView('shared_files')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
              activeSmartView === 'shared_files'
                ? 'bg-amber-500/10 text-amber-300 font-medium border-l-2 border-l-amber-500'
                : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>Shared Files & Media</span>
            </span>
          </button>

          <button
            onClick={onOpenTeamDirectory}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-slate-300 hover:bg-slate-800/40 hover:text-slate-100 transition"
          >
            <span className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Team Directory</span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono">7 staff</span>
          </button>

          {/* CEO Special View: Verified Approvals */}
          {currentUser.role === 'CEO' && (
            <button
              onClick={() => onSelectSmartView('ceo_approvals')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
                activeSmartView === 'ceo_approvals'
                  ? 'bg-amber-600/20 text-amber-300 font-medium'
                  : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>CEO Governance Approvals</span>
              </span>
              {pendingCeoApprovalsCount > 0 && (
                <span className="text-[10px] bg-amber-500 text-black font-bold px-1.5 py-0.2 rounded font-mono">
                  {pendingCeoApprovalsCount}
                </span>
              )}
            </button>
          )}

          {/* Executive & Governance Tools */}
          {(currentUser.role === 'CEO' || currentUser.role === 'HOD') && (
            <>
              <button
                onClick={() => onSelectSmartView('executive_dashboard')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
                  activeSmartView === 'executive_dashboard'
                    ? 'bg-amber-500/10 text-amber-300 font-medium border-l-2 border-l-amber-500'
                    : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                  <span>Executive Dashboard</span>
                </span>
              </button>

              <button
                onClick={() => onSelectSmartView('audit_logs')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
                  activeSmartView === 'audit_logs'
                    ? 'bg-emerald-600/20 text-emerald-300 font-medium'
                    : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2">
                  <History className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Audit & Activity Trail</span>
                </span>
              </button>
            </>
          )}

          <button
            onClick={() => onSelectSmartView('file_library')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
              activeSmartView === 'file_library'
                ? 'bg-amber-500/10 text-amber-300 font-medium'
                : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>File Library & Versions</span>
            </span>
          </button>

          <button
            onClick={() => onSelectSmartView('org_settings')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition ${
              activeSmartView === 'org_settings'
                ? 'bg-slate-700/40 text-slate-200 font-medium'
                : 'text-slate-300 hover:bg-slate-800/40 hover:text-slate-100'
            }`}
          >
            <span className="flex items-center gap-2">
              <Settings className="w-3.5 h-3.5 text-slate-400" />
              <span>Org Settings & Retention</span>
            </span>
          </button>
        </div>

        {/* Official Channels / Groups */}
        <div className="space-y-1">
          <div className="px-2 flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-slate-400 font-semibold tracking-wider">
              Official Groups
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              {groups.length} accessible
            </span>
          </div>

          <div className="space-y-0.5 mt-1">
            {groups.map((group) => {
              const isSelected = selectedGroupId === group.id && !activeSmartView;
              return (
                <button
                  key={group.id}
                  onClick={() => onSelectGroup(group.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition text-left ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Hash className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-slate-950 font-bold' : 'text-slate-400'}`} />
                    <span className="truncate">{group.name.replace('#', '')}</span>
                  </div>
                  {group.is_private && (
                    <span title="Restricted Channel">
                      <Lock className={`w-3 h-3 shrink-0 ${isSelected ? 'text-slate-950' : 'text-slate-400'}`} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* HR Restricted Groups Callout (Requirement #7 Security Boundary Display) */}
          {isHR && (
            <div className="mt-3 pt-3 border-t border-[#151D2D] px-2 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-rose-400">
                <Lock className="w-3 h-3" />
                <span>HR Confidentiality Boundary</span>
              </div>
              <p className="text-[10px] text-slate-400 leading-tight">
                Executive, Finance & VFX groups are restricted under PostgreSQL RLS. HR accounts only access authorized People Ops channels.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Footer System Status */}
      <div className="p-3 border-t border-[#151D2D] bg-[#05080E] text-[10px] text-slate-400 flex items-center justify-between font-mono">
        <span className="flex items-center gap-1.5 text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          RLS ENFORCED
        </span>
        <span>v2.0 BKC-HQ</span>
      </div>
    </aside>
  );
}
