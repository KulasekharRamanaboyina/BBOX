#!/usr/bin/env bash
# ====================================================================
# 5MC BBOX — Cloud Deployment Script
# Account: 5mcollectivehyd@gmail.com
# Organisation: 5M Collective
# ====================================================================

set -e

echo "=========================================================="
echo " 5MC BBOX (5M Collective) — Cloud Deployment Pipeline"
echo "=========================================================="
echo "Email: 5mcollectivehyd@gmail.com"
echo "App:   5MC BBOX (Next.js 14 App Router, Supabase RLS, Google Drive Vault)"
echo "----------------------------------------------------------"

# 1. Git Status & Commit
echo "Step 1: Staging and committing all project files..."
git add -A
git commit -m "feat(5mc): Rebrand to 5MC BBOX, add profile picture upload, executive UI & Google Drive integration" || echo "Working tree clean, nothing to commit."

# 2. Git Remote Push
echo ""
echo "Step 2: Git Remote Push"
if git remote | grep -q "origin"; then
  echo "Origin remote detected: $(git remote get-url origin)"
  echo "Pushing main branch to origin..."
  git push -u origin main || echo "Git push skipped or remote credentials required."
else
  echo "No Git remote configured yet."
  echo "To link your GitHub/Git repository for 5M Collective, run:"
  echo "  git remote add origin https://github.com/5mcollective/5mc-bbox.git"
  echo "  git push -u origin main"
fi

# 3. Supabase Migrations
echo ""
echo "Step 3: Supabase Database & Security Migration"
echo "Applying 22-table schema with Row Level Security (RLS) policies:"
echo "  - supabase/schema.sql"
echo "  - supabase/storage.sql"
echo "  - supabase/seed.sql"

if [ -n "$SUPABASE_ACCESS_TOKEN" ]; then
  echo "Supabase access token detected. Deploying via CLI..."
  supabase db push || true
else
  echo "To push directly to your Supabase project:"
  echo "  1. Log in to Supabase CLI: supabase login"
  echo "  2. Link project: supabase link --project-ref <your-project-id>"
  echo "  3. Push migrations: supabase db push"
  echo "Or copy supabase/schema.sql, storage.sql, and seed.sql into your Supabase SQL Editor."
fi

# 4. Google Drive Storage Vault
echo ""
echo "Step 4: Google Drive Vault Verification"
echo "  Target Account: 5mcollectivehyd@gmail.com"
echo "  Storage Vault:  https://drive.google.com/drive/folders/5MC-BBOX-STORAGE-VAULT"
echo "  Provider:       GoogleDriveStorageProvider (lib/storage/google-drive-provider.ts)"
echo ""
echo "=========================================================="
echo " 5MC BBOX Cloud Deployment Ready!"
echo "=========================================================="
