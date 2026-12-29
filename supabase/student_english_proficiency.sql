-- ==============================================================================
-- Jomvera Student Profile: Optional English Proficiency Test Fields
-- Idempotent: safe to run multiple times in Supabase SQL Editor or Management API.
-- ==============================================================================

alter table public.student_profiles
  add column if not exists english_test_type text not null default '',
  add column if not exists english_test_score text not null default '',
  add column if not exists english_test_date text not null default '';
