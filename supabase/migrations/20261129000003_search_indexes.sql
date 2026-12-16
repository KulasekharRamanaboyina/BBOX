-- ====================================================================
-- 5M BBOX — PostgreSQL Full-Text Search Indexes (Additive)
-- All queries remain strictly governed by existing RLS policies.
-- ====================================================================

CREATE INDEX IF NOT EXISTS idx_topics_title_fts
  ON topics USING GIN (to_tsvector('english', coalesce(title, '')));

CREATE INDEX IF NOT EXISTS idx_messages_content_fts
  ON messages USING GIN (to_tsvector('english', coalesce(content, '')));

CREATE INDEX IF NOT EXISTS idx_attachments_filename_fts
  ON attachments USING GIN (to_tsvector('english', coalesce(file_name, '')));

CREATE INDEX IF NOT EXISTS idx_profiles_name_fts
  ON profiles USING GIN (to_tsvector('english', coalesce(full_name, '') || ' ' || coalesce(designation, '')));

CREATE INDEX IF NOT EXISTS idx_decisions_fts
  ON decisions USING GIN (to_tsvector('english', coalesce(title, '')));
