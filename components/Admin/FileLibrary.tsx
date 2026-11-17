import React, { useState } from 'react';
import {
  FileText,
  Download,
  History,
  Search,
  Plus,
  Upload,
  Layers,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Cloud,
  ExternalLink,
} from 'lucide-react';
import { Attachment, AttachmentVersion, Profile } from '@/types';
import { bboxStore } from '@/lib/store';

interface FileLibraryProps {
  currentUser: Profile;
}

export function FileLibrary({ currentUser }: FileLibraryProps) {
  const [attachments, setAttachments] = useState<Attachment[]>(bboxStore.getAllAttachments());
  const [selectedAttachment, setSelectedAttachment] = useState<Attachment | null>(
    attachments[0] || null
  );
  const [versions, setVersions] = useState<AttachmentVersion[]>(
    attachments[0] ? bboxStore.getAttachmentVersions(attachments[0].id) : []
  );
  const [newVersionSummary, setNewVersionSummary] = useState('');
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSelectAttachment = (att: Attachment) => {
    setSelectedAttachment(att);
    setVersions(bboxStore.getAttachmentVersions(att.id));
    setFeedback(null);
  };

  const handleUploadVersion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAttachment || !newVersionSummary.trim()) return;

    try {
      bboxStore.uploadNewAttachmentVersion(selectedAttachment.id, newVersionSummary.trim());
      setNewVersionSummary('');
      setShowVersionModal(false);
      // Refresh
      const updatedList = bboxStore.getAllAttachments();
      setAttachments(updatedList);
      const updatedAtt = updatedList.find((a) => a.id === selectedAttachment.id) || selectedAttachment;
      setSelectedAttachment(updatedAtt);
      setVersions(bboxStore.getAttachmentVersions(selectedAttachment.id));
      setFeedback('New version uploaded successfully with audit log entry.');
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="flex-1 bg-[#090E18] flex flex-col md:flex-row h-full overflow-hidden select-none">
      {/* File List */}
      <div className="w-full md:w-80 border-r border-[#151D2D] flex flex-col h-full overflow-hidden shrink-0">
        <div className="p-4 border-b border-[#151D2D] flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-100 text-sm tracking-tight">File Library & Versions</h3>
            <p className="text-[11px] text-slate-400">Departmental Document Repository</p>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
            {attachments.length} Files
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#151D2D]/60 p-2 space-y-1">
          {attachments.map((att) => {
            const isSelected = selectedAttachment?.id === att.id;
            const isSpreadsheet = att.mime_type.includes('spreadsheet') || att.file_name.endsWith('.xlsx');
            const isAudio = att.mime_type.includes('audio');

            return (
              <div
                key={att.id}
                onClick={() => handleSelectAttachment(att)}
                className={`p-3 rounded-lg cursor-pointer transition space-y-1.5 ${
                  isSelected
                    ? 'bg-[#121B2E] border-l-4 border-l-amber-500 border border-slate-700 shadow-sm'
                    : 'hover:bg-[#0E1524] border border-transparent'
                }`}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span
                    className={`font-mono px-1.5 py-0.2 rounded font-bold uppercase ${
                      isSpreadsheet
                        ? 'bg-emerald-950 text-emerald-300'
                        : isAudio
                        ? 'bg-amber-950 text-amber-300'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {isSpreadsheet ? 'XLSX' : isAudio ? 'AUDIO' : 'DOC'}
                  </span>
                  <span className="text-slate-400 font-mono">v{att.version || 1}.0</span>
                </div>

                <h4 className="text-xs font-semibold text-slate-200 line-clamp-1">{att.file_name}</h4>
                <p className="text-[10px] text-slate-400 font-mono">
                  {(att.file_size / (1024 * 1024)).toFixed(1)} MB • by {att.uploader?.display_name || 'Staff'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detail & Version History View */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {selectedAttachment ? (
          <div className="max-w-2xl space-y-5">
            {/* Google Drive Company Storage Sync Banner */}
            <div className="p-3.5 rounded-xl bg-[#0C1322] border border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold shrink-0">
                  <Cloud className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-200">Company Google Drive Vault</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                      LIVE SYNC
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    5M Collective account: <span className="font-mono text-slate-300">5mcollectivehyd@gmail.com</span>
                  </p>
                </div>
              </div>

              <a
                href="https://drive.google.com/drive/folders/5MC-BBOX-STORAGE-VAULT"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 text-xs font-medium transition shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Google Drive</span>
              </a>
            </div>

            {/* Header */}
            <div className="flex items-start justify-between border-b border-[#1E293B] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-100">{selectedAttachment.file_name}</h2>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                    Active Version {selectedAttachment.version || 1}.0
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono mt-1">
                  Bucket: {selectedAttachment.bucket_name} • {(selectedAttachment.file_size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowVersionModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg shadow-sm transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Version</span>
                </button>
                <button
                  onClick={() => alert(`Simulating authorized download for ${selectedAttachment.file_name}`)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                  title="Download File"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>

            {feedback && (
              <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{feedback}</span>
              </div>
            )}

            {/* Version History List */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-amber-400" />
                <span>Document Version History & Change Audit</span>
              </h3>

              <div className="space-y-2.5">
                {versions.length === 0 ? (
                  <p className="text-xs text-slate-500 italic p-3">Version 1.0 (Initial document release)</p>
                ) : (
                  versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="p-3.5 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono text-emerald-300 font-bold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
                          Version {ver.version}.0
                        </span>
                        <span className="text-slate-400 font-mono">
                          {new Date(ver.created_at).toLocaleDateString()} at{' '}
                          {new Date(ver.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <p className="text-xs text-slate-200 font-medium">{ver.change_summary}</p>

                      <p className="text-[10px] text-slate-400 font-mono">
                        Uploaded by {ver.uploader?.full_name || 'Executive Staff'} • {(ver.file_size / (1024 * 1024)).toFixed(1)} MB
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-slate-500">Select a file to inspect version audit</div>
        )}
      </div>

      {/* Upload New Version Modal */}
      {showVersionModal && selectedAttachment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#0F172A] border border-[#1E293B] rounded-xl w-full max-w-md shadow-2xl p-5 space-y-4">
            <h3 className="font-semibold text-slate-100 text-sm">
              Upload New Revision: {selectedAttachment.file_name}
            </h3>
            <p className="text-xs text-slate-400">
              New version will increment to v{(selectedAttachment.version || 1) + 1}.0 and log an audit revision.
            </p>

            <form onSubmit={handleUploadVersion} className="space-y-3">
              <textarea
                rows={3}
                placeholder="Document summary of revisions (e.g. Rate card updated with revised GST TDS rates)..."
                value={newVersionSummary}
                onChange={(e) => setNewVersionSummary(e.target.value)}
                className="w-full bg-[#080D1A] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none font-sans"
                required
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowVersionModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold rounded-lg shadow-sm"
                >
                  Confirm Version Upload
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
