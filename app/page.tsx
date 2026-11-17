'use client';

import React, { useState, useEffect } from 'react';
import { bboxStore } from '@/lib/store';
import { Header } from '@/components/Header';
import { LeftRail } from '@/components/LeftRail';
import { MiddleInbox } from '@/components/MiddleInbox';
import { RightDiscussion } from '@/components/RightDiscussion';
import { CreateGroupModal } from '@/components/Modals/CreateGroupModal';
import { CreateTopicModal } from '@/components/Modals/CreateTopicModal';
import { TeamDirectoryModal } from '@/components/Modals/TeamDirectoryModal';
import { EditProfileModal } from '@/components/Modals/EditProfileModal';
import { ApprovalCentre } from '@/components/Workflows/ApprovalCentre';
import { MyActions } from '@/components/Workflows/MyActions';
import { NotificationPanel } from '@/components/Workflows/NotificationPanel';
import { ExecutiveDashboard } from '@/components/Admin/ExecutiveDashboard';
import { AuditLogsHub } from '@/components/Admin/AuditLogsHub';
import { FileLibrary } from '@/components/Admin/FileLibrary';
import { OrgSettings } from '@/components/Admin/OrgSettings';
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
import { ShieldAlert, CheckCircle2, XCircle, FileText, Download, Mic, Image as ImageIcon } from 'lucide-react';

export default function WorkspacePage() {
  const [currentUser, setCurrentUser] = useState(bboxStore.getCurrentUser());
  const [profiles, setProfiles] = useState(bboxStore.getAllProfiles());
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeSmartView, setActiveSmartView] = useState<string | null>(null);

  // Modals & Panels
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isCreateTopicOpen, setIsCreateTopicOpen] = useState(false);
  const [isTeamDirectoryOpen, setIsTeamDirectoryOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isNotificationPanelOpen, setIsNotificationPanelOpen] = useState(false);

  // Mobile column navigation ('left' | 'middle' | 'right')
  const [mobileTab, setMobileTab] = useState<'left' | 'middle' | 'right'>('middle');

  // CEO Governance: Lifecycle requests state
  const [lifecycleRequests, setLifecycleRequests] = useState<EmployeeLifecycleRequest[]>([]);
  const [governanceFeedback, setGovernanceFeedback] = useState<string | null>(null);

  // Phase 3 Official Workflows: Approvals, Tasks, Notifications
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Load groups for current user role (HR isolation enforced!)
  const refreshWorkspace = () => {
    try {
      const user = bboxStore.getCurrentUser();
      setCurrentUser({ ...user });
      setProfiles(bboxStore.getAllProfiles());

      const userGroups = bboxStore.getGroupsForCurrentUser();
      setGroups(userGroups);

      // Refresh lifecycle requests & workflows
      setLifecycleRequests(bboxStore.getLifecycleRequests());
      setApprovals(bboxStore.getApprovalRequests());
      setTasks(bboxStore.getTasks());
      setNotifications(bboxStore.getNotifications());

      if (userGroups.length > 0) {
        const activeGroup = userGroups.find((g) => g.id === selectedGroupId) || userGroups[0];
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
        const activeTopic = groupTopics.find((t) => t.id === selectedTopicId) || groupTopics[0];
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
      const topicMessages = bboxStore.getMessagesForTopic(topicId);
      setMessages(topicMessages);
    } catch (err: any) {
      setMessages([]);
    }
  };

  useEffect(() => {
    refreshWorkspace();
  }, []);

  // Role Switcher Handler
  const handleRoleSwitch = (role: OrgRole) => {
    try {
      bboxStore.switchRole(role);
      setActiveSmartView(null);
      refreshWorkspace();
      setGovernanceFeedback(`Switched to authenticated profile: ${role}`);
      setTimeout(() => setGovernanceFeedback(null), 3500);
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Group Selection
  const handleSelectGroup = (groupId: string) => {
    setSelectedGroupId(groupId);
    setActiveSmartView(null);
    loadTopicsForGroup(groupId);
    setMobileTab('middle');
  };

  // Smart View Selection
  const handleSelectSmartView = (view: string) => {
    setActiveSmartView(view);
    setMobileTab('middle');

    if (view === 'all_topics') {
      try {
        const allAccessibleTopics: Topic[] = [];
        groups.forEach((g) => {
          try {
            allAccessibleTopics.push(...bboxStore.getTopicsForGroup(g.id));
          } catch {}
        });
        setTopics(allAccessibleTopics);
        if (allAccessibleTopics.length > 0) {
          setSelectedTopicId(allAccessibleTopics[0].id);
          loadMessagesForTopic(allAccessibleTopics[0].id);
        }
      } catch (e) {}
    } else if (view === 'action_required') {
      try {
        const actionTopics: Topic[] = [];
        groups.forEach((g) => {
          try {
            const list = bboxStore.getTopicsForGroup(g.id).filter((t) => t.status === 'pending_approval' || t.priority === 'urgent');
            actionTopics.push(...list);
          } catch {}
        });
        setTopics(actionTopics);
        if (actionTopics.length > 0) {
          setSelectedTopicId(actionTopics[0].id);
          loadMessagesForTopic(actionTopics[0].id);
        }
      } catch (e) {}
    }
  };

  // Topic Selection
  const handleSelectTopic = (topicId: string) => {
    setSelectedTopicId(topicId);
    loadMessagesForTopic(topicId);
    setMobileTab('right');
  };

  // Send Message
  const handleSendMessage = (
    content: string,
    type: Message['message_type'] = 'text',
    attachment?: Partial<Attachment>
  ) => {
    if (!selectedTopicId) return;

    try {
      bboxStore.sendMessage(selectedTopicId, content, type, attachment);
      loadMessagesForTopic(selectedTopicId);
      // Update middle list preview
      if (selectedGroupId) {
        loadTopicsForGroup(selectedGroupId);
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Update Topic Status
  const handleUpdateTopicStatus = (status: Topic['status']) => {
    if (!selectedTopicId) return;
    const topic = topics.find((t) => t.id === selectedTopicId);
    if (topic) {
      topic.status = status;
      setTopics([...topics]);
    }
  };

  // Verified CEO Approval Actions (Requirement #8)
  const handleCeoVerifyOffboard = (requestId: string, approve: boolean) => {
    try {
      bboxStore.verifyCeoApproval(requestId, approve, approve ? 'Verified and confirmed by Founder & CEO' : 'Rejected by CEO');
      setLifecycleRequests(bboxStore.getLifecycleRequests());
      setGovernanceFeedback(
        approve
          ? 'OFFBOARDING VERIFIED: Target profile deactivated with immutable CEO audit log.'
          : 'OFFBOARDING REJECTED: Request discarded.'
      );
      setTimeout(() => setGovernanceFeedback(null), 4000);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;
  const selectedTopic = topics.find((t) => t.id === selectedTopicId) || null;
  const pendingCeoRequests = lifecycleRequests.filter((r) => r.status === 'pending_ceo_approval');

  return (
    <div className="h-screen w-screen bg-[#070B14] text-slate-100 flex flex-col font-sans overflow-hidden">
      {/* Top Header */}
      <Header
        currentUser={currentUser}
        profiles={profiles}
        onRoleSwitch={handleRoleSwitch}
        pendingCeoApprovalsCount={pendingCeoRequests.length}
        unreadNotificationsCount={notifications.filter((n) => !n.read).length}
        onOpenNotifications={() => setIsNotificationPanelOpen(!isNotificationPanelOpen)}
        onOpenTeamDirectory={() => setIsTeamDirectoryOpen(true)}
        onOpenEditProfile={() => setIsEditProfileOpen(true)}
        onSearchClick={() => alert('Global Search: Press Enter to filter topics by subject line or attachment.')}
      />

      {/* Notification Flyout Panel */}
      {isNotificationPanelOpen && (
        <NotificationPanel
          notifications={notifications}
          onClose={() => setIsNotificationPanelOpen(false)}
          onRefresh={refreshWorkspace}
          onNavigateToTopic={(tid) => {
            setActiveSmartView(null);
            setSelectedTopicId(tid);
            loadMessagesForTopic(tid);
            setMobileTab('right');
          }}
        />
      )}

      {/* Governance Feedback Banner */}
      {governanceFeedback && (
        <div className="bg-amber-950/90 border-b border-amber-800/80 px-4 py-1.5 text-xs text-amber-200 flex items-center justify-between font-mono animate-in slide-in-from-top-2 duration-150 z-30">
          <span>{governanceFeedback}</span>
          <button onClick={() => setGovernanceFeedback(null)} className="text-amber-400 hover:text-white">
            ×
          </button>
        </div>
      )}

      {/* Mobile Tab Navigation */}
      <div className="md:hidden flex items-center justify-around bg-[#0A0F1D] border-b border-[#1E293B] text-xs py-2">
        <button
          onClick={() => setMobileTab('left')}
          className={`px-3 py-1 rounded ${mobileTab === 'left' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'}`}
        >
          Workspaces
        </button>
        <button
          onClick={() => setMobileTab('middle')}
          className={`px-3 py-1 rounded ${mobileTab === 'middle' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'}`}
        >
          Topics ({topics.length})
        </button>
        <button
          onClick={() => setMobileTab('right')}
          className={`px-3 py-1 rounded ${mobileTab === 'right' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400'}`}
        >
          Discussion
        </button>
      </div>

      {/* Main 3-Column Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Column 1: Left Rail (Groups & Executive Tools) */}
        <div className={`${mobileTab === 'left' ? 'flex w-full' : 'hidden'} md:flex shrink-0`}>
          <LeftRail
            groups={groups}
            allOrgGroups={bboxStore.getGroupsForCurrentUser()}
            selectedGroupId={selectedGroupId}
            activeSmartView={activeSmartView}
            currentUser={currentUser}
            onSelectGroup={handleSelectGroup}
            onSelectSmartView={handleSelectSmartView}
            onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
            onOpenTeamDirectory={() => setIsTeamDirectoryOpen(true)}
            pendingCeoApprovalsCount={pendingCeoRequests.length}
          />
        </div>

        {/* View Switcher: Normal Middle/Right vs Smart View Special Panels */}
        {activeSmartView === 'ceo_approvals' ? (
          /* CEO Governance Approvals Special View */
          <div className="flex-1 bg-[#090E18] p-6 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-100">CEO Governance Approvals (Requirement #8)</h2>
                <p className="text-xs text-slate-400">
                  Verified executive approval queue: Employee removals requested by HR or HOD remain pending until signed off here.
                </p>
              </div>
              <span className="text-xs font-mono px-2.5 py-1 rounded bg-amber-950 text-amber-300 border border-amber-800">
                {pendingCeoRequests.length} Pending Verification
              </span>
            </div>

            {lifecycleRequests.length === 0 ? (
              <p className="text-xs text-slate-500">No offboarding requests in queue.</p>
            ) : (
              <div className="space-y-3">
                {lifecycleRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-xl bg-[#0C1322] border border-[#1E293B] space-y-3 max-w-2xl"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-200 text-sm">
                          {req.target_user?.full_name}
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                          {req.target_user?.role}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${
                          req.status === 'pending_ceo_approval'
                            ? 'bg-amber-950 text-amber-300 border border-amber-800'
                            : req.status === 'approved'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                            : 'bg-rose-950 text-rose-300 border border-rose-800'
                        }`}
                      >
                        {req.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      <strong className="text-slate-400">Documented Reason:</strong> {req.reason}
                    </p>

                    <p className="text-[11px] text-slate-400 font-mono">
                      Requested by {req.requester?.full_name} ({req.requester?.role}) on{' '}
                      {new Date(req.created_at).toLocaleDateString()}
                    </p>

                    {req.status === 'pending_ceo_approval' && currentUser.role === 'CEO' && (
                      <div className="flex items-center gap-2 pt-2 border-t border-[#1E293B]">
                        <button
                          onClick={() => handleCeoVerifyOffboard(req.id, true)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verify & Deactivate Profile</span>
                        </button>
                        <button
                          onClick={() => handleCeoVerifyOffboard(req.id, false)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300 text-xs font-medium rounded-lg transition"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject Request</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeSmartView === 'shared_files' ? (
          /* Shared Files & Media Hub Special View */
          <div className="flex-1 bg-[#090E18] p-6 overflow-y-auto space-y-4">
            <div className="border-b border-[#1E293B] pb-4">
              <h2 className="text-lg font-bold text-slate-100">Centralized Document & Media Library</h2>
              <p className="text-xs text-slate-400">
                Official documents, 4K VFX previews, and voice note briefings referenced across all topics.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-4xl">
              <div className="p-3.5 rounded-xl bg-[#0C1322] border border-[#1E293B] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 font-mono text-xs font-bold">
                    XLSX
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-200">BKC_Server_Farm_Capex_Financial_Model_Q3.xlsx</h4>
                    <p className="text-[10px] text-slate-400 font-mono">2.4 MB • Topic: Bandra Expansion • Rohan Verma (HOD)</p>
                  </div>
                </div>
                <button
                  onClick={() => alert('Authorized download simulated for financial spreadsheet')}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0C1322] border border-[#1E293B] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400 font-mono text-xs font-bold">
                    WEBM
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-200">voice_note_shot_42_geometry_cache.webm</h4>
                    <p className="text-[10px] text-slate-400 font-mono">48s Audio Brief • Topic: Diwali VFX • Vikram Malhotra</p>
                  </div>
                </div>
                <button
                  onClick={() => alert('Authorized audio stream simulated')}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : activeSmartView === 'approval_centre' ? (
          /* Approval Centre View */
          <ApprovalCentre
            approvals={approvals}
            currentUser={currentUser}
            onRefresh={refreshWorkspace}
            onNavigateToTopic={(tid) => {
              setActiveSmartView(null);
              setSelectedTopicId(tid);
              loadMessagesForTopic(tid);
              setMobileTab('right');
            }}
          />
        ) : activeSmartView === 'my_actions' ? (
          /* My Actions View */
          <MyActions
            tasks={tasks}
            currentUser={currentUser}
            onRefresh={refreshWorkspace}
            onNavigateToTopic={(tid) => {
              setActiveSmartView(null);
              setSelectedTopicId(tid);
              loadMessagesForTopic(tid);
              setMobileTab('right');
            }}
          />
        ) : activeSmartView === 'executive_dashboard' ? (
          /* Executive Dashboard View */
          <ExecutiveDashboard
            currentUser={currentUser}
            topics={topics}
            approvals={approvals}
            onNavigateToTopic={(tid) => {
              setActiveSmartView(null);
              setSelectedTopicId(tid);
              loadMessagesForTopic(tid);
              setMobileTab('right');
            }}
            onNavigateToApprovals={() => setActiveSmartView('approval_centre')}
          />
        ) : activeSmartView === 'audit_logs' ? (
          /* Audit Logs Hub View */
          <AuditLogsHub currentUser={currentUser} />
        ) : activeSmartView === 'file_library' ? (
          /* File Library & Versions View */
          <FileLibrary currentUser={currentUser} />
        ) : activeSmartView === 'org_settings' ? (
          /* Organisation Settings & Retention View */
          <OrgSettings currentUser={currentUser} />
        ) : (
          /* Normal 3-Column: Middle Column + Right Column */
          <>
            {/* Column 2: Middle Column (Topic-Wise Thread Inbox) */}
            <div className={`${mobileTab === 'middle' ? 'flex w-full' : 'hidden'} md:flex shrink-0`}>
              <MiddleInbox
                topics={topics}
                selectedTopicId={selectedTopicId}
                selectedGroup={selectedGroup}
                currentUser={currentUser}
                onSelectTopic={handleSelectTopic}
                onOpenCreateTopic={() => setIsCreateTopicOpen(true)}
              />
            </div>

            {/* Column 3: Right Column (Focused Topic Discussion & File Hub) */}
            <div className={`${mobileTab === 'right' ? 'flex w-full' : 'hidden'} md:flex flex-1 min-w-0`}>
              <RightDiscussion
                topic={selectedTopic}
                messages={messages}
                currentUser={currentUser}
                onSendMessage={handleSendMessage}
                onMessageDeleted={(updated) => {
                  setMessages(messages.map((m) => (m.id === updated.id ? updated : m)));
                }}
                onUpdateTopicStatus={handleUpdateTopicStatus}
              />
            </div>
          </>
        )}
      </div>

      {/* Global Modals */}
      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        onGroupCreated={(newGroup) => {
          refreshWorkspace();
          handleSelectGroup(newGroup.id);
        }}
      />

      <CreateTopicModal
        isOpen={isCreateTopicOpen}
        onClose={() => setIsCreateTopicOpen(false)}
        groups={groups}
        defaultGroupId={selectedGroupId || undefined}
        onTopicCreated={(newTopic) => {
          if (selectedGroupId) {
            loadTopicsForGroup(selectedGroupId);
          }
          handleSelectTopic(newTopic.id);
        }}
      />

      <TeamDirectoryModal
        isOpen={isTeamDirectoryOpen}
        onClose={() => setIsTeamDirectoryOpen(false)}
        profiles={profiles}
        onProfilesChanged={() => refreshWorkspace()}
      />

      <EditProfileModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        currentUser={currentUser}
        onProfileUpdated={(updated) => {
          setCurrentUser(updated);
          refreshWorkspace();
        }}
      />
    </div>
  );
}
