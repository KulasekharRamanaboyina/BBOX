-- Fix messages INSERT RLS policy:
-- 1. Require active organisation membership (blocks suspended/inactive employees).
-- 2. Allow active CEO to post in any topic within their organisation (matching SELECT policy),
--    while continuing to allow active group members (HOD, MEMBER, etc.) to post in their groups.
-- 3. Preserve sender_id = auth.uid() to prevent sender impersonation.

DROP POLICY IF EXISTS "Group members can insert messages" ON public.messages;

CREATE POLICY "Active group members or CEO can insert messages"
ON public.messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.topics t
    JOIN public.organisation_memberships om
      ON om.organisation_id = t.organisation_id
     AND om.user_id = auth.uid()
     AND om.status = 'active'
    WHERE t.id = messages.topic_id
      AND (
        public.is_group_member(t.group_id)
        OR om.role = 'CEO'
      )
  )
);
