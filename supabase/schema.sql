-- ====================================================================
-- 5M BBOX 2.0 (Business Box) — Enterprise Governance & Communication Schema
-- Multi-Tenant PostgreSQL Schema with Strict Row-Level Security (RLS)
-- Roles: CEO, HOD, HR, MEMBER
-- ====================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Clean previous instances (if rebuilding)
DROP TYPE IF EXISTS org_role_type CASCADE;
DROP TYPE IF EXISTS member_status_type CASCADE;
DROP TYPE IF EXISTS topic_status_type CASCADE;
DROP TYPE IF EXISTS priority_level_type CASCADE;
DROP TYPE IF EXISTS message_type_enum CASCADE;
DROP TYPE IF EXISTS approval_status_type CASCADE;
DROP TYPE IF EXISTS lifecycle_request_type CASCADE;

-- Enum Types
CREATE TYPE org_role_type AS ENUM ('CEO', 'HOD', 'HR', 'MEMBER');
CREATE TYPE member_status_type AS ENUM ('active', 'suspended', 'pending_removal', 'offboarded');
CREATE TYPE topic_status_type AS ENUM ('open', 'pending_approval', 'resolved', 'closed');
CREATE TYPE priority_level_type AS ENUM ('low', 'normal', 'high', 'urgent');
CREATE TYPE message_type_enum AS ENUM ('text', 'voice', 'attachment', 'system_event', 'approval_action');
CREATE TYPE approval_status_type AS ENUM ('pending', 'approved', 'rejected', 'changes_requested');
CREATE TYPE lifecycle_request_type AS ENUM ('offboard', 'remove', 'suspend');

-- 1. Organisations
CREATE TABLE IF NOT EXISTS organisations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  domain VARCHAR(255),
  hq_location VARCHAR(255) DEFAULT 'Mumbai, India',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Profiles (Linked to auth.users in Supabase)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  display_name VARCHAR(100),
  avatar_url TEXT,
  phone VARCHAR(50),
  designation VARCHAR(150),
  city VARCHAR(100) DEFAULT 'Mumbai',
  availability_status VARCHAR(50) DEFAULT 'available', -- 'available', 'in_meeting', 'do_not_disturb', 'offline'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Organisation Memberships (Role assignments)
CREATE TABLE IF NOT EXISTS organisation_memberships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role org_role_type NOT NULL DEFAULT 'MEMBER',
  status member_status_type NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (organisation_id, user_id)
);

-- 4. Departments
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  hod_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (organisation_id, slug)
);

-- 5. Groups (Channels/Workspaces e.g. #Executive-Ops, #Finance-Accounts)
CREATE TABLE IF NOT EXISTS groups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  description TEXT,
  is_private BOOLEAN DEFAULT TRUE,
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (organisation_id, slug)
);

-- 6. Group Memberships (Explicit access control)
CREATE TABLE IF NOT EXISTS group_memberships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role_in_group VARCHAR(50) DEFAULT 'member', -- 'admin', 'member', 'viewer'
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (group_id, user_id)
);

-- 7. Topics (Subject-based threading)
CREATE TABLE IF NOT EXISTS topics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES profiles(id),
  title VARCHAR(300) NOT NULL,
  status topic_status_type DEFAULT 'open',
  priority priority_level_type DEFAULT 'normal',
  due_date TIMESTAMPTZ,
  is_pinned BOOLEAN DEFAULT FALSE,
  last_activity_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Topic Participants
CREATE TABLE IF NOT EXISTS topic_participants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (topic_id, user_id)
);

-- 9. Messages (Strict immutability for MEMBER, soft-delete for CEO/HOD)
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES profiles(id),
  content TEXT NOT NULL,
  message_type message_type_enum DEFAULT 'text',
  delivery_status VARCHAR(20) DEFAULT 'sent', -- 'sent', 'delivered', 'read'
  is_pinned BOOLEAN DEFAULT FALSE,
  is_deleted BOOLEAN DEFAULT FALSE,
  deleted_by UUID REFERENCES profiles(id),
  deleted_at TIMESTAMPTZ,
  deletion_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Message Revisions (Immutable audit redaction history)
CREATE TABLE IF NOT EXISTS message_revisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  altered_by UUID NOT NULL REFERENCES profiles(id),
  action VARCHAR(50) NOT NULL, -- 'redacted', 'soft_deleted', 'pinned'
  previous_content TEXT,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Attachments (Google Drive Primary Storage with Secondary Backup & Provider Abstraction)
CREATE TABLE IF NOT EXISTS attachments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
  uploader_id UUID NOT NULL REFERENCES profiles(id),
  file_name VARCHAR(255) NOT NULL,
  file_size BIGINT NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  storage_provider VARCHAR(50) DEFAULT 'google_drive_primary', -- 'google_drive_primary', 'supabase_storage', etc.
  provider_file_id TEXT NOT NULL,
  backup_storage_provider VARCHAR(50) DEFAULT 'google_drive_backup',
  backup_file_id TEXT,
  checksum_sha256 VARCHAR(64),
  sync_status VARCHAR(50) DEFAULT 'synced', -- 'synced', 'sync_pending', 'failed'
  storage_path TEXT NOT NULL,
  bucket_name VARCHAR(100) NOT NULL, -- 'documents', 'chat-attachments', 'voice-notes'
  version INT DEFAULT 1,
  duration_seconds INT, -- For voice notes
  waveform_data JSONB, -- For voice waveform visualization
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11b. Storage Provider Mappings (File Migration Readiness & Multi-Cloud Metadata)
CREATE TABLE IF NOT EXISTS storage_provider_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attachment_id UUID NOT NULL REFERENCES attachments(id) ON DELETE CASCADE,
  provider VARCHAR(50) NOT NULL, -- 'google_drive_primary', 'google_drive_backup', 'supabase_storage', 'cloudflare_r2'
  external_file_id TEXT NOT NULL,
  checksum_sha256 VARCHAR(64) NOT NULL,
  is_primary BOOLEAN DEFAULT TRUE,
  verified_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (attachment_id, provider)
);

-- 12. Attachment Versions
CREATE TABLE IF NOT EXISTS attachment_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attachment_id UUID NOT NULL REFERENCES attachments(id) ON DELETE CASCADE,
  version INT NOT NULL,
  storage_path TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  uploaded_by UUID NOT NULL REFERENCES profiles(id),
  change_summary TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Decisions (Traceable official outcomes)
CREATE TABLE IF NOT EXISTS decisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  decided_by UUID NOT NULL REFERENCES profiles(id),
  title VARCHAR(300) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'ratified', -- 'proposed', 'ratified', 'revoked'
  ratified_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Approval Requests (Official multi-step approvals)
CREATE TABLE IF NOT EXISTS approval_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  requester_id UUID NOT NULL REFERENCES profiles(id),
  title VARCHAR(300) NOT NULL,
  description TEXT,
  status approval_status_type DEFAULT 'pending',
  due_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. Approval Steps
CREATE TABLE IF NOT EXISTS approval_steps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID NOT NULL REFERENCES approval_requests(id) ON DELETE CASCADE,
  approver_id UUID NOT NULL REFERENCES profiles(id),
  required_role org_role_type,
  step_order INT DEFAULT 1,
  status approval_status_type DEFAULT 'pending',
  comments TEXT,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 16. Tasks
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  creator_id UUID NOT NULL REFERENCES profiles(id),
  assignee_id UUID NOT NULL REFERENCES profiles(id),
  title VARCHAR(300) NOT NULL,
  description TEXT,
  status VARCHAR(50) DEFAULT 'todo', -- 'todo', 'in_progress', 'completed'
  priority priority_level_type DEFAULT 'normal',
  due_date TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 17. Announcements
CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  author_id UUID NOT NULL REFERENCES profiles(id),
  title VARCHAR(300) NOT NULL,
  content TEXT NOT NULL,
  priority priority_level_type DEFAULT 'normal',
  published_at TIMESTAMPTZ DEFAULT NOW()
);

-- 18. Acknowledgements
CREATE TABLE IF NOT EXISTS acknowledgements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  announcement_id UUID NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  acknowledged_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(announcement_id, user_id)
);

-- 19. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL, -- 'mention', 'approval_required', 'decision_ratified', 'task_assigned', 'removal_pending'
  title VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  link TEXT,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 20. Audit Events (Append-only immutable record)
CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES profiles(id),
  action VARCHAR(100) NOT NULL, -- 'MESSAGE_SOFT_DELETED', 'OFFBOARDING_REQUESTED', 'OFFBOARDING_VERIFIED_CEO', 'GROUP_CREATED'
  resource_type VARCHAR(100) NOT NULL,
  resource_id UUID NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  ip_address VARCHAR(45),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 21. Retention Policies
CREATE TABLE IF NOT EXISTS retention_policies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  entity_type VARCHAR(50) NOT NULL,
  retention_days INT NOT NULL DEFAULT 365,
  auto_archive BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 22. Employee Lifecycle Requests (HR Removal requires Verified CEO Approval)
CREATE TABLE IF NOT EXISTS employee_lifecycle_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  target_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES profiles(id),
  request_type lifecycle_request_type NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending_ceo_approval', -- 'pending_ceo_approval', 'approved', 'rejected'
  reason TEXT NOT NULL,
  ceo_verified_by UUID REFERENCES profiles(id),
  ceo_verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for high-performance querying
CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group ON group_memberships(group_id);
CREATE INDEX IF NOT EXISTS idx_topics_group ON topics(group_id);
CREATE INDEX IF NOT EXISTS idx_topics_org ON topics(organisation_id);
CREATE INDEX IF NOT EXISTS idx_messages_topic ON messages(topic_id);
CREATE INDEX IF NOT EXISTS idx_attachments_topic ON attachments(topic_id);
CREATE INDEX IF NOT EXISTS idx_audit_org ON audit_events(organisation_id);
CREATE INDEX IF NOT EXISTS idx_lifecycle_status ON employee_lifecycle_requests(status);

-- ====================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- ====================================================================

-- Enable RLS on all tables
ALTER TABLE organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisation_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE topic_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage_provider_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachment_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE acknowledgements ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE retention_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_lifecycle_requests ENABLE ROW LEVEL SECURITY;

-- Helper function: Get calling user's role in organisation
CREATE OR REPLACE FUNCTION get_user_org_role(p_org_id UUID)
RETURNS org_role_type AS $$
  SELECT role FROM organisation_memberships
  WHERE organisation_id = p_org_id AND user_id = auth.uid() AND status = 'active'
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Helper function: Check if caller is active member of group
CREATE OR REPLACE FUNCTION is_group_member(p_group_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM group_memberships
    WHERE group_id = p_group_id AND user_id = auth.uid()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- --------------------------------------------------------------------
-- 1. Profiles Policies
-- --------------------------------------------------------------------
CREATE POLICY "Profiles viewable by authenticated users in same org"
ON profiles FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM organisation_memberships m1
    JOIN organisation_memberships m2 ON m1.organisation_id = m2.organisation_id
    WHERE m1.user_id = auth.uid() AND m2.user_id = profiles.id
  )
);

CREATE POLICY "Users can update their own availability and display name"
ON profiles FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- --------------------------------------------------------------------
-- 2. Groups & Group Memberships Policies
-- CEO and HOD can create groups. HR and Member CANNOT create groups.
-- --------------------------------------------------------------------
CREATE POLICY "Groups viewable by members of the organisation"
ON groups FOR SELECT TO authenticated
USING (
  -- Public or if private, user must be a member or CEO
  NOT is_private OR is_group_member(id) OR get_user_org_role(organisation_id) = 'CEO'
);

CREATE POLICY "Only CEO and HOD can create groups"
ON groups FOR INSERT TO authenticated
WITH CHECK (
  get_user_org_role(organisation_id) IN ('CEO', 'HOD')
);

CREATE POLICY "Only CEO and HOD can update groups"
ON groups FOR UPDATE TO authenticated
USING (get_user_org_role(organisation_id) IN ('CEO', 'HOD'));

CREATE POLICY "Group memberships viewable by group members or CEO"
ON group_memberships FOR SELECT TO authenticated
USING (
  user_id = auth.uid() 
  OR is_group_member(group_id)
  OR (SELECT get_user_org_role(organisation_id) FROM groups WHERE id = group_memberships.group_id) = 'CEO'
);

CREATE POLICY "Only CEO and HOD can invite or remove group members"
ON group_memberships FOR INSERT TO authenticated
WITH CHECK (
  (SELECT get_user_org_role(organisation_id) FROM groups WHERE id = group_memberships.group_id) IN ('CEO', 'HOD')
);

CREATE POLICY "Only CEO and HOD can delete group members"
ON group_memberships FOR DELETE TO authenticated
USING (
  (SELECT get_user_org_role(organisation_id) FROM groups WHERE id = group_memberships.group_id) IN ('CEO', 'HOD')
);

-- --------------------------------------------------------------------
-- 3. Topics & Messages Policies (CRITICAL: HR & MEMBER CONFINEMENT)
-- HR CANNOT read topics or messages in groups HR is NOT a member of!
-- --------------------------------------------------------------------
CREATE POLICY "Topics viewable only by group members or CEO"
ON topics FOR SELECT TO authenticated
USING (
  is_group_member(group_id) OR get_user_org_role(organisation_id) = 'CEO'
);

CREATE POLICY "Group members can create topics"
ON topics FOR INSERT TO authenticated
WITH CHECK (
  is_group_member(group_id) AND created_by = auth.uid()
);

CREATE POLICY "Topic status update by creator, HOD, or CEO"
ON topics FOR UPDATE TO authenticated
USING (
  created_by = auth.uid() 
  OR get_user_org_role(organisation_id) IN ('CEO', 'HOD')
);

-- Messages:
-- HR CANNOT see messages in unjoined groups!
CREATE POLICY "Messages viewable only by topic group members or CEO"
ON messages FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM topics t
    WHERE t.id = messages.topic_id
    AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

CREATE POLICY "Group members can insert messages"
ON messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid() AND
  EXISTS (
    SELECT 1 FROM topics t
    WHERE t.id = messages.topic_id
    AND is_group_member(t.group_id)
  )
);

-- CRITICAL GOVERNANCE: MEMBER HAS ZERO DELETE PERMISSION.
-- Hard deletes are strictly denied for everyone.
CREATE POLICY "No hard deletes allowed on messages"
ON messages FOR DELETE TO authenticated
USING (FALSE);

-- Only CEO and HOD can update message for soft-delete with reason.
-- Regular MEMBER cannot set is_deleted = TRUE.
CREATE POLICY "Only CEO and HOD can soft-delete messages"
ON messages FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM topics t
    WHERE t.id = messages.topic_id
    AND get_user_org_role(t.organisation_id) IN ('CEO', 'HOD')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM topics t
    WHERE t.id = messages.topic_id
    AND get_user_org_role(t.organisation_id) IN ('CEO', 'HOD')
  )
);

-- --------------------------------------------------------------------
-- 4. Attachments (Confidential Files & Voice Notes)
-- HR has ZERO access to files in groups they are not member of!
-- --------------------------------------------------------------------
CREATE POLICY "Attachments viewable only by group members or CEO"
ON attachments FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM topics t
    WHERE t.id = attachments.topic_id
    AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

CREATE POLICY "Group members can upload attachments"
ON attachments FOR INSERT TO authenticated
WITH CHECK (
  uploader_id = auth.uid() AND
  EXISTS (
    SELECT 1 FROM topics t
    WHERE t.id = attachments.topic_id
    AND is_group_member(t.group_id)
  )
);

CREATE POLICY "Storage mappings viewable only by group members or CEO"
ON storage_provider_mappings FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM attachments a
    JOIN topics t ON a.topic_id = t.id
    WHERE a.id = storage_provider_mappings.attachment_id
    AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

-- --------------------------------------------------------------------
-- 5. Employee Lifecycle (HR Removal Requires CEO Approval)
-- HR can request offboarding; ONLY CEO can approve!
-- --------------------------------------------------------------------
CREATE POLICY "Lifecycle requests viewable by HR and CEO"
ON employee_lifecycle_requests FOR SELECT TO authenticated
USING (
  get_user_org_role(organisation_id) IN ('CEO', 'HR')
);

CREATE POLICY "HR and HOD can initiate offboarding requests"
ON employee_lifecycle_requests FOR INSERT TO authenticated
WITH CHECK (
  requested_by = auth.uid()
  AND status = 'pending_ceo_approval'
  AND get_user_org_role(organisation_id) IN ('CEO', 'HOD', 'HR')
);

CREATE POLICY "ONLY CEO can approve or reject lifecycle requests"
ON employee_lifecycle_requests FOR UPDATE TO authenticated
USING (
  get_user_org_role(organisation_id) = 'CEO'
)
WITH CHECK (
  get_user_org_role(organisation_id) = 'CEO'
);

-- --------------------------------------------------------------------
-- 6. Audit Events (Append-only by system, viewable by CEO and HOD)
-- --------------------------------------------------------------------
CREATE POLICY "Audit events viewable by CEO and HOD"
ON audit_events FOR SELECT TO authenticated
USING (
  get_user_org_role(organisation_id) IN ('CEO', 'HOD')
);

CREATE POLICY "Audit events append-only"
ON audit_events FOR INSERT TO authenticated
WITH CHECK (actor_id = auth.uid());

CREATE POLICY "Audit events cannot be updated or deleted"
ON audit_events FOR UPDATE TO authenticated
USING (FALSE);

CREATE POLICY "Audit events cannot be deleted"
ON audit_events FOR DELETE TO authenticated
USING (FALSE);

-- ====================================================================
-- DATABASE TRIGGERS FOR SECURITY INTEGRITY
-- ====================================================================

-- Trigger: Prevent MEMBER from setting is_deleted = TRUE
CREATE OR REPLACE FUNCTION trg_enforce_message_soft_delete()
RETURNS TRIGGER AS $$
DECLARE
  v_role org_role_type;
  v_org_id UUID;
BEGIN
  IF NEW.is_deleted = TRUE AND (OLD.is_deleted IS NULL OR OLD.is_deleted = FALSE) THEN
    -- Find organisation
    SELECT t.organisation_id INTO v_org_id
    FROM topics t WHERE t.id = NEW.topic_id;

    v_role := get_user_org_role(v_org_id);

    IF v_role NOT IN ('CEO', 'HOD') THEN
      RAISE EXCEPTION 'PERMISSION DENIED: Team Members are prohibited from deleting messages. Messages are permanent for accountability.';
    END IF;

    IF NEW.deletion_reason IS NULL OR TRIM(NEW.deletion_reason) = '' THEN
      RAISE EXCEPTION 'AUDIT VIOLATION: A valid deletion reason is mandatory for executive redaction.';
    END IF;

    NEW.deleted_by := auth.uid();
    NEW.deleted_at := NOW();

    -- Log in message revisions
    INSERT INTO message_revisions (message_id, altered_by, action, previous_content, reason)
    VALUES (NEW.id, auth.uid(), 'soft_deleted', OLD.content, NEW.deletion_reason);

    -- Log in audit events
    INSERT INTO audit_events (organisation_id, actor_id, action, resource_type, resource_id, metadata)
    VALUES (v_org_id, auth.uid(), 'MESSAGE_SOFT_DELETED', 'message', NEW.id, jsonb_build_object('topic_id', NEW.topic_id, 'reason', NEW.deletion_reason));
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS enforce_message_soft_delete ON messages;
CREATE TRIGGER enforce_message_soft_delete
BEFORE UPDATE ON messages
FOR EACH ROW EXECUTE FUNCTION trg_enforce_message_soft_delete();

-- Trigger: Verify CEO Approval for Employee Deactivation
CREATE OR REPLACE FUNCTION trg_verify_ceo_offboarding()
RETURNS TRIGGER AS $$
DECLARE
  v_caller_role org_role_type;
BEGIN
  IF NEW.status = 'approved' AND OLD.status = 'pending_ceo_approval' THEN
    v_caller_role := get_user_org_role(NEW.organisation_id);

    IF v_caller_role <> 'CEO' THEN
      RAISE EXCEPTION 'GOVERNANCE VIOLATION: Employee offboarding strictly requires verified CEO approval.';
    END IF;

    NEW.ceo_verified_by := auth.uid();
    NEW.ceo_verified_at := NOW();

    -- Update organisation membership status
    UPDATE organisation_memberships
    SET status = 'offboarded', updated_at = NOW()
    WHERE organisation_id = NEW.organisation_id AND user_id = NEW.target_user_id;

    -- Audit log
    INSERT INTO audit_events (organisation_id, actor_id, action, resource_type, resource_id, metadata)
    VALUES (NEW.organisation_id, auth.uid(), 'OFFBOARDING_VERIFIED_CEO', 'employee_lifecycle_request', NEW.id, jsonb_build_object('target_user_id', NEW.target_user_id, 'reason', NEW.reason));
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS verify_ceo_offboarding ON employee_lifecycle_requests;
CREATE TRIGGER verify_ceo_offboarding
BEFORE UPDATE ON employee_lifecycle_requests
FOR EACH ROW EXECUTE FUNCTION trg_verify_ceo_offboarding();
