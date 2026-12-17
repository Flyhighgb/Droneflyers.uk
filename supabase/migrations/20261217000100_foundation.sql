-- =====================================================================
-- DroneFlyers FlightDesk — foundation schema
-- Stage 1. Multi-tenant by organisation: every user gets a personal
-- organisation on sign-up; Teams plans add members to the same model.
-- All operational data is scoped by organisation_id and protected by RLS.
-- =====================================================================

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type public.plan_tier as enum ('free', 'pro', 'professional', 'teams');
create type public.billing_interval as enum ('month', 'year');
create type public.subscription_status as enum ('active', 'trialing', 'past_due', 'unpaid', 'canceled', 'incomplete', 'incomplete_expired', 'paused');
create type public.membership_role as enum ('owner', 'admin', 'pilot', 'viewer');
create type public.pilot_type as enum ('recreational', 'professional');
create type public.drone_status as enum ('active', 'maintenance', 'archived');
create type public.battery_condition as enum ('excellent', 'good', 'fair', 'poor', 'retired');
create type public.maintenance_kind as enum ('inspection', 'propeller_replacement', 'battery_replacement', 'repair', 'firmware_update', 'calibration', 'equipment_issue', 'other');
create type public.mission_status as enum ('draft', 'planned', 'completed', 'cancelled');
create type public.job_status as enum ('enquiry', 'quoted', 'scheduled', 'in_progress', 'completed', 'cancelled');
create type public.check_outcome as enum ('no_restriction_identified', 'caution', 'restriction_identified', 'unavailable');
create type public.data_mode as enum ('live', 'demo');
create type public.document_kind as enum ('site_assessment', 'risk_assessment', 'preflight_checklist', 'operational_notes', 'postflight_report', 'client_report', 'other');
create type public.notification_kind as enum ('mission_upcoming', 'weather_change', 'maintenance_due', 'battery_maintenance', 'data_warning', 'subscription', 'job_reminder', 'system');

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Identity & tenancy
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  avatar_url text,
  pilot_type public.pilot_type not null default 'recreational',
  country_code char(2) not null default 'GB',
  locale text not null default 'en-GB',
  timezone text not null default 'Europe/London',
  unit_system text not null default 'metric' check (unit_system in ('metric', 'imperial')),
  flyer_id text check (char_length(flyer_id) <= 40),
  operator_id text check (char_length(operator_id) <= 40),
  dashboard_prefs jsonb not null default '{}'::jsonb,
  notification_prefs jsonb not null default '{}'::jsonb,
  default_organisation_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  is_personal boolean not null default true,
  country_code char(2) not null default 'GB',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add constraint profiles_default_org_fk foreign key (default_organisation_id)
  references public.organisations(id) on delete set null;

create table public.memberships (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.membership_role not null default 'pilot',
  created_at timestamptz not null default now(),
  primary key (organisation_id, user_id)
);
create index memberships_user_idx on public.memberships(user_id);

-- Platform administrators are managed only with the service role.
create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Subscriptions are written only by trusted server code (Stripe webhooks).
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null unique references public.organisations(id) on delete cascade,
  tier public.plan_tier not null default 'free',
  status public.subscription_status not null default 'active',
  billing_interval public.billing_interval,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Idempotency ledger for Stripe webhooks (Stage 5).
create table public.stripe_events (
  id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Membership / entitlement functions (security definer, fixed search_path)
-- ---------------------------------------------------------------------
create or replace function public.is_org_member(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m where m.organisation_id = org and m.user_id = auth.uid());
$$;

create or replace function public.can_write_org(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships m
    where m.organisation_id = org and m.user_id = auth.uid() and m.role in ('owner', 'admin', 'pilot')
  );
$$;

create or replace function public.is_org_admin(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships m
    where m.organisation_id = org and m.user_id = auth.uid() and m.role in ('owner', 'admin')
  );
$$;

create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins a where a.user_id = auth.uid());
$$;

-- Effective tier: paid tiers only count while the subscription is in good standing.
create or replace function public.org_tier(org uuid) returns public.plan_tier
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select case when s.status in ('active', 'trialing', 'past_due') then s.tier else 'free'::plan_tier end
       from subscriptions s where s.organisation_id = org),
    'free'::plan_tier);
$$;

create or replace function public.tier_rank(t public.plan_tier) returns int
language sql immutable as $$
  select case t when 'free' then 0 when 'pro' then 1 when 'professional' then 2 when 'teams' then 3 end;
$$;

-- Feature → minimum tier. Mirrors src/lib/plans.ts; keep the two in sync.
create or replace function public.org_has_feature(org uuid, feature text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tier_rank(public.org_tier(org)) >= case feature
    when 'missions' then 1
    when 'batteries' then 1
    when 'maintenance' then 1
    when 'reports' then 1
    when 'weather_intelligence' then 1
    when 'customers' then 2
    when 'jobs' then 2
    when 'documents' then 2
    when 'multi_pilot' then 3
    else 0 end;
$$;

-- Numeric limits per tier (null = unlimited).
create or replace function public.org_limit(org uuid, resource text) returns int
language sql stable security definer set search_path = public as $$
  select case public.org_tier(org)
    when 'free' then case resource when 'drones' then 1 when 'saved_locations' then 3 else null end
    else null end;
$$;

-- ---------------------------------------------------------------------
-- Aircraft & equipment
-- ---------------------------------------------------------------------
create table public.drones (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  nickname text check (char_length(nickname) <= 80),
  manufacturer text not null check (char_length(manufacturer) between 1 and 80),
  model text not null check (char_length(model) between 1 and 80),
  serial_number text check (char_length(serial_number) <= 80),
  takeoff_mass_g integer check (takeoff_mass_g > 0 and takeoff_mass_g < 1000000),
  class_mark text check (class_mark in ('UK0', 'UK1', 'UK2', 'UK3', 'UK4', 'UK5', 'UK6', 'C0', 'C1', 'C2', 'C3', 'C4', 'legacy', 'privately_built', 'none')),
  has_camera boolean not null default true,
  remote_id boolean,
  purchase_date date,
  warranty_expires date,
  warranty_notes text,
  operator_id_displayed text,
  -- Manufacturer specifications as entered by the user or from a verified spec source.
  specs jsonb not null default '{}'::jsonb,
  specs_source text,
  image_path text,
  status public.drone_status not null default 'active',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index drones_org_idx on public.drones(organisation_id);

create table public.batteries (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  drone_id uuid references public.drones(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  label text not null check (char_length(label) between 1 and 60),
  serial_number text,
  capacity_mah integer check (capacity_mah > 0),
  purchase_date date,
  charge_cycles integer not null default 0 check (charge_cycles >= 0),
  condition public.battery_condition not null default 'good',
  retired_at date,
  replaced_by uuid references public.batteries(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index batteries_org_idx on public.batteries(organisation_id);

create table public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  drone_id uuid references public.drones(id) on delete cascade,
  battery_id uuid references public.batteries(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  kind public.maintenance_kind not null,
  title text not null check (char_length(title) between 1 and 140),
  performed_on date,
  due_on date,
  completed boolean not null default false,
  cost_pence integer check (cost_pence >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (performed_on is not null or due_on is not null)
);
create index maintenance_org_idx on public.maintenance_records(organisation_id);
create index maintenance_due_idx on public.maintenance_records(organisation_id, due_on) where completed = false;

-- ---------------------------------------------------------------------
-- Locations, missions, logbook, checks
-- ---------------------------------------------------------------------
create table public.flight_locations (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  postcode text,
  address text,
  country_code char(2) not null default 'GB',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index flight_locations_org_idx on public.flight_locations(organisation_id);

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 1 and 140),
  location_id uuid references public.flight_locations(id) on delete set null,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  location_label text,
  drone_id uuid references public.drones(id) on delete set null,
  pilot_id uuid references auth.users(id) on delete set null,
  scheduled_start timestamptz,
  expected_duration_min integer check (expected_duration_min > 0 and expected_duration_min < 1440),
  max_height_m integer check (max_height_m >= 0 and max_height_m <= 1000),
  objectives text,
  notes text,
  checklist jsonb not null default '[]'::jsonb,
  status public.mission_status not null default 'planned',
  job_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index missions_org_start_idx on public.missions(organisation_id, scheduled_start);

create table public.flight_logs (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  drone_id uuid references public.drones(id) on delete set null,
  mission_id uuid references public.missions(id) on delete set null,
  pilot_id uuid references auth.users(id) on delete set null,
  pilot_name text,
  started_at timestamptz not null,
  duration_min integer not null check (duration_min > 0 and duration_min < 1440),
  location_label text,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  purpose text check (char_length(purpose) <= 120),
  weather_summary text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index flight_logs_org_started_idx on public.flight_logs(organisation_id, started_at desc);
create index flight_logs_drone_idx on public.flight_logs(drone_id);

-- Every flight check is recorded with its inputs, sources and timestamps.
create table public.flight_checks (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  mission_id uuid references public.missions(id) on delete set null,
  drone_id uuid references public.drones(id) on delete set null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  location_label text,
  planned_start timestamptz not null,
  planned_height_m integer check (planned_height_m >= 0 and planned_height_m <= 1000),
  outcome public.check_outcome not null,
  data_mode public.data_mode not null,
  sources jsonb not null default '[]'::jsonb,       -- [{name, url, licence, retrieved_at, valid_to}]
  findings jsonb not null default '[]'::jsonb,      -- structured airspace / FRZ / NOTAM findings
  warnings jsonb not null default '[]'::jsonb,
  weather jsonb,
  retrieved_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index flight_checks_org_idx on public.flight_checks(organisation_id, created_at desc);

-- ---------------------------------------------------------------------
-- Reference data (written by ingestion jobs with the service role)
-- ---------------------------------------------------------------------
create table public.airspace_data (
  id uuid primary key default gen_random_uuid(),
  source text not null,                 -- e.g. 'uk-ais'
  source_ref text,                      -- identifier within the source
  country_code char(2) not null default 'GB',
  category text not null,               -- FRZ, CTR, DANGER, RESTRICTED, PROHIBITED, RA(T) ...
  name text not null,
  lower_limit_m numeric,
  upper_limit_m numeric,
  geometry jsonb not null,              -- GeoJSON geometry
  valid_from timestamptz,
  valid_to timestamptz,
  effective_cycle text,                 -- AIRAC cycle
  licence text,
  retrieved_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (source, source_ref, effective_cycle)
);
create index airspace_country_idx on public.airspace_data(country_code, category);

create table public.notams (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  notam_id text not null,
  country_code char(2) not null default 'GB',
  q_code text,
  latitude double precision,
  longitude double precision,
  radius_nm numeric,
  lower_limit_ft integer,
  upper_limit_ft integer,
  valid_from timestamptz,
  valid_to timestamptz,
  raw_text text not null,
  retrieved_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (source, notam_id)
);
create index notams_validity_idx on public.notams(country_code, valid_from, valid_to);

create table public.weather_snapshots (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  latitude double precision not null,
  longitude double precision not null,
  forecast_for timestamptz,
  payload jsonb not null,
  data_mode public.data_mode not null default 'live',
  retrieved_at timestamptz not null default now(),
  expires_at timestamptz
);
create index weather_snapshots_lookup_idx on public.weather_snapshots(provider, latitude, longitude, retrieved_at desc);

-- Health of external integrations, for the admin panel and data freshness labels.
create table public.integration_status (
  key text primary key,                 -- 'uk-ais-airspace', 'notam', 'weather', 'stripe' ...
  label text not null,
  configured boolean not null default false,
  last_success_at timestamptz,
  last_error_at timestamptz,
  last_error text,
  stale_after interval not null default interval '24 hours',
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Business hub
-- ---------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 1 and 160),
  company text,
  email citext,
  phone text,
  address_line1 text,
  address_line2 text,
  town text,
  postcode text,
  country_code char(2) not null default 'GB',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customers_org_idx on public.customers(organisation_id);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  status public.job_status not null default 'enquiry',
  location_label text,
  latitude double precision,
  longitude double precision,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  drone_ids uuid[] not null default '{}',
  requirements text,
  notes text,
  quote_pence integer check (quote_pence >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jobs_org_idx on public.jobs(organisation_id, scheduled_start);

alter table public.missions
  add constraint missions_job_fk foreign key (job_id) references public.jobs(id) on delete set null;

create table public.document_templates (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid references public.organisations(id) on delete cascade, -- null = system template
  kind public.document_kind not null,
  name text not null,
  schema jsonb not null default '[]'::jsonb,   -- ordered sections / fields
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  template_id uuid references public.document_templates(id) on delete set null,
  kind public.document_kind not null,
  title text not null check (char_length(title) between 1 and 160),
  job_id uuid references public.jobs(id) on delete set null,
  mission_id uuid references public.missions(id) on delete set null,
  drone_id uuid references public.drones(id) on delete set null,
  content jsonb not null default '{}'::jsonb,
  file_path text,
  status text not null default 'draft' check (status in ('draft', 'final', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index documents_org_idx on public.documents(organisation_id);

-- ---------------------------------------------------------------------
-- Notifications & audit
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organisation_id uuid references public.organisations(id) on delete cascade,
  kind public.notification_kind not null,
  title text not null,
  body text,
  href text check (href is null or href like '/%'),
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  organisation_id uuid,
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id uuid,
  changes jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_org_idx on public.audit_logs(organisation_id, created_at desc);

create or replace function public.write_audit_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec jsonb;
begin
  rec := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  insert into audit_logs (organisation_id, actor_id, action, table_name, record_id, changes)
  values (
    (rec ->> 'organisation_id')::uuid,
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    (rec ->> 'id')::uuid,
    case when tg_op = 'UPDATE' then jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new)) else null end
  );
  return null;
end $$;

-- ---------------------------------------------------------------------
-- Triggers: updated_at, audit, limits
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','organisations','subscriptions','drones','batteries','maintenance_records',
    'flight_locations','missions','flight_logs','customers','jobs','document_templates','documents']
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;

  foreach t in array array['drones','batteries','maintenance_records','flight_locations','missions','flight_logs',
    'flight_checks','customers','jobs','documents','memberships','subscriptions']
  loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.write_audit_log()', t, t);
  end loop;
end $$;

-- Server-side plan limits (cannot be bypassed from the browser).
create or replace function public.enforce_org_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  resource text := tg_argv[0];
  max_allowed int;
  current_count int;
begin
  max_allowed := org_limit(new.organisation_id, resource);
  if max_allowed is null then return new; end if;
  execute format('select count(*) from public.%I where organisation_id = $1 %s', tg_table_name,
    case when tg_table_name = 'drones' then 'and status <> ''archived''' else '' end)
    into current_count using new.organisation_id;
  if current_count >= max_allowed then
    raise exception 'PLAN_LIMIT: your plan allows % %', max_allowed, replace(resource, '_', ' ')
      using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger drones_limit before insert on public.drones
  for each row execute function public.enforce_org_limit('drones');
create trigger flight_locations_limit before insert on public.flight_locations
  for each row execute function public.enforce_org_limit('saved_locations');

-- ---------------------------------------------------------------------
-- New user bootstrap: profile, personal organisation, owner membership,
-- free subscription.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  org_id uuid;
  display text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  ptype public.pilot_type := case when new.raw_user_meta_data ->> 'pilot_type' = 'professional'
                                  then 'professional'::pilot_type else 'recreational'::pilot_type end;
begin
  insert into organisations (name, is_personal, created_by)
  values (coalesce(display, split_part(new.email, '@', 1)) || '''s workspace', true, new.id)
  returning id into org_id;

  insert into profiles (id, full_name, pilot_type, default_organisation_id)
  values (new.id, display, ptype, org_id);

  insert into memberships (organisation_id, user_id, role) values (org_id, new.id, 'owner');
  insert into subscriptions (organisation_id, tier, status) values (org_id, 'free', 'active');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.organisations enable row level security;
alter table public.memberships enable row level security;
alter table public.platform_admins enable row level security;
alter table public.subscriptions enable row level security;
alter table public.stripe_events enable row level security;
alter table public.drones enable row level security;
alter table public.batteries enable row level security;
alter table public.maintenance_records enable row level security;
alter table public.flight_locations enable row level security;
alter table public.missions enable row level security;
alter table public.flight_logs enable row level security;
alter table public.flight_checks enable row level security;
alter table public.airspace_data enable row level security;
alter table public.notams enable row level security;
alter table public.weather_snapshots enable row level security;
alter table public.integration_status enable row level security;
alter table public.customers enable row level security;
alter table public.jobs enable row level security;
alter table public.document_templates enable row level security;
alter table public.documents enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles: own row only.
create policy "profiles: read own" on public.profiles for select using (id = auth.uid() or public.is_platform_admin());
create policy "profiles: update own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Organisations & memberships.
create policy "orgs: members read" on public.organisations for select using (public.is_org_member(id) or public.is_platform_admin());
create policy "orgs: admins update" on public.organisations for update using (public.is_org_admin(id)) with check (public.is_org_admin(id));
create policy "memberships: members read" on public.memberships for select using (public.is_org_member(organisation_id) or public.is_platform_admin());
create policy "memberships: admins manage (teams only)" on public.memberships for insert
  with check (public.is_org_admin(organisation_id) and public.org_has_feature(organisation_id, 'multi_pilot') and role <> 'owner');
create policy "memberships: admins update" on public.memberships for update
  using (public.is_org_admin(organisation_id) and role <> 'owner') with check (public.is_org_admin(organisation_id) and role <> 'owner');
create policy "memberships: admins remove" on public.memberships for delete
  using (public.is_org_admin(organisation_id) and role <> 'owner');

-- Platform admins / stripe events: no client access (service role only).
create policy "platform_admins: self read" on public.platform_admins for select using (user_id = auth.uid());

-- Subscriptions: read-only to members; writes come from the Stripe webhook.
create policy "subscriptions: members read" on public.subscriptions for select using (public.is_org_member(organisation_id) or public.is_platform_admin());

-- Generic org-scoped tables. Feature-gated tables also require the plan feature
-- for writes; reads stay allowed so downgraded users never lose access to data.
do $$
declare
  t text;
  feature text;
  gated jsonb := '{"batteries":"batteries","maintenance_records":"maintenance","missions":"missions","customers":"customers","jobs":"jobs","documents":"documents"}';
begin
  foreach t in array array['drones','batteries','maintenance_records','flight_locations','missions','flight_logs','customers','jobs','documents']
  loop
    feature := gated ->> t;
    execute format('create policy "%s: members read" on public.%I for select using (public.is_org_member(organisation_id))', t, t);
    execute format('create policy "%s: writers insert" on public.%I for insert with check (public.can_write_org(organisation_id)%s)', t, t,
      case when feature is null then '' else format(' and public.org_has_feature(organisation_id, %L)', feature) end);
    execute format('create policy "%s: writers update" on public.%I for update using (public.can_write_org(organisation_id)) with check (public.can_write_org(organisation_id)%s)', t, t,
      case when feature is null then '' else format(' and public.org_has_feature(organisation_id, %L)', feature) end);
    execute format('create policy "%s: writers delete" on public.%I for delete using (public.can_write_org(organisation_id))', t, t);
  end loop;
end $$;

-- Flight checks are an immutable record: insert + read only.
create policy "flight_checks: members read" on public.flight_checks for select using (public.is_org_member(organisation_id));
create policy "flight_checks: writers insert" on public.flight_checks for insert with check (public.can_write_org(organisation_id));

-- Reference data: readable by signed-in users, written by ingestion jobs only.
create policy "airspace: authenticated read" on public.airspace_data for select to authenticated using (true);
create policy "notams: authenticated read" on public.notams for select to authenticated using (true);
create policy "weather: authenticated read" on public.weather_snapshots for select to authenticated using (true);
create policy "integration_status: authenticated read" on public.integration_status for select to authenticated using (true);

-- Templates: system templates readable by all signed-in users; org templates by members.
create policy "templates: read" on public.document_templates for select to authenticated
  using (organisation_id is null or public.is_org_member(organisation_id));
create policy "templates: org writers" on public.document_templates for all
  using (organisation_id is not null and public.can_write_org(organisation_id) and public.org_has_feature(organisation_id, 'documents'))
  with check (organisation_id is not null and public.can_write_org(organisation_id) and public.org_has_feature(organisation_id, 'documents'));

-- Notifications: each user sees and updates (marks read / deletes) their own.
create policy "notifications: read own" on public.notifications for select using (user_id = auth.uid());
create policy "notifications: update own" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: delete own" on public.notifications for delete using (user_id = auth.uid());

-- Audit logs: org admins and platform admins can read; nobody can modify.
create policy "audit: admins read" on public.audit_logs for select
  using ((organisation_id is not null and public.is_org_admin(organisation_id)) or public.is_platform_admin());

-- Only allow a user to change a narrow set of profile columns.
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, pilot_type, country_code, locale, timezone, unit_system, flyer_id, operator_id,
  dashboard_prefs, notification_prefs) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- Seed integration registry (all unconfigured until credentials exist)
-- ---------------------------------------------------------------------
insert into public.integration_status (key, label, configured) values
  ('uk-airspace', 'UK airspace & FRZ data (UK AIS)', false),
  ('uk-notam', 'UK NOTAM / drone restriction alerts', false),
  ('weather', 'Weather forecast provider', false),
  ('geocoding', 'Postcode & address search', false),
  ('maps', 'Map tiles', false),
  ('stripe', 'Stripe billing', false)
on conflict (key) do nothing;
