-- Free beta: while beta is on, every workspace gets every feature and no
-- plan limits, without a subscription. Paid tiers are unaffected.
-- Switch off (when paid plans launch) with:
--   update public.platform_settings set value = 'false' where key = 'beta_all_features';
-- and set BETA_ALL_FEATURES_FREE = false in src/lib/plans.ts.

create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.platform_settings enable row level security;
-- No policies: only security-definer functions and the service role read it.

insert into public.platform_settings (key, value)
values ('beta_all_features', 'true'::jsonb)
on conflict (key) do nothing;

create or replace function public.beta_all_features() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from platform_settings where key = 'beta_all_features'), false);
$$;

-- Effective tier: during the free beta everyone is on the top tier;
-- otherwise paid tiers only count while the subscription is in good standing.
create or replace function public.org_tier(org uuid) returns public.plan_tier
language sql stable security definer set search_path = public as $$
  select case when public.beta_all_features() then 'teams'::plan_tier else coalesce(
    (select case when s.status in ('active', 'trialing', 'past_due') then s.tier else 'free'::plan_tier end
       from subscriptions s where s.organisation_id = org),
    'free'::plan_tier) end;
$$;
