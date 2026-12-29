-- ==============================================================================
-- Jomvera Partner Media (Logo & Cover) + Optional Undergraduate/WAEC Profile Fields
-- Idempotent: safe to run multiple times in Supabase SQL Editor or Management API.
-- ==============================================================================

-- 1. Add logo_url and cover_url to public.opportunities
alter table public.opportunities
  add column if not exists logo_url text,
  add column if not exists cover_url text;

-- 2. Re-create public.scholarships view appending logo_url & cover_url at the end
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
  se.verified_criteria,
  o.logo_url,
  o.cover_url
from public.opportunities o
left join public.scholarship_eligibility se on se.opportunity_id = o.id;

-- 3. Public storage bucket for partner logos & scholarship cover images (max 3 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'partner-media',
  'partner-media',
  true,
  3145728,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 3145728,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists "Public read partner media" on storage.objects;
create policy "Public read partner media"
  on storage.objects for select
  using (bucket_id = 'partner-media');

drop policy if exists "Authenticated upload own partner media" on storage.objects;
create policy "Authenticated upload own partner media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'partner-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated update own partner media" on storage.objects;
create policy "Authenticated update own partner media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'partner-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated delete own partner media" on storage.objects;
create policy "Authenticated delete own partner media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'partner-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4. Optional Secondary / Undergraduate Entry fields on public.student_profiles
alter table public.student_profiles
  add column if not exists student_stage text not null default '',
  add column if not exists secondary_school text not null default '',
  add column if not exists ss3_graduation_year integer
    check (ss3_graduation_year is null or (ss3_graduation_year between 1990 and 2045)),
  add column if not exists olevel_exam_type text not null default '',
  add column if not exists olevel_results text not null default '',
  add column if not exists utme_score text not null default '',
  add column if not exists state_of_origin text not null default '';
