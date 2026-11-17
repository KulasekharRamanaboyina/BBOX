import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Paperclip,
  Image as ImageIcon,
  Mic,
  Send,
  MoreVertical,
  Pin,
  Smile,
  Copy,
  Trash2,
  FileText,
  Download,
  ShieldAlert,
  Check,
  Clock,
  Layers,
  ChevronDown,
} from 'lucide-react';
import { Topic, Message, Profile, Attachment } from '@/types';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import { VoiceRecorder } from './VoiceRecorder';
import { AiBriefingModal } from './Modals/AiBriefingModal';
import { DeleteMessageAuditModal } from './Modals/DeleteMessageAuditModal';
import { ImageLightboxModal } from './Modals/ImageLightboxModal';

interface RightDiscussionProps {
  topic: Topic | null;
  messages: Message[];
  currentUser: Profile;
  onSendMessage: (content: string, type?: Message['message_type'], attachment?: Partial<Attachment>) => void;
  onMessageDeleted: (updatedMessage: Message) => void;
  onUpdateTopicStatus: (status: Topic['status']) => void;
}

export function RightDiscussion({
  topic,
  messages,
  currentUser,
  onSendMessage,
  onMessageDeleted,
  onUpdateTopicStatus,
}: RightDiscussionProps) {
  const [inputText, setInputText] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isAiBriefingOpen, setIsAiBriefingOpen] = useState(false);
  const [auditDeleteMessage, setAuditDeleteMessage] = useState<Message | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [actionMenuOpenId, setActionMenuOpenId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages.length]);

  if (!topic) {
    return (
      <main className="flex-1 bg-[#0B0F19] flex items-center justify-center p-8 text-center select-none">
        <div className="space-y-3 max-w-sm">
          <div className="w-12 h-12 rounded-xl bg-blue-600/10 border border-blue-500/20 text-blue-400 flex items-center justify-center mx-auto">
            <Layers className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-slate-200 text-sm">Select an Official Subject Topic</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Every BBOX discussion is strictly bound to an authorized topic and department for permanent traceability and corporate audit accountability.
          </p>
        </div>
      </main>
    );
  }

  const handleSendText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;

    onSendMessage(inputText.trim(), 'text');
    setInputText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  };

  const handleSendVoiceNote = (durationSeconds: number, waveformData: number[]) => {
    onSendMessage('Voice Note Briefing', 'voice', {
      file_name: `voice_note_${Date.now()}.webm`,
      file_size: durationSeconds * 8000,
      mime_type: 'audio/webm',
      bucket_name: 'voice-notes',
      duration_seconds: durationSeconds,
      waveform_data: waveformData,
    });
    setIsRecordingVoice(false);
  };

  const handleSimulateDocumentUpload = () => {
    onSendMessage('Attached official project specifications document for team review.', 'text', {
      file_name: 'Apex_Q3_VFX_Infrastructure_Budget_Model.xlsx',
      file_size: 3450000,
      mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      bucket_name: 'documents',
    });
  };

  const handleSimulateImageUpload = () => {
    onSendMessage('Attached 4K camera preview frame for Shot #42 particle geometry.', 'text', {
      file_name: 'Shot_42_Diwali_Particles_4K_Final.png',
      file_size: 4890000,
      mime_type: 'image/png',
      storage_path: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
      bucket_name: 'chat-attachments',
    });
  };

  const canDelete = currentUser.role === 'CEO' || currentUser.role === 'HOD';

  return (
    <main className="flex-1 bg-[#0B0F19] flex flex-col h-full overflow-hidden select-none">
      {/* Top Bar */}
      <div className="h-14 border-b border-[#1E293B] bg-[#0A0F1D] px-4 md:px-6 flex items-center justify-between shrink-0 z-10">
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-slate-100 text-sm tracking-tight truncate">
              {topic.title}
            </h1>
            <span
              className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-bold uppercase border shrink-0 ${
                topic.priority === 'urgent'
                  ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                  : 'bg-blue-950/80 text-blue-300 border-blue-800'
              }`}
            >
              {topic.priority}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 font-mono mt-0.5">
            Created by {topic.creator?.full_name || 'Staff'} • {topic.message_count || messages.length} official messages
          </p>
        </div>

        {/* Right Actions: AI Briefing & Status Selector */}
        <div className="flex items-center gap-2 shrink-0">
          {/* AI Executive Briefing Button */}
          <button
            onClick={() => setIsAiBriefingOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600/20 to-indigo-600/20 hover:from-blue-600/30 hover:to-indigo-600/30 border border-blue-500/30 text-blue-300 hover:text-white text-xs font-medium shadow-sm transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden sm:inline">AI Executive Briefing</span>
            <span className="sm:hidden">Brief</span>
          </button>

          {/* Status Dropdown */}
          <select
            value={topic.status}
            onChange={(e) => onUpdateTopicStatus(e.target.value as Topic['status'])}
            className="bg-[#080D1A] border border-[#1E293B] rounded-lg px-2.5 py-1.5 text-xs font-mono font-medium text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            <option value="open">Open</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 font-sans">
        {/* Topic Start Banner */}
        <div className="p-4 rounded-xl bg-[#080D1A] border border-[#1E293B] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-blue-400 font-semibold tracking-wider">
              Official Topic Root
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              {topic.created_at ? new Date(topic.created_at).toLocaleDateString() : 'Today'}
            </span>
          </div>
          <h2 className="text-sm font-bold text-slate-200">{topic.title}</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            This official subject thread is governed under corporate retention rules. All decisions, approvals, and shared documents are archived.
          </p>
        </div>

        {/* Messages */}
        {messages.map((message) => {
          const isSender = message.sender_id === currentUser.id;
          const senderName = message.sender?.full_name || 'Staff Member';
          const senderRole = message.sender?.role || 'MEMBER';
          const senderAvatar = message.sender?.avatar_url;

          // Soft-deleted message representation (Rule #3 Immutable Audit Record)
          if (message.is_deleted) {
            return (
              <div
                key={message.id}
                className="p-3 rounded-lg bg-rose-950/20 border border-rose-900/40 text-xs space-y-1.5 animate-in fade-in"
              >
                <div className="flex items-center justify-between text-rose-300 font-mono text-[10px]">
                  <span className="flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Message Archived Under Executive Audit</span>
                  </span>
                  <span>{new Date(message.deleted_at || message.created_at).toLocaleTimeString()}</span>
                </div>
                <p className="text-slate-400 italic text-[11px]">
                  Archived by Executive Authority • Reason: "{message.deletion_reason || 'Outdated business record'}"
                </p>
              </div>
            );
          }

          return (
            <div
              key={message.id}
              className="flex items-start gap-3 group relative hover:bg-[#0D1424]/40 p-2 rounded-xl transition"
            >
              {/* Avatar */}
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-white shrink-0 overflow-hidden mt-0.5">
                {senderAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={senderAvatar} alt={senderName} className="w-full h-full object-cover" />
                ) : (
                  senderName[0]
                )}
              </div>

              {/* Message Content */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-200">{senderName}</span>
                  <span
                    className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold uppercase ${
                      senderRole === 'CEO'
                        ? 'bg-amber-950 text-amber-300 border border-amber-800'
                        : senderRole === 'HOD'
                        ? 'bg-purple-950 text-purple-300 border border-purple-800'
                        : senderRole === 'HR'
                        ? 'bg-rose-950 text-rose-300 border border-rose-800'
                        : 'bg-blue-950 text-blue-300 border border-blue-800'
                    }`}
                  >
                    {senderRole}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {message.is_pinned && (
                    <span className="text-[10px] text-amber-400 flex items-center gap-0.5 font-mono">
                      <Pin className="w-2.5 h-2.5" /> Pinned
                    </span>
                  )}
                </div>

                {/* Text Body */}
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap select-text">
                  {message.content}
                </p>

                {/* Voice Note Player */}
                {message.message_type === 'voice' && (
                  <div className="pt-1">
                    <VoiceNotePlayer
                      durationSeconds={message.attachments?.[0]?.duration_seconds || 48}
                      waveformData={message.attachments?.[0]?.waveform_data}
                      fileName={message.attachments?.[0]?.file_name}
                    />
                  </div>
                )}

                {/* Attachments */}
                {message.attachments && message.attachments.length > 0 && (
                  <div className="pt-1.5 space-y-2">
                    {message.attachments.map((att) => {
                      const isImage = att.mime_type.startsWith('image/');
                      if (isImage) {
                        return (
                          <div key={att.id} className="relative inline-block group/img">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={att.storage_path || 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80'}
                              alt={att.file_name}
                              onClick={() => setLightboxImage(att.storage_path || 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80')}
                              className="max-w-xs md:max-w-sm rounded-lg border border-[#1E293B] shadow-md cursor-pointer hover:border-blue-500 transition object-cover"
                            />
                            <span className="text-[10px] font-mono text-slate-400 block mt-1">
                              {att.file_name} (Click to Zoom)
                            </span>
                          </div>
                        );
                      }

                      // Document Card (PDF, XLSX, DOCX)
                      return (
                        <div
                          key={att.id}
                          className="flex items-center justify-between p-3 rounded-lg bg-[#070B14] border border-[#1E293B] hover:border-slate-700 max-w-md transition"
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <div className="p-2 rounded bg-emerald-500/10 text-emerald-400 font-mono text-xs font-bold shrink-0">
                              DOC
                            </div>
                            <div className="truncate">
                              <p className="text-xs font-medium text-slate-200 truncate">{att.file_name}</p>
                              <p className="text-[10px] text-slate-400 font-mono">
                                {(att.file_size / (1024 * 1024)).toFixed(1)} MB • Official Attachment
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => alert(`Simulating authorized download for ${att.file_name}`)}
                            className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
                            title="Download verified document"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Action Menu (Role-Aware) */}
              <div className="opacity-0 group-hover:opacity-100 transition flex items-center gap-1 shrink-0 bg-[#0A0F1D] border border-[#1E293B] rounded-lg p-0.5 shadow-sm">
                <button
                  onClick={() => alert('Reply reference copied to clipboard')}
                  className="p-1 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded transition"
                  title="Reply in thread"
                >
                  <Smile className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => navigator.clipboard?.writeText(message.content)}
                  className="p-1 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded transition"
                  title="Copy message content"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>

                {/* ROLE-AWARE DELETE BUTTON: CEO & HOD ONLY */}
                {canDelete && (
                  <button
                    onClick={() => setAuditDeleteMessage(message)}
                    className="p-1 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 rounded transition"
                    title="Archive message (Audit logged)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Composer */}
      <div className="p-3 md:p-4 border-t border-[#1E293B] bg-[#0A0F1D] shrink-0">
        {isRecordingVoice ? (
          <VoiceRecorder
            onSendVoiceNote={handleSendVoiceNote}
            onCancel={() => setIsRecordingVoice(false)}
          />
        ) : (
          <form onSubmit={handleSendText} className="space-y-2">
            <div className="bg-[#080D1A] border border-[#1E293B] focus-within:border-blue-500 rounded-xl p-2.5 transition space-y-2">
              <textarea
                rows={2}
                placeholder={`Message #${topic.title.slice(0, 30)}... (Enter to send, Shift+Enter for newline)`}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                className="w-full bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none resize-none font-sans"
              />

              {/* Action Toolbar */}
              <div className="flex items-center justify-between pt-1 border-t border-[#1E293B]/60">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSimulateDocumentUpload}
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
                    title="Attach Official Document (PDF/XLSX)"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleSimulateImageUpload}
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
                    title="Attach Image / Screenshot"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsRecordingVoice(true)}
                    className="p-1.5 rounded-lg hover:bg-blue-600/20 text-slate-400 hover:text-blue-400 transition"
                    title="Record Voice Note (One-Click)"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">
                    Role: {currentUser.role}
                  </span>
                  <button
                    type="submit"
                    disabled={!inputText.trim()}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>Send</span>
                    <Send className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Modals */}
      <AiBriefingModal
        isOpen={isAiBriefingOpen}
        onClose={() => setIsAiBriefingOpen(false)}
        topic={topic}
        messages={messages}
      />

      <DeleteMessageAuditModal
        isOpen={!!auditDeleteMessage}
        onClose={() => setAuditDeleteMessage(null)}
        message={auditDeleteMessage}
        onMessageDeleted={onMessageDeleted}
      />

      <ImageLightboxModal
        isOpen={!!lightboxImage}
        onClose={() => setLightboxImage(null)}
        imageUrl={lightboxImage}
      />
    </main>
  );
}
