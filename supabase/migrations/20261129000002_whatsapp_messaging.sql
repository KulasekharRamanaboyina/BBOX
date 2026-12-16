-- ====================================================================
-- 5M BBOX — Additive WhatsApp-Style Messaging Migration
-- Safe, non-destructive additions for replies, reactions, stickers,
-- message revisions, importance, and read receipts with strict RLS.
-- ====================================================================

ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS reply_to_message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sticker_id VARCHAR(64),
  ADD COLUMN IF NOT EXISTS is_important BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ;

-- 1. Message Reactions (per-message, per-user, per-emoji)
CREATE TABLE IF NOT EXISTS message_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  emoji VARCHAR(16) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (message_id, user_id, emoji)
);

ALTER TABLE message_reactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authorised group members can read message reactions"
ON message_reactions FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM messages m
    JOIN topics t ON m.topic_id = t.id
    WHERE m.id = message_reactions.message_id
    AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

CREATE POLICY "Authorised active members can add own reactions"
ON message_reactions FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid() AND
  EXISTS (
    SELECT 1 FROM messages m
    JOIN topics t ON m.topic_id = t.id
    WHERE m.id = message_reactions.message_id
    AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

CREATE POLICY "Users can remove own reactions"
ON message_reactions FOR DELETE TO authenticated
USING (user_id = auth.uid());

-- 2. Message Revisions (audit trail for edited messages)
CREATE TABLE IF NOT EXISTS message_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  previous_content TEXT NOT NULL,
  edited_by UUID NOT NULL REFERENCES profiles(id),
  edited_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE message_revisions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authorised members can view message revisions"
ON message_revisions FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM messages m
    JOIN topics t ON m.topic_id = t.id
    WHERE m.id = message_revisions.message_id
    AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

-- 3. Message Read Receipts
CREATE TABLE IF NOT EXISTS message_read_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (message_id, user_id)
);

ALTER TABLE message_read_receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authorised members can view read receipts"
ON message_read_receipts FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM messages m
    JOIN topics t ON m.topic_id = t.id
    WHERE m.id = message_read_receipts.message_id
    AND (is_group_member(t.group_id) OR get_user_org_role(t.organisation_id) = 'CEO')
  )
);

CREATE POLICY "Users can record own read receipts"
ON message_read_receipts FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());
