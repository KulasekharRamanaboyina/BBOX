'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { bboxStore } from '@/lib/store';
import { createClient } from '@/lib/supabase/client';
import { BBoxRepository } from '@/lib/data/bbox-repository';
import { loadLiveSnapshot } from '@/lib/data/live-snapshot';
import JoinGate from '@/components/JoinGate';
import { DEMO_MODE } from '@/lib/store';
import { signOut } from '@/components/Header';
import { useTopicRealtime } from '@/lib/realtime/useTopicRealtime';
import { Header } from '@/components/Header';
import { LeftRail } from '@/components/LeftRail';
import { MiddleInbox } from '@/components/MiddleInbox';
import { RightDiscussion } from '@/components/RightDiscussion';
import { CreateGroupModal } from '@/components/Modals/CreateGroupModal';
import { GroupInfoModal, GroupInfoTab } from '@/components/Groups/GroupInfoModal';
import { CreateTopicModal } from '@/components/Modals/CreateTopicModal';
import { TeamDirectoryModal } from '@/components/Modals/TeamDirectoryModal';
import { EditProfileModal } from '@/components/Modals/EditProfileModal';
import { PresenceProvider } from '@/lib/presence/PresenceProvider';
import { StatusDialog } from '@/components/Presence/StatusDialog';
import { UniversalSearchModal } from '@/components/Modals/UniversalSearchModal';
import { ApprovalCentre } from '@/components/Workflows/ApprovalCentre';
import { OffboardingSignoff } from '@/components/Workflows/OffboardingSignoff';
import { MyActions } from '@/components/Workflows/MyActions';
import { NotificationPanel } from '@/components/Workflows/NotificationPanel';
import { ExecutiveDashboard } from '@/components/Admin/ExecutiveDashboard';
import { AuditLogsHub } from '@/components/Admin/AuditLogsHub';
import { FileLibrary } from '@/components/Admin/FileLibrary';
import { OrgSettings } from '@/components/Admin/OrgSettings';
import { uploadFileToStorage } from '@/lib/storage/client-uploads';
import { validateUpload, normalizeMime, bucketForMime } from '@/lib/storage/file-rules';
import {
  Group,
  Topic,
  Message,
  OrgRole,
  Attachment,
  EmployeeLifecycleRequest,
  ApprovalRequest,
  TaskItem,
  NotificationItem,
} from '@/types';
import { CheckCircle2, X } from 'lucide-react';

// Not prefixed "bbox_" so the preference survives sign-out (which clears bbox_* keys)
const SIDEBAR_PREF_KEY = 'bbox-ui:sidebar';

const SMART_VIEW_HEADINGS: Record<string, string> = {
  all_topics: 'All topics',
  action_required: 'Needs attention',
};

export default function WorkspacePage() {
  const [currentUser, setCurrentUser] = useState(bboxStore.getCurrentUser());
  const [profiles, setProfiles] = useState(bboxStore.getAllProfiles());
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [groupInfoTab, setGroupInfoTab] = useState<GroupInfoTab | null>(null);
  // Set when group info is opened from somewhere other than the selected group (e.g. Settings).
  const [groupInfoGroupId, setGroupInfoGroupId] = useState<string | null>(null);
  const infoGroupId = groupInfoGroupId || selectedGroupId;
  const closeGroupInfo = () => {
    setGroupInfoTab(null);
    setGroupInfoGroupId(null);
  };
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeSmartView, setActiveSmartView] = useState<string | null>(null);

  // Modals & Panels
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isCreateTopicOpen, setIsCreateTopicOpen] = useState(false);
  const [isTeamDirectoryOpen, setIsTeamDirectoryOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isNotificationPanelOpen, setIsNotificationPanelOpen] = useState(false);
  const [isUniversalSearchOpen, setIsUniversalSearchOpen] = useState(false);
  const [isWorkspacesDrawerOpen, setIsWorkspacesDrawerOpen] = useState(false);

  // Desktop sidebar: collapsible to an icon rail; peeks open on hover while collapsed
  // Compact (icons only) by default; people who expand it keep their choice.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [sidebarPeek, setSidebarPeek] = useState(false);
  const peekTimer = useRef<number | null>(null);

  useEffect(() => {
    setSidebarCollapsed(window.localStorage.getItem(SIDEBAR_PREF_KEY) !== 'expanded');
  }, []);

  const toggleSidebar = useCallback(() => {
    if (peekTimer.current) window.clearTimeout(peekTimer.current);
    setSidebarPeek(false);
    setSidebarCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(SIDEBAR_PREF_KEY, next ? 'collapsed' : 'expanded');
      return next;
    });
  }, []);

  const startPeek = () => {
    if (!sidebarCollapsed) return;
    if (peekTimer.current) window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(() => setSidebarPeek(true), 250);
  };
  const endPeek = () => {
    if (peekTimer.current) window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(() => setSidebarPeek(false), 150);
  };

  // Realtime subscription for active topic messages
  const { status: realtimeStatus } = useTopicRealtime({
    topicId: selectedTopicId,
    onNewMessage: (row) => {
      const raw = row as Record<string, unknown>;
      const senderId = String(raw.sender_id ?? '');
      const senderProfile = profiles.find((p) => p.id === senderId);
      const incoming: Message = {
        ...(raw as unknown as Message),
        sender: (raw.sender as Message['sender']) ?? senderProfile,
      };
      bboxStore.ingestMessage(incoming);
      setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
    },
    onReconnect: async () => {
      if (!selectedTopicId) return;
      try {
        const supabase = createClient();
        const repo = new BBoxRepository(supabase);
        const fresh = await repo.listMessagesByTopic(selectedTopicId);
        setMessages(fresh as Message[]);
      } catch (err) {
        console.error('Reconnect reconciliation error:', err);
      }
    },
  });

  // Mobile: show the topic list ('middle') or the open discussion ('right')
  const [mobileTab, setMobileTab] = useState<'middle' | 'right'>('middle');

  // CEO Governance: Lifecycle requests state
  const [lifecycleRequests, setLifecycleRequests] = useState<EmployeeLifecycleRequest[]>([]);
  const [governanceFeedback, setGovernanceFeedback] = useState<string | null>(null);

  // Official Workflows: Approvals, Tasks, Notifications
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const showToast = useCallback((msg: string, ms = 3500) => {
    setGovernanceFeedback(msg);
    window.setTimeout(() => setGovernanceFeedback((cur) => (cur === msg ? null : cur)), ms);
  }, []);

  // Load groups for current user role (HR isolation enforced!)
  // Latest selection, so a background reload keeps you where you are.
  const selectionRef = useRef({ group: selectedGroupId, topic: selectedTopicId });
  selectionRef.current = { group: selectedGroupId, topic: selectedTopicId };

  const refreshWorkspace = () => {
    try {
      const user = bboxStore.getCurrentUser();
      setCurrentUser({ ...user });
      setProfiles(bboxStore.getAllProfiles());

      const userGroups = bboxStore.getGroupsForCurrentUser();
      setGroups(userGroups);

      setLifecycleRequests(bboxStore.getLifecycleRequests());
      setApprovals(bboxStore.getApprovalRequests());
      setTasks(bboxStore.getTasks());
      setNotifications(bboxStore.getNotifications());

      if (userGroups.length > 0) {
        const activeGroup = userGroups.find((g) => g.id === selectionRef.current.group) || userGroups[0];
        setSelectedGroupId(activeGroup.id);
        loadTopicsForGroup(activeGroup.id);
      } else {
        setSelectedGroupId(null);
        setTopics([]);
        setSelectedTopicId(null);
        setMessages([]);
      }
    } catch (err: any) {
      console.error('Error refreshing workspace:', err);
    }
  };

  const loadTopicsForGroup = (groupId: string) => {
    try {
      const groupTopics = bboxStore.getTopicsForGroup(groupId);
      setTopics(groupTopics);

      if (groupTopics.length > 0) {
        const activeTopic = groupTopics.find((t) => t.id === selectionRef.current.topic) || groupTopics[0];
        setSelectedTopicId(activeTopic.id);
        loadMessagesForTopic(activeTopic.id);
      } else {
        setSelectedTopicId(null);
        setMessages([]);
      }
    } catch (err: any) {
      // Permission restricted (e.g. HR trying to access unjoined group)
      setTopics([]);
      setSelectedTopicId(null);
      setMessages([]);
    }
  };

  const loadMessagesForTopic = (topicId: string) => {
    try {
      setMessages(bboxStore.getMessagesForTopic(topicId));
    } catch (err: any) {
      setMessages([]);
    }
  };

  // Live: nothing is shown until the signed-in person's own data has loaded from Supabase.
  const [liveState, setLiveState] = useState<
    { kind: 'ready' } | { kind: 'loading' } | { kind: 'not-set-up'; email: string } | { kind: 'error'; message: string }
  >(DEMO_MODE ? { kind: 'ready' } : { kind: 'loading' });

  const loadLive = useCallback(async (opts?: { quiet?: boolean }) => {
    const quiet = !!opts?.quiet;
    if (!quiet) setLiveState({ kind: 'loading' });
    const result = await loadLiveSnapshot(createClient());
    if (quiet) {
      // Background refresh after a change: keep the screen as it is on failure.
      if (result.status !== 'ok') return;
      bboxStore.hydrateLive(result.snapshot);
      refreshWorkspace();
      return;
    }
    if (result.status === 'signed-out') {
      window.location.href = '/login';
      return;
    }
    if (result.status === 'not-set-up') return setLiveState({ kind: 'not-set-up', email: result.email });
    if (result.status === 'error') return setLiveState({ kind: 'error', message: result.message });
    bboxStore.hydrateLive(result.snapshot);
    refreshWorkspace();
    setLiveState({ kind: 'ready' });

    // A shared link like ?topic=<id> opens that topic.
    const urlTopicId = new URLSearchParams(window.location.search).get('topic');
    if (urlTopicId) {
      for (const g of bboxStore.getGroupsForCurrentUser()) {
        try {
          const list = bboxStore.getTopicsForGroup(g.id);
          if (list.some((t) => t.id === urlTopicId)) {
            setSelectedGroupId(g.id);
            setTopics(list);
            setSelectedTopicId(urlTopicId);
            loadMessagesForTopic(urlTopicId);
            setMobileTab('right');
            break;
          }
        } catch {}
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (DEMO_MODE) refreshWorkspace();
    else loadLive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global keyboard shortcut: Ctrl/⌘ + K opens search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsUniversalSearchOpen(true);
      }
      // Ctrl/⌘ + B toggles the sidebar (ignored while typing)
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b' && !typing) {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleSidebar]);

  // Close the navigation drawer with Escape
  useEffect(() => {
    if (!isWorkspacesDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsWorkspacesDrawerOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isWorkspacesDrawerOpen]);

  // A #settings-<section> address opens Settings on load; leaving Settings clears it.
  useEffect(() => {
    if (window.location.hash.startsWith('#settings-')) {
      setActiveSmartView('org_settings');
      setMobileTab('middle');
    }
  }, []);
  const prevViewRef = useRef<string | null>(null);
  useEffect(() => {
    const left = prevViewRef.current === 'org_settings' && activeSmartView !== 'org_settings';
    prevViewRef.current = activeSmartView;
    if (left && window.location.hash.startsWith('#settings-')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [activeSmartView]);

  // Role Switcher Handler
  const handleRoleSwitch = (role: OrgRole) => {
    try {
      bboxStore.switchRole(role);
      setActiveSmartView(null);
      refreshWorkspace();
      showToast(`Switched to ${role} view`);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleSelectGroup = (groupId: string) => {
    setSelectedGroupId(groupId);
    setActiveSmartView(null);
    loadTopicsForGroup(groupId);
    setMobileTab('middle');
  };

  const collectTopics = (filter?: (t: Topic) => boolean) => {
    const out: Topic[] = [];
    groups.forEach((g) => {
      try {
        const list = bboxStore.getTopicsForGroup(g.id);
        out.push(...(filter ? list.filter(filter) : list));
      } catch {}
    });
    return out;
  };

  const needsAttention = (t: Topic) => t.status === 'pending_approval' || t.priority === 'urgent';

  const handleSelectSmartView = (view: string) => {
    setActiveSmartView(view);
    setMobileTab('middle');

    if (view === 'all_topics' || view === 'action_required') {
      const list = collectTopics(view === 'action_required' ? needsAttention : undefined);
      setTopics(list);
      if (list.length > 0) {
        setSelectedTopicId(list[0].id);
        loadMessagesForTopic(list[0].id);
      } else {
        setSelectedTopicId(null);
        setMessages([]);
      }
    }
  };

  const handleSelectTopic = (topicId: string) => {
    setSelectedTopicId(topicId);
    loadMessagesForTopic(topicId);
    setMobileTab('right');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('topic', topicId);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const navigateToTopic = (topicId: string) => {
    setActiveSmartView(null);
    handleSelectTopic(topicId);
  };

  /** Open a topic from anywhere (e.g. the team directory), switching to its group first. */
  const openTopicAnywhere = (topicId: string) => {
    for (const g of groups) {
      try {
        const list = bboxStore.getTopicsForGroup(g.id);
        if (list.some((t) => t.id === topicId)) {
          setSelectedGroupId(g.id);
          setActiveSmartView(null);
          setTopics(list);
          handleSelectTopic(topicId);
          return;
        }
      } catch {}
    }
  };

  const handleSendMessage = async (
    content: string,
    type: Message['message_type'] = 'text',
    attachment?: Partial<Attachment>,
    replyToId?: string | null
  ): Promise<boolean> => {
    if (!selectedTopicId) return false;

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const repo = new BBoxRepository(supabase);
        const saved = await repo.sendMessage({
          topicId: selectedTopicId,
          senderId: user.id,
          content,
          messageType: type,
          replyToId: replyToId ?? null,
        });
        bboxStore.ingestMessage({ ...(saved as Message), sender: (saved as Message).sender || currentUser });
        setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved as Message]));
        if (selectedGroupId && !activeSmartView) setTopics(bboxStore.getTopicsForGroup(selectedGroupId));
        return true;
      }

      bboxStore.sendMessage(selectedTopicId, content, type, attachment);
      loadMessagesForTopic(selectedTopicId);
      if (selectedGroupId && !activeSmartView) {
        loadTopicsForGroup(selectedGroupId);
      }
      return true;
    } catch (err: any) {
      console.log('[RT_DIAG] A: sendMessage FAILED', {
        code: err?.code,
        message: err?.message,
        details: err?.details,
        hint: err?.hint,
      });
      return false;
    }
  };

  /**
   * Sends real files chosen by the user.
   * Signed in: uploads to the private Supabase bucket, then saves the message + attachment rows.
   * Demo mode (auth bypass): keeps the file in this browser session via an object URL.
   */
  const handleSendFiles = async (
    files: File[],
    caption: string,
    replyToId?: string | null
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!selectedTopicId || files.length === 0) return { ok: false, error: 'Pick a topic first.' };
    const invalid = files.map(validateUpload).find(Boolean);
    if (invalid) return { ok: false, error: invalid };

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const uploaded = await Promise.all(files.map((f) => uploadFileToStorage(supabase, f, selectedTopicId)));
        const repo = new BBoxRepository(supabase);
        const saved = await repo.sendMessageWithAttachments({
          topicId: selectedTopicId,
          senderId: user.id,
          content: caption,
          replyToId: replyToId ?? null,
          files: uploaded,
        });
        bboxStore.ingestMessage({ ...(saved as Message), sender: (saved as Message).sender || currentUser });
        setMessages((prev) => (prev.some((m) => m.id === saved.id) ? prev : [...prev, saved as Message]));
        if (selectedGroupId && !activeSmartView) setTopics(bboxStore.getTopicsForGroup(selectedGroupId));
        return { ok: true };
      }

      bboxStore.sendMessage(
        selectedTopicId,
        caption,
        'attachment',
        files.map((f) => {
          const mime = normalizeMime(f);
          return {
            file_name: f.name,
            file_size: f.size,
            mime_type: mime,
            storage_path: URL.createObjectURL(f),
            bucket_name: bucketForMime(mime),
          };
        })
      );
      loadMessagesForTopic(selectedTopicId);
      if (selectedGroupId && !activeSmartView) loadTopicsForGroup(selectedGroupId);
      return { ok: true };
    } catch (err: any) {
      console.error('Attachment send failed:', err);
      return { ok: false, error: err?.message || "Your files couldn't be sent. Please try again." };
    }
  };

  const handleUpdateTopicStatus = (status: Topic['status']) => {
    if (!selectedTopicId) return;
    setTopics((prev) => prev.map((t) => (t.id === selectedTopicId ? { ...t, status } : t)));
  };

  // Verified CEO Approval Actions
  const handleCeoVerifyOffboard = (requestId: string, approve: boolean, notes?: string): boolean => {
    try {
      const req = bboxStore.verifyCeoApproval(requestId, approve, notes);
      const name = profiles.find((p) => p.id === req.target_user_id)?.full_name || 'The team member';
      setLifecycleRequests(bboxStore.getLifecycleRequests());
      setProfiles(bboxStore.getAllProfiles());
      showToast(
        approve
          ? `${name} has been offboarded. The decision is saved to the activity log.`
          : `Request declined. ${name} keeps their access.`,
        4000
      );
      return true;
    } catch (err: any) {
      showToast(err?.message || 'Could not save the decision. Please try again.', 4000);
      return false;
    }
  };

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;
  const selectedTopic = topics.find((t) => t.id === selectedTopicId) || null;
  const pendingCeoRequests = lifecycleRequests.filter((r) => r.status === 'pending_ceo_approval');

  // Sidebar badge counts (derived from real data)
  const attentionCount = useMemo(
    () => collectTopics(needsAttention).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups, topics]
  );
  const approvalsCount = approvals.filter((a) => a.status === 'pending').length;
  const tasksCount = tasks.filter((t) => t.assignee_id === currentUser.id && t.status !== 'completed').length;

  const groupStats = useMemo(() => {
    const out: Record<string, { open: number; attention: number }> = {};
    groups.forEach((g) => {
      try {
        const list = bboxStore.getTopicsForGroup(g.id).filter((t) => t.status !== 'resolved' && t.status !== 'closed');
        out[g.id] = { open: list.length, attention: list.filter(needsAttention).length };
      } catch {}
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, topics]);

  const railProps = {
    groupStats,
    groups,
    allOrgGroups: groups,
    selectedGroupId,
    activeSmartView,
    currentUser,
    pendingCeoApprovalsCount: pendingCeoRequests.length,
    attentionCount,
    approvalsCount,
    tasksCount,
    staffCount: profiles.length,
  };

  const renderSmartView = () => {
    switch (activeSmartView) {
      case 'ceo_approvals':
        return (
          <OffboardingSignoff
            requests={lifecycleRequests}
            currentUser={currentUser}
            tasks={tasks}
            approvals={approvals}
            onDecide={handleCeoVerifyOffboard}
          />
        );
      case 'approval_centre':
        return (
          <ApprovalCentre approvals={approvals} currentUser={currentUser} onRefresh={refreshWorkspace} onNavigateToTopic={navigateToTopic} />
        );
      case 'my_actions':
        return <MyActions tasks={tasks} currentUser={currentUser} onRefresh={refreshWorkspace} onNavigateToTopic={navigateToTopic} />;
      case 'executive_dashboard':
        return (
          <ExecutiveDashboard
            currentUser={currentUser}
            topics={topics}
            approvals={approvals}
            onNavigateToTopic={navigateToTopic}
            onNavigateToApprovals={() => setActiveSmartView('approval_centre')}
          />
        );
      case 'audit_logs':
        return (
          <AuditLogsHub
            currentUser={currentUser}
            onOpenTopic={openTopicAnywhere}
            onOpenGroup={(id) => {
              setGroupInfoGroupId(id);
              setGroupInfoTab('about');
            }}
          />
        );
      case 'file_library':
      case 'shared_files':
        return <FileLibrary currentUser={currentUser} onOpenTopic={openTopicAnywhere} />;
      case 'org_settings':
        return (
          <OrgSettings
            currentUser={currentUser}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={toggleSidebar}
            onEditProfile={() => setIsEditProfileOpen(true)}
            onOpenStatus={() => setIsStatusOpen(true)}
            onOpenGroup={(id, tab) => {
              setGroupInfoGroupId(id);
              setGroupInfoTab(tab);
            }}
            onCreateGroup={() => setIsCreateGroupOpen(true)}
          />
        );
      default:
        return null;
    }
  };

  const smartPanel = renderSmartView();


  if (liveState.kind !== 'ready') {
    return (
      <div className="h-[100dvh] flex items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-sm text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/5m-collective-logo.png" alt="5M Collective" className="w-14 h-14 mx-auto rounded-2xl bg-white ring-1 ring-line shadow-card object-contain p-2" />
          {liveState.kind === 'loading' && (
            <>
              <p className="mt-5 text-[15px] font-bold text-ink">Opening your workspace…</p>
              <div className="mt-4 mx-auto w-40 h-1 rounded-full bg-line overflow-hidden">
                <div className="h-full w-1/3 rounded-full bg-gold animate-[loadbar_1.1s_ease-in-out_infinite]" />
              </div>
              <style>{`@keyframes loadbar{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}`}</style>
            </>
          )}
          {liveState.kind === 'not-set-up' && <JoinGate email={liveState.email} onJoined={() => loadLive()} />}
          {liveState.kind === 'error' && (
            <>
              <h1 className="mt-5 text-lg font-extrabold tracking-tight text-ink">Couldn’t open your workspace</h1>
              <p className="mt-2 text-[13.5px] text-ink-2">{liveState.message}</p>
              <div className="mt-5 flex items-center justify-center gap-2">
                <button onClick={() => loadLive()} className="btn-primary h-10 px-4 rounded-xl text-sm">
                  Try again
                </button>
                <button onClick={() => signOut()} className="btn-secondary h-10 px-4 rounded-xl text-sm">
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <PresenceProvider currentUser={currentUser} profiles={profiles}>
    <div className="h-[100dvh] w-screen bg-canvas text-ink flex font-sans overflow-hidden">
      {/* Persistent, collapsible sidebar on large screens.
          The outer box reserves the rail's width; while peeking, the expanded
          rail overlays the content instead of pushing it. */}
      <div
        className={`hidden lg:block relative shrink-0 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[268px]'
        }`}
        onMouseEnter={startPeek}
        onMouseLeave={endPeek}
        onFocusCapture={startPeek}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) endPeek();
        }}
      >
        <div className="absolute inset-y-0 left-0 z-40 flex">
          <LeftRail
            {...railProps}
            collapsed={sidebarCollapsed && !sidebarPeek}
            peeking={sidebarCollapsed && sidebarPeek}
            onToggleCollapse={toggleSidebar}
            onSelectGroup={(id) => {
              handleSelectGroup(id);
              setSidebarPeek(false);
            }}
            onSelectSmartView={(view) => {
              handleSelectSmartView(view);
              setSidebarPeek(false);
            }}
            onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
            onOpenTeamDirectory={() => setIsTeamDirectoryOpen(true)}
            onOpenProfile={() => setIsStatusOpen(true)}
          />
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          onOpenWorkspaces={() => setIsWorkspacesDrawerOpen(true)}
          currentUser={currentUser}
          profiles={profiles}
          onRoleSwitch={handleRoleSwitch}
          pendingCeoApprovalsCount={pendingCeoRequests.length}
          unreadNotificationsCount={notifications.filter((n) => !n.read).length}
          onOpenNotifications={() => setIsNotificationPanelOpen(!isNotificationPanelOpen)}
          onOpenTeamDirectory={() => setIsTeamDirectoryOpen(true)}
          onOpenEditProfile={() => setIsEditProfileOpen(true)}
          onOpenStatus={() => setIsStatusOpen(true)}
          onSearchClick={() => setIsUniversalSearchOpen(true)}
        />

        <div className="flex-1 flex overflow-hidden">
          {smartPanel ?? (
            <>
              <div
                className={`${mobileTab === 'middle' ? 'flex' : 'hidden'} md:flex w-full md:w-[340px] xl:w-[380px] shrink-0`}
              >
                <MiddleInbox
                  topics={topics}
                  selectedTopicId={selectedTopicId}
                  selectedGroup={activeSmartView ? null : selectedGroup}
                  heading={activeSmartView ? SMART_VIEW_HEADINGS[activeSmartView] : undefined}
                  currentUser={currentUser}
                  onSelectTopic={handleSelectTopic}
                  onOpenCreateTopic={() => setIsCreateTopicOpen(true)}
                  onOpenGroupInfo={(tab) => setGroupInfoTab(tab)}
                />
              </div>

              <div className={`${mobileTab === 'right' ? 'flex' : 'hidden'} md:flex flex-1 min-w-0`}>
                <RightDiscussion
                  topic={selectedTopic}
                  messages={messages}
                  currentUser={currentUser}
                  onSendMessage={handleSendMessage}
                onSendFiles={handleSendFiles}
                  onMessageDeleted={(updated) => {
                    setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
                  }}
                  onUpdateTopicStatus={handleUpdateTopicStatus}
                  onBack={() => setMobileTab('middle')}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {isNotificationPanelOpen && (
        <NotificationPanel
          notifications={notifications}
          onClose={() => setIsNotificationPanelOpen(false)}
          onRefresh={refreshWorkspace}
          onNavigateToTopic={navigateToTopic}
        />
      )}

      {/* Mobile / tablet navigation drawer */}
      {isWorkspacesDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="fixed inset-0 bg-ink/40 animate-fade-in" onClick={() => setIsWorkspacesDrawerOpen(false)} />
          <div className="relative z-10 h-full flex shadow-pop animate-slide-in-left">
            <LeftRail
              {...railProps}
              onClose={() => setIsWorkspacesDrawerOpen(false)}
              onSelectGroup={(groupId) => {
                handleSelectGroup(groupId);
                setIsWorkspacesDrawerOpen(false);
              }}
              onSelectSmartView={(view) => {
                handleSelectSmartView(view);
                setIsWorkspacesDrawerOpen(false);
              }}
              onOpenCreateGroup={() => {
                setIsCreateGroupOpen(true);
                setIsWorkspacesDrawerOpen(false);
              }}
              onOpenTeamDirectory={() => {
                setIsTeamDirectoryOpen(true);
                setIsWorkspacesDrawerOpen(false);
              }}
              onOpenProfile={() => {
                setIsStatusOpen(true);
                setIsWorkspacesDrawerOpen(false);
              }}
            />
          </div>
        </div>
      )}

      {/* Toast */}
      {governanceFeedback && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md animate-slide-up" role="status">
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-ink text-white shadow-pop text-sm">
            <CheckCircle2 className="w-5 h-5 text-gold shrink-0" />
            <span className="flex-1">{governanceFeedback}</span>
            <button
              onClick={() => setGovernanceFeedback(null)}
              aria-label="Dismiss"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Global Modals */}
      <UniversalSearchModal
        isOpen={isUniversalSearchOpen}
        onClose={() => setIsUniversalSearchOpen(false)}
        topics={topics}
        messages={messages}
        onSelectTopic={(topicId) => {
          setIsUniversalSearchOpen(false);
          navigateToTopic(topicId);
        }}
      />

      {groupInfoTab && infoGroupId && (
        <GroupInfoModal
          key={infoGroupId}
          groupId={infoGroupId}
          initialTab={groupInfoTab}
          currentUser={currentUser}
          onClose={closeGroupInfo}
          reloadLive={DEMO_MODE ? undefined : () => loadLive({ quiet: true })}
          onChanged={() => {
            const next = bboxStore.getGroupsForCurrentUser();
            if (!next.some((g) => g.id === infoGroupId)) {
              // You removed yourself from a private group: leave it.
              closeGroupInfo();
              refreshWorkspace();
              return;
            }
            setGroups(next);
          }}
        />
      )}

      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        reloadLive={DEMO_MODE ? undefined : () => loadLive({ quiet: true })}
        onGroupCreated={(newGroup) => {
          selectionRef.current = { group: newGroup.id, topic: null };
          refreshWorkspace();
          handleSelectGroup(newGroup.id);
          showToast(`Group "${newGroup.name.replace(/^#/, '')}" created`);
        }}
      />

      <CreateTopicModal
        isOpen={isCreateTopicOpen}
        onClose={() => setIsCreateTopicOpen(false)}
        groups={groups}
        defaultGroupId={selectedGroupId || undefined}
        onTopicCreated={(newTopic) => {
          setTopics((prev) => (prev.some((t) => t.id === newTopic.id) ? prev : [newTopic, ...prev]));
          handleSelectTopic(newTopic.id);
          showToast('Topic created');
          if (!DEMO_MODE) {
            // Pick up the stored topic (and its first message) from the database.
            selectionRef.current = { group: newTopic.group_id, topic: newTopic.id };
            loadLive({ quiet: true });
          }
        }}
      />

      <TeamDirectoryModal
        isOpen={isTeamDirectoryOpen}
        onClose={() => setIsTeamDirectoryOpen(false)}
        profiles={profiles}
        onProfilesChanged={() => refreshWorkspace()}
        onOpenTopic={openTopicAnywhere}
        onEditProfile={() => setIsEditProfileOpen(true)}
        onWorkspaceChanged={DEMO_MODE ? undefined : () => loadLive({ quiet: true })}
      />

      <EditProfileModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        currentUser={currentUser}
        onProfileUpdated={(updated) => {
          setCurrentUser(updated);
          refreshWorkspace();
          showToast('Profile updated');
        }}
        onOpenStatus={() => setIsStatusOpen(true)}
      />

      <StatusDialog open={isStatusOpen} onClose={() => setIsStatusOpen(false)} onEditProfile={() => setIsEditProfileOpen(true)} />
    </div>
    </PresenceProvider>
  );
}
