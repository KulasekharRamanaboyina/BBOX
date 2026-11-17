import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  ShieldCheck,
  FileText,
  User,
  Plus,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { ApprovalRequest, ApprovalStep, Profile } from '@/types';
import { bboxStore } from '@/lib/store';

interface ApprovalCentreProps {
  approvals: ApprovalRequest[];
  currentUser: Profile;
  onRefresh: () => void;
  onNavigateToTopic?: (topicId: string) => void;
}

export function ApprovalCentre({
  approvals,
  currentUser,
  onRefresh,
  onNavigateToTopic,
}: ApprovalCentreProps) {
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequest | null>(
    approvals[0] || null
  );
  const [comments, setComments] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleProcessStep = (stepId: string, action: 'approved' | 'rejected' | 'changes_requested') => {
    setFeedback(null);
    try {
      bboxStore.processApprovalStep(stepId, action, comments.trim() || undefined);
      setComments('');
      setFeedback({
        type: 'success',
        message: `Approval step ${action.toUpperCase()} successfully with official audit log.`,
      });
      onRefresh();
      // Re-fetch selected approval
      const updatedList = bboxStore.getApprovalRequests();
      const updated = updatedList.find((a) => a.id === selectedApproval?.id) || updatedList[0];
      setSelectedApproval(updated || null);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to process approval step',
      });
    }
  };

  return (
    <div className="flex-1 bg-[#090E18] flex flex-col md:flex-row h-full overflow-hidden select-none">
      {/* Left List of Approvals */}
      <div className="w-full md:w-80 border-r border-[#151D2D] flex flex-col h-full overflow-hidden shrink-0">
        <div className="p-4 border-b border-[#151D2D] flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-100 text-sm tracking-tight">Approval Centre</h3>
            <p className="text-[11px] text-slate-400">Multi-step governance sign-offs</p>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
            {approvals.length} Requests
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#151D2D]/60 p-2 space-y-1">
          {approvals.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No approval requests</div>
          ) : (
            approvals.map((appr) => {
              const isSelected = selectedApproval?.id === appr.id;
              return (
                <div
                  key={appr.id}
                  onClick={() => setSelectedApproval(appr)}
                  className={`p-3 rounded-lg cursor-pointer transition space-y-1.5 ${
                    isSelected
                      ? 'bg-[#121B2E] border-l-4 border-l-amber-500 border border-slate-700 shadow-sm'
                      : 'hover:bg-[#0E1524] border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span
                      className={`font-mono px-1.5 py-0.2 rounded font-bold uppercase border ${
                        appr.status === 'approved'
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                          : appr.status === 'rejected'
                          ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                          : appr.status === 'changes_requested'
                          ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                          : 'bg-amber-950/70 text-amber-300 border-amber-800/60'
                      }`}
                    >
                      {appr.status.replace('_', ' ')}
                    </span>
                    <span className="text-slate-500 font-mono">
                      {new Date(appr.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <h4 className="text-xs font-semibold text-slate-200 line-clamp-2 leading-snug">
                    {appr.title}
                  </h4>

                  <p className="text-[10px] text-slate-400 font-mono">
                    By {appr.requester?.display_name || appr.requester?.full_name} • {appr.steps?.length || 0} Steps
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Detail Pane */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {selectedApproval ? (
          <div className="max-w-2xl space-y-5">
            {/* Header */}
            <div className="space-y-2 border-b border-[#1E293B] pb-4">
              <div className="flex items-center justify-between">
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase border ${
                    selectedApproval.status === 'approved'
                      ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                      : selectedApproval.status === 'rejected'
                      ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                      : 'bg-amber-950/80 text-amber-300 border-amber-800'
                  }`}
                >
                  Status: {selectedApproval.status.replace('_', ' ')}
                </span>

                {onNavigateToTopic && (
                  <button
                    onClick={() => onNavigateToTopic(selectedApproval.topic_id)}
                    className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 transition"
                  >
                    <span>View Originating Topic</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <h2 className="text-lg font-bold text-slate-100">{selectedApproval.title}</h2>
              <p className="text-xs text-slate-300 leading-relaxed">{selectedApproval.description}</p>
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-950/60 border border-emerald-800/80 text-emerald-300'
                    : 'bg-rose-950/60 border border-rose-800/80 text-rose-300'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            {/* Traceable Multi-Step Pipeline */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider font-mono">
                Multi-Step Approval Chain (Configurable Authority)
              </h4>

              <div className="space-y-3">
                {selectedApproval.steps?.map((step, idx) => {
                  const isCurrentApprover =
                    step.approver_id === currentUser.id ||
                    (step.required_role && currentUser.role === step.required_role) ||
                    currentUser.role === 'CEO';

                  return (
                    <div
                      key={step.id}
                      className="p-4 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-mono font-bold flex items-center justify-center text-slate-300">
                            {idx + 1}
                          </span>
                          <div>
                            <span className="text-xs font-semibold text-slate-200">
                              {step.approver?.full_name || 'Designated Approver'}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 ml-2">
                              Role: {step.required_role || step.approver?.role || 'Any HOD'}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase border ${
                            step.status === 'approved'
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                              : step.status === 'rejected'
                              ? 'bg-rose-950 text-rose-300 border-rose-800'
                              : step.status === 'changes_requested'
                              ? 'bg-amber-950 text-amber-300 border-amber-800'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}
                        >
                          {step.status}
                        </span>
                      </div>

                      {step.comments && (
                        <p className="text-xs text-slate-400 italic bg-[#080D1A] p-2.5 rounded-lg border border-[#1E293B]">
                          "{step.comments}"
                        </p>
                      )}

                      {/* Approver Action Panel */}
                      {step.status === 'pending' && (
                        <div className="pt-2 border-t border-[#1E293B] space-y-2">
                          {isCurrentApprover ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                placeholder="Optional decision sign-off comments..."
                                value={comments}
                                onChange={(e) => setComments(e.target.value)}
                                className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleProcessStep(step.id, 'approved')}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Grant Approval</span>
                                </button>
                                <button
                                  onClick={() => handleProcessStep(step.id, 'changes_requested')}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
                                >
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  <span>Request Changes</span>
                                </button>
                                <button
                                  onClick={() => handleProcessStep(step.id, 'rejected')}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300 text-xs font-medium rounded-lg transition"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] text-slate-500 font-mono">
                              Awaiting action by designated authority ({step.approver?.full_name || step.required_role}).
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-slate-500">Select an approval request to view chain</div>
        )}
      </div>
    </div>
  );
}
