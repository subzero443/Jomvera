-- Jomvera B2B Partner & Corporate Campaign Inquiries
-- Run in Supabase SQL Editor (or include when syncing database schema)

create table if not exists public.partner_inquiries (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text not null,
  email text not null,
  phone text not null,
  bundle_id text not null check (bundle_id in ('campus-launch', 'opportunity-drop', 'talent-recruitment', 'custom')),
  bundle_label text not null,
  target_campuses text not null default 'All Nigerian Campuses',
  budget_range text not null,
  campaign_goal text not null,
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_partner_inquiries_created_at
  on public.partner_inquiries (created_at desc);

create index if not exists idx_partner_inquiries_status
  on public.partner_inquiries (status);

alter table public.partner_inquiries enable row level security;

-- Only service-role / admin backend routes read or write partner inquiries
drop policy if exists "Deny direct public read of partner inquiries" on public.partner_inquiries;
create policy "Deny direct public read of partner inquiries"
  on public.partner_inquiries
  for select
  using (false);
