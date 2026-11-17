import React from 'react';
import {
  TrendingUp,
  AlertCircle,
  Clock,
  CheckCircle2,
  Users,
  ShieldCheck,
  FileCheck,
  Building2,
  ExternalLink,
} from 'lucide-react';
import { Profile, Topic, ApprovalRequest, Decision } from '@/types';
import { bboxStore } from '@/lib/store';

interface ExecutiveDashboardProps {
  currentUser: Profile;
  topics: Topic[];
  approvals: ApprovalRequest[];
  onNavigateToTopic?: (topicId: string) => void;
  onNavigateToApprovals?: () => void;
}

export function ExecutiveDashboard({
  currentUser,
  topics,
  approvals,
  onNavigateToTopic,
  onNavigateToApprovals,
}: ExecutiveDashboardProps) {
  const kpis = bboxStore.getExecutiveKpis();
  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const unresolvedTopics = topics.filter((t) => t.status === 'open' || t.status === 'pending_approval');

  return (
    <div className="flex-1 bg-[#090E18] p-6 overflow-y-auto space-y-6 select-none">
      {/* Executive Header */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-100">Executive Operations Dashboard</h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
              C-Suite Governance
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Real-time executive oversight for {currentUser.full_name} ({currentUser.role}) • 5M Collective Hyderabad HQ
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
          <span>Audit Compliance Active</span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Total Topics</span>
            <Building2 className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white font-mono">{kpis.totalTopics}</p>
          <p className="text-[10px] text-slate-500 font-mono">{kpis.openTopics} active / unresolved</p>
        </div>

        <div className="p-4 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Pending Approvals</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-amber-300 font-mono">{kpis.pendingApprovals}</p>
          <p className="text-[10px] text-amber-500/80 font-mono">Requires authority sign-off</p>
        </div>

        <div className="p-4 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Ratified Decisions</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-emerald-300 font-mono">{kpis.ratifiedDecisions}</p>
          <p className="text-[10px] text-emerald-500/80 font-mono">Archived in official ledger</p>
        </div>

        <div className="p-4 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Corporate Personnel</span>
            <Users className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white font-mono">{kpis.activeStaff}</p>
          <p className="text-[10px] text-slate-500 font-mono">Hyderabad, BLR & Remote</p>
        </div>
      </div>

      {/* Two-Column Detail View: Pending Sign-Offs & Unresolved Topics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Pending Approvals Queue */}
        <div className="p-4 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider font-mono flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Pending Executive Sign-Offs</span>
            </h3>
            {onNavigateToApprovals && (
              <button
                onClick={onNavigateToApprovals}
                className="text-[11px] text-amber-400 hover:underline flex items-center gap-1"
              >
                <span>Approval Centre</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="space-y-2">
            {pendingApprovals.length === 0 ? (
              <p className="text-xs text-slate-500 italic p-3">All approvals up to date.</p>
            ) : (
              pendingApprovals.map((req) => (
                <div
                  key={req.id}
                  className="p-3 rounded-lg bg-[#080D1A] border border-[#1E293B] hover:border-slate-700 transition space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-mono text-amber-300 font-bold">
                      {req.steps?.length} Steps • Level {req.steps?.filter((s) => s.status === 'approved').length || 0} Complete
                    </span>
                    <span className="text-slate-500 font-mono">
                      Due {req.due_date ? new Date(req.due_date).toLocaleDateString() : 'ASAP'}
                    </span>
                  </div>
                  <h4 className="text-xs font-medium text-slate-200 line-clamp-1">{req.title}</h4>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Requested by {req.requester?.full_name} ({req.requester?.role})
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Unresolved High-Priority Discussions */}
        <div className="p-4 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider font-mono flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>Unresolved Subject Topics</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-400">{unresolvedTopics.length} open</span>
          </div>

          <div className="space-y-2">
            {unresolvedTopics.map((top) => (
              <div
                key={top.id}
                onClick={() => onNavigateToTopic && onNavigateToTopic(top.id)}
                className="p-3 rounded-lg bg-[#080D1A] border border-[#1E293B] hover:border-amber-500/50 cursor-pointer transition space-y-1"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span
                    className={`font-mono uppercase font-bold px-1.5 py-0.2 rounded border ${
                      top.priority === 'urgent'
                        ? 'bg-rose-950 text-rose-300 border-rose-800'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {top.priority}
                  </span>
                  <span className="text-slate-500 font-mono">
                    {new Date(top.last_activity_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <h4 className="text-xs font-medium text-slate-200 line-clamp-1">{top.title}</h4>
                <p className="text-[10px] text-slate-400 line-clamp-1 italic">
                  "{top.latest_message || 'Topic open'}"
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
