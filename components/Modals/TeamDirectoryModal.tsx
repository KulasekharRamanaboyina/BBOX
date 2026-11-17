import React, { useState } from 'react';
import { X, Users, Phone, Mail, MapPin, UserX, AlertCircle, CheckCircle } from 'lucide-react';
import { Profile } from '@/types';
import { bboxStore } from '@/lib/store';

interface TeamDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: Profile[];
}

export function TeamDirectoryModal({ isOpen, onClose, profiles }: TeamDirectoryModalProps) {
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [offboardReason, setOffboardReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentUser = bboxStore.getCurrentUser();
  const canInitiateOffboard = currentUser.role === 'CEO' || currentUser.role === 'HOD' || currentUser.role === 'HR';

  const handleInitiateOffboard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      bboxStore.initiateEmployeeRemoval(selectedProfile.id, offboardReason);
      setSuccessMessage(
        `Lifecycle request for ${selectedProfile.full_name} submitted successfully. Status: PENDING_CEO_APPROVAL (requires verified CEO confirmation).`
      );
      setSelectedProfile(null);
      setOffboardReason('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to initiate employee offboarding');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#0F172A] border border-[#1E293B] rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E293B] bg-[#0A0F1D]">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded bg-blue-500/10 text-blue-400">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 text-sm">Official Team Directory</h3>
              <p className="text-[11px] text-slate-400">Apex Horizon Technologies • Mumbai, Bengaluru & Gurgaon</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {successMessage && (
            <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 text-xs flex items-start gap-2">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {selectedProfile && (
            <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-300">
                  Initiate Employee Offboarding: {selectedProfile.full_name}
                </span>
                <button
                  onClick={() => setSelectedProfile(null)}
                  className="text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Rule #8: HR/HOD requests require cryptographic/verified CEO confirmation before any profile deactivation occurs.
              </p>
              <form onSubmit={handleInitiateOffboard} className="space-y-3">
                <textarea
                  rows={2}
                  placeholder="Document the operational/legal reason for offboarding..."
                  value={offboardReason}
                  onChange={(e) => setOffboardReason(e.target.value)}
                  className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-500 resize-none font-sans"
                  required
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium rounded-lg shadow-sm transition disabled:opacity-50"
                >
                  Submit Offboarding Request (Pending CEO Approval)
                </button>
              </form>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {profiles.map((profile) => (
              <div
                key={profile.id}
                className="p-3 rounded-lg bg-[#080D1A] border border-[#1E293B] hover:border-slate-700 transition flex items-start gap-3"
              >
                <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-white shrink-0 overflow-hidden">
                  {profile.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
                  ) : (
                    profile.full_name.slice(0, 2)
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="text-xs font-semibold text-slate-200 truncate">{profile.full_name}</h4>
                    <span
                      className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-bold uppercase ${
                        profile.role === 'CEO'
                          ? 'bg-amber-950 text-amber-300 border border-amber-800'
                          : profile.role === 'HOD'
                          ? 'bg-purple-950 text-purple-300 border border-purple-800'
                          : profile.role === 'HR'
                          ? 'bg-rose-950 text-rose-300 border border-rose-800'
                          : 'bg-blue-950 text-blue-300 border border-blue-800'
                      }`}
                    >
                      {profile.role}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{profile.designation}</p>

                  <div className="flex items-center gap-3 mt-2 text-[10px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-500" />
                      {profile.city}
                    </span>
                    <a
                      href={`tel:${profile.phone.replace(/\s+/g, '')}`}
                      className="flex items-center gap-1 text-blue-400 hover:text-blue-300 font-mono hover:underline"
                      title="Initiate call using device dialler"
                    >
                      <Phone className="w-3 h-3" />
                      {profile.phone}
                    </a>
                  </div>

                  {canInitiateOffboard && profile.role !== 'CEO' && (
                    <div className="mt-2.5 pt-2 border-t border-[#1E293B] flex justify-end">
                      <button
                        onClick={() => setSelectedProfile(profile)}
                        className="text-[10px] text-slate-400 hover:text-rose-400 flex items-center gap-1 transition"
                      >
                        <UserX className="w-3 h-3" />
                        <span>Request Offboard</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
