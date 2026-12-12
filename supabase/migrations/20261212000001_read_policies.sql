-- ====================================================================
-- Read access for tables that had row-level security switched on but no
-- policies, which meant nobody signed in could read them at all.
-- Rules mirror the existing ones: a topic's content is visible to members of
-- its group and to the CEO; organisation data is visible to its members.
-- Writes are not opened here.
-- ====================================================================

-- Organisation and its members --------------------------------------
DROP POLICY IF EXISTS "Members can view their organisation" ON organisations;
CREATE POLICY "Members can view their organisation" ON organisations
FOR SELECT USING (get_user_org_role(id) IS NOT NULL);

DROP POLICY IF EXISTS "Members can view memberships in their organisation" ON organisation_memberships;
CREATE POLICY "Members can view memberships in their organisation" ON organisation_memberships
FOR SELECT USING (user_id = auth.uid() OR get_user_org_role(organisation_id) IS NOT NULL);

DROP POLICY IF EXISTS "Members can view departments" ON departments;
CREATE POLICY "Members can view departments" ON departments
FOR SELECT USING (get_user_org_role(organisation_id) IS NOT NULL);

DROP POLICY IF EXISTS "Members can view retention rules" ON retention_policies;
CREATE POLICY "Members can view retention rules" ON retention_policies
FOR SELECT USING (get_user_org_role(organisation_id) IS NOT NULL);

-- Topic content (same rule as topics, messages and attachments) -------
DROP POLICY IF EXISTS "Topic members and CEO can view tasks" ON tasks;
CREATE POLICY "Topic members and CEO can view tasks" ON tasks
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM topics t
    WHERE t.id = tasks.topic_id
      AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

DROP POLICY IF EXISTS "Topic members and CEO can view approvals" ON approval_requests;
CREATE POLICY "Topic members and CEO can view approvals" ON approval_requests
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM topics t
    WHERE t.id = approval_requests.topic_id
      AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

DROP POLICY IF EXISTS "Topic members and CEO can view approval steps" ON approval_steps;
CREATE POLICY "Topic members and CEO can view approval steps" ON approval_steps
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM approval_requests r JOIN topics t ON t.id = r.topic_id
    WHERE r.id = approval_steps.request_id
      AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

DROP POLICY IF EXISTS "Topic members and CEO can view decisions" ON decisions;
CREATE POLICY "Topic members and CEO can view decisions" ON decisions
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM topics t
    WHERE t.id = decisions.topic_id
      AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

DROP POLICY IF EXISTS "Topic members and CEO can view file versions" ON attachment_versions;
CREATE POLICY "Topic members and CEO can view file versions" ON attachment_versions
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM attachments a JOIN topics t ON t.id = a.topic_id
    WHERE a.id = attachment_versions.attachment_id
      AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

-- Your own notifications ---------------------------------------------
DROP POLICY IF EXISTS "People can view their own notifications" ON notifications;
CREATE POLICY "People can view their own notifications" ON notifications
FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "People can mark their own notifications read" ON notifications;
CREATE POLICY "People can mark their own notifications read" ON notifications
FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
