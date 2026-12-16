-- ====================================================================
-- 5M BBOX — One-Time HOD Approval & Department Join Requests
-- Safe additive migration with strict RLS.
-- Pending applicants cannot read company data.
-- ====================================================================

CREATE TABLE IF NOT EXISTS department_join_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  department_slug VARCHAR(100) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (email, department_slug)
);

ALTER TABLE department_join_requests ENABLE ROW LEVEL SECURITY;

-- Applicants can view only their own join request
CREATE POLICY "Applicants can view own join request"
ON department_join_requests FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Applicants can submit a pending join request for themselves only
CREATE POLICY "Authenticated users can submit own pending join request"
ON department_join_requests FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND status = 'pending');

-- HODs can view/update requests for their assigned department; CEO can view/update all
CREATE POLICY "HOD or CEO can manage department join requests"
ON department_join_requests FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM organisation_memberships om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'CEO'
  )
  OR EXISTS (
    SELECT 1 FROM departments d
    WHERE d.slug = department_join_requests.department_slug
    AND d.hod_user_id = auth.uid()
  )
);
