-- ==============================================================================
-- JOMVERA AI v2 — Production Database Migration
-- Idempotent: safe to run multiple times in Supabase SQL Editor or db-push.
-- Preserves all existing auth, profiles, posts, feeds, business, partner & opp data.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Extend existing public.opportunities with structured scholarship metadata
-- ------------------------------------------------------------------------------
alter table public.opportunities
  add column if not exists funding_type text not null default 'unknown'
    check (funding_type in ('fully_funded', 'partially_funded', 'grant', 'paid_internship', 'prize', 'unknown')),
  add column if not exists degree_levels text[] not null default '{}'::text[],
  add column if not exists eligible_countries text[] not null default '{}'::text[],
  add column if not exists study_destinations text[] not null default '{}'::text[],
  add column if not exists report_count integer not null default 0,
  add column if not exists archived_at timestamptz,
  add column if not exists last_verified_at timestamptz,
  add column if not exists link_status text not null default 'unchecked'
    check (link_status in ('live', 'check', 'broken', 'unchecked')),
  add column if not exists min_cgpa_5 numeric(3,2);

-- Prevent duplicate scholarship records pointing to the exact same normalized official URL
create unique index if not exists idx_opportunities_external_url_unique
  on public.opportunities (lower(trim(external_url)))
  where external_url is not null and length(trim(external_url)) > 8 and archived_at is null;

create index if not exists idx_opportunities_funding_type
  on public.opportunities (funding_type)
  where status = 'open';

create index if not exists idx_opportunities_degree_levels
  on public.opportunities using gin (degree_levels);

-- ------------------------------------------------------------------------------
-- 2. student_profiles — Full intelligent student profile for Jomvera AI
-- ------------------------------------------------------------------------------
create table if not exists public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  country text not null default '',
  nationality text not null default '',
  institution text not null default '',
  course text not null default '',
  academic_level text not null default '',
  cgpa text not null default '',
  cgpa_scale text not null default '5.00' check (cgpa_scale in ('5.00', '4.00', '100')),
  graduation_year integer check (graduation_year is null or (graduation_year between 1990 and 2045)),
  academic_achievements text not null default '',
  skills_extracurriculars text not null default '',
  career_interests text not null default '',
  preferred_destinations text[] not null default '{}'::text[],
  preferred_funding text not null default '',
  preferred_degree_level text not null default '',
  completion_pct integer not null default 0 check (completion_pct between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;

drop policy if exists "Users manage own student profile" on public.student_profiles;
create policy "Users manage own student profile"
  on public.student_profiles for all
  using (auth.uid() = user_id or public.is_super_admin())
  with check (auth.uid() = user_id);

-- Safe one-way backfill from legacy student_ai_profiles if present
do $$
begin
  if to_regclass('public.student_ai_profiles') is not null then
    insert into public.student_profiles (
      user_id, country, nationality, institution, course, academic_level,
      cgpa, cgpa_scale, career_interests, preferred_funding, updated_at
    )
    select
      sap.user_id,
      coalesce(sap.country, ''),
      coalesce(sap.country, ''),
      coalesce(sap.institution, ''),
      coalesce(sap.course, ''),
      coalesce(sap.academic_level, ''),
      coalesce(sap.cgpa, ''),
      case when sap.cgpa_scale in ('4.00', '5.00') then sap.cgpa_scale else '5.00' end,
      coalesce(sap.interests, ''),
      coalesce(sap.preferred_funding, ''),
      coalesce(sap.updated_at, now())
    from public.student_ai_profiles sap
    on conflict (user_id) do nothing;
  end if;
end $$;

-- ------------------------------------------------------------------------------
-- 3. opportunity_sources — Verified provider source registry & audit history
-- ------------------------------------------------------------------------------
create table if not exists public.opportunity_sources (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  source_name text not null,
  official_url text not null,
  domain text not null default '',
  verified boolean not null default false,
  verified_by uuid references auth.users(id) on delete set null,
  http_status integer,
  link_status text not null default 'unchecked'
    check (link_status in ('live', 'check', 'broken', 'unchecked')),
  last_verified_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opportunity_id, official_url)
);

create index if not exists idx_opportunity_sources_opp
  on public.opportunity_sources (opportunity_id);
create index if not exists idx_opportunity_sources_domain
  on public.opportunity_sources (lower(domain));

alter table public.opportunity_sources enable row level security;

drop policy if exists "Public read opportunity sources" on public.opportunity_sources;
create policy "Public read opportunity sources"
  on public.opportunity_sources for select using (true);

drop policy if exists "Admins manage opportunity sources" on public.opportunity_sources;
create policy "Admins manage opportunity sources"
  on public.opportunity_sources for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 4. scholarship_eligibility — Structured verified eligibility criteria
-- ------------------------------------------------------------------------------
create table if not exists public.scholarship_eligibility (
  opportunity_id uuid primary key references public.opportunities(id) on delete cascade,
  min_cgpa_5 numeric(3,2),
  degree_levels text[] not null default '{}'::text[],
  academic_levels text[] not null default '{}'::text[],
  eligible_nationalities text[] not null default '{}'::text[],
  required_courses text[] not null default '{}'::text[],
  excluded_conditions text[] not null default '{}'::text[],
  min_work_experience_months integer not null default 0,
  financial_need_required boolean not null default false,
  verified_criteria text[] not null default '{}'::text[],
  updated_at timestamptz not null default now()
);

alter table public.scholarship_eligibility enable row level security;

drop policy if exists "Public read scholarship eligibility" on public.scholarship_eligibility;
create policy "Public read scholarship eligibility"
  on public.scholarship_eligibility for select using (true);

drop policy if exists "Admins manage scholarship eligibility" on public.scholarship_eligibility;
create policy "Admins manage scholarship eligibility"
  on public.scholarship_eligibility for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 5. scholarship_documents — Required application docs per scholarship
-- ------------------------------------------------------------------------------
create table if not exists public.scholarship_documents (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  doc_type text not null default 'other'
    check (doc_type in ('transcript', 'cv', 'sop', 'personal_statement', 'motivation_letter', 'essay', 'recommendation', 'passport', 'national_id', 'student_id', 'certificate', 'english_proof', 'proposal', 'other')),
  label text not null,
  required boolean not null default true,
  guidance text not null default '',
  sort_order integer not null default 0,
  unique (opportunity_id, label)
);

create index if not exists idx_scholarship_documents_opp
  on public.scholarship_documents (opportunity_id, sort_order);

alter table public.scholarship_documents enable row level security;

drop policy if exists "Public read scholarship documents" on public.scholarship_documents;
create policy "Public read scholarship documents"
  on public.scholarship_documents for select using (true);

drop policy if exists "Admins manage scholarship documents" on public.scholarship_documents;
create policy "Admins manage scholarship documents"
  on public.scholarship_documents for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 6. saved_scholarships — Per-user saved opportunities
-- ------------------------------------------------------------------------------
create table if not exists public.saved_scholarships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id text not null,
  opportunity_db_id uuid references public.opportunities(id) on delete set null,
  title text not null,
  sponsor text not null default '',
  deadline text not null default '',
  deadline_at timestamptz,
  source_url text,
  created_at timestamptz not null default now(),
  unique (user_id, opportunity_id)
);

create index if not exists idx_saved_scholarships_user
  on public.saved_scholarships (user_id, created_at desc);

alter table public.saved_scholarships enable row level security;

drop policy if exists "Users manage own saved scholarships" on public.saved_scholarships;
create policy "Users manage own saved scholarships"
  on public.saved_scholarships for all
  using (auth.uid() = user_id or public.is_super_admin())
  with check (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 7. scholarship_applications — Full application tracker + checklists + interview prep
-- ------------------------------------------------------------------------------
create table if not exists public.scholarship_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id text not null,
  opportunity_db_id uuid references public.opportunities(id) on delete set null,
  title text not null,
  sponsor text not null default '',
  status text not null default 'saved'
    check (status in ('saved', 'in_progress', 'ready_to_submit', 'submitted', 'interview', 'awarded', 'rejected', 'withdrawn')),
  progress_pct integer not null default 0 check (progress_pct between 0 and 100),
  checklist_state jsonb not null default '[]'::jsonb,
  interview_notes text not null default '',
  interview_prep jsonb not null default '{}'::jsonb,
  user_notes text not null default '',
  source_url text,
  deadline text not null default '',
  deadline_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, opportunity_id)
);

create index if not exists idx_scholarship_apps_user_status
  on public.scholarship_applications (user_id, status, updated_at desc);

create index if not exists idx_scholarship_apps_deadline
  on public.scholarship_applications (deadline_at)
  where deadline_at is not null and status not in ('submitted', 'awarded', 'rejected', 'withdrawn');

alter table public.scholarship_applications enable row level security;

drop policy if exists "Users manage own scholarship applications" on public.scholarship_applications;
create policy "Users manage own scholarship applications"
  on public.scholarship_applications for all
  using (auth.uid() = user_id or public.is_super_admin())
  with check (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 8. application_documents — Private uploaded files & AI analysis metadata
-- ------------------------------------------------------------------------------
create table if not exists public.application_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid references public.scholarship_applications(id) on delete set null,
  doc_type text not null default 'other'
    check (doc_type in ('transcript', 'cv', 'statement', 'sop', 'motivation_letter', 'essay', 'certificate', 'guideline', 'recommendation', 'other')),
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  extracted_json jsonb not null default '{}'::jsonb,
  ai_review_json jsonb not null default '{}'::jsonb,
  missing_docs text[] not null default '{}'::text[],
  created_at timestamptz not null default now()
);

create index if not exists idx_application_docs_user
  on public.application_documents (user_id, created_at desc);

alter table public.application_documents enable row level security;

drop policy if exists "Users manage own application documents" on public.application_documents;
create policy "Users manage own application documents"
  on public.application_documents for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 9. ai_conversations & ai_messages — Cloud-synced Jomvera AI chat history
-- ------------------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_conversations_user
  on public.ai_conversations (user_id, updated_at desc);

alter table public.ai_conversations enable row level security;

drop policy if exists "Users manage own AI conversations" on public.ai_conversations;
create policy "Users manage own AI conversations"
  on public.ai_conversations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'tool')),
  content text not null,
  intent text not null default 'general',
  tool_calls jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  draft_payload jsonb,
  attachment_label text,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_messages_conv
  on public.ai_messages (conversation_id, created_at asc);

alter table public.ai_messages enable row level security;

drop policy if exists "Users manage own AI messages" on public.ai_messages;
create policy "Users manage own AI messages"
  on public.ai_messages for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 10. notification_preferences — Deadline alerts & Auto-Hunt preferences
-- ------------------------------------------------------------------------------
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  deadline_7d boolean not null default true,
  deadline_48h boolean not null default true,
  deadline_24h boolean not null default true,
  auto_hunt_enabled boolean not null default false,
  auto_hunt_min_score integer not null default 80 check (auto_hunt_min_score between 50 and 95),
  push_enabled boolean not null default true,
  email_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

drop policy if exists "Users manage own notification preferences" on public.notification_preferences;
create policy "Users manage own notification preferences"
  on public.notification_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 11. scholarship_reports — User reports of broken/incorrect/expired listings
-- ------------------------------------------------------------------------------
create table if not exists public.scholarship_reports (
  id uuid primary key default gen_random_uuid(),
  opportunity_id text not null,
  opportunity_db_id uuid references public.opportunities(id) on delete set null,
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('expired', 'broken_link', 'wrong_eligibility', 'wrong_deadline', 'scam_or_fake', 'duplicate', 'other')),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved', 'dismissed')),
  admin_note text not null default '',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_scholarship_reports_status
  on public.scholarship_reports (status, created_at desc);

alter table public.scholarship_reports enable row level security;

drop policy if exists "Users can create scholarship reports" on public.scholarship_reports;
create policy "Users can create scholarship reports"
  on public.scholarship_reports for insert
  with check (auth.uid() is not null and (reporter_id is null or reporter_id = auth.uid()));

drop policy if exists "Users view own reports and admins view all" on public.scholarship_reports;
create policy "Users view own reports and admins view all"
  on public.scholarship_reports for select
  using (reporter_id = auth.uid() or public.is_super_admin());

drop policy if exists "Admins update scholarship reports" on public.scholarship_reports;
create policy "Admins update scholarship reports"
  on public.scholarship_reports for update
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 12. ai_rate_limits — Serverless-safe rate limiting table & RPC
-- ------------------------------------------------------------------------------
create table if not exists public.ai_rate_limits (
  bucket_key text primary key,
  window_start timestamptz not null default now(),
  hit_count integer not null default 1
);

alter table public.ai_rate_limits enable row level security;

drop policy if exists "Deny direct public access to rate limits" on public.ai_rate_limits;
create policy "Deny direct public access to rate limits"
  on public.ai_rate_limits for all using (false);

create or replace function public.check_ai_rate_limit(
  p_bucket_key text,
  p_max_hits integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, reset_seconds integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_window_start timestamptz;
  v_hits integer;
  v_elapsed integer;
begin
  insert into public.ai_rate_limits as rl (bucket_key, window_start, hit_count)
  values (p_bucket_key, v_now, 1)
  on conflict (bucket_key) do update set
    window_start = case
      when rl.window_start + make_interval(secs => p_window_seconds) <= v_now then v_now
      else rl.window_start
    end,
    hit_count = case
      when rl.window_start + make_interval(secs => p_window_seconds) <= v_now then 1
      else rl.hit_count + 1
    end
  returning window_start, hit_count into v_window_start, v_hits;

  v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_window_start)))::integer);
  return query select
    (v_hits <= p_max_hits) as allowed,
    greatest(0, p_max_hits - v_hits) as remaining,
    greatest(1, p_window_seconds - v_elapsed) as reset_seconds;
end;
$$;

-- ------------------------------------------------------------------------------
-- 13. Read view public.scholarships (unified view over opportunities + sources + eligibility)
-- ------------------------------------------------------------------------------
create or replace view public.scholarships as
select
  o.id,
  o.slug,
  o.pillar,
  o.category,
  o.emoji,
  o.title,
  o.short_title,
  o.summary,
  o.reward,
  o.funding_type,
  o.degree_levels,
  o.eligible_countries,
  o.study_destinations,
  o.location,
  o.sponsor,
  o.deadline,
  o.deadline_at,
  o.external_url,
  o.source_name,
  o.verified_source,
  o.link_status,
  o.last_verified_at,
  coalesce(se.min_cgpa_5, o.min_cgpa_5) as min_cgpa_5,
  o.highlights,
  o.eligibility,
  o.tags,
  o.featured,
  o.status,
  o.report_count,
  o.archived_at,
  o.created_at,
  o.updated_at,
  se.academic_levels,
  se.eligible_nationalities,
  se.required_courses,
  se.excluded_conditions,
  se.min_work_experience_months,
  se.financial_need_required,
  se.verified_criteria
from public.opportunities o
left join public.scholarship_eligibility se on se.opportunity_id = o.id;

-- ------------------------------------------------------------------------------
-- 14. Private Supabase Storage bucket for student documents
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-documents',
  'student-documents',
  false,
  5242880,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain'];

drop policy if exists "Students read own documents" on storage.objects;
create policy "Students read own documents"
  on storage.objects for select
  using (bucket_id = 'student-documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Students upload own documents" on storage.objects;
create policy "Students upload own documents"
  on storage.objects for insert
  with check (bucket_id = 'student-documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Students delete own documents" on storage.objects;
create policy "Students delete own documents"
  on storage.objects for delete
  using (bucket_id = 'student-documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- ------------------------------------------------------------------------------
-- 15. Backfill opportunity_sources, scholarship_eligibility & metadata for seeded rows
-- ------------------------------------------------------------------------------
update public.opportunities set
  funding_type = case
    when lower(reward) like '%full%' or lower(reward) like '%100%%' then 'fully_funded'
    when lower(category) like '%grant%' or lower(reward) like '%seed%' then 'grant'
    when lower(category) like '%competition%' or lower(reward) like '%prize%' then 'prize'
    when lower(category) like '%intern%' then 'paid_internship'
    when lower(reward) like '%₦%' or lower(reward) like '%partial%' then 'partially_funded'
    else funding_type
  end
where funding_type = 'unknown';

insert into public.opportunity_sources (opportunity_id, source_name, official_url, domain, verified, link_status, last_verified_at)
select
  o.id,
  coalesce(o.source_name, o.sponsor),
  o.external_url,
  regexp_replace(lower(o.external_url), '^https?://(?:www\.)?([^/]+).*$', '\1'),
  o.verified_source,
  o.link_status,
  coalesce(o.last_verified_at, now())
from public.opportunities o
where o.external_url is not null and o.external_url ~* '^https?://'
on conflict (opportunity_id, official_url) do nothing;

insert into public.scholarship_eligibility (
  opportunity_id, min_cgpa_5, verified_criteria
)
select
  o.id,
  o.min_cgpa_5,
  o.eligibility
from public.opportunities o
on conflict (opportunity_id) do nothing;

-- Seed default required document checklists for seeded verified scholarships
insert into public.scholarship_documents (opportunity_id, doc_type, label, required, guidance, sort_order)
select
  o.id,
  d.doc_type,
  d.label,
  d.required,
  d.guidance,
  d.sort_order
from public.opportunities o
cross join (
  values
    ('transcript', 'Official Academic Transcript / Result Sheet', true, 'Latest official semester result or transcript showing your CGPA.', 1),
    ('cv', 'Updated Academic CV / Resume', true, '1–2 page PDF highlighting education, projects, leadership, and measurable results.', 2),
    ('sop', 'Statement of Purpose / Personal Statement', true, 'Tailored essay connecting your background, academic goals, and impact plan.', 3),
    ('recommendation', 'Academic / Professional Reference Letter(s)', true, 'Request from lecturers or supervisors at least 2 weeks before the deadline.', 4)
) as d(doc_type, label, required, guidance, sort_order)
where o.verified_source = true and o.pillar = 'education'
on conflict (opportunity_id, label) do nothing;
