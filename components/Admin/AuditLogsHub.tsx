import React, { useState } from 'react';
import { ShieldAlert, Search, Filter, Code2, Eye, User, Clock, CheckCircle } from 'lucide-react';
import { AuditEvent, Profile } from '@/types';
import { bboxStore } from '@/lib/store';

interface AuditLogsHubProps {
  currentUser: Profile;
}

export function AuditLogsHub({ currentUser }: AuditLogsHubProps) {
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const canAccess = currentUser.role === 'CEO' || currentUser.role === 'HOD';
  const events = canAccess ? bboxStore.getAuditEvents() : [];

  const filteredEvents = events.filter((e) => {
    const matchesSearch =
      e.action.toLowerCase().includes(search.toLowerCase()) ||
      e.resource_type.toLowerCase().includes(search.toLowerCase()) ||
      (e.actor?.full_name && e.actor.full_name.toLowerCase().includes(search.toLowerCase()));

    const matchesAction = actionFilter === 'ALL' || e.action === actionFilter;

    return matchesSearch && matchesAction;
  });

  if (!canAccess) {
    return (
      <div className="flex-1 bg-[#090E18] p-8 flex items-center justify-center text-center">
        <div className="max-w-md space-y-3">
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-slate-200 text-sm">Audit Access Denied</h3>
          <p className="text-xs text-slate-400">
            Immutable administrative logs and corporate event trails are restricted to CEO and Department Heads under PostgreSQL RLS governance.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#090E18] p-6 overflow-y-auto space-y-5 select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-100">Immutable Audit & Activity Trail</h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
              Tamper-Proof
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Append-only corporate administrative log with zero mutation/delete permissions in PostgreSQL
          </p>
        </div>

        <span className="text-xs font-mono text-slate-400">{events.length} Recorded Events</span>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by action, actor, or resource..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#05080F] border border-[#1E293B] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500 font-sans"
          />
        </div>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="bg-[#05080F] border border-[#1E293B] rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-500 cursor-pointer"
        >
          <option value="ALL">All Actions</option>
          <option value="MESSAGE_SOFT_DELETED">MESSAGE_SOFT_DELETED</option>
          <option value="OFFBOARDING_REQUESTED">OFFBOARDING_REQUESTED</option>
          <option value="OFFBOARDING_VERIFIED_CEO">OFFBOARDING_VERIFIED_CEO</option>
          <option value="GROUP_CREATED">GROUP_CREATED</option>
          <option value="APPROVAL_STEP_PROCESSED">APPROVAL_STEP_PROCESSED</option>
          <option value="DECISION_RATIFIED">DECISION_RATIFIED</option>
        </select>
      </div>

      {/* Audit Log Table */}
      <div className="border border-[#1E293B] bg-[#0C1322] rounded-xl overflow-hidden shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080D1A] border-b border-[#1E293B] text-[10px] font-mono text-slate-400 uppercase">
            <tr>
              <th className="px-4 py-2.5">Timestamp</th>
              <th className="px-4 py-2.5">Actor</th>
              <th className="px-4 py-2.5">Action Code</th>
              <th className="px-4 py-2.5">Resource Target</th>
              <th className="px-4 py-2.5 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#151D2D] font-mono text-[11px]">
            {filteredEvents.map((evt) => (
              <tr key={evt.id} className="hover:bg-[#0E1524] transition">
                <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">
                  {new Date(evt.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-2.5 font-sans">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-200">
                      {evt.actor?.full_name || 'System Admin'}
                    </span>
                    <span
                      className={`text-[9px] px-1 py-0.2 rounded font-mono font-bold uppercase ${
                        evt.actor?.role === 'CEO'
                          ? 'bg-amber-950 text-amber-300'
                          : evt.actor?.role === 'HOD'
                          ? 'bg-slate-800 text-amber-300'
                          : evt.actor?.role === 'HR'
                          ? 'bg-rose-950 text-rose-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {evt.actor?.role || 'SYS'}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      evt.action.includes('DELETED')
                        ? 'bg-rose-950 text-rose-300 border border-rose-800'
                        : evt.action.includes('VERIFIED')
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        : 'bg-amber-950 text-amber-300 border border-amber-800'
                    }`}
                  >
                    {evt.action}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-slate-400 uppercase">{evt.resource_type}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    onClick={() => setSelectedEvent(evt)}
                    className="p-1 rounded hover:bg-slate-800 text-amber-400 hover:text-amber-300 transition"
                    title="Inspect Audit JSON Payload"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* JSON Metadata Inspector Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#0F172A] border border-[#1E293B] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-amber-400" />
                <h3 className="font-semibold text-slate-100 text-xs font-mono">
                  Audit Payload: {selectedEvent.action}
                </h3>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                Close
              </button>
            </div>

            <pre className="p-3 rounded-lg bg-[#05080F] border border-[#1E293B] text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-80">
              {JSON.stringify(
                {
                  id: selectedEvent.id,
                  action: selectedEvent.action,
                  actor: selectedEvent.actor?.full_name,
                  actor_role: selectedEvent.actor?.role,
                  resource_type: selectedEvent.resource_type,
                  resource_id: selectedEvent.resource_id,
                  timestamp: selectedEvent.created_at,
                  metadata: selectedEvent.metadata,
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
