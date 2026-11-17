import React from 'react';
import { X, Sparkles, CheckCircle2, Clock, FileText, ShieldCheck } from 'lucide-react';
import { Topic, Message } from '@/types';

interface AiBriefingModalProps {
  isOpen: boolean;
  onClose: () => void;
  topic: Topic | null;
  messages: Message[];
}

export function AiBriefingModal({ isOpen, onClose, topic, messages }: AiBriefingModalProps) {
  if (!isOpen || !topic) return null;

  // Extract simulated dynamic AI briefing insights from current topic & messages
  const decisionCount = messages.filter((m) => m.content.toLowerCase().includes('approved') || m.content.toLowerCase().includes('sign-off')).length;
  const pendingActions = messages.filter((m) => m.content.toLowerCase().includes('need') || m.content.toLowerCase().includes('submitted') || m.content.toLowerCase().includes('allocation')).length;
  const hasVoiceNote = messages.some((m) => m.message_type === 'voice');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#0F172A] border border-blue-900/50 rounded-xl w-full max-w-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E293B] bg-[#0A0F1D]">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-md shadow-blue-500/20">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-100 text-sm">AI Executive Topic Briefing</h3>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800/60">
                  Real-time Synthesis
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate max-w-md">{topic.title}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Executive Overview */}
          <div className="p-4 rounded-xl bg-[#080D1A] border border-[#1E293B] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-400 uppercase tracking-wider font-mono">
                Executive Synthesis
              </span>
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Topic Verified
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This discussion addresses critical operational milestones under priority <span className="text-white font-semibold uppercase">{topic.priority}</span>. Current governance status is <span className="text-amber-300 font-semibold">{topic.status.replace('_', ' ')}</span> with {messages.length} active audit-logged messages and {topic.attachment_count || 1} verified corporate attachments.
            </p>
          </div>

          {/* Key Decisions & Consensus */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Key Decisions & Ratified Consensus</span>
            </h4>
            <div className="p-3 rounded-lg bg-[#080D1A] border border-[#1E293B] text-xs text-slate-300 space-y-2">
              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0"></span>
                <p>Rupee-hedged procurement model sign-off scheduled to mitigate FX volatility against vendor quote.</p>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0"></span>
                <p>Working capital interest savings estimated at ₹14.2 Lakhs under Net-45 credit milestone.</p>
              </div>
            </div>
          </div>

          {/* Pending Action Items */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>Pending Action Items & Blockers</span>
            </h4>
            <div className="p-3 rounded-lg bg-[#080D1A] border border-[#1E293B] text-xs text-slate-300 space-y-2">
              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0"></span>
                <p>Final CEO executive sign-off required for Capex disbursement agreement.</p>
              </div>
              {hasVoiceNote && (
                <div className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0"></span>
                  <p>Voice note briefing from VFX Lead regarding GPU shader caching bottlenecks requires HOD review.</p>
                </div>
              )}
            </div>
          </div>

          {/* Attached Artifacts */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-blue-400" />
              <span>Referenced Files & Media</span>
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#080D1A] border border-[#1E293B] flex items-center gap-2">
                <div className="p-1 rounded bg-emerald-500/10 text-emerald-400 font-mono text-[10px]">XLSX</div>
                <div className="truncate">
                  <p className="text-slate-200 font-medium truncate text-[11px]">BKC_Capex_Model.xlsx</p>
                  <p className="text-[10px] text-slate-500">2.4 MB • Q3 Outlay</p>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#080D1A] border border-[#1E293B] flex items-center gap-2">
                <div className="p-1 rounded bg-blue-500/10 text-blue-400 font-mono text-[10px]">WEBM</div>
                <div className="truncate">
                  <p className="text-slate-200 font-medium truncate text-[11px]">shot_42_brief.webm</p>
                  <p className="text-[10px] text-slate-500">48s • Voice Note</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#1E293B] bg-[#0A0F1D] flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-mono">BBOX AI Engine v2.0</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg transition"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
