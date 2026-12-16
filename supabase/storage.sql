-- ====================================================================
-- 5M BBOX 2.0 (Business Box) — Storage Buckets & Policies
-- Buckets: documents, chat-attachments, voice-notes
-- Private buckets with strict authenticated & membership-scoped access
-- ====================================================================

-- 1. Create Private Storage Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('documents', 'documents', FALSE, 104857600, ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain', 'text/csv']),
  ('chat-attachments', 'chat-attachments', FALSE, 52428800, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']),
  ('voice-notes', 'voice-notes', FALSE, 26214400, ARRAY['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/mpeg'])
ON CONFLICT (id) DO UPDATE SET 
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Storage Policies: Documents Bucket
-- Only authenticated users who are members of the associated group can download
CREATE POLICY "Authenticated users can read authorized documents"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'documents' AND
  EXISTS (
    SELECT 1 FROM attachments a
    JOIN topics t ON a.topic_id = t.id
    WHERE a.storage_path = storage.objects.name
    AND (
      is_group_member(t.group_id) 
      OR get_user_org_role(t.organisation_id) = 'CEO'
    )
  )
);

CREATE POLICY "Authenticated users can upload documents to active topics"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'documents' AND auth.role() = 'authenticated'
);

-- 3. Storage Policies: Chat Attachments (Images, inline docs)
CREATE POLICY "Authenticated users can read authorized chat attachments"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'chat-attachments' AND
  EXISTS (
    SELECT 1 FROM attachments a
    JOIN topics t ON a.topic_id = t.id
    WHERE a.storage_path = storage.objects.name
    AND (
      is_group_member(t.group_id) 
      OR get_user_org_role(t.organisation_id) = 'CEO'
    )
  )
);

CREATE POLICY "Authenticated users can upload chat attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'chat-attachments' AND auth.role() = 'authenticated'
);

-- 4. Storage Policies: Voice Notes
CREATE POLICY "Authenticated users can listen to authorized voice notes"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'voice-notes' AND
  EXISTS (
    SELECT 1 FROM attachments a
    JOIN topics t ON a.topic_id = t.id
    WHERE a.storage_path = storage.objects.name
    AND (
      is_group_member(t.group_id) 
      OR get_user_org_role(t.organisation_id) = 'CEO'
    )
  )
);

CREATE POLICY "Authenticated users can upload voice notes"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'voice-notes' AND auth.role() = 'authenticated'
);

-- Deny all direct deletes from storage client (must go through audit-governed soft-delete)
CREATE POLICY "Deny direct storage object deletes"
ON storage.objects FOR DELETE TO authenticated
USING (FALSE);
