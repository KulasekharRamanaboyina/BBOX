-- ====================================================================
-- BBOX 2.0 (Business Box) — Seed Data
-- Company: Apex Horizon Technologies Pvt Ltd (Mumbai HQ)
-- Realistic Indian Enterprise Persona Across 4 Roles:
-- CEO: Rajesh Singhania
-- HOD: Priya Sharma (Tech/Product), Rohan Verma (Finance/Legal)
-- HR:  Sunita Nair (People & Culture)
-- MEMBER: Vikram Malhotra (VFX), Ananya Roy (Ops), Deepak Joshi (Frontend)
-- ====================================================================

-- 1. Organisation
INSERT INTO organisations (id, name, slug, domain, hq_location)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Apex Horizon Technologies Pvt Ltd',
  'apex-horizon',
  'apexhorizon.in',
  'BKC, Bandra East, Mumbai, Maharashtra 400051'
) ON CONFLICT (id) DO NOTHING;

-- 2. Profiles
INSERT INTO profiles (id, email, full_name, display_name, designation, city, availability_status, phone)
VALUES
  ('a1111111-1111-1111-1111-111111111111', 'rajesh.singhania@apexhorizon.in', 'Rajesh Singhania', 'Rajesh (CEO)', 'Founder & Chief Executive Officer', 'Mumbai', 'available', '+91 98200 12345'),
  ('b2222222-2222-2222-2222-222222222222', 'priya.sharma@apexhorizon.in', 'Priya Sharma', 'Priya (HOD Eng)', 'VP & Head of Engineering & Product', 'Bengaluru', 'available', '+91 98450 67890'),
  ('c3333333-3333-3333-3333-333333333333', 'rohan.verma@apexhorizon.in', 'Rohan Verma', 'Rohan (HOD Fin)', 'Head of Finance, Tax & Legal Compliance', 'Mumbai', 'in_meeting', '+91 98110 54321'),
  ('d4444444-4444-4444-4444-444444444444', 'sunita.nair@apexhorizon.in', 'Sunita Nair', 'Sunita (HR Lead)', 'Head of People Operations & HR Compliance', 'Mumbai', 'available', '+91 97690 98765'),
  ('e5555555-5555-5555-5555-555555555555', 'vikram.malhotra@apexhorizon.in', 'Vikram Malhotra', 'Vikram (VFX Lead)', 'Principal VFX & CGI Artist', 'Mumbai', 'available', '+91 99200 45678'),
  ('f6666666-6666-6666-6666-666666666666', 'ananya.roy@apexhorizon.in', 'Ananya Roy', 'Ananya (Ops)', 'Senior Operations & Accounts Associate', 'Gurgaon', 'available', '+91 98101 23456'),
  ('07777777-7777-7777-7777-777777777777', 'deepak.joshi@apexhorizon.in', 'Deepak Joshi', 'Deepak (Frontend)', 'Lead UI/UX Frontend Engineer', 'Bengaluru', 'available', '+91 96500 78901')
ON CONFLICT (id) DO NOTHING;

-- 3. Organisation Memberships
INSERT INTO organisation_memberships (organisation_id, user_id, role, status)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'CEO', 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b2222222-2222-2222-2222-222222222222', 'HOD', 'active'),
  ('11111111-1111-1111-1111-111111111111', 'c3333333-3333-3333-3333-333333333333', 'HOD', 'active'),
  ('11111111-1111-1111-1111-111111111111', 'd4444444-4444-4444-4444-444444444444', 'HR', 'active'),
  ('11111111-1111-1111-1111-111111111111', 'e5555555-5555-5555-5555-555555555555', 'MEMBER', 'active'),
  ('11111111-1111-1111-1111-111111111111', 'f6666666-6666-6666-6666-666666666666', 'MEMBER', 'active'),
  ('11111111-1111-1111-1111-111111111111', '07777777-7777-7777-7777-777777777777', 'MEMBER', 'active')
ON CONFLICT (organisation_id, user_id) DO UPDATE SET role = EXCLUDED.role, status = EXCLUDED.status;

-- 4. Departments
INSERT INTO departments (id, organisation_id, name, slug, hod_user_id, description)
VALUES
  ('d1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Executive Management', 'executive', 'a1111111-1111-1111-1111-111111111111', 'C-suite strategic operations & board governance'),
  ('d2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Engineering & Product', 'tech-product', 'b2222222-2222-2222-2222-222222222222', 'Core web architecture, cloud systems & mobile apps'),
  ('d3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'Finance, Tax & Legal', 'finance-legal', 'c3333333-3333-3333-3333-333333333333', 'Financial planning, GST audits, payroll & compliance'),
  ('d4444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'Human Resources', 'people-ops', 'd4444444-4444-4444-4444-444444444444', 'Talent acquisition, employee lifecycle & culture'),
  ('d5555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', 'VFX & Creative Production', 'vfx-production', 'b2222222-2222-2222-2222-222222222222', 'CGI render pipelines, animation, and motion graphics')
ON CONFLICT (organisation_id, slug) DO NOTHING;

-- 5. Groups (Channels)
-- NOTE: Sunita (HR) is ONLY member of #HR-Internal. She is explicitly NOT member of #Executive-Ops or #Finance-Accounts!
INSERT INTO groups (id, organisation_id, department_id, name, slug, description, is_private, created_by)
VALUES
  ('g1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'd1111111-1111-1111-1111-111111111111', '#Executive-Ops', 'executive-ops', 'Confidential C-suite discussions & quarterly budget allocation', TRUE, 'a1111111-1111-1111-1111-111111111111'),
  ('g2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'd3333333-3333-3333-3333-333333333333', '#Finance-Accounts', 'finance-accounts', 'Invoicing, GST compliance, auditor sign-offs, and rate cards', TRUE, 'c3333333-3333-3333-3333-333333333333'),
  ('g3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'd5555555-5555-5555-5555-555555555555', '#Production-VFX', 'production-vfx', '3D asset pipeline, Blender render nodes, and client video cuts', TRUE, 'b2222222-2222-2222-2222-222222222222'),
  ('g4444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'd2222222-2222-2222-2222-222222222222', '#Tech-Core', 'tech-core', 'Architecture, Next.js performance, microservices, and deployments', FALSE, 'b2222222-2222-2222-2222-222222222222'),
  ('g5555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', 'd4444444-4444-4444-4444-444444444444', '#HR-Internal', 'hr-internal', 'People operations, campus hiring, and insurance policies', TRUE, 'd4444444-4444-4444-4444-444444444444'),
  ('g6666666-6666-6666-6666-666666666666', '11111111-1111-1111-1111-111111111111', 'd3333333-3333-3333-3333-333333333333', '#Vendors', 'vendors', 'External cloud provider contracts and SaaS licensing', FALSE, 'c3333333-3333-3333-3333-333333333333')
ON CONFLICT (organisation_id, slug) DO NOTHING;

-- 6. Group Memberships
-- Notice: HR Sunita Nair is NOT added to #Executive-Ops, #Finance-Accounts, or #Production-VFX.
INSERT INTO group_memberships (group_id, user_id, role_in_group)
VALUES
  -- #Executive-Ops: Rajesh (CEO), Priya (HOD), Rohan (HOD)
  ('g1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'admin'),
  ('g1111111-1111-1111-1111-111111111111', 'b2222222-2222-2222-2222-222222222222', 'member'),
  ('g1111111-1111-1111-1111-111111111111', 'c3333333-3333-3333-3333-333333333333', 'member'),

  -- #Finance-Accounts: Rohan (HOD), Rajesh (CEO), Ananya (Member)
  ('g2222222-2222-2222-2222-222222222222', 'c3333333-3333-3333-3333-333333333333', 'admin'),
  ('g2222222-2222-2222-2222-222222222222', 'a1111111-1111-1111-1111-111111111111', 'admin'),
  ('g2222222-2222-2222-2222-222222222222', 'f6666666-6666-6666-6666-666666666666', 'member'),

  -- #Production-VFX: Priya (HOD), Vikram (Member), Rajesh (CEO)
  ('g3333333-3333-3333-3333-333333333333', 'b2222222-2222-2222-2222-222222222222', 'admin'),
  ('g3333333-3333-3333-3333-333333333333', 'e5555555-5555-5555-5555-555555555555', 'member'),
  ('g3333333-3333-3333-3333-333333333333', 'a1111111-1111-1111-1111-111111111111', 'member'),

  -- #Tech-Core: Priya (HOD), Deepak (Member), Rajesh (CEO)
  ('g4444444-4444-4444-4444-444444444444', 'b2222222-2222-2222-2222-222222222222', 'admin'),
  ('g4444444-4444-4444-4444-444444444444', '07777777-7777-7777-7777-777777777777', 'member'),
  ('g4444444-4444-4444-4444-444444444444', 'a1111111-1111-1111-1111-111111111111', 'member'),

  -- #HR-Internal: Sunita (HR), Rajesh (CEO)
  ('g5555555-5555-5555-5555-555555555555', 'd4444444-4444-4444-4444-444444444444', 'admin'),
  ('g5555555-5555-5555-5555-555555555555', 'a1111111-1111-1111-1111-111111111111', 'member'),

  -- #Vendors: Rohan (HOD), Ananya (Member), Rajesh (CEO)
  ('g6666666-6666-6666-6666-666666666666', 'c3333333-3333-3333-3333-333333333333', 'admin'),
  ('g6666666-6666-6666-6666-666666666666', 'f6666666-6666-6666-6666-666666666666', 'member'),
  ('g6666666-6666-6666-6666-666666666666', 'a1111111-1111-1111-1111-111111111111', 'member')
ON CONFLICT (group_id, user_id) DO NOTHING;

-- 7. Sample Topics
INSERT INTO topics (id, organisation_id, group_id, department_id, created_by, title, status, priority, due_date)
VALUES
  ('t1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'g1111111-1111-1111-1111-111111111111', 'd1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'FY26-27 Bandra Studio Expansion & GPU Render Farm Capex Approval', 'pending_approval', 'urgent', NOW() + INTERVAL '5 days'),
  ('t2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'g3333333-3333-3333-3333-333333333333', 'd5555555-5555-5555-5555-555555555555', 'e5555555-5555-5555-5555-555555555555', 'Diwali Brand Commercial VFX Pipeline & Final Render Node Allocations', 'open', 'high', NOW() + INTERVAL '3 days'),
  ('t3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'g2222222-2222-2222-2222-222222222222', 'd3333333-3333-3333-3333-333333333333', 'c3333333-3333-3333-3333-333333333333', 'Q2 GST Input Tax Credit Reconciliation & Tata Power Vendor TDS', 'resolved', 'normal', NOW() - INTERVAL '1 day'),
  ('t4444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'g5555555-5555-5555-5555-555555555555', 'd4444444-4444-4444-4444-444444444444', 'd4444444-4444-4444-4444-444444444444', 'Annual Employee Medical Insurance Policy Renewal (HDFC ERGO Coverage)', 'open', 'normal', NOW() + INTERVAL '10 days')
ON CONFLICT (id) DO NOTHING;

-- 8. Messages
INSERT INTO messages (id, topic_id, sender_id, content, message_type, is_pinned, created_at)
VALUES
  ('m1111111-1111-1111-1111-111111111111', 't1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 'Team, reviewing the Capex proposal for 16x NVIDIA H100 GPU nodes for the BKC render facility. Rohan, need your sign-off on the rupee-hedging and cash outlay schedule.', 'text', TRUE, NOW() - INTERVAL '2 hours'),
  ('m2222222-2222-2222-2222-222222222222', 't1111111-1111-1111-1111-111111111111', 'c3333333-3333-3333-3333-333333333333', 'Rajesh, we have modeled the cash flow. The vendor Net-45 term saves us approx ₹14.2 Lakhs in working capital interest. Formal approval request submitted below.', 'text', FALSE, NOW() - INTERVAL '90 minutes'),
  ('m3333333-3333-3333-3333-333333333333', 't2222222-2222-2222-2222-222222222222', 'e5555555-5555-5555-5555-555555555555', 'Priya ma''am, the 4K render sequences for Shot #42 (Diwali Fireworks Simulation) are taking 18 mins/frame. Audio brief attached explaining the geometry caching bottleneck.', 'text', FALSE, NOW() - INTERVAL '4 hours')
ON CONFLICT (id) DO NOTHING;
