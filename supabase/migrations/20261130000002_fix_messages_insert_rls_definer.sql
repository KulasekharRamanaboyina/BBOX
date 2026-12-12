-- Fix messages INSERT RLS policy to use SECURITY DEFINER helper get_user_org_role()
-- instead of querying organisation_memberships directly under caller RLS.
-- get_user_org_role(p_org_id) returns the caller's org_role_type only when status = 'active',
-- and returns NULL for non-members or suspended/inactive employees.

DROP POLICY IF EXISTS "Active group members or CEO can insert messages" ON public.messages;

CREATE POLICY "Active group members or CEO can insert messages"
ON public.messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.topics t
    WHERE t.id = messages.topic_id
      AND public.get_user_org_role(t.organisation_id) IS NOT NULL
      AND (
        public.is_group_member(t.group_id)
        OR public.get_user_org_role(t.organisation_id) = 'CEO'
      )
  )
);
