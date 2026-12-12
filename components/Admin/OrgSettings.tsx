import React from 'react';
import {
  ShieldCheck,
  Building2,
  HardDrive,
  Clock,
  Lock,
  Scale,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { Profile, RetentionPolicy } from '@/types';
import { SEED_ORGANISATION } from '@/lib/seed-data';
import { bboxStore } from '@/lib/store';

interface OrgSettingsProps {
  currentUser: Profile;
}

export function OrgSettings({ currentUser }: OrgSettingsProps) {
  const policies = bboxStore.getRetentionPolicies();

  return (
    <div className="flex-1 bg-[#FFFFFF] p-6 overflow-y-auto space-y-6 select-none max-w-4xl">
      {/* Header */}
      <div className="border-b border-[#C4C6CF] pb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-[#0B1C30]">Enterprise Administration & Settings</h2>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#FDF8EE] text-[#9A651B] border border-amber-800">
            Organisation ID: {SEED_ORGANISATION.slug}
          </span>
        </div>
        <p className="text-xs text-[#43474E]">
          Manage corporate governance policies, compliance retention rules, and PostgreSQL RLS security parameters.
        </p>
      </div>

      {/* Organisation Overview Card */}
      <div className="p-5 rounded-xl bg-[#FFFFFF] border border-[#C4C6CF] space-y-4">
        <h3 className="text-xs font-semibold text-[#43474E] uppercase tracking-wider font-mono flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#9A651B]" />
          <span>Entity Profile</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-[#43474E] text-[10px] font-mono uppercase">Corporate Name</span>
            <p className="font-semibold text-[#0B1C30] mt-0.5">{SEED_ORGANISATION.name}</p>
          </div>
          <div>
            <span className="text-[#43474E] text-[10px] font-mono uppercase">Registered Domain</span>
            <p className="font-mono text-[#9A651B] mt-0.5">{SEED_ORGANISATION.domain}</p>
          </div>
          <div>
            <span className="text-[#43474E] text-[10px] font-mono uppercase">Headquarters</span>
            <p className="text-[#43474E] mt-0.5">{SEED_ORGANISATION.hq_location}</p>
          </div>
          <div>
            <span className="text-[#43474E] text-[10px] font-mono uppercase">Active Governance Roles</span>
            <p className="font-mono text-[#006A61] mt-0.5">CEO • HOD • HR • MEMBER</p>
          </div>
        </div>
      </div>

      {/* Compliance Retention Policies Table (Indian Legal Governance) */}
      <div className="p-5 rounded-xl bg-[#FFFFFF] border border-[#C4C6CF] space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[#43474E] uppercase tracking-wider font-mono flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#006A61]" />
            <span>Statutory Retention Policies</span>
          </h3>
          <span className="text-[10px] text-[#43474E] font-mono">Indian Regulatory Standards</span>
        </div>

        <div className="border border-[#C4C6CF] bg-[#FFFFFF] rounded-lg overflow-hidden">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#FFFFFF] border-b border-[#C4C6CF] text-[10px] text-[#43474E] uppercase">
              <tr>
                <th className="px-3.5 py-2">Record Category</th>
                <th className="px-3.5 py-2">Statutory Mandate</th>
                <th className="px-3.5 py-2">Retention Period</th>
                <th className="px-3.5 py-2">Auto-Archive</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#151D2D] text-[11px]">
              {policies.map((p) => (
                <tr key={p.id}>
                  <td className="px-3.5 py-2 text-[#0B1C30] uppercase font-sans font-medium">
                    {p.entity_type.replace(/_/g, ' ')}
                  </td>
                  <td className="px-3.5 py-2 text-[#43474E] text-[10px]">{p.legal_reference}</td>
                  <td className="px-3.5 py-2 text-[#006A61] font-bold">
                    {p.retention_days >= 36500 ? 'Permanent' : `${p.retention_days / 365} Years (${p.retention_days}d)`}
                  </td>
                  <td className="px-3.5 py-2">
                    <span className="text-[#006A61] flex items-center gap-1 text-[10px]">
                      <CheckCircle2 className="w-3 h-3" /> Active
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Storage Quotas & Security Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#FFFFFF] border border-[#C4C6CF] space-y-2">
          <div className="flex items-center justify-between text-xs text-[#43474E] font-medium">
            <span className="flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-[#9A651B]" />
              <span>Storage Quota Utilization</span>
            </span>
            <span className="font-mono text-[11px] text-[#43474E]">14.8 GB / 100 GB</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#EFF4FF] overflow-hidden">
            <div className="h-full bg-[#022448] rounded-full" style={{ width: '15%' }}></div>
          </div>
          <p className="text-[10px] text-[#74777F] font-mono">
            Buckets: `documents` (100MB max file), `chat-attachments`, `voice-notes`
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#FFFFFF] border border-[#C4C6CF] space-y-2">
          <div className="flex items-center justify-between text-xs text-[#43474E] font-medium">
            <span className="flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-[#006A61]" />
              <span>PostgreSQL RLS Boundary Status</span>
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#EDF5F0] text-[#006A61] border border-emerald-800">
              Active
            </span>
          </div>
          <p className="text-xs text-[#43474E]">
            Row Level Security verified on all 22 application tables with database triggers enforcing employee removal CEO confirmation and immutable member records.
          </p>
        </div>
      </div>
    </div>
  );
}
