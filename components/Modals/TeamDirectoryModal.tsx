import React, { useState, useRef } from 'react';
import {
  X,
  Users,
  Phone,
  Mail,
  MapPin,
  UserX,
  AlertCircle,
  CheckCircle,
  UserPlus,
  Camera,
  Upload,
  Shield,
  Building,
} from 'lucide-react';
import { Profile, OrgRole } from '@/types';
import { bboxStore } from '@/lib/store';

interface TeamDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  profiles: Profile[];
  onProfilesChanged?: (profiles: Profile[]) => void;
}

export function TeamDirectoryModal({
  isOpen,
  onClose,
  profiles: initialProfiles,
  onProfilesChanged,
}: TeamDirectoryModalProps) {
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [offboardReason, setOffboardReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Invite Member Form State
  const [isInviting, setIsInviting] = useState(false);
  const [inviteFullName, setInviteFullName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDesignation, setInviteDesignation] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRole>('MEMBER');
  const [inviteCity, setInviteCity] = useState('Hyderabad');
  const [invitePhone, setInvitePhone] = useState('+91 ');
  const [inviteAvatar, setInviteAvatar] = useState<string | null>(null);

  // Photo Upload modal state for existing member
  const [uploadingForProfileId, setUploadingForProfileId] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const invitePhotoInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const currentUser = bboxStore.getCurrentUser();
  const canInvite = currentUser.role === 'CEO' || currentUser.role === 'HOD';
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

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const newMember = bboxStore.inviteEmployee({
        full_name: inviteFullName,
        email: inviteEmail,
        designation: inviteDesignation,
        role: inviteRole,
        city: inviteCity,
        phone: invitePhone,
        avatar_url: inviteAvatar || undefined,
      });

      const updatedList = bboxStore.getAllProfiles();
      setProfiles(updatedList);
      if (onProfilesChanged) {
        onProfilesChanged(updatedList);
      }

      setSuccessMessage(
        `Successfully invited ${newMember.full_name} (${newMember.role}) to 5M Collective! Invitation dispatched to ${newMember.email}. Profile photo initialized.`
      );
      setIsInviting(false);
      setInviteFullName('');
      setInviteEmail('');
      setInviteDesignation('');
      setInviteRole('MEMBER');
      setInviteAvatar(null);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to invite team member');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadPhotoForMember = (profileId: string) => {
    setUploadingForProfileId(profileId);
    photoInputRef.current?.click();
  };

  const handlePhotoFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadingForProfileId) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select an image file (PNG, JPG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Url = event.target?.result as string;
      try {
        bboxStore.updateProfileAvatar(uploadingForProfileId, base64Url);
        const updatedList = bboxStore.getAllProfiles();
        setProfiles(updatedList);
        if (onProfilesChanged) {
          onProfilesChanged(updatedList);
        }
        setSuccessMessage('Profile photo updated successfully!');
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to update photo');
      } finally {
        setUploadingForProfileId(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleInvitePhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setInviteAvatar(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#0F172A] border border-[#1E293B] rounded-xl w-full max-w-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[88vh]">
        {/* Hidden File Input for Direct Member Photo Upload */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoFileSelected}
          className="hidden"
        />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E293B] bg-[#0A0F1D]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-100 text-sm">Official Team Directory</h3>
                <span className="text-[10px] text-amber-400 font-mono px-1.5 py-0.2 rounded bg-amber-950/80 border border-amber-500/30">
                  {profiles.length} Active Staff
                </span>
              </div>
              <p className="text-[11px] text-slate-400">5M Collective • Hyderabad HQ & Remote Hubs</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canInvite && !isInviting && (
              <button
                onClick={() => setIsInviting(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold shadow-sm transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Invite Employee</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-200 p-1 rounded-md hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {successMessage && (
            <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800/80 text-emerald-300 text-xs flex items-start gap-2">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Invite Employee Form */}
          {isInviting && (
            <div className="p-5 rounded-xl bg-[#080D1A] border border-amber-500/30 space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-[#1E293B]">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-semibold text-slate-100">
                    Invite New Team Member (5M Collective)
                  </span>
                </div>
                <button
                  onClick={() => setIsInviting(false)}
                  className="text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleInviteSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Full Legal Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ananya Rao"
                      value={inviteFullName}
                      onChange={(e) => setInviteFullName(e.target.value)}
                      className="w-full bg-[#0F172A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Corporate Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. ananya.rao@5mcollective.in"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="w-full bg-[#0F172A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Designation / Role Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Senior Creative Producer"
                      value={inviteDesignation}
                      onChange={(e) => setInviteDesignation(e.target.value)}
                      className="w-full bg-[#0F172A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Corporate Governance Role *
                    </label>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                      className="w-full bg-[#0F172A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    >
                      <option value="MEMBER">MEMBER (Staff / Producer / Specialist)</option>
                      <option value="HOD">HOD (Department Head)</option>
                      <option value="HR">HR (Personnel Lead - Scoped Access)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Location / Base
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Hyderabad, Mumbai, Remote"
                      value={inviteCity}
                      onChange={(e) => setInviteCity(e.target.value)}
                      className="w-full bg-[#0F172A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Contact Phone
                    </label>
                    <input
                      type="text"
                      placeholder="+91 98..."
                      value={invitePhone}
                      onChange={(e) => setInvitePhone(e.target.value)}
                      className="w-full bg-[#0F172A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Profile Picture Upload During Invite */}
                <div className="p-3 rounded-lg bg-[#0F172A] border border-[#1E293B] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                      {inviteAvatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={inviteAvatar} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <Camera className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-200">Employee Profile Picture</p>
                      <p className="text-[10px] text-slate-400">
                        Upload employee photo now or allow them to upload upon first login.
                      </p>
                    </div>
                  </div>

                  <input
                    ref={invitePhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleInvitePhotoSelected}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => invitePhotoInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{inviteAvatar ? 'Change Photo' : 'Upload Photo'}</span>
                  </button>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsInviting(false)}
                    className="px-3 py-1.5 rounded-lg text-slate-400 hover:text-slate-200 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs shadow-sm transition disabled:opacity-50"
                  >
                    {isSubmitting ? 'Inviting...' : 'Send Invitation & Register'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Offboarding Section */}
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

          {/* Profiles Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {profiles.map((profile) => (
              <div
                key={profile.id}
                className="p-3.5 rounded-xl bg-[#080D1A] border border-[#1E293B] hover:border-slate-700 transition flex flex-col justify-between gap-3 group"
              >
                <div className="flex items-start gap-3">
                  <div className="relative group/avatar">
                    <div className="w-11 h-11 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-white shrink-0 overflow-hidden shadow-inner">
                      {profile.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-amber-400 font-semibold">{profile.full_name.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    {/* Quick photo upload button on avatar */}
                    <button
                      onClick={() => handleUploadPhotoForMember(profile.id)}
                      className="absolute inset-0 bg-black/60 rounded-full opacity-0 group-hover/avatar:opacity-100 flex items-center justify-center text-white transition"
                      title="Upload or change photo"
                    >
                      <Camera className="w-4 h-4 text-amber-300" />
                    </button>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="text-xs font-semibold text-slate-200 truncate group-hover:text-amber-300 transition">
                        {profile.full_name}
                      </h4>
                      <span
                        className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-bold uppercase ${
                          profile.role === 'CEO'
                            ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                            : profile.role === 'HOD'
                            ? 'bg-slate-800 text-amber-300 border border-amber-500/40'
                            : profile.role === 'HR'
                            ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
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
                        className="flex items-center gap-1 text-slate-300 hover:text-amber-400 font-mono transition"
                        title="Call"
                      >
                        <Phone className="w-3 h-3" />
                        {profile.phone}
                      </a>
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="pt-2 border-t border-[#1E293B]/70 flex items-center justify-between text-[10px]">
                  <button
                    onClick={() => handleUploadPhotoForMember(profile.id)}
                    className="flex items-center gap-1 text-slate-400 hover:text-amber-400 transition"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{profile.avatar_url ? 'Update Photo' : 'Upload Photo'}</span>
                  </button>

                  {canInitiateOffboard && profile.role !== 'CEO' && (
                    <button
                      onClick={() => setSelectedProfile(profile)}
                      className="text-slate-400 hover:text-rose-400 flex items-center gap-1 transition"
                    >
                      <UserX className="w-3 h-3" />
                      <span>Offboard</span>
                    </button>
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
