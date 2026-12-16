import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Paperclip,
  Image as ImageIcon,
  Mic,
  SendHorizontal,
  Pin,
  Smile,
  Copy,
  Trash2,
  ShieldAlert,
  Reply,
  X,
  ArrowLeft,
  ChevronDown,
  MessagesSquare,
  Lock,
  Check,
} from 'lucide-react';
import { Topic, Message, Profile, Attachment } from '@/types';
import { VoiceNotePlayer } from './VoiceNotePlayer';
import { VoiceRecorder } from './VoiceRecorder';
import { TopicSummaryPanel } from './Workflows/TopicSummaryPanel';
import { DeleteMessageAuditModal } from './Modals/DeleteMessageAuditModal';
import { ImageLightboxModal } from './Modals/ImageLightboxModal';
import { EmojiStickerPicker, QUICK_REACTIONS, stickerText, messageArt } from './EmojiStickerPicker';
import { Avatar } from './ui/Avatar';
import { GroupAvatar } from './ui/GroupAvatar';
import { bboxStore } from '@/lib/store';
import { AttachmentImage, AttachmentFile, fileVisual } from './AttachmentView';
import {
  ACCEPT_ALL,
  ACCEPT_IMAGES,
  MAX_FILES_PER_MESSAGE,
  formatBytes,
  isImageMime,
  normalizeMime,
  validateUpload,
} from '@/lib/storage/file-rules';
import { STATUS_META } from './MiddleInbox';
import { useChatBackground } from './ChatBackground';

interface RightDiscussionProps {
  topic: Topic | null;
  messages: Message[];
  currentUser: Profile;
  onSendMessage: (
    content: string,
    type?: Message['message_type'],
    attachment?: Partial<Attachment>,
    replyToId?: string | null
  ) => Promise<boolean> | boolean | void;
  onMessageDeleted: (updatedMessage: Message) => void;
  onUpdateTopicStatus: (status: Topic['status']) => void;
  onBack?: () => void;
  /** Sends real files (with optional caption). Resolves with an error message on failure. */
  onSendFiles?: (
    files: File[],
    caption: string,
    replyToId?: string | null
  ) => Promise<{ ok: boolean; error?: string }>;
}

interface PendingFile {
  id: string;
  file: File;
  previewUrl?: string;
}

const GROUP_WINDOW_MS = 5 * 60 * 1000;

const ROLE_CHIP: Record<string, string> = {
  CEO: 'text-gold-text',
  HOD: 'text-navy',
  HR: 'text-[#7A2E6B]',
  MEMBER: 'text-ink-3',
};

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startD = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startToday - startD) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString([], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function RightDiscussion({
  topic,
  messages,
  currentUser,
  onSendMessage,
  onMessageDeleted,
  onUpdateTopicStatus,
  onBack,
  onSendFiles,
}: RightDiscussionProps) {
  const pickerAnchor = useRef<HTMLButtonElement | null>(null);
  const [inputText, setInputText] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isAiBriefingOpen, setIsAiBriefingOpen] = useState(false);
  const [auditDeleteMessage, setAuditDeleteMessage] = useState<Message | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);
  const [actionMenuOpenId, setActionMenuOpenId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [reactingMessageId, setReactingMessageId] = useState<string | null>(null);
  const [composerPickerOpen, setComposerPickerOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showJump, setShowJump] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const dragDepth = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [messageReactions, setMessageReactions] = useState<Record<string, Record<string, string[]>>>({});

  const followingLatest = useRef(true);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const addFiles = (list: FileList | File[] | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    if (incoming.length === 0) return;
    const errors: string[] = [];
    const accepted: PendingFile[] = [];
    incoming.forEach((file) => {
      const err = validateUpload(file);
      if (err) {
        errors.push(err);
        return;
      }
      accepted.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: isImageMime(normalizeMime(file)) ? URL.createObjectURL(file) : undefined,
      });
    });
    setPendingFiles((prev) => {
      const room = MAX_FILES_PER_MESSAGE - prev.length;
      if (accepted.length > room) {
        errors.push(`You can attach up to ${MAX_FILES_PER_MESSAGE} files per message.`);
        accepted.slice(room).forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl));
      }
      return [...prev, ...accepted.slice(0, Math.max(0, room))];
    });
    setSendError(errors.length ? errors.join(' ') : null);
    textareaRef.current?.focus();
  };

  const removePending = (id: string) => {
    setPendingFiles((prev) => {
      const hit = prev.find((p) => p.id === id);
      if (hit?.previewUrl) URL.revokeObjectURL(hit.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const clearPending = () => {
    setPendingFiles((prev) => {
      prev.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl));
      return [];
    });
  };

  const handleToggleReaction = (messageId: string, emoji: string) => {
    setMessageReactions((prev) => {
      const msgMap = { ...(prev[messageId] || {}) };
      const users = new Set(msgMap[emoji] || []);
      if (users.has(currentUser.id)) users.delete(currentUser.id);
      else users.add(currentUser.id);
      if (users.size === 0) delete msgMap[emoji];
      else msgMap[emoji] = Array.from(users);
      return { ...prev, [messageId]: msgMap };
    });
  };

  const scrollToMessage = (messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.classList.add('ring-2', 'ring-gold');
    setTimeout(() => el?.classList.remove('ring-2', 'ring-gold'), 1400);
  };

  const scrollToBottom = (smooth = true) => {
    const stream = scrollRef.current;
    if (stream) stream.scrollTo({ top: stream.scrollHeight, behavior: smooth ? 'smooth' : 'instant' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages.length]);

  // Reset composer state when switching topics
  useEffect(() => {
    setComposerPickerOpen(false);
    setReactingMessageId(null);
    setReplyingTo(null);
    setSendError(null);
    setActionMenuOpenId(null);
    clearPending();
    scrollToBottom(false);
  }, [topic?.id]);

  // Keep the latest message visible as the composer or workspace changes size.
  useEffect(() => {
    const stream = scrollRef.current;
    if (!stream) return;
    const observer = new ResizeObserver(() => {
      if (followingLatest.current && stream.clientHeight) stream.scrollTop = stream.scrollHeight;
    });
    observer.observe(stream);
    return () => observer.disconnect();
  }, [topic?.id]);

  // Auto-grow composer
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [inputText]);

  // Focus composer when starting a reply
  useEffect(() => {
    if (replyingTo) textareaRef.current?.focus();
  }, [replyingTo]);

  const chatBackground = useChatBackground(currentUser.id, topic?.group_id, topic?.id);
  if (!topic) {
    return (
      <main className="flex-1 bg-canvas bg-dots flex items-center justify-center p-8 text-center select-none">
        <div className="max-w-sm flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-[#173D6B] to-navy text-gold flex items-center justify-center mb-5 shadow-lift">
            <MessagesSquare className="w-7 h-7" />
          </div>
          <h3 className="font-bold text-ink text-base">Pick a topic to start</h3>
          <p className="text-sm text-ink-2 mt-1.5 leading-relaxed">
            Choose a topic from the list to read the discussion, share files and record decisions.
          </p>
        </div>
      </main>
    );
  }

  const handleSendText = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSending) return;
    if (pendingFiles.length > 0) {
      if (!onSendFiles) return;
      setSendError(null);
      setIsSending(true);
      try {
        const res = await onSendFiles(
          pendingFiles.map((p) => p.file),
          inputText.trim(),
          replyingTo?.id ?? null
        );
        if (res.ok) {
          clearPending();
          setInputText('');
          setReplyingTo(null);
        } else {
          setSendError(res.error || "Your files weren't sent. Please try again.");
        }
      } finally {
        setIsSending(false);
      }
      return;
    }
    if (!inputText.trim()) return;

    setSendError(null);
    setIsSending(true);
    try {
      const result = await onSendMessage(inputText.trim(), 'text', undefined, replyingTo?.id ?? null);
      if (result === false) {
        setSendError("Your message wasn't sent. Check your connection and try again.");
      } else {
        setInputText('');
        setReplyingTo(null);
      }
    } catch {
      setSendError("Your message wasn't sent. Check your connection and try again.");
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSendText();
    }
    if (e.key === 'Escape' && replyingTo) setReplyingTo(null);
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

  const handleCopy = (message: Message) => {
    navigator.clipboard?.writeText(message.content);
    setCopiedId(message.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const canDelete = currentUser.role === 'CEO' || currentUser.role === 'HOD';
  const status = STATUS_META[topic.status] || STATUS_META.open;
  const messageCount = topic.message_count || messages.length;
  const group = bboxStore.getGroupById(topic.group_id);
  // Everyone who has spoken in this topic, most recent first.
  const people = Array.from(
    new Map(
      [...messages]
        .reverse()
        .filter((m) => m.sender && !m.is_deleted)
        .map((m) => [m.sender_id, m.sender!] as const)
    ).values()
  );
  const hasDraft = !!inputText.trim() || pendingFiles.length > 0;

  const toolBtn =
    'w-9 md:w-8 h-9 md:h-8 rounded-lg flex items-center justify-center text-ink-2 hover:bg-gold-50 hover:text-navy transition';

  return (
    <main
      className="flex-1 bg-canvas flex flex-col h-full overflow-hidden min-w-0 relative"
      style={chatBackground.style}
      onDragEnter={(e) => {
        if (!onSendFiles || !Array.from(e.dataTransfer.types).includes('Files')) return;
        e.preventDefault();
        dragDepth.current += 1;
        setIsDragging(true);
      }}
      onDragOver={(e) => {
        if (onSendFiles && Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault();
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setIsDragging(false);
      }}
      onDrop={(e) => {
        if (!onSendFiles) return;
        e.preventDefault();
        dragDepth.current = 0;
        setIsDragging(false);
        addFiles(e.dataTransfer.files);
      }}
    >
      {isDragging && (
        <div className="absolute inset-3 z-40 rounded-3xl border-2 border-dashed border-gold bg-white/85 backdrop-blur-sm flex flex-col items-center justify-center text-center pointer-events-none animate-fade-in">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-b from-[#173D6B] to-navy text-gold flex items-center justify-center mb-3 shadow-lift">
            <Paperclip className="w-6 h-6" />
          </div>
          <p className="text-base font-bold text-ink">Drop files to attach</p>
          <p className="text-[13px] text-ink-3 mt-1">Images up to 15 MB · Documents up to 25 MB</p>
        </div>
      )}
      {/* Top bar */}
      <div className="min-h-[64px] border-b border-line bg-white px-2 md:px-4 py-2 flex items-center gap-2 shrink-0 z-10">
        {onBack && (
          <button
            onClick={onBack}
            aria-label="Back to topics"
            className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center text-ink-2 hover:bg-canvas shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="flex-1 min-w-0 pl-1 md:pl-0">
          <h1 title={topic.title} className="font-bold tracking-tight text-ink text-base leading-tight break-words line-clamp-2">
            {topic.title}
          </h1>
          <div className="flex items-center gap-1.5 text-xs text-ink-3 mt-1 min-w-0 flex-wrap">
            {/* Status: one quiet control for every screen size */}
            {/* The visible label sizes the control; the real select sits invisibly on top of it. */}
            <label className={`relative inline-flex items-center gap-1.5 shrink-0 h-[22px] pl-2 pr-1.5 rounded-full text-[11.5px] font-semibold hover:brightness-95 focus-within:ring-2 focus-within:ring-gold/40 transition cursor-pointer ${status.chip}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
              <select
                aria-label="Topic status"
                value={topic.status}
                onChange={(e) => onUpdateTopicStatus(e.target.value as Topic['status'])}
                className="topic-status appearance-none bg-transparent border-0 text-inherit font-semibold cursor-pointer focus:outline-none"
              >
                <option value="open">Open</option>
                <option value="pending_approval">Awaiting approval</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
              <ChevronDown className="w-3 h-3 opacity-60 pointer-events-none" />
            </label>
            {topic.priority === 'urgent' && <span className="font-semibold text-danger shrink-0">Urgent</span>}
            {topic.priority === 'high' && <span className="font-semibold text-gold-text shrink-0">High priority</span>}
            <span className="text-line-strong">·</span>
            <span className="truncate tabular">
              {messageCount} {messageCount === 1 ? 'message' : 'messages'}
            </span>
          </div>
        </div>

        {people.length > 0 && (
          <div className="hidden xl:flex items-center -space-x-2 mr-1.5" aria-label={`${people.length} people in this topic`} title={people.map((p) => p.full_name).join(', ')}>
            {people.slice(0, 4).map((p) => (
              <Avatar key={p.id} name={p.full_name} src={p.avatar_url} size="sm" className="ring-2 ring-white" />
            ))}
            {people.length > 4 && (
              <span className="w-8 h-8 rounded-full ring-2 ring-white bg-canvas text-[11px] font-semibold text-ink-2 flex items-center justify-center">+{people.length - 4}</span>
            )}
          </div>
        )}
        {chatBackground.picker}
        <button
          onClick={() => setIsAiBriefingOpen(true)}
          aria-label="Summarize topic"
          title="Summary: what's decided, what needs action, files and people"
          className="shrink-0 h-9 px-2.5 sm:px-3 rounded-xl bg-gold-50 border border-gold-100 text-[13px] font-semibold text-navy inline-flex items-center gap-1.5 hover:bg-gold-100 transition"
        >
          <Sparkles className="w-4 h-4 text-gold" />
          <span className="hidden sm:inline">Summarize</span>
        </button>
      </div>

      {/* Message stream */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
          followingLatest.current = remaining < 24;
          setShowJump(remaining > 400);
        }}
        className="flex-1 overflow-y-auto px-3 md:px-5 pt-3 relative"
      >
        <div className="max-w-[720px] mx-auto">
          {/* Topic intro */}
          <header className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-gold-text">
              {group && <GroupAvatar group={group} toneIndex={bboxStore.getGroupIndex(group.id)} size="sm" />}
              <span className="truncate">{group ? group.name.replace(/^#/, '') : 'Topic'}</span>
            </div>
            <div className="flex items-center gap-3 flex-wrap text-xs text-ink-3">
              {topic.creator && (
                <span className="inline-flex items-center gap-2">
                  <Avatar name={topic.creator.full_name} src={topic.creator.avatar_url} size="xs" />
                  Started by <span className="font-semibold text-ink-2">{topic.creator.full_name}</span>
                </span>
              )}
              {topic.created_at && (
                <span>{new Date(topic.created_at).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}</span>
              )}
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3 h-3" />
                Kept as an official record
              </span>
            </div>
          </header>

          {messages.length === 0 && (
            <p className="text-center text-sm text-ink-3 py-8">No messages yet. Say hello below 👋</p>
          )}

          {messages.map((message, idx) => {
            const prev = messages[idx - 1];
            const newDay = !prev || dayKey(prev.created_at) !== dayKey(message.created_at);
            const grouped =
              !newDay &&
              !!prev &&
              !prev.is_deleted &&
              prev.sender_id === message.sender_id &&
              new Date(message.created_at).getTime() - new Date(prev.created_at).getTime() < GROUP_WINDOW_MS;

            const isSender = message.sender_id === currentUser.id;
            const senderName = message.sender?.full_name || 'Team member';
            const senderRole = message.sender?.role || 'MEMBER';
            const reactions = messageReactions[message.id] || {};
            const hasReactions = Object.keys(reactions).length > 0;
            const actionsOpen = actionMenuOpenId === message.id || reactingMessageId === message.id;

            const divider = newDay ? (
              <div className="flex items-center gap-3 my-3" role="separator">
                <div className="flex-1 h-px bg-line/70" />
                <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-ink-2 ring-1 ring-line/80">{dayLabel(message.created_at)}</span>
                <div className="flex-1 h-px bg-line/70" />
              </div>
            ) : null;

            if (message.is_deleted) {
              return (
                <React.Fragment key={message.id}>
                  {divider}
                  <div className="my-3 ml-10 px-3.5 py-2 rounded-xl border border-dashed border-line-strong text-[12.5px] text-ink-3 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-danger" />
                    <div className="min-w-0">
                      <p>
                        A message was removed by a manager ·{' '}
                        {timeOf(message.deleted_at || message.created_at)}
                      </p>
                      <p className="text-xs italic mt-0.5">
                        Reason: &ldquo;{message.deletion_reason || 'Outdated business record'}&rdquo; — kept in the activity log.
                      </p>
                    </div>
                  </div>
                </React.Fragment>
              );
            }

            const art = message.message_type === 'text' && !message.attachments?.length
              ? messageArt(message.content || '') : null;
            const replyTargetId = message.reply_to_id ?? message.reply_to_message_id;
            const quoted = replyTargetId ? messages.find((m) => m.id === replyTargetId) : undefined;

            return (
              <React.Fragment key={message.id}>
                {divider}
                <div
                  id={`msg-${message.id}`}
                  className={`group relative flex gap-2.5 rounded-xl transition-shadow ${isSender ? 'flex-row-reverse' : ''} ${
                    grouped ? 'mt-0.5' : 'mt-3.5'
                  } ${hasReactions ? 'mb-4' : ''}`}
                >
                  {/* Avatar column */}
                  <div className={`${isSender ? 'hidden' : 'w-8'} shrink-0`}>
                    {!grouped && !isSender && (
                      <Avatar name={senderName} src={message.sender?.avatar_url} size="sm" presenceId={message.sender_id} dotRing="ring-canvas" />
                    )}
                  </div>

                  <div className={`flex flex-col min-w-0 max-w-[85%] md:max-w-[75%] ${isSender ? 'items-end' : 'items-start'}`}>
                    {!grouped && (
                      <div className={`flex items-center gap-1.5 mb-1 px-1 ${isSender ? 'flex-row-reverse' : ''}`}>
                        {!isSender && <span className="text-[13px] font-semibold text-ink">{senderName}</span>}
                        {!isSender && senderRole !== 'MEMBER' && (
                          <span className={`text-[10px] font-bold tracking-wide ${ROLE_CHIP[senderRole] || ROLE_CHIP.MEMBER}`}>{senderRole}</span>
                        )}
                        <span className="text-[11px] text-ink-3 tabular">{timeOf(message.created_at)}</span>
                        {message.is_pinned && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-gold-text">
                            <Pin className="w-3 h-3" /> Pinned
                          </span>
                        )}
                      </div>
                    )}

                    {/* Bubble */}
                    <div
                      onClick={() => {
                        if (typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches) {
                          setActionMenuOpenId((p) => (p === message.id ? null : message.id));
                        }
                      }}
                      className={`relative rounded-xl ${
                        message.message_type === 'voice' || (art && !quoted)
                          ? ''
                          : isSender
                          ? `px-3.5 py-2 md:px-3 md:py-1.5 text-white bg-navy shadow-sm ${grouped ? '' : 'rounded-tr-md'}`
                          : `px-3.5 py-2 md:px-3 md:py-1.5 bg-white border border-line/70 shadow-[0_1px_2px_rgba(11,28,48,0.04)] ${grouped ? '' : 'rounded-tl-md'}`
                      } ${message.is_pinned ? 'border-l-[3px] border-l-gold' : ''}`}
                    >

                      {quoted && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            scrollToMessage(quoted.id);
                          }}
                          className={`block w-full text-left mb-1.5 px-2.5 py-1.5 rounded-lg border-l-[3px] text-xs transition ${isSender ? 'bg-white/10 border-gold hover:bg-white/15' : 'bg-canvas border-navy hover:bg-navy-50'}`}
                        >
                          <span className={`block font-semibold truncate ${isSender ? 'text-gold' : 'text-navy'}`}>
                            {quoted.sender?.full_name || 'Team member'}
                          </span>
                          <span className={`block truncate ${isSender ? 'text-white/75' : 'text-ink-2'}`}>
                            {quoted.is_deleted ? 'Removed message' : quoted.content || 'Attachment'}
                          </span>
                        </button>
                      )}

                      {art || (message.content && message.message_type !== 'voice' && (
                        <p className={`text-[14px] leading-relaxed md:text-[13px] md:leading-5 whitespace-pre-wrap break-words select-text ${isSender ? 'text-white/95' : 'text-ink'}`}>
                          {message.content}
                        </p>
                      ))}

                      {message.message_type === 'voice' && (
                        <div className="min-w-[220px]">
                          <VoiceNotePlayer
                            durationSeconds={message.attachments?.[0]?.duration_seconds || 48}
                            waveformData={message.attachments?.[0]?.waveform_data}
                            fileName={message.attachments?.[0]?.file_name}
                          />
                        </div>
                      )}

                      {message.attachments && message.attachments.length > 0 && message.message_type !== 'voice' && (
                        <div className="mt-2 space-y-2">
                          {message.attachments.map((att) =>
                            att.mime_type?.startsWith('image/') ? (
                              <AttachmentImage key={att.id} att={att} isSender={isSender} onOpen={(url, name) => setLightboxImage({ url, name })} />
                            ) : (
                              <AttachmentFile key={att.id} att={att} />
                            )
                          )}
                        </div>
                      )}

                      {grouped && (
                        <span className="sr-only">{timeOf(message.created_at)}</span>
                      )}

                      {/* Reactions */}
                      {hasReactions && (
                        <div className={`absolute -bottom-3.5 ${isSender ? 'right-3' : 'left-3'} z-10 flex items-center gap-1`}>
                          {Object.entries(reactions).map(([emoji, users]) => {
                            const reacted = users.includes(currentUser.id);
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleReaction(message.id, emoji);
                                }}
                                title={reacted ? 'Remove your reaction' : 'React'}
                                className={`inline-flex items-center gap-1 h-7 px-2 rounded-full text-[15px] border shadow-sm transition ${
                                  reacted ? 'bg-gold-50 border-gold/50 text-navy font-semibold' : 'bg-white border-line text-ink-2'
                                }`}
                              >
                                <span>{emoji}</span>
                                <span className="text-[11px]">{users.length}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Hover / tap actions */}
                  <div
                    className={`absolute -top-4 ${isSender ? 'right-2 md:right-auto md:left-[10%]' : 'right-2 md:right-[10%]'} z-20 flex items-center gap-0.5 bg-white/95 backdrop-blur border border-line rounded-full px-1 py-0.5 shadow-pop transition ${
                      actionsOpen
                        ? 'opacity-100 visible'
                        : 'opacity-0 invisible group-hover:opacity-100 group-hover:visible focus-within:opacity-100 focus-within:visible'
                    }`}
                  >
                    {QUICK_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleToggleReaction(message.id, emoji)}
                        className="w-8 h-8 rounded-full hover:bg-gold-50 motion-safe:hover:scale-125 text-[19px] transition"
                        aria-label={`React with ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                    <span className="w-px h-5 bg-line mx-0.5" />
                    <button
                      type="button"
                      onClick={event => {
                        pickerAnchor.current = event.currentTarget;
                        setComposerPickerOpen(false);
                        setReactingMessageId(p => p === message.id ? null : message.id);
                      }}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-ink-3 hover:bg-canvas hover:text-ink transition"
                      title="More reactions"
                      aria-label="More reactions"
                    >
                      <Smile className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingTo(message);
                        setActionMenuOpenId(null);
                      }}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-ink-3 hover:bg-canvas hover:text-ink transition"
                      title="Reply"
                      aria-label="Reply"
                    >
                      <Reply className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(message)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-ink-3 hover:bg-canvas hover:text-ink transition"
                      title={copiedId === message.id ? 'Copied' : 'Copy text'}
                      aria-label="Copy text"
                    >
                      {copiedId === message.id ? <Check className="w-4 h-4 text-ok" /> : <Copy className="w-4 h-4" />}
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setAuditDeleteMessage(message)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-ink-3 hover:bg-danger-50 hover:text-danger transition"
                        title="Remove message (recorded in activity log)"
                        aria-label="Remove message"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    {reactingMessageId === message.id && pickerAnchor.current && (
                      <EmojiStickerPicker
                        userId={currentUser.id}
                        anchor={pickerAnchor.current}
                        mode="emoji"
                        onSelectEmoji={(emoji) => handleToggleReaction(message.id, emoji)}
                        onClose={() => setReactingMessageId(null)}
                      />
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
          <div className="h-3" />
        </div>
      </div>

      {showJump && (
        <div className="relative">
          <button
            onClick={() => scrollToBottom()}
            className="absolute -top-14 left-1/2 -translate-x-1/2 flex items-center gap-1.5 h-9 px-4 rounded-full bg-midnight text-white shadow-lift text-sm font-semibold hover:bg-midnight-800 animate-fade-in z-20"
          >
            <ChevronDown className="w-4 h-4" /> Latest messages
          </button>
        </div>
      )}

      {/* Composer */}
      <div className="px-3 md:px-5 pt-2 pb-safe shrink-0 relative">
        <div className="max-w-[720px] mx-auto relative [container-type:inline-size]">
          {sendError && (
            <div
              role="alert"
              className="mb-2 px-3 py-2 rounded-xl bg-danger-50 border border-danger/20 text-danger text-[13px] flex items-center justify-between gap-2"
            >
              <span>{sendError}</span>
              <button type="button" onClick={() => setSendError(null)} aria-label="Dismiss error" className="p-1 rounded hover:bg-white/60">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {composerPickerOpen && pickerAnchor.current && (
            <EmojiStickerPicker
              userId={currentUser.id}
              anchor={pickerAnchor.current}
              mode="both"
              onSelectEmoji={(emoji) => {
                const field = textareaRef.current;
                if (!field) return;
                const { selectionStart, selectionEnd } = field;
                setInputText(prev => prev.slice(0, selectionStart) + emoji + prev.slice(selectionEnd));
                field.focus();
                const caret = selectionStart + emoji.length;
                requestAnimationFrame(() => field.setSelectionRange(caret, caret));
              }}
              onSelectSticker={sticker => onSendMessage(stickerText(sticker), 'text')}
              onClose={() => setComposerPickerOpen(false)}
            />
          )}

          {isRecordingVoice ? (
            <div className="bg-white border border-line rounded-2xl p-2 shadow-card">
              <VoiceRecorder onSendVoiceNote={handleSendVoiceNote} onCancel={() => setIsRecordingVoice(false)} />
            </div>
          ) : (
            <form
              onSubmit={handleSendText}
              className="bg-white border border-line-strong/70 focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/15 rounded-2xl shadow-[0_2px_8px_rgba(7,26,51,0.05)] transition-colors"
            >
              {replyingTo && (
                <div className="mx-2 mt-2 px-3 py-2 rounded-xl bg-navy-50 border-l-[3px] border-navy flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-navy">
                      Replying to {replyingTo.sender?.full_name || 'Team member'}
                    </p>
                    <p className="text-[13px] text-ink-2 truncate">
                      {replyingTo.is_deleted ? 'Removed message' : replyingTo.content || 'Attachment'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    aria-label="Cancel reply"
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-ink-3 hover:bg-white hover:text-ink"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {pendingFiles.length > 0 && (
                <div className="flex gap-2 overflow-x-auto px-3 pt-3 pb-1 scrollbar-none" aria-label="Files to send">
                  {pendingFiles.map((p) => {
                    const { Icon, cls, ext } = fileVisual(p.file.name);
                    return (
                      <div
                        key={p.id}
                        className="group relative shrink-0 rounded-xl border border-line bg-canvas overflow-hidden animate-slide-up"
                      >
                        {p.previewUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.previewUrl} alt={p.file.name} className="w-20 h-20 object-cover" />
                        ) : (
                          <div className="w-44 h-20 flex items-center gap-2.5 px-3">
                            <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${cls}`}>
                              <Icon className="w-[18px] h-[18px]" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs font-semibold text-ink truncate" title={p.file.name}>
                                {p.file.name}
                              </span>
                              <span className="block text-[11px] text-ink-3">
                                {ext.toUpperCase()} · {formatBytes(p.file.size)}
                              </span>
                            </span>
                          </div>
                        )}
                        {isSending && (
                          <span className="absolute inset-0 bg-white/60 flex items-center justify-center">
                            <span className="w-5 h-5 rounded-full border-2 border-navy border-t-transparent animate-spin" />
                          </span>
                        )}
                        {!isSending && (
                          <button
                            type="button"
                            onClick={() => removePending(p.id)}
                            aria-label={`Remove ${p.file.name}`}
                            className="absolute top-1 right-1 w-6 h-6 rounded-full bg-ink/75 text-white flex items-center justify-center hover:bg-ink transition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPT_ALL}
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={imageInputRef}
                type="file"
                multiple
                accept={ACCEPT_IMAGES}
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              <div className="grid items-end gap-1 p-2 [@container(min-width:364px)]:grid-cols-[minmax(0,1fr)_auto]">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  aria-label="Message"
                  placeholder={pendingFiles.length > 0 ? 'Add a caption (optional)…' : 'Write a message…'}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onPaste={(e) => {
                    if (onSendFiles && e.clipboardData.files.length > 0) {
                      e.preventDefault();
                      addFiles(e.clipboardData.files);
                    }
                  }}
                  className="block min-w-0 w-full bg-transparent px-2 py-2 text-base md:text-[13px] md:leading-5 text-ink placeholder:text-ink-3 focus:outline-none resize-none leading-relaxed max-h-40"
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center [@container(min-width:364px)]:border-l [@container(min-width:364px)]:pl-1 border-line">
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={!onSendFiles || isSending} className={`${toolBtn} disabled:opacity-40`} title="Attach files (documents or images)" aria-label="Attach files">
                      <Paperclip className="w-[18px] h-[18px]" />
                    </button>
                    <button type="button" onClick={() => imageInputRef.current?.click()} disabled={!onSendFiles || isSending} className={`${toolBtn} disabled:opacity-40`} title="Attach images" aria-label="Attach images">
                      <ImageIcon className="w-[18px] h-[18px]" />
                    </button>
                    <button type="button" onClick={() => setIsRecordingVoice(true)} className={toolBtn} title="Record a voice note" aria-label="Record a voice note">
                      <Mic className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={event => {
                        pickerAnchor.current = event.currentTarget;
                        setReactingMessageId(null);
                        setComposerPickerOpen(p => !p);
                      }}
                      className={`${toolBtn} ${composerPickerOpen ? 'bg-navy-50 text-navy' : ''}`}
                      title="Emoji & stickers"
                      aria-label="Emoji and stickers"
                    >
                      <Smile className="w-[18px] h-[18px]" />
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={(!inputText.trim() && pendingFiles.length === 0) || isSending}
                    aria-label={isSending ? 'Sending' : 'Send message'}
                    title="Send (Enter) · New line (Shift + Enter)"
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition ${
                      hasDraft && !isSending
                        ? 'bg-[#F7AD3F] text-midnight hover:brightness-105'
                        : 'bg-navy/5 text-navy/50'
                    }`}
                  >
                    {isSending ? (
                      <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    ) : (
                      <SendHorizontal className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Modals */}
      <TopicSummaryPanel
        open={isAiBriefingOpen}
        onClose={() => setIsAiBriefingOpen(false)}
        topic={topic}
        messages={messages}
        currentUser={currentUser}
        onJumpToMessage={scrollToMessage}
      />
      <DeleteMessageAuditModal
        isOpen={!!auditDeleteMessage}
        onClose={() => setAuditDeleteMessage(null)}
        message={auditDeleteMessage}
        onMessageDeleted={onMessageDeleted}
      />
      <ImageLightboxModal isOpen={!!lightboxImage} onClose={() => setLightboxImage(null)} imageUrl={lightboxImage?.url ?? null} imageTitle={lightboxImage?.name} />
    </main>
  );
}
