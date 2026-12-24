-- =====================================================================
-- 5M BBOX — Departments anyone can create
-- =====================================================================
-- Departments used to be a fixed list in the app. They now live in the
-- departments table, and every active member of the organisation can add one.
-- The sign-in page lists them before anyone is signed in, so listing is open.

-- 1. Make sure the departments the app has always offered exist -----------
INSERT INTO departments (organisation_id, name, slug)
SELECT bbox_home_org(), d.name, d.slug
FROM (VALUES
  ('Executive & Operations', 'executive-ops'),
  ('Finance & Accounts', 'finance-accounts'),
  ('Production & VFX', 'production-vfx'),
  ('Technology & Engineering', 'tech-core'),
  ('Human Resources', 'hr-internal')
) AS d(name, slug)
WHERE bbox_home_org() IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM departments x
    WHERE x.organisation_id = bbox_home_org() AND (x.slug = d.slug OR lower(x.name) = lower(d.name))
  );

-- 2. List departments (names only; safe before sign-in) --------------------
CREATE OR REPLACE FUNCTION list_departments()
RETURNS TABLE (id UUID, slug TEXT, name TEXT, description TEXT, created_at TIMESTAMPTZ)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT d.id, d.slug::text, d.name::text, d.description, d.created_at
  FROM departments d
  WHERE d.organisation_id = bbox_home_org()
  ORDER BY lower(d.name);
$$;

-- 3. Any active member can create a department ----------------------------
CREATE OR REPLACE FUNCTION create_department(p_name TEXT, p_description TEXT DEFAULT NULL)
RETURNS TABLE (id UUID, slug TEXT, name TEXT, description TEXT, created_at TIMESTAMPTZ)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_org UUID := bbox_home_org();
  v_name TEXT := regexp_replace(trim(COALESCE(p_name, '')), '\s+', ' ', 'g');
  v_slug TEXT;
  v_id UUID;
BEGIN
  IF auth.uid() IS NULL OR get_user_org_role(v_org) IS NULL THEN
    RAISE EXCEPTION 'Only members of the organisation can create departments.';
  END IF;
  IF length(v_name) < 2 THEN RAISE EXCEPTION 'Give the department a name.'; END IF;
  IF length(v_name) > 150 THEN RAISE EXCEPTION 'Keep the department name under 150 characters.'; END IF;

  v_slug := left(trim(both '-' FROM regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g')), 100);
  IF v_slug = '' THEN RAISE EXCEPTION 'Use letters or numbers in the department name.'; END IF;

  IF EXISTS (SELECT 1 FROM departments d WHERE d.organisation_id = v_org AND (d.slug = v_slug OR lower(d.name) = lower(v_name))) THEN
    RAISE EXCEPTION 'A department called % already exists.', v_name;
  END IF;

  INSERT INTO departments (organisation_id, name, slug, description)
  VALUES (v_org, v_name, v_slug, NULLIF(trim(COALESCE(p_description, '')), ''))
  RETURNING departments.id INTO v_id;

  PERFORM bbox_audit(v_org, 'DEPARTMENT_CREATED', 'department', v_id::text, jsonb_build_object('name', v_name, 'slug', v_slug));

  RETURN QUERY
    SELECT d.id, d.slug::text, d.name::text, d.description, d.created_at FROM departments d WHERE d.id = v_id;
END;
$$;

REVOKE ALL ON FUNCTION list_departments(), create_department(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION list_departments() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION create_department(TEXT, TEXT) TO authenticated;
