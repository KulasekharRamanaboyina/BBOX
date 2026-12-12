'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  X,
  MessageSquare,
  FileText,
  Users,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { Topic, Message } from '@/types';
import { createClient } from '@/lib/supabase/client';
import {
  searchWorkspaceWithClient,
  WorkspaceSearchResults,
} from '@/lib/data/bbox-repository';

interface UniversalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  topics: Topic[];
  messages?: Message[];
  onSelectTopic: (topicId: string) => void;
}

function highlightMatch(text: string, query: string) {
  if (!query.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark key={i} className="bg-[#022448] text-white font-semibold px-1 rounded">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function UniversalSearchModal({
  isOpen,
  onClose,
  topics,
  messages = [],
  onSelectTopic,
}: UniversalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remoteResults, setRemoteResults] = useState<WorkspaceSearchResults>({
    topics: [],
    messages: [],
    files: [],
    people: [],
    decisions: [],
  });

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setError(null);
      setRemoteResults({ topics: [], messages: [], files: [], people: [], decisions: [] });
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteResults({ topics: [], messages: [], files: [], people: [], decisions: [] });
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const supabase = createClient();
        const res = await searchWorkspaceWithClient(supabase, trimmed, 8);
        if (!cancelled) {
          setRemoteResults(res);
        }
      } catch {
        if (!cancelled) {
          setError('Unable to query live workspace search.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const localTopics = q
    ? topics.filter((t) => t.title.toLowerCase().includes(q))
    : topics.slice(0, 6);
  const localMessages = q
    ? messages
        .filter(
          (m) =>
            !m.is_deleted &&
            (m.content.toLowerCase().includes(q) ||
              (m.sender?.full_name || '').toLowerCase().includes(q))
        )
        .slice(0, 6)
    : [];

  const mergedTopics = remoteResults.topics.length > 0 ? remoteResults.topics : localTopics;
  const mergedMessages = remoteResults.messages.length > 0 ? remoteResults.messages : localMessages;

  const hasAnyResults =
    mergedTopics.length > 0 ||
    mergedMessages.length > 0 ||
    remoteResults.files.length > 0 ||
    remoteResults.people.length > 0 ||
    remoteResults.decisions.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1C30]/30 flex items-start justify-center pt-20 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FFFFFF] border border-[#C4C6CF] rounded-[8px] shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#C4C6CF]">
          <Search className="w-4 h-4 text-[#74777F] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search across topics, messages, files, people, and decisions..."
            className="flex-1 text-sm text-[#0B1C30] placeholder-[#74777F] bg-transparent focus:outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 text-[#022448] animate-spin shrink-0" />}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close universal search"
            className="p-1 text-[#74777F] hover:text-[#0B1C30] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#C4C6CF]">
          {error && (
            <div className="p-4 text-xs text-[#BA1A1A] bg-[#FFDAD6]/40">{error}</div>
          )}

          {!hasAnyResults ? (
            <div className="p-8 text-center text-xs text-[#43474E]">
              {q.length === 1
                ? 'Type at least 2 characters to search across the workspace.'
                : 'No matching authorised topics, messages, files, people, or decisions found.'}
            </div>
          ) : (
            <>
              {mergedTopics.length > 0 && (
                <div>
                  <div className="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-ink-3 font-semibold">
                    Topics
                  </div>
                  {mergedTopics.map((topic) => (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => {
                        onSelectTopic(topic.id);
                        onClose();
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#EFF4FF] flex items-center gap-3 transition"
                    >
                      <MessageSquare className="w-4 h-4 text-[#022448] shrink-0" />
                      <span className="text-xs font-semibold text-[#0B1C30] truncate flex-1">
                        {highlightMatch(topic.title, query)}
                      </span>
                      <span className="text-[11px] font-medium capitalize px-2 py-0.5 rounded-full bg-navy-50 text-navy shrink-0">
                        {topic.status.replace('_', ' ')}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {mergedMessages.length > 0 && (
                <div>
                  <div className="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-ink-3 font-semibold">
                    Messages
                  </div>
                  {mergedMessages.map((msg) => (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => {
                        onSelectTopic(msg.topic_id);
                        onClose();
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#EFF4FF] flex items-start gap-3 transition"
                    >
                      <FileText className="w-4 h-4 text-[#43474E] mt-0.5 shrink-0" />
                      <p className="text-xs text-[#0B1C30] line-clamp-2 flex-1">
                        {highlightMatch(msg.content, query)}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {remoteResults.files.length > 0 && (
                <div>
                  <div className="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-ink-3 font-semibold">
                    Files
                  </div>
                  {remoteResults.files.map((file) => (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => {
                        onSelectTopic(file.topic_id);
                        onClose();
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#EFF4FF] flex items-center gap-3 transition"
                    >
                      <FileText className="w-4 h-4 text-[#006A61] shrink-0" />
                      <span className="text-xs font-medium text-[#0B1C30] truncate flex-1">
                        {highlightMatch(file.file_name, query)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {remoteResults.people.length > 0 && (
                <div>
                  <div className="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-ink-3 font-semibold">
                    People
                  </div>
                  {remoteResults.people.map((person) => (
                    <div
                      key={person.id}
                      className="px-4 py-2.5 flex items-center gap-3 text-xs text-[#0B1C30]"
                    >
                      <Users className="w-4 h-4 text-[#022448] shrink-0" />
                      <span className="font-medium">{highlightMatch(person.full_name, query)}</span>
                      {person.designation && (
                        <span className="text-[#43474E]">· {person.designation}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {remoteResults.decisions.length > 0 && (
                <div>
                  <div className="px-4 pt-3 pb-1 text-[11px] uppercase tracking-wider text-ink-3 font-semibold">
                    Decisions
                  </div>
                  {remoteResults.decisions.map((dec) => (
                    <button
                      key={dec.id}
                      type="button"
                      onClick={() => {
                        onSelectTopic(dec.topic_id);
                        onClose();
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#EFF4FF] flex items-start gap-3 transition"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#006A61] mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#0B1C30]">
                          {highlightMatch(dec.title, query)}
                        </p>
                        <p className="text-[11px] text-[#43474E] truncate">
                          {highlightMatch(dec.summary, query)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-4 py-2.5 bg-canvas border-t border-line flex items-center justify-between text-[11px] text-ink-3">
          <span>Only shows what you have access to</span>
          <span><kbd className="font-sans font-semibold">Esc</kbd> to close</span>
        </div>
      </div>
    </div>
  );
}
