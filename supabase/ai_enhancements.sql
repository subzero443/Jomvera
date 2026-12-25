-- Jomvera AI Enhancements: Auto-saved profiles, cloud deadline reminders, and anonymous B2B demand insights
-- Run in Supabase SQL Editor

create table if not exists public.student_ai_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  country text not null default 'Nigeria',
  institution text not null default '',
  academic_level text not null default '300 level',
  course text not null default '',
  cgpa text not null default '',
  cgpa_scale text not null default '5.00' check (cgpa_scale in ('5.00', '4.00')),
  interests text not null default '',
  preferred_funding text not null default 'Fully funded scholarships and grants',
  updated_at timestamptz not null default now()
);

alter table public.student_ai_profiles enable row level security;

drop policy if exists "Users manage own AI profile" on public.student_ai_profiles;
create policy "Users manage own AI profile"
  on public.student_ai_profiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.student_ai_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id text not null,
  title text not null,
  sponsor text not null default '',
  deadline text not null default 'Check official portal',
  deadline_at timestamptz,
  source_url text,
  notified_7d boolean not null default false,
  notified_48h boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, opportunity_id)
);

create index if not exists idx_student_ai_reminders_user
  on public.student_ai_reminders (user_id, created_at desc);

create index if not exists idx_student_ai_reminders_due
  on public.student_ai_reminders (deadline_at)
  where deadline_at is not null and (notified_7d = false or notified_48h = false);

alter table public.student_ai_reminders enable row level security;

drop policy if exists "Users manage own AI reminders" on public.student_ai_reminders;
create policy "Users manage own AI reminders"
  on public.student_ai_reminders
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Strictly anonymous aggregate demand metrics (no user_id, email, name, or CV content)
create table if not exists public.ai_demand_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (event_type in ('match', 'assistant', 'review', 'draft', 'share')),
  topic text not null default '',
  course text not null default '',
  country text not null default 'Nigeria',
  academic_level text not null default '',
  cgpa_tier text not null default 'Not specified',
  provider_domain text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_demand_events_created_at
  on public.ai_demand_events (created_at desc);

alter table public.ai_demand_events enable row level security;

drop policy if exists "Deny direct public read of AI demand events" on public.ai_demand_events;
create policy "Deny direct public read of AI demand events"
  on public.ai_demand_events
  for select
  using (false);
