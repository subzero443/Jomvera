-- ==============================================================================
-- JOMVERA MASTER SUPABASE DATABASE SCHEMA
-- Social, content, opportunities, campus discovery, advertising and earnings.
-- Safe & idempotent: run in Supabase SQL Editor or via `pnpm run db:push`
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0. SHARED UTILITY: Auto-update updated_at timestamp & Admin helper
-- ------------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$ language plpgsql;

-- A campus is user-submitted during registration; no fixed campus list is required.
create table if not exists public.campuses (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  slug text not null unique,
  city text,
  region text,
  country text default 'Nigeria' not null,
  status text not null default 'active' check (status in ('active', 'pending_review', 'inactive')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.campuses enable row level security;

drop trigger if exists trg_campuses_updated_at on public.campuses;
create trigger trg_campuses_updated_at
  before update on public.campuses
  for each row execute procedure public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 1. PROFILES TABLE (Standard, Creator Pro, Business & Admin)
-- ------------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text,
  full_name text,
  handle text,
  phone text,
  avatar_url text,
  banner_url text,
  bio text,
  campus text,
  campus_id uuid references public.campuses(id) on delete set null,
  country text default 'Nigeria',
  website_url text,
  theme_color text default '#FCBC0C',
  is_verified boolean default false not null,
  is_private boolean default false not null,
  interest_tags text[] default '{}'::text[] not null,
  notification_prefs jsonb default '{"follow":true,"like":true,"comment":true,"repost":true,"mention":true}'::jsonb not null,
  role text not null default 'standard',
  account_roles text[] not null default array['standard']::text[],
  subscription_tier text not null default 'STANDARD',
  status text not null default 'active',
  followers_count int default 0 not null,
  following_count int default 0 not null,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Safely drop any legacy policies on profiles before converting enum columns to text
do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies where schemaname = 'public' and tablename = 'profiles'
  loop
    execute format('drop policy if exists %I on public.profiles', pol.policyname);
  end loop;
end $$;

alter table public.profiles add column if not exists handle text;
alter table public.profiles alter column email drop not null;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists campus text;
alter table public.profiles add column if not exists campus_id uuid references public.campuses(id) on delete set null;
alter table public.profiles add column if not exists country text default 'Nigeria';
alter table public.profiles add column if not exists website_url text;
alter table public.profiles add column if not exists theme_color text default '#FCBC0C';
alter table public.profiles add column if not exists is_verified boolean default false not null;
alter table public.profiles add column if not exists is_private boolean default false not null;
alter table public.profiles add column if not exists interest_tags text[] default '{}'::text[] not null;
alter table public.profiles add column if not exists notification_prefs jsonb default '{"follow":true,"like":true,"comment":true,"repost":true,"mention":true}'::jsonb not null;
alter table public.profiles add column if not exists account_roles text[];
update public.profiles
set account_roles = case
  when role in ('standard', 'creator_pro', 'business')
    then array[role]::text[]
  else array['standard']::text[]
end
where account_roles is null
   or not (account_roles <@ array['standard', 'creator_pro', 'business']::text[]);
alter table public.profiles alter column account_roles set default array['standard']::text[];
alter table public.profiles alter column account_roles set not null;
alter table public.profiles add column if not exists subscription_tier text not null default 'STANDARD';
alter table public.profiles add column if not exists business_category text;
alter table public.profiles add column if not exists status text not null default 'active';
alter table public.profiles add column if not exists followers_count int default 0 not null;
alter table public.profiles add column if not exists following_count int default 0 not null;
alter table public.profiles add column if not exists deleted_at timestamp with time zone;
alter table public.profiles add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;
alter table public.profiles
  drop column if exists agency_name,
  drop column if exists agency_names,
  drop column if exists license_number;

alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles
set role = 'standard'
where role not in ('standard', 'creator_pro', 'business', 'super_admin')
   or role is null;
alter table public.profiles alter column role set default 'standard';
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('standard', 'creator_pro', 'business', 'super_admin'));

alter table public.profiles drop constraint if exists profiles_account_roles_check;
alter table public.profiles
  add constraint profiles_account_roles_check
  check (
    cardinality(account_roles) between 1 and 3
    and account_roles <@ array['standard', 'creator_pro', 'business']::text[]
  );

alter table public.profiles drop constraint if exists profiles_subscription_tier_check;
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'subscription_tier'
      and data_type <> 'text'
  ) then
    alter table public.profiles alter column subscription_tier drop default;
    alter table public.profiles alter column subscription_tier type text using subscription_tier::text;
  end if;
end $$;
drop type if exists public.subscription_tier;

update public.profiles set subscription_tier = 'STANDARD' where subscription_tier not in ('STANDARD', 'CREATOR_PRO', 'BUSINESS') or subscription_tier is null;
alter table public.profiles alter column subscription_tier set default 'STANDARD';
alter table public.profiles
  add constraint profiles_subscription_tier_check
  check (subscription_tier in ('STANDARD', 'CREATOR_PRO', 'BUSINESS'));

alter table public.profiles drop constraint if exists profiles_status_check;
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'status'
      and data_type <> 'text'
  ) then
    alter table public.profiles alter column status drop default;
    alter table public.profiles alter column status type text using status::text;
  end if;
end $$;
drop type if exists public.user_status;

update public.profiles set status = 'active' where status not in ('active', 'suspended', 'pending_verification') or status is null;
alter table public.profiles alter column status set default 'active';
alter table public.profiles
  add constraint profiles_status_check
  check (status in ('active', 'suspended', 'pending_verification'));

create unique index if not exists idx_profiles_handle_unique on public.profiles(handle);
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_email on public.profiles(email);

-- Server/DB helper to check super_admin privileges cleanly inside RLS policies
create or replace function public.is_super_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'super_admin' and status = 'active'
  );
$$ language sql security definer stable;

drop policy if exists "Campuses are viewable by everyone" on public.campuses;
create policy "Campuses are viewable by everyone"
  on public.campuses for select using (status = 'active' or public.is_super_admin());

drop policy if exists "Authenticated users can add campuses" on public.campuses;
create policy "Authenticated users can add campuses"
  on public.campuses for insert with check (
    auth.uid() is not null and (created_by is null or created_by = auth.uid())
  );

drop policy if exists "Admins can update campuses" on public.campuses;
create policy "Admins can update campuses"
  on public.campuses for update using (public.is_super_admin());

alter table public.profiles enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select using (deleted_at is null or auth.uid() = id or public.is_super_admin());

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id or public.is_super_admin());

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert with check (
    auth.uid() = id
    and role = 'standard'
    and subscription_tier = 'STANDARD'
    and status = 'active'
    and is_verified = false
  );

create or replace function public.guard_profile_privilege_changes()
returns trigger as $$
begin
  -- Allow trusted server/service/DB roles, super admins, and nested internal triggers
  -- (such as trg_sync_follows updating follower counters or auth.users sync triggers).
  if pg_trigger_depth() > 1
    or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin', 'service_role')
    or coalesce(auth.role(), '') = 'service_role'
    or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
    or public.is_super_admin()
  then
    return new;
  end if;

  if tg_op = 'UPDATE'
    and (
      new.role is distinct from old.role
      or new.status is distinct from old.status
      or new.subscription_tier is distinct from old.subscription_tier
      or new.is_verified is distinct from old.is_verified
      or new.followers_count is distinct from old.followers_count
      or new.following_count is distinct from old.following_count
      or new.deleted_at is distinct from old.deleted_at
      or new.email is distinct from old.email
    )
  then
    raise exception 'Only administrators can change privileged profile fields.';
  end if;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_guard_profile_privilege_changes on public.profiles;
create trigger trg_guard_profile_privilege_changes
  before update on public.profiles
  for each row execute procedure public.guard_profile_privilege_changes();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

create table if not exists public.profile_campuses (
  profile_id uuid references public.profiles(id) on delete cascade not null,
  campus_id uuid references public.campuses(id) on delete cascade not null,
  is_primary boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (profile_id, campus_id)
);

create unique index if not exists idx_profile_campuses_one_primary
  on public.profile_campuses(profile_id) where is_primary;

alter table public.profile_campuses enable row level security;

drop policy if exists "Campus memberships are publicly viewable" on public.profile_campuses;
create policy "Campus memberships are publicly viewable"
  on public.profile_campuses for select using (true);

drop policy if exists "Users manage their campus memberships" on public.profile_campuses;
create policy "Users manage their campus memberships"
  on public.profile_campuses for all using (auth.uid() = profile_id)
  with check (auth.uid() = profile_id);

insert into public.campuses (name, slug)
select distinct p.campus,
  trim(both '-' from regexp_replace(lower(p.campus), '[^a-z0-9]+', '-', 'g'))
from public.profiles p
where nullif(trim(p.campus), '') is not null
  and trim(both '-' from regexp_replace(lower(p.campus), '[^a-z0-9]+', '-', 'g')) <> ''
on conflict (slug) do nothing;

update public.profiles p
set campus_id = c.id
from public.campuses c
where p.campus_id is null and lower(trim(p.campus)) = lower(c.name);

insert into public.profile_campuses (profile_id, campus_id, is_primary)
select p.id, p.campus_id, true
from public.profiles p
where p.campus_id is not null
on conflict (profile_id, campus_id) do nothing;

-- ------------------------------------------------------------------------------
-- 2. FOLLOWS & BLOCKED ACCOUNTS (Needed before post privacy RLS)
-- ------------------------------------------------------------------------------
create table if not exists public.follows (
  follower_id uuid references public.profiles(id) on delete cascade not null,
  following_id uuid references public.profiles(id) on delete cascade not null,
  status text not null check (status in ('accepted', 'pending')) default 'accepted',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

alter table public.follows add column if not exists status text not null default 'accepted';
create index if not exists idx_follows_following on public.follows(following_id);

alter table public.follows enable row level security;

drop policy if exists "Follows are viewable by everyone" on public.follows;
create policy "Follows are viewable by everyone"
  on public.follows for select using (true);

drop policy if exists "Users can follow others" on public.follows;
create policy "Users can follow others"
  on public.follows for insert with check (auth.uid() = follower_id);

drop policy if exists "Users can unfollow others" on public.follows;
create policy "Users can unfollow others"
  on public.follows for delete using (auth.uid() = follower_id or auth.uid() = following_id);

create table if not exists public.blocked_users (
  blocker_id uuid references public.profiles(id) on delete cascade not null,
  blocked_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocked_users enable row level security;

drop policy if exists "Users manage their blocked accounts" on public.blocked_users;
create policy "Users manage their blocked accounts"
  on public.blocked_users for all using (auth.uid() = blocker_id);

-- ------------------------------------------------------------------------------
-- 3. OPPORTUNITIES TABLE (Scholarships, internships, contracts, grants & mixers)
-- ------------------------------------------------------------------------------
create table if not exists public.opportunities (
  id uuid default gen_random_uuid() primary key,
  slug text,
  poster_id uuid references public.profiles(id) on delete set null,
  pillar text not null check (pillar in ('education', 'careers', 'earnings')),
  category text not null,
  emoji text default '✨' not null,
  title text not null,
  short_title text,
  summary text not null,
  reward text not null,
  location text not null,
  sponsor text not null,
  deadline text,
  external_url text,
  source_name text,
  verified_source boolean default true not null,
  highlights text[] default '{}'::text[] not null,
  eligibility text[] default '{}'::text[] not null,
  tags text[] default '{}'::text[] not null,
  featured boolean default false not null,
  status text not null check (status in ('open', 'closed', 'draft')) default 'open',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.opportunities add column if not exists slug text;
alter table public.opportunities add column if not exists source_name text;
alter table public.opportunities add column if not exists verified_source boolean default true not null;
alter table public.opportunities add column if not exists emoji text default '✨' not null;
alter table public.opportunities add column if not exists short_title text;
alter table public.opportunities add column if not exists highlights text[] default '{}'::text[] not null;
alter table public.opportunities add column if not exists eligibility text[] default '{}'::text[] not null;
alter table public.opportunities add column if not exists tags text[] default '{}'::text[] not null;
alter table public.opportunities add column if not exists deadline_at timestamp with time zone;
alter table public.opportunities add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

create unique index if not exists idx_opportunities_slug on public.opportunities(slug);
create index if not exists idx_opportunities_pillar on public.opportunities(pillar);
create index if not exists idx_opportunities_status on public.opportunities(status);
create index if not exists idx_opportunities_deadline_at on public.opportunities(deadline_at) where deadline_at is not null;

alter table public.opportunities enable row level security;

drop policy if exists "Open opportunities are viewable by everyone" on public.opportunities;
create policy "Open opportunities are viewable by everyone"
  on public.opportunities for select using (
    (status = 'open' and (deadline_at is null or deadline_at > timezone('utc'::text, now())))
    or auth.uid() = poster_id
    or public.is_super_admin()
  );

drop policy if exists "Business accounts can post opportunities" on public.opportunities;
create policy "Business accounts can post opportunities"
  on public.opportunities for insert with check (auth.uid() = poster_id);

drop policy if exists "Posters can update their own opportunities" on public.opportunities;
create policy "Posters can update their own opportunities"
  on public.opportunities for update using (auth.uid() = poster_id or public.is_super_admin());

drop policy if exists "Posters can delete their own opportunities" on public.opportunities;
create policy "Posters can delete their own opportunities"
  on public.opportunities for delete using (auth.uid() = poster_id or public.is_super_admin());

create or replace function public.cleanup_expired_opportunities()
returns int
language plpgsql
security definer
as $$
declare
  v_deleted int := 0;
begin
  delete from public.opportunities
  where deadline_at is not null
    and deadline_at <= timezone('utc'::text, now());
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    if exists (select 1 from cron.job where jobname = 'jomvera-cleanup-expired-opportunities') then
      perform cron.unschedule('jomvera-cleanup-expired-opportunities');
    end if;
    perform cron.schedule(
      'jomvera-cleanup-expired-opportunities',
      '*/15 * * * *',
      'select public.cleanup_expired_opportunities();'
    );
  end if;
exception when others then
  null;
end $$;

drop trigger if exists trg_opportunities_updated_at on public.opportunities;
create trigger trg_opportunities_updated_at
  before update on public.opportunities
  for each row execute procedure public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. POSTS TABLE (Text, Image, Carousel, Short Video, Long Video)
-- ------------------------------------------------------------------------------
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'post-media',
  'post-media',
  true,
  15728640,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users upload their own post media" on storage.objects;
create policy "Users upload their own post media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'post-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete their own post media" on storage.objects;
create policy "Users delete their own post media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'post-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create table if not exists public.posts (
  id uuid default gen_random_uuid() primary key,
  author_id uuid references public.profiles(id) on delete cascade not null,
  pillar text not null check (pillar in ('entertainment', 'education', 'careers', 'earnings')) default 'entertainment',
  content_type text not null check (content_type in ('text', 'image', 'carousel', 'short_video', 'long_video')) default 'text',
  content text not null,
  media_url text,
  media_type text check (media_type in ('none', 'image', 'video')) default 'none',
  media_items jsonb default '[]'::jsonb not null,
  hashtags text[] default '{}'::text[] not null,
  mentions text[] default '{}'::text[] not null,
  linked_opportunity_id uuid references public.opportunities(id) on delete set null,
  status text not null check (status in ('published', 'scheduled', 'draft')) default 'published',
  scheduled_at timestamp with time zone,
  likes_count int default 0 not null,
  reposts_count int default 0 not null,
  comments_count int default 0 not null,
  bookmarks_count int default 0 not null,
  shares_count int default 0 not null,
  views_count int default 0 not null,
  is_pinned boolean default false not null,
  is_sponsored boolean default false not null,
  sponsor_meta jsonb default '{}'::jsonb not null,
  target_campus text,
  storage_provider text default 'supabase' not null,
  storage_path text,
  expires_at timestamp with time zone,
  expired_at timestamp with time zone,
  deletion_status text not null default 'active' check (deletion_status in ('active', 'pending_deletion', 'deleting', 'deleted', 'failed', 'retained_external')),
  deletion_attempts int default 0 not null,
  last_deletion_error text,
  deleted_media_at timestamp with time zone,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.posts add column if not exists content_type text not null default 'text';
alter table public.posts add column if not exists media_type text default 'none';
alter table public.posts add column if not exists media_items jsonb default '[]'::jsonb not null;
alter table public.posts add column if not exists hashtags text[] default '{}'::text[] not null;
alter table public.posts add column if not exists mentions text[] default '{}'::text[] not null;
alter table public.posts add column if not exists status text not null default 'published';
alter table public.posts add column if not exists scheduled_at timestamp with time zone;
alter table public.posts add column if not exists bookmarks_count int default 0 not null;
alter table public.posts add column if not exists shares_count int default 0 not null;
alter table public.posts add column if not exists views_count int default 0 not null;
alter table public.posts add column if not exists is_sponsored boolean default false not null;
alter table public.posts add column if not exists sponsor_meta jsonb default '{}'::jsonb not null;
alter table public.posts add column if not exists target_campus text;
alter table public.posts add column if not exists storage_provider text default 'supabase' not null;
alter table public.posts add column if not exists storage_path text;
alter table public.posts add column if not exists expires_at timestamp with time zone;
alter table public.posts add column if not exists expired_at timestamp with time zone;
alter table public.posts add column if not exists deletion_status text default 'active' not null;
alter table public.posts add column if not exists deletion_attempts int default 0 not null;
alter table public.posts add column if not exists last_deletion_error text;
alter table public.posts add column if not exists deleted_media_at timestamp with time zone;
alter table public.posts add column if not exists deleted_at timestamp with time zone;

alter table public.posts drop constraint if exists posts_deletion_status_check;
alter table public.posts
  add constraint posts_deletion_status_check
  check (deletion_status in ('active', 'pending_deletion', 'deleting', 'deleted', 'failed', 'retained_external'));

create index if not exists idx_posts_author on public.posts(author_id);
create index if not exists idx_posts_pillar on public.posts(pillar);
create index if not exists idx_posts_hashtags on public.posts using gin(hashtags);
create index if not exists idx_posts_status_created on public.posts(status, created_at desc) where deleted_at is null;
create index if not exists idx_posts_video_expiry on public.posts(expires_at, deletion_status) where media_type = 'video' and expires_at is not null;

alter table public.posts enable row level security;

-- Enforces: deleted & expired posts are immediately hidden from ordinary queries; private account posts are restricted
drop policy if exists "Posts are viewable by everyone" on public.posts;
create policy "Posts are viewable by everyone"
  on public.posts for select using (
    (
      deleted_at is null
      and status = 'published'
      and expired_at is null
      and deletion_status = 'active'
      and (expires_at is null or expires_at > now())
      and (
        not exists (
          select 1 from public.profiles p
          where p.id = posts.author_id and p.is_private = true
        )
        or auth.uid() = author_id
        or exists (
          select 1 from public.follows f
          where f.follower_id = auth.uid()
            and f.following_id = posts.author_id
            and f.status = 'accepted'
        )
      )
    )
    or auth.uid() = author_id
    or public.is_super_admin()
  );

drop policy if exists "Authenticated users can create posts" on public.posts;
create policy "Authenticated users can create posts"
  on public.posts for insert with check (auth.uid() = author_id);

drop policy if exists "Authors can update their own posts" on public.posts;
create policy "Authors can update their own posts"
  on public.posts for update using (auth.uid() = author_id or public.is_super_admin());

drop policy if exists "Authors can delete their own posts" on public.posts;
create policy "Authors can delete their own posts"
  on public.posts for delete using (auth.uid() = author_id or public.is_super_admin());

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at
  before update on public.posts
  for each row execute procedure public.set_updated_at();

create table if not exists public.post_media (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references public.posts(id) on delete cascade not null,
  position int not null check (position >= 0),
  media_type text not null check (media_type in ('image', 'video')),
  media_url text not null,
  storage_path text,
  thumbnail_url text,
  thumbnail_storage_path text,
  provider text not null default 'supabase',
  mime_type text,
  file_size_bytes bigint,
  width int,
  height int,
  alt_text text,
  duration_seconds numeric(8, 2),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (post_id, position)
);

alter table public.post_media add column if not exists thumbnail_url text;
alter table public.post_media add column if not exists thumbnail_storage_path text;
alter table public.post_media add column if not exists provider text not null default 'supabase';
alter table public.post_media add column if not exists mime_type text;
alter table public.post_media add column if not exists file_size_bytes bigint;
alter table public.post_media add column if not exists width int;
alter table public.post_media add column if not exists height int;
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'post_media'
      and column_name = 'duration_seconds'
      and data_type <> 'numeric'
  ) then
    alter table public.post_media alter column duration_seconds type numeric(8, 2) using duration_seconds::numeric(8, 2);
  end if;
end $$;

alter table public.post_media enable row level security;

drop policy if exists "Post media follows post visibility" on public.post_media;
create policy "Post media follows post visibility"
  on public.post_media for select using (
    exists (select 1 from public.posts p where p.id = post_id)
  );

drop policy if exists "Authors manage post media" on public.post_media;
create policy "Authors manage post media"
  on public.post_media for all using (
    exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  ) with check (
    exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  );

create or replace function public.sync_post_media()
returns trigger as $$
begin
  delete from public.post_media where post_id = new.id;

  insert into public.post_media (
    post_id,
    position,
    media_type,
    media_url,
    storage_path,
    thumbnail_url,
    thumbnail_storage_path,
    provider,
    mime_type,
    file_size_bytes,
    width,
    height,
    alt_text,
    duration_seconds
  )
  select new.id,
    (media.ordinality - 1)::int,
    media.item->>'type',
    media.item->>'url',
    media.item->>'storagePath',
    nullif(media.item->>'thumbnailUrl', ''),
    nullif(media.item->>'thumbnailStoragePath', ''),
    coalesce(nullif(media.item->>'provider', ''), 'supabase'),
    nullif(media.item->>'mimeType', ''),
    case
      when coalesce(media.item->>'fileSizeBytes', '') ~ '^[0-9]+$'
        then (media.item->>'fileSizeBytes')::bigint
      else null
    end,
    case
      when coalesce(media.item->>'width', '') ~ '^[0-9]+$'
        then (media.item->>'width')::int
      else null
    end,
    case
      when coalesce(media.item->>'height', '') ~ '^[0-9]+$'
        then (media.item->>'height')::int
      else null
    end,
    media.item->>'alt',
    case
      when coalesce(media.item->>'durationSeconds', '') ~ '^[0-9]+([.][0-9]+)?$'
        then (media.item->>'durationSeconds')::numeric
      else null
    end
  from jsonb_array_elements(coalesce(new.media_items, '[]'::jsonb))
    with ordinality as media(item, ordinality)
  where media.item->>'type' in ('image', 'video')
    and nullif(media.item->>'url', '') is not null;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_post_media on public.posts;
create trigger trg_sync_post_media
  after insert or update of media_items on public.posts
  for each row execute procedure public.sync_post_media();

insert into public.post_media (post_id, position, media_type, media_url, storage_path, alt_text, duration_seconds)
select p.id,
  (media.ordinality - 1)::int,
  media.item->>'type',
  media.item->>'url',
  media.item->>'storagePath',
  media.item->>'alt',
  case
    when coalesce(media.item->>'durationSeconds', '') ~ '^[0-9]+([.][0-9]+)?$'
      then (media.item->>'durationSeconds')::numeric
    else null
  end
from public.posts p
cross join lateral jsonb_array_elements(coalesce(p.media_items, '[]'::jsonb))
  with ordinality as media(item, ordinality)
where media.item->>'type' in ('image', 'video')
  and nullif(media.item->>'url', '') is not null
on conflict (post_id, position) do nothing;

create table if not exists public.hashtags (
  id uuid default gen_random_uuid() primary key,
  tag text not null unique check (tag = lower(tag)),
  posts_count int not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.post_hashtags (
  post_id uuid references public.posts(id) on delete cascade not null,
  hashtag_id uuid references public.hashtags(id) on delete cascade not null,
  primary key (post_id, hashtag_id)
);

alter table public.hashtags enable row level security;
alter table public.post_hashtags enable row level security;

drop policy if exists "Hashtags are publicly viewable" on public.hashtags;
create policy "Hashtags are publicly viewable"
  on public.hashtags for select using (true);

drop policy if exists "Post hashtags are publicly viewable" on public.post_hashtags;
create policy "Post hashtags are publicly viewable"
  on public.post_hashtags for select using (
    exists (select 1 from public.posts p where p.id = post_id)
  );

drop policy if exists "Authors can tag their posts" on public.post_hashtags;
create policy "Authors can tag their posts"
  on public.post_hashtags for all using (
    exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  ) with check (
    exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  );

create or replace function public.sync_post_hashtags()
returns trigger as $$
declare
  tag_value text;
  tag_id uuid;
begin
  delete from public.post_hashtags where post_id = new.id;

  foreach tag_value in array coalesce(new.hashtags, '{}'::text[])
  loop
    tag_value := lower(trim(both '#' from trim(tag_value)));
    if tag_value <> '' then
      insert into public.hashtags (tag)
      values (tag_value)
      on conflict (tag) do update set tag = excluded.tag
      returning id into tag_id;

      insert into public.post_hashtags (post_id, hashtag_id)
      values (new.id, tag_id)
      on conflict do nothing;
    end if;
  end loop;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_post_hashtags on public.posts;
create trigger trg_sync_post_hashtags
  after insert or update of hashtags on public.posts
  for each row execute procedure public.sync_post_hashtags();

create or replace function public.sync_hashtag_posts_count()
returns trigger as $$
begin
  if tg_op = 'INSERT' then
    update public.hashtags set posts_count = posts_count + 1 where id = new.hashtag_id;
  elsif tg_op = 'DELETE' then
    update public.hashtags set posts_count = greatest(0, posts_count - 1) where id = old.hashtag_id;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_hashtag_posts_count on public.post_hashtags;
create trigger trg_sync_hashtag_posts_count
  after insert or delete on public.post_hashtags
  for each row execute procedure public.sync_hashtag_posts_count();

update public.posts set hashtags = hashtags where cardinality(hashtags) > 0;

-- ------------------------------------------------------------------------------
-- 5. POST INTERACTIONS, HIDDEN POSTS & MODERATION REPORTS
-- ------------------------------------------------------------------------------
create table if not exists public.post_likes (
  user_id uuid references public.profiles(id) on delete cascade not null,
  post_id uuid references public.posts(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (user_id, post_id)
);

alter table public.post_likes enable row level security;

drop policy if exists "Likes are viewable by everyone" on public.post_likes;
create policy "Likes are viewable by everyone"
  on public.post_likes for select using (true);

drop policy if exists "Users can like posts" on public.post_likes;
create policy "Users can like posts"
  on public.post_likes for insert with check (auth.uid() = user_id);

drop policy if exists "Users can unlike posts" on public.post_likes;
create policy "Users can unlike posts"
  on public.post_likes for delete using (auth.uid() = user_id);

create table if not exists public.post_reposts (
  user_id uuid references public.profiles(id) on delete cascade not null,
  post_id uuid references public.posts(id) on delete cascade not null,
  quote_text text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (user_id, post_id)
);

alter table public.post_reposts enable row level security;

drop policy if exists "Reposts are viewable by everyone" on public.post_reposts;
create policy "Reposts are viewable by everyone"
  on public.post_reposts for select using (true);

drop policy if exists "Users can repost" on public.post_reposts;
create policy "Users can repost"
  on public.post_reposts for insert with check (auth.uid() = user_id);

drop policy if exists "Users can remove repost" on public.post_reposts;
create policy "Users can remove repost"
  on public.post_reposts for delete using (auth.uid() = user_id);

create table if not exists public.post_bookmarks (
  user_id uuid references public.profiles(id) on delete cascade not null,
  post_id uuid references public.posts(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (user_id, post_id)
);

alter table public.post_bookmarks enable row level security;

drop policy if exists "Users manage their post bookmarks" on public.post_bookmarks;
create policy "Users manage their post bookmarks"
  on public.post_bookmarks for all using (auth.uid() = user_id);

create table if not exists public.hidden_posts (
  user_id uuid references public.profiles(id) on delete cascade not null,
  post_id uuid references public.posts(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (user_id, post_id)
);

alter table public.hidden_posts enable row level security;

drop policy if exists "Users manage their hidden posts" on public.hidden_posts;
create policy "Users manage their hidden posts"
  on public.hidden_posts for all using (auth.uid() = user_id);

create table if not exists public.post_comments (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references public.posts(id) on delete cascade not null,
  author_id uuid references public.profiles(id) on delete cascade not null,
  parent_comment_id uuid references public.post_comments(id) on delete cascade,
  content text not null,
  likes_count int default 0 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_post_comments_post on public.post_comments(post_id, created_at asc);

alter table public.post_comments enable row level security;

drop policy if exists "Comments are viewable by everyone" on public.post_comments;
create policy "Comments are viewable by everyone"
  on public.post_comments for select using (true);

drop policy if exists "Authenticated users can comment" on public.post_comments;
create policy "Authenticated users can comment"
  on public.post_comments for insert with check (auth.uid() = author_id);

drop policy if exists "Authors can delete their comments" on public.post_comments;
create policy "Authors can delete their comments"
  on public.post_comments for delete using (auth.uid() = author_id or public.is_super_admin());

create table if not exists public.post_reports (
  id uuid default gen_random_uuid() primary key,
  reporter_id uuid references public.profiles(id) on delete cascade not null,
  post_id uuid references public.posts(id) on delete cascade not null,
  reason text not null,
  details text,
  status text not null check (status in ('pending', 'removed', 'dismissed')) default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  moderation_note text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  reviewed_at timestamp with time zone
);

create index if not exists idx_post_reports_status on public.post_reports(status, created_at desc);

alter table public.post_reports enable row level security;

drop policy if exists "Users can submit reports" on public.post_reports;
create policy "Users can submit reports"
  on public.post_reports for insert with check (auth.uid() = reporter_id);

drop policy if exists "Admins and reporters can view reports" on public.post_reports;
create policy "Admins and reporters can view reports"
  on public.post_reports for select using (auth.uid() = reporter_id or public.is_super_admin());

drop policy if exists "Only admins can update reports" on public.post_reports;
create policy "Only admins can update reports"
  on public.post_reports for update using (public.is_super_admin());

create table if not exists public.moderation_logs (
  id uuid default gen_random_uuid() primary key,
  admin_id uuid references public.profiles(id) on delete set null not null,
  action text not null,
  target_type text not null check (target_type in ('post', 'user', 'report')),
  target_id uuid not null,
  reason text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.moderation_logs enable row level security;

drop policy if exists "Only admins can read moderation logs" on public.moderation_logs;
create policy "Only admins can read moderation logs"
  on public.moderation_logs for select using (public.is_super_admin());

drop policy if exists "Only admins can insert moderation logs" on public.moderation_logs;
create policy "Only admins can insert moderation logs"
  on public.moderation_logs for insert with check (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 6. SAVED OPPORTUNITIES & EXPRESS APPLICATIONS
-- ------------------------------------------------------------------------------
create table if not exists public.saved_opportunities (
  user_id uuid references public.profiles(id) on delete cascade not null,
  opportunity_id uuid references public.opportunities(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (user_id, opportunity_id)
);

alter table public.saved_opportunities enable row level security;

drop policy if exists "Users manage their saved opportunities" on public.saved_opportunities;
create policy "Users manage their saved opportunities"
  on public.saved_opportunities for all using (auth.uid() = user_id);

create table if not exists public.opportunity_applications (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  opportunity_id uuid references public.opportunities(id) on delete cascade not null,
  full_name text not null,
  email text not null,
  campus text,
  portfolio_url text,
  status text not null check (status in ('submitted', 'reviewing', 'shortlisted', 'accepted', 'declined')) default 'submitted',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_opp_applications_user on public.opportunity_applications(user_id);
create index if not exists idx_opp_applications_opp on public.opportunity_applications(opportunity_id);

alter table public.opportunity_applications enable row level security;

drop policy if exists "Users can view and submit their applications" on public.opportunity_applications;
create policy "Users can view and submit their applications"
  on public.opportunity_applications for all using (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 7. SUBSCRIPTIONS, PAYMENTS, NOTIFICATIONS & NEWSLETTER
-- ------------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  plan_tier text not null check (plan_tier in ('STANDARD', 'CREATOR_PRO', 'BUSINESS')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'yearly')),
  amount numeric(12, 2) not null,
  currency text default 'NGN' not null,
  status text not null check (status in ('active', 'expired', 'cancelled')) default 'active',
  cancel_at_period_end boolean not null default false,
  starts_at timestamp with time zone default timezone('utc'::text, now()) not null,
  expires_at timestamp with time zone not null,
  payment_reference text,
  paystack_subscription_code text,
  paystack_customer_code text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.subscriptions add column if not exists billing_cycle text not null default 'monthly';
alter table public.subscriptions add column if not exists cancel_at_period_end boolean not null default false;
alter table public.subscriptions add column if not exists payment_reference text;
alter table public.subscriptions add column if not exists paystack_subscription_code text;
alter table public.subscriptions add column if not exists paystack_customer_code text;
alter table public.subscriptions add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;
alter table public.subscriptions drop constraint if exists subscriptions_plan_tier_check;
update public.subscriptions
set plan_tier = 'BUSINESS'
where plan_tier not in ('STANDARD', 'CREATOR_PRO', 'BUSINESS');
alter table public.subscriptions
  add constraint subscriptions_plan_tier_check
  check (plan_tier in ('STANDARD', 'CREATOR_PRO', 'BUSINESS'));
alter table public.subscriptions drop constraint if exists subscriptions_billing_cycle_check;
alter table public.subscriptions
  add constraint subscriptions_billing_cycle_check
  check (billing_cycle in ('monthly', 'yearly'));
create unique index if not exists idx_subscriptions_payment_reference
  on public.subscriptions(payment_reference) where payment_reference is not null;
create unique index if not exists idx_subscriptions_paystack_code
  on public.subscriptions(paystack_subscription_code) where paystack_subscription_code is not null;

create table if not exists public.subscription_provider_credentials (
  subscription_code text primary key,
  email_token text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
alter table public.subscription_provider_credentials enable row level security;

alter table public.subscriptions enable row level security;

drop policy if exists "Agents can view their own subscriptions" on public.subscriptions;
drop policy if exists "Users can view their own subscriptions" on public.subscriptions;
create policy "Users can view their own subscriptions"
  on public.subscriptions for select using (auth.uid() = user_id);

create table if not exists public.payments (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  amount numeric(12, 2) not null,
  currency text default 'NGN' not null,
  reference text unique not null,
  channel text,
  status text not null default 'pending',
  purpose text not null default 'subscription',
  metadata jsonb default '{}'::jsonb,
  paystack_response jsonb,
  paid_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.payments add column if not exists channel text;
alter table public.payments add column if not exists paystack_response jsonb;
alter table public.payments add column if not exists paid_at timestamp with time zone;
alter table public.payments add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

alter table public.payments drop constraint if exists payments_status_check;
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'payments'
      and column_name = 'status'
      and data_type <> 'text'
  ) then
    alter table public.payments alter column status drop default;
    alter table public.payments alter column status type text using status::text;
  end if;
end $$;
drop type if exists public.payment_status;
alter table public.payments alter column status set default 'pending';
alter table public.payments
  add constraint payments_status_check
  check (status in ('pending', 'success', 'failed', 'abandoned'));

alter table public.payments drop constraint if exists payments_purpose_check;
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'payments'
      and column_name = 'purpose'
      and data_type <> 'text'
  ) then
    alter table public.payments alter column purpose drop default;
    alter table public.payments alter column purpose type text using purpose::text;
  end if;
end $$;
drop type if exists public.payment_purpose;
update public.payments set purpose = 'subscription' where purpose not in ('subscription', 'promoted_post', 'opportunity_boost', 'sponsored_event') or purpose is null;
alter table public.payments alter column purpose set default 'subscription';
alter table public.payments
  add constraint payments_purpose_check
  check (purpose in ('subscription', 'promoted_post', 'opportunity_boost', 'sponsored_event'));

alter table public.payments enable row level security;

drop policy if exists "Users can view their own payments" on public.payments;
create policy "Users can view their own payments"
  on public.payments for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own pending payments" on public.payments;
create policy "Users can insert their own pending payments"
  on public.payments for insert with check (auth.uid() = user_id);

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute procedure public.set_updated_at();

create table if not exists public.notifications (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  actor_id uuid references public.profiles(id) on delete set null,
  post_id uuid references public.posts(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null check (type in ('follow', 'like', 'comment', 'repost', 'mention', 'opportunity', 'info', 'success')) default 'info',
  is_read boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.notifications add column if not exists actor_id uuid references public.profiles(id) on delete set null;
alter table public.notifications add column if not exists post_id uuid references public.posts(id) on delete cascade;
alter table public.notifications add column if not exists opportunity_id uuid references public.opportunities(id) on delete cascade;
alter table public.notifications
  add column if not exists is_read boolean default false not null;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'notifications'
      and column_name = 'read'
  ) then
    execute 'update public.notifications set is_read = "read"';
  end if;
end $$;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check
  check (type in ('follow', 'like', 'comment', 'repost', 'mention', 'opportunity', 'event', 'business', 'referral', 'earning', 'info', 'success'));

create index if not exists idx_notifications_user_unread on public.notifications(user_id, is_read, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users manage their own notifications" on public.notifications;
create policy "Users manage their own notifications"
  on public.notifications for all using (auth.uid() = user_id);

create or replace function public.notify_post_interaction()
returns trigger as $$
declare
  post_author_id uuid;
  actor_id uuid;
  post_id uuid;
  notification_type text;
  notification_message text;
begin
  post_id := new.post_id;

  if tg_table_name = 'post_likes' then
    actor_id := new.user_id;
    notification_type := 'like';
    notification_message := 'liked your post.';
  elsif tg_table_name = 'post_reposts' then
    actor_id := new.user_id;
    notification_type := 'repost';
    notification_message := 'reposted your post.';
  else
    actor_id := new.author_id;
    notification_type := 'comment';
    notification_message := 'commented on your post.';
  end if;

  select author_id into post_author_id
  from public.posts where id = post_id;

  if post_author_id is not null and post_author_id <> actor_id then
    insert into public.notifications (user_id, actor_id, post_id, title, message, type)
    values (post_author_id, actor_id, post_id, 'Post activity', notification_message, notification_type);
  end if;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_notify_post_like on public.post_likes;
create trigger trg_notify_post_like
  after insert on public.post_likes
  for each row execute procedure public.notify_post_interaction();

drop trigger if exists trg_notify_post_repost on public.post_reposts;
create trigger trg_notify_post_repost
  after insert on public.post_reposts
  for each row execute procedure public.notify_post_interaction();

drop trigger if exists trg_notify_post_comment on public.post_comments;
create trigger trg_notify_post_comment
  after insert on public.post_comments
  for each row execute procedure public.notify_post_interaction();

create or replace function public.notify_new_follower()
returns trigger as $$
begin
  if new.status = 'accepted' then
    insert into public.notifications (user_id, actor_id, title, message, type)
    values (new.following_id, new.follower_id, 'New follower', 'started following you.', 'follow');
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_notify_new_follower on public.follows;
create trigger trg_notify_new_follower
  after insert on public.follows
  for each row execute procedure public.notify_new_follower();

create table if not exists public.post_mentions (
  post_id uuid references public.posts(id) on delete cascade not null,
  mentioned_user_id uuid references public.profiles(id) on delete cascade not null,
  mentioned_by uuid references public.profiles(id) on delete cascade not null,
  handle text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (post_id, mentioned_user_id)
);

create index if not exists idx_post_mentions_user on public.post_mentions(mentioned_user_id, created_at desc);
alter table public.post_mentions enable row level security;

drop policy if exists "Post mentions are publicly viewable" on public.post_mentions;
create policy "Post mentions are publicly viewable"
  on public.post_mentions for select using (
    exists (select 1 from public.posts p where p.id = post_id)
  );

drop policy if exists "Authors can add mentions to their posts" on public.post_mentions;
create policy "Authors can add mentions to their posts"
  on public.post_mentions for all using (auth.uid() = mentioned_by)
  with check (auth.uid() = mentioned_by);

create or replace function public.sync_post_mentions()
returns trigger as $$
begin
  delete from public.post_mentions pm
  where pm.post_id = new.id
    and not exists (
      select 1
      from unnest(coalesce(new.mentions, '{}'::text[])) as mention(handle)
      where lower(trim(both '@' from mention.handle)) = lower(pm.handle)
    );

  with added_mentions as (
    insert into public.post_mentions (post_id, mentioned_user_id, mentioned_by, handle)
    select new.id, p.id, new.author_id, p.handle
    from unnest(coalesce(new.mentions, '{}'::text[])) as mention(handle)
    join public.profiles p
      on lower(p.handle) = lower(trim(both '@' from mention.handle))
    where p.id <> new.author_id
    on conflict (post_id, mentioned_user_id) do nothing
    returning mentioned_user_id, handle
  )
  insert into public.notifications (user_id, actor_id, post_id, title, message, type)
  select added_mentions.mentioned_user_id,
    new.author_id,
    new.id,
    'You were mentioned',
    '@' || added_mentions.handle || ' was mentioned in a post.',
    'mention'
  from added_mentions;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_post_mentions on public.posts;
create trigger trg_sync_post_mentions
  after insert or update of mentions on public.posts
  for each row execute procedure public.sync_post_mentions();

create table if not exists public.newsletter_subscribers (
  id uuid default gen_random_uuid() primary key,
  email text unique not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.newsletter_subscribers enable row level security;

drop policy if exists "Anyone can subscribe to newsletter" on public.newsletter_subscribers;
create policy "Anyone can subscribe to newsletter"
  on public.newsletter_subscribers for insert with check (true);

-- ------------------------------------------------------------------------------
-- 8. AUTOMATIC SOCIAL COUNTER TRIGGERS
-- ------------------------------------------------------------------------------
create or replace function public.sync_post_likes_count()
returns trigger as $$
begin
  if (tg_op = 'INSERT') then
    update public.posts set likes_count = likes_count + 1 where id = new.post_id;
  elsif (tg_op = 'DELETE') then
    update public.posts set likes_count = greatest(0, likes_count - 1) where id = old.post_id;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_post_likes on public.post_likes;
create trigger trg_sync_post_likes
  after insert or delete on public.post_likes
  for each row execute procedure public.sync_post_likes_count();

create or replace function public.sync_post_reposts_count()
returns trigger as $$
begin
  if (tg_op = 'INSERT') then
    update public.posts set reposts_count = reposts_count + 1 where id = new.post_id;
  elsif (tg_op = 'DELETE') then
    update public.posts set reposts_count = greatest(0, reposts_count - 1) where id = old.post_id;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_post_reposts on public.post_reposts;
create trigger trg_sync_post_reposts
  after insert or delete on public.post_reposts
  for each row execute procedure public.sync_post_reposts_count();

create or replace function public.sync_post_comments_count()
returns trigger as $$
begin
  if (tg_op = 'INSERT') then
    update public.posts set comments_count = comments_count + 1 where id = new.post_id;
  elsif (tg_op = 'DELETE') then
    update public.posts set comments_count = greatest(0, comments_count - 1) where id = old.post_id;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_post_comments on public.post_comments;
create trigger trg_sync_post_comments
  after insert or delete on public.post_comments
  for each row execute procedure public.sync_post_comments_count();

create or replace function public.sync_post_bookmarks_count()
returns trigger as $$
begin
  if (tg_op = 'INSERT') then
    update public.posts set bookmarks_count = bookmarks_count + 1 where id = new.post_id;
  elsif (tg_op = 'DELETE') then
    update public.posts set bookmarks_count = greatest(0, bookmarks_count - 1) where id = old.post_id;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_post_bookmarks on public.post_bookmarks;
create trigger trg_sync_post_bookmarks
  after insert or delete on public.post_bookmarks
  for each row execute procedure public.sync_post_bookmarks_count();

create or replace function public.sync_follow_counts()
returns trigger as $$
begin
  if (tg_op = 'INSERT' and new.status = 'accepted') then
    update public.profiles set following_count = following_count + 1 where id = new.follower_id;
    update public.profiles set followers_count = followers_count + 1 where id = new.following_id;
  elsif (tg_op = 'DELETE' and old.status = 'accepted') then
    update public.profiles set following_count = greatest(0, following_count - 1) where id = old.follower_id;
    update public.profiles set followers_count = greatest(0, followers_count - 1) where id = old.following_id;
  elsif (tg_op = 'UPDATE' and old.status is distinct from new.status) then
    if (old.status <> 'accepted' and new.status = 'accepted') then
      update public.profiles set following_count = following_count + 1 where id = new.follower_id;
      update public.profiles set followers_count = followers_count + 1 where id = new.following_id;
    elsif (old.status = 'accepted' and new.status <> 'accepted') then
      update public.profiles set following_count = greatest(0, following_count - 1) where id = old.follower_id;
      update public.profiles set followers_count = greatest(0, followers_count - 1) where id = old.following_id;
    end if;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_follows on public.follows;
create trigger trg_sync_follows
  after insert or update or delete on public.follows
  for each row execute procedure public.sync_follow_counts();

-- ------------------------------------------------------------------------------
-- 9. AUTH TRIGGER: Automatically provision profile + unique @handle on signup
-- ------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger as $$
declare
  base_handle text;
  generated_handle text;
  campus_name text;
  campus_slug text;
  new_campus_id uuid;
  selected_account_roles text[];
  assigned_role text;
begin
  base_handle := lower(regexp_replace(split_part(coalesce(new.email, new.phone, 'member'), '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  if base_handle = '' then
    base_handle := 'member';
  end if;
  generated_handle := base_handle || '_' || substr(replace(new.id::text, '-', ''), 1, 5);
  campus_name := nullif(trim(new.raw_user_meta_data->>'campus'), '');
  campus_slug := trim(both '-' from regexp_replace(lower(coalesce(campus_name, '')), '[^a-z0-9]+', '-', 'g'));

  if campus_name is not null and campus_slug <> '' then
    insert into public.campuses (name, slug, created_by)
    values (campus_name, campus_slug, new.id)
    on conflict (slug) do update set name = excluded.name
    returning id into new_campus_id;
  end if;

  if jsonb_typeof(new.raw_user_meta_data->'account_roles') = 'array' then
    select array_agg(valid.account_role order by valid.role_order)
    into selected_account_roles
    from (
      select requested.account_role, min(requested.ordinality) as role_order
      from jsonb_array_elements_text(new.raw_user_meta_data->'account_roles')
        with ordinality as requested(account_role, ordinality)
      where requested.account_role in ('standard', 'creator_pro', 'business')
      group by requested.account_role
    ) as valid;
  end if;

  if coalesce(cardinality(selected_account_roles), 0) = 0 then
    assigned_role := case
      when (new.raw_user_meta_data->>'role') in ('standard', 'creator_pro', 'business')
        then new.raw_user_meta_data->>'role'
      else 'standard'
    end;
    selected_account_roles := array[assigned_role]::text[];
  else
    assigned_role := selected_account_roles[1];
  end if;

  insert into public.profiles (id, email, full_name, handle, phone, role, account_roles, subscription_tier, campus, campus_id, country)
  values (
    new.id,
    coalesce(new.email, nullif(new.raw_user_meta_data->>'contact_email', '')),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, new.phone, 'Jomvera Member'), '@', 1)),
    coalesce(nullif(new.raw_user_meta_data->>'handle', ''), generated_handle),
    coalesce(new.raw_user_meta_data->>'phone', new.phone),
    assigned_role,
    selected_account_roles,
    'STANDARD',
    campus_name,
    new_campus_id,
    nullif(new.raw_user_meta_data->>'country', '')
  )
  on conflict (id) do update set
    email = coalesce(excluded.email, public.profiles.email),
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    handle = coalesce(public.profiles.handle, excluded.handle),
    campus = coalesce(public.profiles.campus, excluded.campus),
    campus_id = coalesce(public.profiles.campus_id, excluded.campus_id);

  if new_campus_id is not null then
    insert into public.profile_campuses (profile_id, campus_id, is_primary)
    values (new.id, new_campus_id, true)
    on conflict (profile_id, campus_id) do nothing;
  end if;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 11. CAMPUS BUSINESSES, EVENTS & ADVERTISING SYSTEM
-- ------------------------------------------------------------------------------
create table if not exists public.businesses (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid references public.profiles(id) on delete set null,
  slug text unique not null,
  name text not null,
  category text not null check (category in (
    'food', 'fashion', 'beauty', 'electronics', 'transport',
    'accommodation', 'photography', 'education_training', 'retail'
  )),
  business_type text not null check (business_type in ('Local Business', 'Corporate Brand')) default 'Local Business',
  description text not null,
  logo_url text,
  cover_url text,
  campus text not null,
  location text not null,
  phone text,
  whatsapp_number text,
  operating_hours text,
  promo_offer text,
  promo_video_url text,
  gallery_images text[] default '{}'::text[] not null,
  is_active boolean default true not null,
  is_featured boolean default false not null,
  is_verified boolean default false not null,
  followers_count int default 0 not null,
  enquiries_count int default 0 not null,
  rating numeric(3, 2) default 5.00 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.businesses enable row level security;
alter table public.businesses add column if not exists is_active boolean default true not null;
alter table public.businesses add column if not exists subscription_status text default 'active' not null;
alter table public.businesses add column if not exists subscription_expires_at timestamp with time zone;
alter table public.businesses add column if not exists payment_reference text;
alter table public.businesses add column if not exists products jsonb default '[]'::jsonb not null;
alter table public.businesses add column if not exists updates jsonb default '[]'::jsonb not null;
alter table public.businesses add column if not exists gallery_media jsonb default '[]'::jsonb not null;

alter table public.businesses drop constraint if exists businesses_subscription_status_check;
alter table public.businesses
  add constraint businesses_subscription_status_check
  check (subscription_status in ('pending_payment', 'active', 'expired', 'cancelled'));

create index if not exists idx_businesses_owner on public.businesses(owner_id, created_at desc);
create index if not exists idx_businesses_active_sub on public.businesses(is_active, subscription_status, created_at desc);

drop policy if exists "Businesses are viewable by everyone" on public.businesses;
create policy "Businesses are viewable by everyone"
  on public.businesses for select using (
    (is_active and subscription_status = 'active')
    or auth.uid() = owner_id
    or public.is_super_admin()
  );

drop policy if exists "Owners can manage their business" on public.businesses;
create policy "Owners can manage their business"
  on public.businesses for all using (auth.uid() = owner_id or public.is_super_admin());

create or replace function public.guard_business_moderation_fields()
returns trigger as $$
begin
  if pg_trigger_depth() > 1
    or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin', 'service_role')
    or coalesce(auth.role(), '') = 'service_role'
    or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
    or public.is_super_admin()
  then
    return new;
  end if;

  if new.is_active is distinct from old.is_active
    or new.is_featured is distinct from old.is_featured
    or new.is_verified is distinct from old.is_verified
    or new.subscription_status is distinct from old.subscription_status
    or new.subscription_expires_at is distinct from old.subscription_expires_at
  then
    raise exception 'Only administrators can change business moderation or subscription fields.';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_guard_business_moderation_fields on public.businesses;
create trigger trg_guard_business_moderation_fields
  before update on public.businesses
  for each row execute procedure public.guard_business_moderation_fields();

drop trigger if exists trg_businesses_updated_at on public.businesses;
create trigger trg_businesses_updated_at
  before update on public.businesses
  for each row execute procedure public.set_updated_at();

create table if not exists public.business_products (
  id uuid default gen_random_uuid() primary key,
  business_id uuid references public.businesses(id) on delete cascade not null,
  name text not null,
  price text not null,
  description text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.business_products enable row level security;

drop policy if exists "Business products are viewable by everyone" on public.business_products;
create policy "Business products are viewable by everyone"
  on public.business_products for select using (true);

create table if not exists public.campus_events (
  id uuid default gen_random_uuid() primary key,
  organizer_id uuid references public.profiles(id) on delete set null,
  title text not null,
  category text not null check (category in (
    'Concert', 'Student Party', 'Technology Event', 'Hackathon',
    'Career Fair', 'Seminar', 'Entrepreneurship', 'Fashion Show'
  )),
  organizer text not null,
  campus text not null,
  venue text not null,
  date_label text not null,
  ticket_price text default 'Free' not null,
  description text not null,
  image_url text,
  registration_url text,
  is_sponsored boolean default false not null,
  attendees_count int default 0 not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.campus_events enable row level security;

drop policy if exists "Organizers can create campus events" on public.campus_events;
create policy "Organizers can create campus events"
  on public.campus_events for insert with check (auth.uid() = organizer_id);

alter table public.campus_events
  add column if not exists campus_id uuid references public.campuses(id) on delete set null,
  add column if not exists starts_at timestamp with time zone,
  add column if not exists ends_at timestamp with time zone,
  add column if not exists expires_at timestamp with time zone,
  add column if not exists payment_reference text,
  add column if not exists payment_status text not null default 'paid',
  add column if not exists amount_paid numeric(12, 2) not null default 5000,
  add column if not exists ticket_price_amount numeric(12, 2),
  add column if not exists currency text not null default 'NGN',
  add column if not exists status text not null default 'published';

create unique index if not exists idx_campus_events_payment_reference
  on public.campus_events(payment_reference) where payment_reference is not null;
create index if not exists idx_campus_events_expires_at
  on public.campus_events(expires_at) where expires_at is not null;

alter table public.campus_events drop constraint if exists campus_events_status_check;
alter table public.campus_events
  add constraint campus_events_status_check
  check (status in ('pending_payment', 'pending_review', 'published', 'cancelled'));

drop policy if exists "Campus events are viewable by everyone" on public.campus_events;
create policy "Campus events are viewable by everyone"
  on public.campus_events for select using (
    (status = 'published' and (expires_at is null or expires_at > timezone('utc'::text, now())))
    or organizer_id = auth.uid()
    or public.is_super_admin()
  );

drop policy if exists "Organizers can delete their own campus events" on public.campus_events;
create policy "Organizers can delete their own campus events"
  on public.campus_events for delete using (
    organizer_id = auth.uid() or public.is_super_admin()
  );

create or replace function public.cleanup_expired_campus_events()
returns int
language plpgsql
security definer
as $$
declare
  v_deleted int := 0;
begin
  delete from public.campus_events
  where expires_at is not null
    and expires_at <= timezone('utc'::text, now());
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    if exists (select 1 from cron.job where jobname = 'jomvera-cleanup-expired-campus-events') then
      perform cron.unschedule('jomvera-cleanup-expired-campus-events');
    end if;
    perform cron.schedule(
      'jomvera-cleanup-expired-campus-events',
      '*/15 * * * *',
      'select public.cleanup_expired_campus_events();'
    );
  end if;
exception when others then
  null;
end $$;

update public.campus_events e
set campus_id = c.id
from public.campuses c
where e.campus_id is null and lower(trim(e.campus)) = lower(c.name);

create table if not exists public.campus_event_attendees (
  event_id uuid references public.campus_events(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  status text not null default 'attending' check (status in ('interested', 'attending', 'cancelled')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (event_id, user_id)
);

alter table public.campus_event_attendees enable row level security;

drop policy if exists "Event attendees are publicly viewable" on public.campus_event_attendees;
create policy "Event attendees are publicly viewable"
  on public.campus_event_attendees for select using (true);

drop policy if exists "Users manage their event attendance" on public.campus_event_attendees;
create policy "Users manage their event attendance"
  on public.campus_event_attendees for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.sync_event_attendees_count()
returns trigger as $$
begin
  if tg_op = 'INSERT' and new.status = 'attending' then
    update public.campus_events set attendees_count = attendees_count + 1 where id = new.event_id;
  elsif tg_op = 'DELETE' and old.status = 'attending' then
    update public.campus_events set attendees_count = greatest(0, attendees_count - 1) where id = old.event_id;
  elsif tg_op = 'UPDATE' and (
    old.status is distinct from new.status or old.event_id is distinct from new.event_id
  ) then
    if old.status = 'attending' then
      update public.campus_events set attendees_count = greatest(0, attendees_count - 1) where id = old.event_id;
    end if;
    if new.status = 'attending' then
      update public.campus_events set attendees_count = attendees_count + 1 where id = new.event_id;
    end if;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_event_attendees_count on public.campus_event_attendees;
create trigger trg_sync_event_attendees_count
  after insert or update or delete on public.campus_event_attendees
  for each row execute procedure public.sync_event_attendees_count();

create table if not exists public.campus_ad_campaigns (
  id uuid default gen_random_uuid() primary key,
  advertiser_id uuid references public.profiles(id) on delete cascade not null,
  business_id uuid references public.businesses(id) on delete set null,
  ad_format text not null check (ad_format in (
    'sponsored_post', 'featured_business', 'promotional_video',
    'campus_campaign', 'event_promotion'
  )),
  title text not null,
  brand_name text,
  caption text,
  campaign_plan_id text,
  duration_days int not null default 7,
  media_url text,
  media_type text not null default 'none' check (media_type in ('none', 'image', 'video')),
  media_storage_path text,
  destination_type text not null default 'website' check (destination_type in ('website', 'whatsapp', 'contact')),
  destination_url text,
  cta_label text not null default 'Learn More',
  post_id uuid references public.posts(id) on delete set null,
  payment_reference text,
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed')),
  target_campuses text[] default array['FUTA']::text[] not null,
  budget numeric(12, 2) not null,
  currency text default 'NGN' not null,
  impressions_count int not null default 0,
  clicks_count int not null default 0,
  engagements_count int not null default 0,
  status text not null check (status in ('draft', 'pending_payment', 'pending_review', 'active', 'paused', 'completed', 'cancelled')) default 'pending_payment',
  starts_at timestamp with time zone,
  ends_at timestamp with time zone,
  paused_at timestamp with time zone,
  cancelled_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.campus_ad_campaigns add column if not exists brand_name text;
alter table public.campus_ad_campaigns add column if not exists caption text;
alter table public.campus_ad_campaigns add column if not exists campaign_plan_id text;
alter table public.campus_ad_campaigns add column if not exists duration_days int not null default 7;
alter table public.campus_ad_campaigns add column if not exists media_url text;
alter table public.campus_ad_campaigns add column if not exists media_type text not null default 'none';
alter table public.campus_ad_campaigns add column if not exists media_storage_path text;
alter table public.campus_ad_campaigns add column if not exists destination_type text not null default 'website';
alter table public.campus_ad_campaigns add column if not exists destination_url text;
alter table public.campus_ad_campaigns add column if not exists cta_label text not null default 'Learn More';
alter table public.campus_ad_campaigns add column if not exists post_id uuid references public.posts(id) on delete set null;
alter table public.campus_ad_campaigns add column if not exists payment_reference text;
alter table public.campus_ad_campaigns add column if not exists payment_status text not null default 'pending';
alter table public.campus_ad_campaigns add column if not exists impressions_count int not null default 0;
alter table public.campus_ad_campaigns add column if not exists clicks_count int not null default 0;
alter table public.campus_ad_campaigns add column if not exists engagements_count int not null default 0;
alter table public.campus_ad_campaigns add column if not exists starts_at timestamp with time zone;
alter table public.campus_ad_campaigns add column if not exists ends_at timestamp with time zone;
alter table public.campus_ad_campaigns add column if not exists paused_at timestamp with time zone;
alter table public.campus_ad_campaigns add column if not exists cancelled_at timestamp with time zone;
alter table public.campus_ad_campaigns add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;

alter table public.campus_ad_campaigns drop constraint if exists campus_ad_campaigns_status_check;
alter table public.campus_ad_campaigns
  add constraint campus_ad_campaigns_status_check
  check (status in ('draft', 'pending_payment', 'pending_review', 'active', 'paused', 'completed', 'cancelled'));

create unique index if not exists idx_campus_ad_campaigns_payment_reference
  on public.campus_ad_campaigns(payment_reference) where payment_reference is not null;

create index if not exists idx_campus_ad_campaigns_advertiser
  on public.campus_ad_campaigns(advertiser_id, created_at desc);

alter table public.campus_ad_campaigns enable row level security;

drop policy if exists "Advertisers and admins can view ad campaigns" on public.campus_ad_campaigns;
create policy "Advertisers and admins can view ad campaigns"
  on public.campus_ad_campaigns for select using (auth.uid() = advertiser_id or public.is_super_admin());

drop policy if exists "Advertisers can create ad campaigns" on public.campus_ad_campaigns;
create policy "Advertisers can create ad campaigns"
  on public.campus_ad_campaigns for insert with check (auth.uid() = advertiser_id);

drop policy if exists "Advertisers can update their own ad campaigns" on public.campus_ad_campaigns;
create policy "Advertisers can update their own ad campaigns"
  on public.campus_ad_campaigns for update using (auth.uid() = advertiser_id or public.is_super_admin());

drop trigger if exists trg_campus_ad_campaigns_updated_at on public.campus_ad_campaigns;
create trigger trg_campus_ad_campaigns_updated_at
  before update on public.campus_ad_campaigns
  for each row execute procedure public.set_updated_at();

create table if not exists public.sponsored_ad_events (
  id uuid default gen_random_uuid() primary key,
  campaign_id uuid references public.campus_ad_campaigns(id) on delete cascade not null,
  viewer_id uuid references public.profiles(id) on delete set null,
  viewer_key text not null,
  event_type text not null check (event_type in ('impression', 'click', 'engagement')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_sponsored_ad_events_campaign
  on public.sponsored_ad_events(campaign_id, event_type, created_at desc);

alter table public.sponsored_ad_events enable row level security;

drop policy if exists "Advertisers can view events for their campaigns" on public.sponsored_ad_events;
create policy "Advertisers can view events for their campaigns"
  on public.sponsored_ad_events for select using (
    exists (
      select 1 from public.campus_ad_campaigns c
      where c.id = campaign_id and (c.advertiser_id = auth.uid() or public.is_super_admin())
    )
  );

-- ------------------------------------------------------------------------------
-- 12. BUSINESS CATEGORIES, FOLLOWS, CAMPAIGNS & ADS
-- ------------------------------------------------------------------------------
create table if not exists public.business_categories (
  id text primary key,
  label text not null,
  emoji text not null default '',
  is_active boolean not null default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

insert into public.business_categories (id, label, emoji)
values
  ('food', 'Food & Drinks', '🍲'),
  ('fashion', 'Fashion', '👕'),
  ('beauty', 'Beauty', '💄'),
  ('electronics', 'Electronics', '📱'),
  ('transport', 'Transport', '🛵'),
  ('accommodation', 'Accommodation', '🏠'),
  ('photography', 'Photography', '📸'),
  ('education_training', 'Education & Training', '📚'),
  ('retail', 'Retail', '🛍️')
on conflict (id) do update set label = excluded.label, emoji = excluded.emoji;

alter table public.business_categories enable row level security;

drop policy if exists "Business categories are publicly viewable" on public.business_categories;
create policy "Business categories are publicly viewable"
  on public.business_categories for select using (is_active or public.is_super_admin());

drop policy if exists "Admins manage business categories" on public.business_categories;
create policy "Admins manage business categories"
  on public.business_categories for all using (public.is_super_admin())
  with check (public.is_super_admin());

alter table public.businesses
  add column if not exists category_id text references public.business_categories(id) on update cascade,
  add column if not exists campus_id uuid references public.campuses(id) on delete set null;

update public.businesses b
set category_id = b.category
where b.category_id is null;

alter table public.businesses alter column category_id set not null;

update public.businesses b
set campus_id = c.id
from public.campuses c
where b.campus_id is null and lower(trim(b.campus)) = lower(c.name);

create table if not exists public.business_followers (
  business_id uuid references public.businesses(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (business_id, user_id)
);

alter table public.business_followers enable row level security;

drop policy if exists "Business followers are publicly viewable" on public.business_followers;
create policy "Business followers are publicly viewable"
  on public.business_followers for select using (true);

drop policy if exists "Users manage their business follows" on public.business_followers;
create policy "Users manage their business follows"
  on public.business_followers for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.sync_business_followers_count()
returns trigger as $$
begin
  if tg_op = 'INSERT' then
    update public.businesses set followers_count = followers_count + 1 where id = new.business_id;
  elsif tg_op = 'DELETE' then
    update public.businesses set followers_count = greatest(0, followers_count - 1) where id = old.business_id;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_sync_business_followers on public.business_followers;
create trigger trg_sync_business_followers
  after insert or delete on public.business_followers
  for each row execute procedure public.sync_business_followers_count();

create table if not exists public.ad_campaigns (
  id uuid default gen_random_uuid() primary key,
  advertiser_id uuid references public.profiles(id) on delete cascade not null,
  business_id uuid references public.businesses(id) on delete set null,
  name text not null,
  objective text not null check (objective in ('awareness', 'engagement', 'traffic', 'event')),
  budget numeric(12, 2) not null check (budget >= 0),
  currency text not null default 'NGN',
  status text not null default 'draft' check (status in ('draft', 'pending_review', 'active', 'paused', 'completed', 'rejected')),
  starts_at timestamp with time zone,
  ends_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

alter table public.ad_campaigns enable row level security;

drop policy if exists "Advertisers and admins view ad campaigns" on public.ad_campaigns;
create policy "Advertisers and admins view ad campaigns"
  on public.ad_campaigns for select using (auth.uid() = advertiser_id or public.is_super_admin());

drop policy if exists "Advertisers manage their ad campaigns" on public.ad_campaigns;
create policy "Advertisers manage their ad campaigns"
  on public.ad_campaigns for all using (auth.uid() = advertiser_id or public.is_super_admin())
  with check (auth.uid() = advertiser_id or public.is_super_admin());

drop trigger if exists trg_ad_campaigns_updated_at on public.ad_campaigns;
create trigger trg_ad_campaigns_updated_at
  before update on public.ad_campaigns
  for each row execute procedure public.set_updated_at();

create table if not exists public.ad_campaign_campuses (
  campaign_id uuid references public.ad_campaigns(id) on delete cascade not null,
  campus_id uuid references public.campuses(id) on delete cascade not null,
  primary key (campaign_id, campus_id)
);

alter table public.ad_campaign_campuses enable row level security;

drop policy if exists "Advertisers manage campaign campus targeting" on public.ad_campaign_campuses;
create policy "Advertisers manage campaign campus targeting"
  on public.ad_campaign_campuses for all using (
    exists (select 1 from public.ad_campaigns c where c.id = campaign_id and c.advertiser_id = auth.uid())
    or public.is_super_admin()
  ) with check (
    exists (select 1 from public.ad_campaigns c where c.id = campaign_id and c.advertiser_id = auth.uid())
    or public.is_super_admin()
  );

create table if not exists public.advertisements (
  id uuid default gen_random_uuid() primary key,
  campaign_id uuid references public.ad_campaigns(id) on delete cascade not null,
  business_id uuid references public.businesses(id) on delete set null,
  post_id uuid references public.posts(id) on delete set null,
  event_id uuid references public.campus_events(id) on delete set null,
  ad_format text not null check (ad_format in ('sponsored_post', 'featured_business', 'promotional_video', 'campus_campaign', 'event_promotion')),
  headline text not null,
  body text,
  creative_url text,
  destination_url text,
  status text not null default 'pending_review' check (status in ('draft', 'pending_review', 'approved', 'rejected', 'paused', 'completed')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.advertisements enable row level security;

drop policy if exists "Approved advertisements are publicly viewable" on public.advertisements;
create policy "Approved advertisements are publicly viewable"
  on public.advertisements for select using (
    status = 'approved'
    or exists (select 1 from public.ad_campaigns c where c.id = campaign_id and c.advertiser_id = auth.uid())
    or public.is_super_admin()
  );

drop policy if exists "Advertisers manage their advertisements" on public.advertisements;
create policy "Advertisers manage their advertisements"
  on public.advertisements for all using (
    exists (select 1 from public.ad_campaigns c where c.id = campaign_id and c.advertiser_id = auth.uid())
    or public.is_super_admin()
  ) with check (
    exists (select 1 from public.ad_campaigns c where c.id = campaign_id and c.advertiser_id = auth.uid())
    or public.is_super_admin()
  );

create or replace function public.guard_advertisement_status()
returns trigger as $$
begin
  if pg_trigger_depth() > 1
    or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin', 'service_role')
    or coalesce(auth.role(), '') = 'service_role'
    or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
    or public.is_super_admin()
  then
    return new;
  end if;

  if tg_op = 'INSERT' and new.status not in ('draft', 'pending_review') then
    raise exception 'Only administrators can approve or reject advertisements.';
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status
    and new.status not in ('draft', 'pending_review', 'paused') then
    raise exception 'Only administrators can approve or reject advertisements.';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_guard_advertisement_status on public.advertisements;
create trigger trg_guard_advertisement_status
  before insert or update of status on public.advertisements
  for each row execute procedure public.guard_advertisement_status();

drop trigger if exists trg_advertisements_updated_at on public.advertisements;
create trigger trg_advertisements_updated_at
  before update on public.advertisements
  for each row execute procedure public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 13. REPORTS & ADMIN ACTION AUDIT TRAIL
-- ------------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid default gen_random_uuid() primary key,
  reporter_id uuid references public.profiles(id) on delete cascade not null,
  target_type text not null check (target_type in ('post', 'profile', 'business', 'event')),
  target_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'pending' check (status in ('pending', 'reviewing', 'actioned', 'dismissed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamp with time zone,
  moderation_note text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_reports_status on public.reports(status, created_at desc);
alter table public.reports enable row level security;

drop policy if exists "Users can submit reports" on public.reports;
create policy "Users can submit reports"
  on public.reports for insert with check (auth.uid() = reporter_id);

drop policy if exists "Reporters and admins can view reports" on public.reports;
create policy "Reporters and admins can view reports"
  on public.reports for select using (auth.uid() = reporter_id or public.is_super_admin());

drop policy if exists "Admins can review reports" on public.reports;
create policy "Admins can review reports"
  on public.reports for update using (public.is_super_admin())
  with check (public.is_super_admin());

create table if not exists public.admin_actions (
  id uuid default gen_random_uuid() primary key,
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null check (target_type in ('post', 'profile', 'report', 'business', 'event')),
  target_id uuid not null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.admin_actions add column if not exists target_key text;
alter table public.admin_actions alter column target_id drop not null;
alter table public.admin_actions drop constraint if exists admin_actions_target_type_check;
alter table public.admin_actions
  add constraint admin_actions_target_type_check
  check (target_type in (
    'post', 'profile', 'user', 'report', 'business', 'event', 'campus',
    'advertisement', 'sponsored_ad', 'campaign', 'referral', 'earning',
    'setting', 'comment', 'direct_message', 'opportunity', 'system'
  ));

alter table public.admin_actions enable row level security;

drop policy if exists "Admins can read admin actions" on public.admin_actions;
create policy "Admins can read admin actions"
  on public.admin_actions for select using (public.is_super_admin());

drop policy if exists "Admins can create admin actions" on public.admin_actions;
create policy "Admins can create admin actions"
  on public.admin_actions for insert with check (public.is_super_admin());

insert into public.admin_actions (id, admin_id, action, target_type, target_id, reason, created_at)
select id,
  admin_id,
  action,
  case when target_type = 'user' then 'profile' else target_type end,
  target_id,
  reason,
  created_at
from public.moderation_logs
on conflict (id) do nothing;

create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  description text not null,
  is_public boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

insert into public.platform_settings (key, value, description)
values
  ('registration_enabled', 'true'::jsonb, 'Allow new users to register.'),
  ('content_posting_enabled', 'true'::jsonb, 'Allow users to publish posts.')
on conflict (key) do nothing;

alter table public.platform_settings enable row level security;

drop policy if exists "Public settings are readable" on public.platform_settings;
create policy "Public settings are readable"
  on public.platform_settings for select using (is_public or public.is_super_admin());

drop policy if exists "Admins manage platform settings" on public.platform_settings;
create policy "Admins manage platform settings"
  on public.platform_settings for all using (public.is_super_admin())
  with check (public.is_super_admin());

drop trigger if exists trg_platform_settings_updated_at on public.platform_settings;
create trigger trg_platform_settings_updated_at
  before update on public.platform_settings
  for each row execute procedure public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 14. REFERRAL & CREATOR EARNINGS LEDGERS
-- ------------------------------------------------------------------------------
create table if not exists public.referral_codes (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null unique,
  code text not null unique,
  is_active boolean not null default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.referral_codes enable row level security;

drop policy if exists "Active referral codes are publicly viewable" on public.referral_codes;
create policy "Active referral codes are publicly viewable"
  on public.referral_codes for select using (is_active or auth.uid() = user_id or public.is_super_admin());

create table if not exists public.referrals (
  id uuid default gen_random_uuid() primary key,
  referral_code_id uuid references public.referral_codes(id) on delete set null,
  referrer_id uuid references public.profiles(id) on delete cascade not null,
  referred_user_id uuid references public.profiles(id) on delete cascade not null unique,
  status text not null default 'registered' check (status in ('registered', 'qualified', 'rejected')),
  qualified_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  check (referrer_id <> referred_user_id)
);

alter table public.referrals enable row level security;

drop policy if exists "Users view their own referrals" on public.referrals;
create policy "Users view their own referrals"
  on public.referrals for select using (auth.uid() = referrer_id or auth.uid() = referred_user_id);

drop policy if exists "Referred users can record their referral" on public.referrals;
create policy "Referred users can record their referral"
  on public.referrals for insert with check (
    auth.uid() = referred_user_id
    and exists (
      select 1 from public.referral_codes rc
      where rc.id = referral_code_id and rc.user_id = referrer_id and rc.is_active
    )
  );

create table if not exists public.referral_reward_rules (
  id uuid default gen_random_uuid() primary key,
  rule_key text not null unique,
  referrals_required int not null check (referrals_required > 0),
  reward_amount numeric(12, 2) not null check (reward_amount >= 0),
  currency text not null default 'NGN',
  is_active boolean not null default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

insert into public.referral_reward_rules (rule_key, referrals_required, reward_amount, currency)
values ('invite-five-friends', 5, 3000, 'NGN')
on conflict (rule_key) do nothing;

alter table public.referral_reward_rules enable row level security;

drop policy if exists "Active referral rewards are publicly viewable" on public.referral_reward_rules;
create policy "Active referral rewards are publicly viewable"
  on public.referral_reward_rules for select using (is_active or public.is_super_admin());

drop policy if exists "Admins manage referral reward rules" on public.referral_reward_rules;
create policy "Admins manage referral reward rules"
  on public.referral_reward_rules for all using (public.is_super_admin())
  with check (public.is_super_admin());

create table if not exists public.referral_rewards (
  id uuid default gen_random_uuid() primary key,
  referrer_id uuid references public.profiles(id) on delete cascade not null,
  rule_id uuid references public.referral_reward_rules(id) on delete restrict not null,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'NGN',
  status text not null default 'pending_review' check (status in ('pending_review', 'approved', 'paid', 'rejected')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  paid_at timestamp with time zone,
  unique (referrer_id, rule_id)
);

alter table public.referral_rewards enable row level security;

drop policy if exists "Users view their referral rewards" on public.referral_rewards;
create policy "Users view their referral rewards"
  on public.referral_rewards for select using (auth.uid() = referrer_id or public.is_super_admin());

create table if not exists public.creator_earnings (
  id uuid default gen_random_uuid() primary key,
  creator_id uuid references public.profiles(id) on delete cascade not null,
  source_type text not null check (source_type in ('content', 'referral', 'contract', 'campaign', 'grant', 'other')),
  source_id uuid,
  description text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'NGN',
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'rejected')),
  earned_at timestamp with time zone default timezone('utc'::text, now()) not null,
  paid_at timestamp with time zone,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists idx_creator_earnings_user on public.creator_earnings(creator_id, earned_at desc);
alter table public.creator_earnings enable row level security;

drop policy if exists "Creators view their own earnings" on public.creator_earnings;
create policy "Creators view their own earnings"
  on public.creator_earnings for select using (auth.uid() = creator_id or public.is_super_admin());

create or replace function public.create_referral_code_for_profile()
returns trigger as $$
declare
  referral_code text;
begin
  referral_code := lower(
    left(regexp_replace(coalesce(new.handle, 'member'), '[^a-zA-Z0-9]', '', 'g'), 10)
    || substr(replace(new.id::text, '-', ''), 1, 8)
  );

  insert into public.referral_codes (user_id, code)
  values (new.id, referral_code)
  on conflict (user_id) do nothing;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_create_referral_code on public.profiles;
create trigger trg_create_referral_code
  after insert on public.profiles
  for each row execute procedure public.create_referral_code_for_profile();

insert into public.referral_codes (user_id, code)
select p.id,
  lower(
    left(regexp_replace(coalesce(p.handle, 'member'), '[^a-zA-Z0-9]', '', 'g'), 10)
    || substr(replace(p.id::text, '-', ''), 1, 8)
  )
from public.profiles p
on conflict (user_id) do nothing;

create or replace function public.issue_referral_reward()
returns trigger as $$
begin
  if new.status = 'qualified' and (tg_op = 'INSERT' or old.status is distinct from 'qualified') then
    insert into public.referral_rewards (referrer_id, rule_id, amount, currency)
    select new.referrer_id, r.id, r.reward_amount, r.currency
    from public.referral_reward_rules r
    where r.rule_key = 'invite-five-friends'
      and r.is_active
      and (
        select count(*) from public.referrals qualified
        where qualified.referrer_id = new.referrer_id and qualified.status = 'qualified'
      ) >= r.referrals_required
    on conflict (referrer_id, rule_id) do nothing;
  end if;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_issue_referral_reward on public.referrals;
create trigger trg_issue_referral_reward
  after insert or update of status on public.referrals
  for each row execute procedure public.issue_referral_reward();

-- ------------------------------------------------------------------------------
-- 15. SEED FEATURED JOMVERA OPPORTUNITIES (Idempotent via unique slug)
-- ------------------------------------------------------------------------------
insert into public.opportunities (
  slug, pillar, category, emoji, title, short_title, summary, reward, location, sponsor, deadline, highlights, eligibility, tags, featured, status
)
values
  (
    'canada-scholarship',
    'education',
    'Scholarship',
    '🎓',
    'Fully Funded Scholarship Opportunity in Canada',
    'Canada Full Scholarship',
    'Full undergraduate and postgraduate tuition coverage, round-trip airfare, health insurance, and monthly living allowance for high-potential African students.',
    '100% Tuition + Living Stipend',
    'Toronto & Vancouver, Canada',
    'Global Scholars Africa & Partner Universities',
    'Closes in 18 days',
    array['Covers 100% of tuition and academic fees', 'Monthly accommodation & living stipend included', 'Visa guidance and pre-departure mentorship'],
    array['Open to African students & recent graduates', 'Strong academic record or community leadership', 'No application fee required'],
    array['Fully Funded', 'Canada', 'Undergraduate & Masters'],
    true,
    'open'
  ),
  (
    'remote-swe-internship',
    'careers',
    'Internship',
    '💼',
    'Remote Software Engineering Internship',
    'Remote SWE Internship',
    'Work alongside senior engineers building real fintech and SaaS products using TypeScript, React, and Node.js while still in university or freshly graduated.',
    '$500 / month',
    '100% Remote (Africa-wide)',
    'PayGrid & Diaspora Tech Collective',
    'Rolling Applications',
    array['$500 monthly stipend paid directly in USD/local currency', 'Flexible 20–25 hrs/week schedule around lectures', 'Direct pathway to full-time junior engineering offer'],
    array['Portfolio or GitHub projects in JS/TS or Python', 'Reliable internet connection & team communication', 'Open to students across Africa'],
    array['Remote', '$500/mo', 'Engineering'],
    true,
    'open'
  ),
  (
    'graphic-design-contract',
    'earnings',
    'Paid Contract',
    '🎨',
    'Graphic Design Monthly Retainer Contract',
    'Graphic Design Contract',
    'Monthly brand & social creative retainer for a fast-growing consumer brand. Deliver campaign visuals, social carousels, and pitch decks on your own schedule.',
    '₦500,000 / month',
    'Lagos / Remote',
    'VerveStudio Creative Network',
    'Closes in 9 days',
    array['₦500,000 monthly contract with 6-month renewal', 'Milestone-protected payout via Jomvera Escrow', 'Creative credit & portfolio showcase to global clients'],
    array['Figma, Photoshop, or Illustrator portfolio', '3+ sample brand or social media campaigns', 'Available for weekly creative syncs'],
    array['₦500,000/mo', 'Design', 'Freelance Contract'],
    true,
    'open'
  ),
  (
    'startup-competition',
    'earnings',
    'Pitch & Prizes',
    '🚀',
    'Pan-African Student Startup Competition',
    'Startup Competition',
    'Pitch your campus or early-stage startup to active angel investors and ecosystem operators for a share of ₦2 million in equity-free prize money.',
    '₦2,000,000 in Prizes',
    'Lagos, Nairobi & Virtual Finals',
    'Jomvera Ventures & Campus Founders Hub',
    'Closes in 24 days',
    array['₦2M total equity-free prize pool for top 3 teams', 'Cloud credits, legal setup, and 1-on-1 founder coaching', 'Live demo day streamed across 40+ campuses'],
    array['Teams of 1–4 students or recent grads (under 28)', 'MVP, prototype, or validated customer traction', 'Solving a real African or campus problem'],
    array['₦2M Prizes', 'Startups', 'Equity-Free'],
    true,
    'open'
  ),
  (
    'international-exchange',
    'education',
    'Exchange',
    '🌍',
    'International Student Exchange Programme',
    'Exchange Programme',
    'Spend an unforgettable semester at a partner international university, earn transferable credits, and build a cross-border network of young leaders.',
    'Sponsored Semester Abroad',
    'UK, Germany & South Africa',
    'AfriLink Academic Mobility Initiative',
    'Closes in 30 days',
    array['Flights, housing, and cultural immersion covered', 'Academic credit transfer with home universities', 'Access to global alumni fellowship'],
    array['200-level to 400-level enrolled university students', 'Good academic standing & personal statement', 'Leadership or campus club involvement'],
    array['Global Exchange', 'Sponsored', 'Leadership'],
    false,
    'open'
  ),
  (
    'free-certification',
    'education',
    'Certification',
    '📚',
    'Free Company-Sponsored Professional Certification',
    'Free Pro Certification',
    'Earn industry-recognized certifications in Cloud Architecture, Data Analytics, Product Management, or Cybersecurity—fully paid for by hiring partners.',
    '100% Free ($350 Value)',
    'Online Self-Paced',
    'CloudScale Africa & DataCamp Partners',
    'Open Cohort',
    array['Official exam voucher included at zero cost', 'Weekly live study jams with campus ambassadors', 'Verified Jomvera badge visible to recruiters'],
    array['Open to all Jomvera members', 'Commitment to complete within 8 weeks', 'No prior degree in tech required'],
    array['Free Cert', 'Tech & Business', 'Job-Ready'],
    false,
    'open'
  ),
  (
    'small-business-grant',
    'earnings',
    'Business Grant',
    '💰',
    'Micro-Grant for Student Small Businesses',
    'Small Business Grant',
    'Whether you run a campus fashion brand, food delivery hustle, photography studio, or digital agency—get non-repayable capital to buy equipment and scale.',
    '₦300,000 – ₦750,000 Grant',
    'Nigeria, Ghana & Kenya',
    'Kolawole Youth Enterprise Fund',
    'Closes in 14 days',
    array['Zero equity, zero interest, non-repayable grant', '2-minute mobile application with business reel', 'Free bookkeeping & growth mentorship'],
    array['Student or youth entrepreneur (18–29)', 'Active side hustle or registered micro-business', 'Clear plan for how the grant grows revenue'],
    array['Grant', 'Small Business', 'Non-Repayable'],
    false,
    'open'
  ),
  (
    'founder-networking',
    'careers',
    'Networking',
    '🤝',
    'Founders & Industry Professionals Mixer',
    'Founder Networking',
    'Skip cold DMs. Join curated small-group roundtables and live AMAs with startup founders, hiring managers, creative directors, and scholarship alumni.',
    'VIP Access & Mentorship',
    'Lagos, Accra, Nairobi & Online',
    'Jomvera Circle',
    'Next Session: This Saturday',
    array['Direct 15-minute portfolio & CV reviews', 'In-person campus mixers + virtual breakout rooms', 'Exclusive invite-only WhatsApp & Jomvera rooms'],
    array['Verified Jomvera profile', 'Prepare a 30-second intro or portfolio link', 'Limited to 120 attendees per city'],
    array['Mentorship', 'Founders', 'Community'],
    false,
    'open'
  )
on conflict (slug) do nothing;

-- ------------------------------------------------------------------------------
-- 13. JOMVERA CREATORRANK (Profile Visits, Server-Only Snapshots, Trends & Boosts)
-- ------------------------------------------------------------------------------
create table if not exists public.creator_profile_visits (
  id uuid default gen_random_uuid() primary key,
  creator_id uuid references public.profiles(id) on delete cascade not null,
  visitor_id uuid references public.profiles(id) on delete set null,
  visitor_fingerprint text not null,
  source text not null check (source in ('organic', 'discover', 'boost', 'feed')) default 'organic',
  visit_day date default (timezone('utc'::text, now()))::date not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (creator_id, visitor_fingerprint, visit_day)
);

create index if not exists idx_creator_visits_creator_day
  on public.creator_profile_visits(creator_id, visit_day desc);

alter table public.creator_profile_visits enable row level security;

-- Only owners & admins can inspect visit rows; inserts happen through server API
drop policy if exists "Creators can view their own profile visits" on public.creator_profile_visits;
create policy "Creators can view their own profile visits"
  on public.creator_profile_visits for select using (auth.uid() = creator_id or public.is_super_admin());

create table if not exists public.creator_rank_snapshots (
  creator_id uuid references public.profiles(id) on delete cascade primary key,
  campus text not null default 'Pan-African Hub',
  primary_category text not null check (primary_category in ('entertainment', 'education', 'careers', 'earnings')) default 'entertainment',
  rank_position int not null,
  campus_rank_position int not null,
  overall_score numeric(6, 2) not null default 0,
  rising_score numeric(6, 2) not null default 0,
  trending_score numeric(6, 2) not null default 0,
  normalized_engagement_score numeric(6, 2) not null default 0,
  follower_growth_score numeric(6, 2) not null default 0,
  profile_engagement_score numeric(6, 2) not null default 0,
  consistency_score numeric(6, 2) not null default 0,
  originality_score numeric(6, 2) not null default 0,
  integrity_multiplier numeric(4, 2) not null default 1.00,
  suspicious_flags text[] default '{}'::text[] not null,
  factor_breakdown jsonb default '[]'::jsonb not null,
  computed_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_creator_rank_overall on public.creator_rank_snapshots(overall_score desc);
create index if not exists idx_creator_rank_rising on public.creator_rank_snapshots(rising_score desc);
create index if not exists idx_creator_rank_trending on public.creator_rank_snapshots(trending_score desc);
create index if not exists idx_creator_rank_campus on public.creator_rank_snapshots(campus, overall_score desc);

alter table public.creator_rank_snapshots enable row level security;

-- Public read for non-suspended public profiles; NO client write policies (server-only via service_role)
drop policy if exists "CreatorRank snapshots are publicly readable" on public.creator_rank_snapshots;
create policy "CreatorRank snapshots are publicly readable"
  on public.creator_rank_snapshots for select using (
    exists (
      select 1 from public.profiles p
      where p.id = creator_rank_snapshots.creator_id
        and p.status = 'active'
        and p.deleted_at is null
        and (p.is_private = false or p.id = auth.uid() or public.is_super_admin())
    )
  );

create table if not exists public.creator_rank_history (
  id uuid default gen_random_uuid() primary key,
  creator_id uuid references public.profiles(id) on delete cascade not null,
  snapshot_date date not null,
  rank_position int not null,
  overall_score numeric(6, 2) not null,
  followers_count int not null default 0,
  profile_visits int not null default 0,
  engagement_actions int not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (creator_id, snapshot_date)
);

create index if not exists idx_creator_rank_history_creator_date
  on public.creator_rank_history(creator_id, snapshot_date desc);

alter table public.creator_rank_history enable row level security;

drop policy if exists "Creators can view their own ranking history" on public.creator_rank_history;
create policy "Creators can view their own ranking history"
  on public.creator_rank_history for select using (auth.uid() = creator_id or public.is_super_admin());

-- Separate Paid Promotional Placement System (Creator Boost)
create table if not exists public.creator_boosts (
  id uuid default gen_random_uuid() primary key,
  creator_id uuid references public.profiles(id) on delete cascade not null,
  headline text not null,
  pitch text not null,
  target_campuses text[] default '{}'::text[] not null,
  target_categories text[] default '{}'::text[] not null,
  budget_ngn numeric(12, 2) not null check (budget_ngn >= 1000),
  daily_impression_cap int not null default 2000 check (daily_impression_cap > 0),
  max_impressions_per_viewer_24h int not null default 2 check (max_impressions_per_viewer_24h between 1 and 5),
  impressions_count int not null default 0,
  profile_visits_count int not null default 0,
  follows_generated_count int not null default 0,
  status text not null check (status in ('active', 'paused', 'completed', 'pending_payment')) default 'active',
  starts_at timestamp with time zone default timezone('utc'::text, now()) not null,
  ends_at timestamp with time zone not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_creator_boosts_active
  on public.creator_boosts(status, ends_at desc);

alter table public.creator_boosts enable row level security;

drop policy if exists "Active creator boosts are viewable by everyone" on public.creator_boosts;
create policy "Active creator boosts are viewable by everyone"
  on public.creator_boosts for select using (
    (status = 'active' and ends_at > timezone('utc'::text, now()))
    or auth.uid() = creator_id
    or public.is_super_admin()
  );

drop policy if exists "Creators can create their own boosts" on public.creator_boosts;
create policy "Creators can create their own boosts"
  on public.creator_boosts for insert with check (auth.uid() = creator_id);

drop policy if exists "Creators can pause or update own boost config" on public.creator_boosts;
create policy "Creators can pause or update own boost config"
  on public.creator_boosts for update using (auth.uid() = creator_id or public.is_super_admin());

drop trigger if exists trg_creator_boosts_updated_at on public.creator_boosts;
create trigger trg_creator_boosts_updated_at
  before update on public.creator_boosts
  for each row execute procedure public.set_updated_at();

create table if not exists public.creator_boost_events (
  id uuid default gen_random_uuid() primary key,
  boost_id uuid references public.creator_boosts(id) on delete cascade not null,
  viewer_key text not null,
  event_type text not null check (event_type in ('impression', 'profile_visit', 'follow')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_creator_boost_events_freq
  on public.creator_boost_events(boost_id, viewer_key, event_type, created_at desc);

alter table public.creator_boost_events enable row level security;

drop policy if exists "Only boost owners and admins can view boost events" on public.creator_boost_events;
create policy "Only boost owners and admins can view boost events"
  on public.creator_boost_events for select using (
    exists (
      select 1 from public.creator_boosts b
      where b.id = creator_boost_events.boost_id and b.creator_id = auth.uid()
    )
    or public.is_super_admin()
  );

create table if not exists public.creator_integrity_signals (
  id uuid default gen_random_uuid() primary key,
  creator_id uuid references public.profiles(id) on delete cascade not null,
  signal_type text not null,
  severity text not null check (severity in ('low', 'medium', 'high')) default 'medium',
  details jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.creator_integrity_signals enable row level security;

drop policy if exists "Only admins can read creator integrity signals" on public.creator_integrity_signals;
create policy "Only admins can read creator integrity signals"
  on public.creator_integrity_signals for select using (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 14. SUPABASE OBJECT STORAGE BUCKET (Compressed Images & Lightweight MP4 Videos <= 15 MB) & DIRECT MESSAGES
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-media',
  'post-media',
  true,
  15728640,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 15728640,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4'];

drop policy if exists "Public can read post-media images" on storage.objects;
create policy "Public can read post-media images"
  on storage.objects for select
  using (bucket_id = 'post-media');

drop policy if exists "Authenticated users can upload own post-media images" on storage.objects;
create policy "Authenticated users can upload own post-media images"
  on storage.objects for insert
  with check (
    bucket_id = 'post-media'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own post-media images" on storage.objects;
create policy "Users can delete own post-media images"
  on storage.objects for delete
  using (
    bucket_id = 'post-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Sponsored Ads media bucket (supports promotional images & videos up to 25 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sponsored-ads-media',
  'sponsored-ads-media',
  true,
  26214400,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
on conflict (id) do update set
  public = true,
  file_size_limit = 26214400,
  allowed_mime_types = array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ];

drop policy if exists "Public can read sponsored-ads-media" on storage.objects;
create policy "Public can read sponsored-ads-media"
  on storage.objects for select
  using (bucket_id = 'sponsored-ads-media');

drop policy if exists "Authenticated users can upload own sponsored-ads-media" on storage.objects;
create policy "Authenticated users can upload own sponsored-ads-media"
  on storage.objects for insert
  with check (
    bucket_id = 'sponsored-ads-media'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own sponsored-ads-media" on storage.objects;
create policy "Users can delete own sponsored-ads-media"
  on storage.objects for delete
  using (
    bucket_id = 'sponsored-ads-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create table if not exists public.direct_messages (
  id uuid default gen_random_uuid() primary key,
  sender_id uuid references public.profiles(id) on delete cascade not null,
  recipient_id uuid references public.profiles(id) on delete cascade not null,
  content text not null,
  media_url text,
  media_type text,
  is_encrypted boolean default false not null,
  is_read boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  check (sender_id <> recipient_id)
);

alter table public.direct_messages add column if not exists media_url text;
alter table public.direct_messages add column if not exists media_type text;
alter table public.direct_messages add column if not exists is_encrypted boolean default false not null;
alter table public.direct_messages drop constraint if exists direct_messages_content_check;
alter table public.direct_messages
  add constraint direct_messages_content_check
  check (
    (char_length(trim(content)) between 1 and 4000)
    or (media_url is not null and char_length(trim(media_url)) > 0)
  );
alter table public.direct_messages drop constraint if exists direct_messages_media_type_check;
alter table public.direct_messages
  add constraint direct_messages_media_type_check
  check (media_type is null or media_type in ('image', 'video'));

create index if not exists idx_direct_messages_pair
  on public.direct_messages(sender_id, recipient_id, created_at desc);

alter table public.direct_messages enable row level security;

drop policy if exists "Participants can view their direct messages" on public.direct_messages;
create policy "Participants can view their direct messages"
  on public.direct_messages for select
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "Authenticated users can send direct messages" on public.direct_messages;
create policy "Authenticated users can send direct messages"
  on public.direct_messages for insert
  with check (auth.uid() = sender_id);

drop policy if exists "Recipients can mark messages read" on public.direct_messages;
create policy "Recipients can mark messages read"
  on public.direct_messages for update
  using (auth.uid() = recipient_id);

drop policy if exists "Participants can delete their direct messages" on public.direct_messages;
create policy "Participants can delete their direct messages"
  on public.direct_messages for delete
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

-- ------------------------------------------------------------------------------
-- AUTOMATIC VIDEO EXPIRY & SUPABASE CRON CLEANUP (1GB STORAGE MANAGEMENT)
-- ------------------------------------------------------------------------------
create table if not exists public.video_expiry_cleanup_runs (
  id uuid default gen_random_uuid() primary key,
  triggered_by text not null default 'cron',
  claimed_count int not null default 0,
  deleted_count int not null default 0,
  retained_external_count int not null default 0,
  failed_count int not null default 0,
  skipped_count int not null default 0,
  error_summary text,
  started_at timestamp with time zone default timezone('utc'::text, now()) not null,
  completed_at timestamp with time zone
);

alter table public.video_expiry_cleanup_runs enable row level security;

drop policy if exists "Super admins can view video cleanup runs" on public.video_expiry_cleanup_runs;
create policy "Super admins can view video cleanup runs"
  on public.video_expiry_cleanup_runs for select
  using (public.is_super_admin());

-- Optional server-only config table so Supabase pg_cron + pg_net can invoke
-- POST /api/cron/expire-videos without exposing secrets in SQL scripts.
create table if not exists public.video_cleanup_cron_config (
  id text primary key default 'default' check (id = 'default'),
  endpoint_url text,
  cron_secret text,
  enabled boolean not null default false,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.video_cleanup_cron_config enable row level security;
revoke all on public.video_cleanup_cron_config from anon, authenticated;

-- Idempotently marks all past-due videos as unavailable immediately.
-- Safeguard: NEVER touches active videos (expires_at > now() or expires_at is null).
create or replace function public.mark_expired_videos()
returns int as $$
declare
  v_marked_count int := 0;
begin
  update public.posts
  set
    expired_at = coalesce(expired_at, now()),
    deletion_status = case
      when deletion_status = 'deleted' then 'deleted'
      when storage_provider = 'external'
        and storage_path is null
        and not exists (
          select 1
          from jsonb_array_elements(coalesce(media_items, '[]'::jsonb)) as m
          where nullif(m->>'storagePath', '') is not null
             or nullif(m->>'thumbnailStoragePath', '') is not null
        )
        then 'retained_external'
      else 'pending_deletion'
    end,
    updated_at = now()
  where media_type = 'video'
    and expires_at is not null
    and expires_at <= now()
    and (expired_at is null or deletion_status = 'active');

  get diagnostics v_marked_count = row_count;
  return v_marked_count;
end;
$$ language plpgsql security definer;

-- Atomically claims a batch of expired videos for physical file deletion using
-- FOR UPDATE SKIP LOCKED so concurrent cron invocations never double-process a post.
create or replace function public.claim_expired_videos_for_cleanup(
  p_batch_size int default 25,
  p_max_attempts int default 5
)
returns table (
  id uuid,
  author_id uuid,
  storage_provider text,
  storage_path text,
  media_url text,
  media_items jsonb,
  expires_at timestamp with time zone,
  expired_at timestamp with time zone,
  deletion_attempts int
) as $$
begin
  -- Step 1: Mark any newly expired videos as unavailable right away
  perform public.mark_expired_videos();

  -- Step 2: Recover stale 'deleting' locks older than 15 minutes for safe retry
  update public.posts
  set
    deletion_status = 'failed',
    last_deletion_error = coalesce(last_deletion_error, 'Previous cleanup worker timed out before completion.'),
    updated_at = now()
  where media_type = 'video'
    and deletion_status = 'deleting'
    and updated_at < now() - interval '15 minutes';

  -- Step 3: Atomically lock and claim eligible expired rows
  return query
  with candidates as (
    select p.id
    from public.posts p
    where p.media_type = 'video'
      and p.expires_at is not null
      and p.expires_at <= now()
      and p.expired_at is not null
      and p.deletion_status in ('pending_deletion', 'failed')
      and p.deletion_attempts < greatest(1, p_max_attempts)
      and (
        p.deletion_status = 'pending_deletion'
        or p.updated_at <= now() - interval '5 minutes'
      )
    order by p.expires_at asc
    limit greatest(1, least(p_batch_size, 100))
    for update skip locked
  )
  update public.posts p
  set
    deletion_status = 'deleting',
    deletion_attempts = p.deletion_attempts + 1,
    updated_at = now()
  from candidates c
  where p.id = c.id
  returning
    p.id,
    p.author_id,
    p.storage_provider,
    p.storage_path,
    p.media_url,
    p.media_items,
    p.expires_at,
    p.expired_at,
    p.deletion_attempts;
end;
$$ language plpgsql security definer;

revoke all on function public.mark_expired_videos() from public, anon, authenticated;
revoke all on function public.claim_expired_videos_for_cleanup(int, int) from public, anon, authenticated;

-- Dispatches HTTP cleanup via pg_net if video_cleanup_cron_config is enabled
create or replace function public.trigger_expired_video_cleanup_http()
returns void as $$
declare
  v_cfg record;
begin
  perform public.mark_expired_videos();

  select endpoint_url, cron_secret, enabled
  into v_cfg
  from public.video_cleanup_cron_config
  where id = 'default'
  limit 1;

  if v_cfg.enabled is true
     and nullif(v_cfg.endpoint_url, '') is not null
     and nullif(v_cfg.cron_secret, '') is not null
     and exists (select 1 from pg_extension where extname = 'pg_net')
  then
    perform net.http_post(
      url := v_cfg.endpoint_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || v_cfg.cron_secret
      ),
      body := jsonb_build_object('source', 'supabase_pg_cron')
    );
  end if;
end;
$$ language plpgsql security definer;

revoke all on function public.trigger_expired_video_cleanup_http() from public, anon, authenticated;

-- Enable pg_cron & pg_net safely (never fails in Supabase SQL Editor) and schedule idempotent Cron jobs
do $$
begin
  begin
    create extension if not exists pg_cron with schema extensions;
  exception when others then
    null;
  end;
  begin
    create extension if not exists pg_net with schema extensions;
  exception when others then
    null;
  end;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname in (
      'jomvera-mark-expired-videos',
      'jomvera-cleanup-expired-video-files'
    );

    perform cron.schedule(
      'jomvera-mark-expired-videos',
      '*/5 * * * *',
      'select public.mark_expired_videos();'
    );

    perform cron.schedule(
      'jomvera-cleanup-expired-video-files',
      '*/15 * * * *',
      'select public.trigger_expired_video_cleanup_http();'
    );
  end if;
end $$;

-- Enable Supabase Realtime publication for live notifications, inbox messages, posts, opportunities & events
do $$
declare
  tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array array[
      'notifications',
      'direct_messages',
      'posts',
      'opportunities',
      'campus_events'
    ]
    loop
      if exists (
        select 1
        from information_schema.tables
        where table_schema = 'public'
          and table_name = tbl
      ) and not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = tbl
      ) then
        execute format('alter publication supabase_realtime add table public.%I', tbl);
      end if;
    end loop;
  end if;
end $$;

-- Cross-device Web Push Subscriptions (iPhone iOS PWA, iPadOS PWA, Android, Laptop/Desktop)
create table if not exists public.push_subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device_type text not null default 'desktop',
  topics text[] not null default array['posts', 'opportunities', 'events', 'activity', 'payments', 'trending', 'reengagement'],
  user_agent text,
  last_seen_at timestamp with time zone default timezone('utc'::text, now()) not null,
  last_reengaged_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.push_subscriptions add column if not exists last_seen_at timestamp with time zone default timezone('utc'::text, now()) not null;
alter table public.push_subscriptions add column if not exists last_reengaged_at timestamp with time zone;

create index if not exists idx_push_subscriptions_user on public.push_subscriptions(user_id);
create index if not exists idx_push_subscriptions_last_seen on public.push_subscriptions(last_seen_at);

alter table public.push_subscriptions enable row level security;

drop policy if exists "Users manage their own push subscriptions" on public.push_subscriptions;
create policy "Users manage their own push subscriptions"
  on public.push_subscriptions for all using (auth.uid() = user_id);

-- ============================================================================
-- CAMPUS AMBASSADOR APPLICATIONS
-- ============================================================================
create table if not exists public.ambassador_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  username text not null,
  email text not null,
  phone text not null,
  campus text not null,
  social_link text,
  motivation text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ambassador_applications_status_created
  on public.ambassador_applications (status, created_at desc);

alter table public.ambassador_applications enable row level security;

drop policy if exists "Anyone can submit ambassador application" on public.ambassador_applications;
create policy "Anyone can submit ambassador application"
  on public.ambassador_applications
  for insert
  with check (true);

-- ============================================================================
-- PRIVATE DATE OF BIRTH ON PROFILES (Visible only in Settings)
-- ============================================================================
alter table public.profiles
  add column if not exists date_of_birth date;

-- ============================================================================
-- JOMVERA SAVED STICKERS PACK (Synced across all user devices)
-- ============================================================================
create table if not exists public.user_stickers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  url text not null,
  label text,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_stickers_user_created
  on public.user_stickers (user_id, created_at desc);

alter table public.user_stickers enable row level security;

drop policy if exists "Users can view own stickers" on public.user_stickers;
create policy "Users can view own stickers"
  on public.user_stickers for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own stickers" on public.user_stickers;
create policy "Users can insert own stickers"
  on public.user_stickers for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own stickers" on public.user_stickers;
create policy "Users can delete own stickers"
  on public.user_stickers for delete
  using (auth.uid() = user_id);
