DROP POLICY IF EXISTS "Group members can create topics" ON public.topics;

CREATE POLICY "Group members can create topics"
ON public.topics FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND public.get_user_org_role(organisation_id) IS NOT NULL
  AND (
    public.is_group_member(group_id)
    OR public.get_user_org_role(organisation_id) = 'CEO'
  )
);
