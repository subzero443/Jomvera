-- ==============================================================================
-- JOMVERA AI PRICING — Plans, Active Subscriptions & Atomic Usage Quotas
-- Idempotent: safe to re-run without affecting existing profiles, subscriptions,
-- payments, businesses, partners, or opportunities.
-- ==============================================================================

create table if not exists public.ai_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null check (plan_id in ('AI_BASIC', 'AI_PREMIUM', 'AI_SPRINT_7D')),
  billing_cycle text not null check (billing_cycle in ('monthly', 'yearly', 'one_time')),
  amount integer not null check (amount > 0),
  currency text not null default 'NGN',
  status text not null default 'active' check (status in ('active', 'expired', 'cancelled')),
  payment_reference text unique not null,
  paystack_customer_code text,
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_subscriptions_user_active
  on public.ai_subscriptions (user_id, expires_at desc)
  where status = 'active';

alter table public.ai_subscriptions enable row level security;

drop policy if exists "Users read own AI subscriptions" on public.ai_subscriptions;
create policy "Users read own AI subscriptions"
  on public.ai_subscriptions for select
  using (auth.uid() = user_id or public.is_super_admin());

-- Usage counters for daily/monthly soft quotas
create table if not exists public.ai_usage_counters (
  user_id uuid not null references auth.users(id) on delete cascade,
  metric text not null check (metric in ('chat', 'sop_grade', 'draft_export')),
  period_key text not null,
  count integer not null default 0 check (count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, metric, period_key)
);

alter table public.ai_usage_counters enable row level security;

drop policy if exists "Users read own AI usage counters" on public.ai_usage_counters;
create policy "Users read own AI usage counters"
  on public.ai_usage_counters for select
  using (auth.uid() = user_id or public.is_super_admin());

-- Atomic check-and-increment RPC called exclusively from server routes
create or replace function public.consume_ai_quota(
  p_user_id uuid,
  p_metric text,
  p_period_key text,
  p_limit integer
)
returns table (
  allowed boolean,
  used integer,
  remaining integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current integer := 0;
  v_next integer := 0;
begin
  if p_user_id is null or p_limit <= 0 then
    return query select false, 0, 0;
    return;
  end if;

  insert into public.ai_usage_counters (user_id, metric, period_key, count, updated_at)
  values (p_user_id, p_metric, p_period_key, 0, now())
  on conflict (user_id, metric, period_key) do nothing;

  select c.count into v_current
  from public.ai_usage_counters c
  where c.user_id = p_user_id
    and c.metric = p_metric
    and c.period_key = p_period_key
  for update;

  if coalesce(v_current, 0) >= p_limit then
    return query select false, coalesce(v_current, 0), 0;
    return;
  end if;

  v_next := coalesce(v_current, 0) + 1;

  update public.ai_usage_counters
  set count = v_next,
      updated_at = now()
  where user_id = p_user_id
    and metric = p_metric
    and period_key = p_period_key;

  return query select true, v_next, greatest(0, p_limit - v_next);
end;
$$;

revoke all on function public.consume_ai_quota(uuid, text, text, integer) from public;
grant execute on function public.consume_ai_quota(uuid, text, text, integer) to service_role;
