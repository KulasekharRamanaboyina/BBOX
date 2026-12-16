-- ====================================================================
-- Joining flow: invitations, access requests, approvals, and group management.
--
-- New people can't read the organisation tables until they're members, so
-- these steps run as SECURITY DEFINER functions that check the caller
-- themselves (auth.uid() / their organisation role) before doing anything.
-- Every change is written to audit_events.
-- ====================================================================

-- 1. Requests and invitations carry the organisation, the role and the kind ----
ALTER TABLE department_join_requests
  ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS role org_role_type NOT NULL DEFAULT 'MEMBER',
  ADD COLUMN IF NOT EXISTS kind VARCHAR(20) NOT NULL DEFAULT 'request',
  ADD COLUMN IF NOT EXISTS designation VARCHAR(255);

DO $$ BEGIN
  ALTER TABLE department_join_requests
    ADD CONSTRAINT department_join_requests_kind_check CHECK (kind IN ('request', 'invite'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Invitations are stored before the person has a login.
ALTER TABLE department_join_requests ALTER COLUMN user_id DROP NOT NULL;

-- Approvals from before this flow existed were never reviewed in 5M BBOX:
-- send them back to the queue so leadership decides on them here.
UPDATE department_join_requests
SET status = 'pending', reviewed_by = NULL, reviewed_at = NULL
WHERE organisation_id IS NULL AND status = 'approved';

-- 2. Helpers ---------------------------------------------------------

-- 5M BBOX runs one organisation per project; requests go to it.
CREATE OR REPLACE FUNCTION bbox_home_org()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM organisations ORDER BY created_at LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION bbox_audit(p_org UUID, p_action TEXT, p_type TEXT, p_id TEXT, p_meta JSONB)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO audit_events (organisation_id, actor_id, action, resource_type, resource_id, metadata)
  VALUES (p_org, auth.uid(), p_action, p_type, p_id::uuid, COALESCE(p_meta, '{}'::jsonb));
$$;

-- Creates (or completes) a profile and an active membership for an existing login.
CREATE OR REPLACE FUNCTION bbox_make_member(p_user UUID, p_email TEXT, p_name TEXT, p_title TEXT, p_org UUID, p_role org_role_type)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, display_name, designation)
  VALUES (p_user, lower(p_email), COALESCE(NULLIF(p_name, ''), split_part(p_email, '@', 1)), COALESCE(NULLIF(p_name, ''), split_part(p_email, '@', 1)), COALESCE(p_title, ''))
  ON CONFLICT (id) DO UPDATE
    SET full_name = CASE WHEN profiles.full_name = '' THEN EXCLUDED.full_name ELSE profiles.full_name END,
        designation = CASE WHEN COALESCE(profiles.designation, '') = '' THEN EXCLUDED.designation ELSE profiles.designation END;

  IF EXISTS (SELECT 1 FROM organisation_memberships WHERE organisation_id = p_org AND user_id = p_user) THEN
    UPDATE organisation_memberships SET status = 'active', role = p_role, updated_at = NOW()
    WHERE organisation_id = p_org AND user_id = p_user;
  ELSE
    INSERT INTO organisation_memberships (organisation_id, user_id, role, status)
    VALUES (p_org, p_user, p_role, 'active');
  END IF;
END;
$$;

-- 3. Called by the app when a signed-in person has no membership yet ---------
-- Joins them if they were invited or approved; otherwise files their request
-- (using the name and department they gave on the login page) and reports it.
CREATE OR REPLACE FUNCTION accept_my_invitation()
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_meta JSONB;
  v_req department_join_requests%ROWTYPE;
  v_org UUID;
BEGIN
  IF v_uid IS NULL THEN RETURN 'signed-out'; END IF;
  SELECT lower(email), raw_user_meta_data INTO v_email, v_meta FROM auth.users WHERE id = v_uid;

  IF EXISTS (SELECT 1 FROM organisation_memberships WHERE user_id = v_uid AND status = 'active') THEN
    RETURN 'member';
  END IF;

  SELECT * INTO v_req FROM department_join_requests
  WHERE lower(email) = v_email AND status = 'approved' AND organisation_id IS NOT NULL
  ORDER BY reviewed_at DESC NULLS LAST, created_at DESC LIMIT 1;

  IF FOUND THEN
    v_org := COALESCE(v_req.organisation_id, bbox_home_org());
    PERFORM bbox_make_member(v_uid, v_email, v_req.full_name, v_req.designation, v_org, v_req.role);
    UPDATE department_join_requests SET user_id = v_uid WHERE id = v_req.id;
    PERFORM bbox_audit(v_org, 'MEMBER_JOINED', 'profile', v_uid::text,
      jsonb_build_object('name', v_req.full_name, 'role', v_req.role, 'via', v_req.kind));
    RETURN 'joined';
  END IF;

  IF EXISTS (SELECT 1 FROM department_join_requests WHERE lower(email) = v_email AND status = 'pending') THEN
    RETURN 'pending';
  END IF;

  -- Came through "Request access" on the login page: file the request now.
  IF v_meta ? 'requested_department' THEN
    INSERT INTO department_join_requests (user_id, full_name, email, department_slug, status, organisation_id, kind)
    VALUES (v_uid, COALESCE(NULLIF(v_meta->>'full_name', ''), split_part(v_email, '@', 1)), v_email,
            v_meta->>'requested_department', 'pending', bbox_home_org(), 'request')
    ON CONFLICT (email, department_slug) DO UPDATE SET status = 'pending', user_id = EXCLUDED.user_id, reviewed_by = NULL, reviewed_at = NULL;
    RETURN 'pending';
  END IF;

  IF EXISTS (SELECT 1 FROM department_join_requests WHERE lower(email) = v_email AND status = 'rejected') THEN
    RETURN 'rejected';
  END IF;
  RETURN 'none';
END;
$$;

-- 4. Someone already signed in asks to join -----------------------------------
CREATE OR REPLACE FUNCTION submit_join_request(p_full_name TEXT, p_department_slug TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
  IF COALESCE(trim(p_full_name), '') = '' THEN RAISE EXCEPTION 'Add your full name.'; END IF;
  IF EXISTS (SELECT 1 FROM organisation_memberships WHERE user_id = v_uid AND status = 'active') THEN
    RETURN 'member';
  END IF;
  SELECT lower(email) INTO v_email FROM auth.users WHERE id = v_uid;
  INSERT INTO department_join_requests (user_id, full_name, email, department_slug, status, organisation_id, kind)
  VALUES (v_uid, trim(p_full_name), v_email, p_department_slug, 'pending', bbox_home_org(), 'request')
  ON CONFLICT (email, department_slug) DO UPDATE
    SET status = 'pending', full_name = EXCLUDED.full_name, user_id = EXCLUDED.user_id, reviewed_by = NULL, reviewed_at = NULL;
  RETURN 'pending';
END;
$$;

-- 5. Leadership: list, approve or decline ------------------------------------
CREATE OR REPLACE FUNCTION list_join_requests()
RETURNS TABLE (id UUID, full_name TEXT, email TEXT, department_slug TEXT, status TEXT, kind TEXT, role org_role_type, created_at TIMESTAMPTZ, has_login BOOLEAN, joined BOOLEAN)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_org UUID := bbox_home_org();
BEGIN
  IF get_user_org_role(v_org) NOT IN ('CEO', 'HOD') OR get_user_org_role(v_org) IS NULL THEN
    RAISE EXCEPTION 'Only the CEO and heads of department can see requests.';
  END IF;
  RETURN QUERY
  SELECT r.id, r.full_name::text, r.email::text, r.department_slug::text, r.status::text, r.kind::text, r.role, r.created_at,
         EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = lower(r.email)),
         EXISTS (SELECT 1 FROM organisation_memberships m JOIN auth.users u ON u.id = m.user_id
                 WHERE lower(u.email) = lower(r.email) AND m.organisation_id = v_org AND m.status = 'active')
  FROM department_join_requests r
  WHERE COALESCE(r.organisation_id, v_org) = v_org
  ORDER BY (r.status = 'pending') DESC, r.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION review_join_request(p_request UUID, p_approve BOOLEAN, p_role org_role_type DEFAULT 'MEMBER')
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_req department_join_requests%ROWTYPE;
  v_org UUID;
  v_my_role org_role_type;
  v_user UUID;
BEGIN
  SELECT * INTO v_req FROM department_join_requests WHERE id = p_request;
  IF NOT FOUND THEN RAISE EXCEPTION 'That request no longer exists.'; END IF;
  v_org := COALESCE(v_req.organisation_id, bbox_home_org());
  v_my_role := get_user_org_role(v_org);
  IF v_my_role IS NULL OR v_my_role NOT IN ('CEO', 'HOD') THEN
    RAISE EXCEPTION 'Only the CEO and heads of department can review requests.';
  END IF;
  IF p_approve AND p_role = 'CEO' THEN RAISE EXCEPTION 'There can only be one CEO.'; END IF;
  IF p_approve AND v_my_role = 'HOD' AND p_role <> 'MEMBER' THEN
    RAISE EXCEPTION 'Heads of department can approve members only. Ask the CEO for other roles.';
  END IF;

  UPDATE department_join_requests
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      role = CASE WHEN p_approve THEN p_role ELSE role END,
      organisation_id = v_org, reviewed_by = auth.uid(), reviewed_at = NOW()
  WHERE id = p_request;

  PERFORM bbox_audit(v_org, CASE WHEN p_approve THEN 'JOIN_REQUEST_APPROVED' ELSE 'JOIN_REQUEST_DECLINED' END,
    'join_request', p_request::text, jsonb_build_object('name', v_req.full_name, 'email', v_req.email, 'role', p_role));

  IF NOT p_approve THEN RETURN 'declined'; END IF;

  -- If they already have a login, they're in straight away.
  SELECT id INTO v_user FROM auth.users WHERE lower(email) = lower(v_req.email);
  IF v_user IS NOT NULL THEN
    PERFORM bbox_make_member(v_user, v_req.email, v_req.full_name, v_req.designation, v_org, p_role);
    UPDATE department_join_requests SET user_id = v_user WHERE id = p_request;
    RETURN 'joined';
  END IF;
  RETURN 'approved';
END;
$$;

-- 6. Leadership invites someone by email -------------------------------------
-- Returns 'joined' if that email already has a login (added immediately; their
-- password is never touched), or 'invited' if an invitation email is needed.
CREATE OR REPLACE FUNCTION invite_member(p_full_name TEXT, p_email TEXT, p_department_slug TEXT, p_role org_role_type, p_title TEXT DEFAULT NULL)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_org UUID := bbox_home_org();
  v_my_role org_role_type := get_user_org_role(bbox_home_org());
  v_email TEXT := lower(trim(p_email));
  v_req UUID;
  v_user UUID;
BEGIN
  IF v_my_role IS NULL OR v_my_role NOT IN ('CEO', 'HOD') THEN
    RAISE EXCEPTION 'Only the CEO and heads of department can invite people.';
  END IF;
  IF p_role = 'CEO' THEN RAISE EXCEPTION 'There can only be one CEO.'; END IF;
  IF v_my_role = 'HOD' AND p_role <> 'MEMBER' THEN
    RAISE EXCEPTION 'Heads of department can invite members only. Ask the CEO for other roles.';
  END IF;
  IF COALESCE(trim(p_full_name), '') = '' OR v_email NOT LIKE '%@%' THEN
    RAISE EXCEPTION 'Add a name and a valid email.';
  END IF;

  INSERT INTO department_join_requests (user_id, full_name, email, department_slug, status, reviewed_by, reviewed_at, organisation_id, role, kind, designation)
  VALUES (NULL, trim(p_full_name), v_email, COALESCE(NULLIF(p_department_slug, ''), 'general'), 'approved', auth.uid(), NOW(), v_org, p_role, 'invite', NULLIF(trim(COALESCE(p_title, '')), ''))
  ON CONFLICT (email, department_slug) DO UPDATE
    SET full_name = EXCLUDED.full_name, status = 'approved', reviewed_by = EXCLUDED.reviewed_by, reviewed_at = NOW(),
        organisation_id = v_org, role = EXCLUDED.role, kind = 'invite', designation = EXCLUDED.designation
  RETURNING id INTO v_req;

  PERFORM bbox_audit(v_org, 'EMPLOYEE_INVITED', 'join_request', v_req::text,
    jsonb_build_object('invited_email', v_email, 'invited_role', p_role, 'name', trim(p_full_name)));

  SELECT id INTO v_user FROM auth.users WHERE lower(email) = v_email;
  IF v_user IS NOT NULL THEN
    PERFORM bbox_make_member(v_user, v_email, trim(p_full_name), p_title, v_org, p_role);
    UPDATE department_join_requests SET user_id = v_user WHERE id = v_req;
    RETURN 'joined';
  END IF;
  RETURN 'invited';
END;
$$;

-- 7. Groups ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION bbox_can_manage_group(p_group UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT get_user_org_role(g.organisation_id) = 'CEO'
      OR (get_user_org_role(g.organisation_id) = 'HOD'
          AND EXISTS (SELECT 1 FROM group_memberships m WHERE m.group_id = g.id AND m.user_id = auth.uid() AND m.role_in_group = 'admin'))
  FROM groups g WHERE g.id = p_group;
$$;

-- p_members: [{"user_id": "...", "role": "admin" | "member"}]
CREATE OR REPLACE FUNCTION create_group(p_name TEXT, p_description TEXT, p_is_private BOOLEAN, p_members JSONB DEFAULT '[]'::jsonb)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_org UUID := bbox_home_org();
  v_name TEXT := trim(p_name);
  v_slug TEXT;
  v_group UUID;
  v_m JSONB;
BEGIN
  IF get_user_org_role(v_org) IS NULL OR get_user_org_role(v_org) NOT IN ('CEO', 'HOD') THEN
    RAISE EXCEPTION 'Only the CEO and heads of department can create groups.';
  END IF;
  IF length(v_name) < 2 THEN RAISE EXCEPTION 'Give the group a name.'; END IF;
  v_slug := trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  IF EXISTS (SELECT 1 FROM groups WHERE organisation_id = v_org AND slug = v_slug) THEN
    RAISE EXCEPTION 'A group called % already exists.', v_name;
  END IF;

  INSERT INTO groups (organisation_id, name, slug, description, is_private, created_by)
  VALUES (v_org, v_name, v_slug, NULLIF(trim(COALESCE(p_description, '')), ''), COALESCE(p_is_private, TRUE), auth.uid())
  RETURNING id INTO v_group;

  INSERT INTO group_memberships (group_id, user_id, role_in_group) VALUES (v_group, auth.uid(), 'admin');
  FOR v_m IN SELECT * FROM jsonb_array_elements(COALESCE(p_members, '[]'::jsonb)) LOOP
    IF EXISTS (SELECT 1 FROM organisation_memberships WHERE organisation_id = v_org AND user_id = (v_m->>'user_id')::uuid AND status = 'active') THEN
      INSERT INTO group_memberships (group_id, user_id, role_in_group)
      VALUES (v_group, (v_m->>'user_id')::uuid, CASE WHEN v_m->>'role' = 'admin' THEN 'admin' ELSE 'member' END)
      ON CONFLICT (group_id, user_id) DO NOTHING;
    END IF;
  END LOOP;

  PERFORM bbox_audit(v_org, 'GROUP_CREATED', 'group', v_group::text,
    jsonb_build_object('name', v_name, 'is_private', COALESCE(p_is_private, TRUE)));
  RETURN v_group;
END;
$$;

CREATE OR REPLACE FUNCTION add_group_members(p_group UUID, p_users UUID[], p_role TEXT DEFAULT 'member')
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_org UUID; v_n INT;
BEGIN
  IF NOT COALESCE(bbox_can_manage_group(p_group), FALSE) THEN RAISE EXCEPTION 'You can’t manage this group.'; END IF;
  SELECT organisation_id INTO v_org FROM groups WHERE id = p_group;
  INSERT INTO group_memberships (group_id, user_id, role_in_group)
  SELECT p_group, u, CASE WHEN p_role = 'admin' THEN 'admin' ELSE 'member' END
  FROM unnest(p_users) u
  WHERE EXISTS (SELECT 1 FROM organisation_memberships WHERE organisation_id = v_org AND user_id = u AND status = 'active')
  ON CONFLICT (group_id, user_id) DO NOTHING;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  PERFORM bbox_audit(v_org, 'GROUP_MEMBERS_ADDED', 'group', p_group::text,
    jsonb_build_object('members', (SELECT string_agg(full_name, ', ') FROM profiles WHERE id = ANY (p_users)), 'role', p_role));
  RETURN v_n;
END;
$$;

CREATE OR REPLACE FUNCTION set_group_member_role(p_group UUID, p_user UUID, p_role TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_org UUID;
BEGIN
  IF NOT COALESCE(bbox_can_manage_group(p_group), FALSE) THEN RAISE EXCEPTION 'You can’t manage this group.'; END IF;
  IF p_role = 'member' AND (SELECT count(*) FROM group_memberships WHERE group_id = p_group AND role_in_group = 'admin') <= 1
     AND EXISTS (SELECT 1 FROM group_memberships WHERE group_id = p_group AND user_id = p_user AND role_in_group = 'admin') THEN
    RAISE EXCEPTION 'A group needs at least one admin.';
  END IF;
  SELECT organisation_id INTO v_org FROM groups WHERE id = p_group;
  UPDATE group_memberships SET role_in_group = CASE WHEN p_role = 'admin' THEN 'admin' ELSE 'member' END
  WHERE group_id = p_group AND user_id = p_user;
  PERFORM bbox_audit(v_org, 'GROUP_ROLE_CHANGED', 'group', p_group::text,
    jsonb_build_object('member', (SELECT full_name FROM profiles WHERE id = p_user), 'role', p_role));
END;
$$;

CREATE OR REPLACE FUNCTION remove_group_member(p_group UUID, p_user UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_org UUID;
BEGIN
  IF NOT COALESCE(bbox_can_manage_group(p_group), FALSE) THEN RAISE EXCEPTION 'You can’t manage this group.'; END IF;
  IF (SELECT count(*) FROM group_memberships WHERE group_id = p_group AND role_in_group = 'admin') <= 1
     AND EXISTS (SELECT 1 FROM group_memberships WHERE group_id = p_group AND user_id = p_user AND role_in_group = 'admin') THEN
    RAISE EXCEPTION 'A group needs at least one admin.';
  END IF;
  SELECT organisation_id INTO v_org FROM groups WHERE id = p_group;
  DELETE FROM group_memberships WHERE group_id = p_group AND user_id = p_user;
  PERFORM bbox_audit(v_org, 'GROUP_MEMBER_REMOVED', 'group', p_group::text,
    jsonb_build_object('member', (SELECT full_name FROM profiles WHERE id = p_user)));
END;
$$;

CREATE OR REPLACE FUNCTION update_group(p_group UUID, p_name TEXT, p_description TEXT, p_is_private BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_org UUID;
BEGIN
  IF NOT COALESCE(bbox_can_manage_group(p_group), FALSE) THEN RAISE EXCEPTION 'You can’t manage this group.'; END IF;
  SELECT organisation_id INTO v_org FROM groups WHERE id = p_group;
  UPDATE groups SET
    name = COALESCE(NULLIF(trim(p_name), ''), name),
    description = COALESCE(p_description, description),
    is_private = COALESCE(p_is_private, is_private),
    updated_at = NOW()
  WHERE id = p_group;
  PERFORM bbox_audit(v_org, 'GROUP_UPDATED', 'group', p_group::text, jsonb_build_object('name', p_name));
END;
$$;

-- Only signed-in people may call these; the functions check roles themselves.
REVOKE ALL ON FUNCTION bbox_home_org(), bbox_audit(UUID, TEXT, TEXT, TEXT, JSONB),
  bbox_make_member(UUID, TEXT, TEXT, TEXT, UUID, org_role_type) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION accept_my_invitation(), submit_join_request(TEXT, TEXT), list_join_requests(),
  review_join_request(UUID, BOOLEAN, org_role_type), invite_member(TEXT, TEXT, TEXT, org_role_type, TEXT),
  create_group(TEXT, TEXT, BOOLEAN, JSONB), add_group_members(UUID, UUID[], TEXT),
  set_group_member_role(UUID, UUID, TEXT), remove_group_member(UUID, UUID),
  update_group(UUID, TEXT, TEXT, BOOLEAN), bbox_can_manage_group(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION accept_my_invitation(), submit_join_request(TEXT, TEXT), list_join_requests(),
  review_join_request(UUID, BOOLEAN, org_role_type), invite_member(TEXT, TEXT, TEXT, org_role_type, TEXT),
  create_group(TEXT, TEXT, BOOLEAN, JSONB), add_group_members(UUID, UUID[], TEXT),
  set_group_member_role(UUID, UUID, TEXT), remove_group_member(UUID, UUID),
  update_group(UUID, TEXT, TEXT, BOOLEAN), bbox_can_manage_group(UUID) TO authenticated;
