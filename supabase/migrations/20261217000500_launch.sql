-- Stage 5: billing, admin, scheduled notifications and email.

-- Notifications can now also be emailed. A reminder is created when either
-- channel is on; show_in_app hides it from the in-app list when the user only
-- wants email. emailed_at records delivery so each email is sent once.
alter table public.notifications
  add column show_in_app boolean not null default true,
  add column emailed_at timestamptz,
  add column email_attempts smallint not null default 0;
create index notifications_email_queue_idx on public.notifications(created_at) where emailed_at is null;

-- Complimentary plans granted by a platform admin (no Stripe subscription).
alter table public.subscriptions
  add column complimentary boolean not null default false,
  add column admin_note text check (admin_note is null or char_length(admin_note) <= 500);

insert into public.integration_status (key, label, configured, stale_after) values
  ('email', 'Email delivery (SMTP)', false, interval '2 days'),
  ('scheduler', 'Scheduled notification job', false, interval '2 hours')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Notification rules, for one user. Same verified conditions as Stage 4.
-- Only trusted callers: the signed-in wrapper below and the scheduled job.
-- ---------------------------------------------------------------------
create or replace function public.refresh_notifications_for(uid uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare
  vis boolean;
  prefs jsonb;
  today date := (now() at time zone 'Europe/London')::date;
  added integer := 0;
  c integer;
begin
  if uid is null then
    return 0;
  end if;
  select coalesce(p.notification_prefs, '{}'::jsonb) into prefs from profiles p where p.id = uid;
  prefs := coalesce(prefs, '{}'::jsonb);

  -- Maintenance the user recorded with a due date: due within 7 days, or overdue.
  vis := coalesce((prefs -> 'maintenance_due' ->> 'inApp')::boolean, true);
  if vis or coalesce((prefs -> 'maintenance_due' ->> 'email')::boolean, false) then
    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key, show_in_app)
    select uid, m.organisation_id, 'maintenance_due',
           case when m.due_on < today then 'Maintenance overdue' else 'Maintenance due soon' end,
           m.title || case when m.due_on < today then ' was due on ' else ' is due on ' end || to_char(m.due_on, 'FMDD Mon YYYY')
             || coalesce(' (' || coalesce(d.nickname, d.manufacturer || ' ' || d.model) || ')', '') || '.',
           '/app/maintenance/' || m.id,
           'maint:' || m.id || ':' || m.due_on || ':' || case when m.due_on < today then 'overdue' else 'soon' end, vis
      from maintenance_records m
      join memberships ms on ms.organisation_id = m.organisation_id and ms.user_id = uid
      left join drones d on d.id = m.drone_id
     where not m.completed and m.due_on is not null and m.due_on <= today + 7
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics c = row_count; added := added + c;
  end if;

  -- Batteries: the pilot's own cycle threshold or check date.
  vis := coalesce((prefs -> 'battery_maintenance' ->> 'inApp')::boolean, true);
  if vis or coalesce((prefs -> 'battery_maintenance' ->> 'email')::boolean, false) then
    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key, show_in_app)
    select uid, b.organisation_id, 'battery_maintenance', 'Battery reached your cycle threshold',
           b.label || ' is recorded at ' || b.charge_cycles || ' charge cycles. You set a reminder at ' || b.cycle_alert_at || '.',
           '/app/batteries/' || b.id,
           'batt-cycles:' || b.id || ':' || b.cycle_alert_at, vis
      from batteries b
      join memberships ms on ms.organisation_id = b.organisation_id and ms.user_id = uid
     where b.condition <> 'retired' and b.cycle_alert_at is not null and b.charge_cycles >= b.cycle_alert_at
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics c = row_count; added := added + c;

    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key, show_in_app)
    select uid, b.organisation_id, 'battery_maintenance',
           case when b.next_check_on < today then 'Battery check overdue' else 'Battery check due' end,
           b.label || case when b.next_check_on < today then ' was due a check on ' else ' is due a check on ' end || to_char(b.next_check_on, 'FMDD Mon YYYY') || '.',
           '/app/batteries/' || b.id,
           'batt-check:' || b.id || ':' || b.next_check_on || ':' || case when b.next_check_on < today then 'overdue' else 'soon' end, vis
      from batteries b
      join memberships ms on ms.organisation_id = b.organisation_id and ms.user_id = uid
     where b.condition <> 'retired' and b.next_check_on is not null and b.next_check_on <= today + 7
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics c = row_count; added := added + c;
  end if;

  -- Planned missions starting in the next 24 hours.
  vis := coalesce((prefs -> 'mission_upcoming' ->> 'inApp')::boolean, true);
  if vis or coalesce((prefs -> 'mission_upcoming' ->> 'email')::boolean, false) then
    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key, show_in_app)
    select uid, mi.organisation_id, 'mission_upcoming', 'Mission in the next 24 hours',
           mi.name || ' starts ' || to_char(mi.scheduled_start at time zone 'Europe/London', 'FMDy FMDD Mon "at" HH24:MI') || ' (UK time).',
           '/app/missions/' || mi.id,
           'mission:' || mi.id || ':' || extract(epoch from mi.scheduled_start)::bigint, vis
      from missions mi
      join memberships ms on ms.organisation_id = mi.organisation_id and ms.user_id = uid
     where mi.status = 'planned' and mi.scheduled_start > now() and mi.scheduled_start <= now() + interval '24 hours'
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics c = row_count; added := added + c;
  end if;

  -- Scheduled Business Hub jobs starting in the next 48 hours.
  vis := coalesce((prefs -> 'job_reminder' ->> 'inApp')::boolean, true);
  if vis or coalesce((prefs -> 'job_reminder' ->> 'email')::boolean, false) then
    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key, show_in_app)
    select uid, j.organisation_id, 'job_reminder', 'Job coming up',
           j.title || coalesce(' for ' || cu.name, '') || ' is scheduled for ' || to_char(j.scheduled_start at time zone 'Europe/London', 'FMDy FMDD Mon "at" HH24:MI') || ' (UK time).',
           '/app/jobs/' || j.id,
           'job:' || j.id || ':' || extract(epoch from j.scheduled_start)::bigint, vis
      from jobs j
      join memberships ms on ms.organisation_id = j.organisation_id and ms.user_id = uid
      left join customers cu on cu.id = j.customer_id
     where j.status = 'scheduled' and j.scheduled_start > now() and j.scheduled_start <= now() + interval '48 hours'
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics c = row_count; added := added + c;
  end if;

  return added;
end;
$$;

revoke all on function public.refresh_notifications_for(uuid) from public, anon, authenticated;
grant execute on function public.refresh_notifications_for(uuid) to service_role;

create or replace function public.refresh_notifications() returns integer
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    return 0;
  end if;
  return public.refresh_notifications_for(auth.uid());
end;
$$;
revoke all on function public.refresh_notifications() from public, anon;
grant execute on function public.refresh_notifications() to authenticated;

-- Scheduled job: every user with a workspace. Service role only.
create or replace function public.refresh_all_notifications() returns integer
language plpgsql security definer set search_path = public as $$
declare
  total integer := 0;
  u record;
begin
  for u in select distinct user_id from memberships loop
    total := total + public.refresh_notifications_for(u.user_id);
  end loop;
  return total;
end;
$$;
revoke all on function public.refresh_all_notifications() from public, anon, authenticated;
grant execute on function public.refresh_all_notifications() to service_role;

-- Platform overview figures for the admin panel. Service role only.
create or replace function public.admin_overview() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'users', (select count(*) from auth.users),
    'users_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'active_7d', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'tiers', (select coalesce(jsonb_object_agg(t, n), '{}'::jsonb) from (
               select org_tier(o.id)::text t, count(*) n from organisations o group by 1) x),
    'paying', (select count(*) from subscriptions where stripe_subscription_id is not null and status in ('active','trialing','past_due')),
    'past_due', (select count(*) from subscriptions where status = 'past_due'),
    'complimentary', (select count(*) from subscriptions where complimentary),
    'usage', jsonb_build_object(
      'drones', (select count(*) from drones),
      'flight_logs', (select count(*) from flight_logs),
      'flight_logs_30d', (select count(*) from flight_logs where created_at > now() - interval '30 days'),
      'flight_checks_30d', (select count(*) from flight_checks where created_at > now() - interval '30 days'),
      'missions', (select count(*) from missions),
      'jobs', (select count(*) from jobs),
      'documents', (select count(*) from documents)),
    'email_queue', (select count(*) from notifications where emailed_at is null and email_attempts < 5 and created_at > now() - interval '2 days')
  );
$$;
revoke all on function public.admin_overview() from public, anon, authenticated;
grant execute on function public.admin_overview() to service_role;

-- Admin user list with sign-in details (auth schema is not exposed). Service role only.
create or replace function public.admin_users(search text default null, max_rows int default 100)
returns table (id uuid, email text, full_name text, created_at timestamptz, last_sign_in_at timestamptz,
               organisation_id uuid, tier plan_tier, status subscription_status, complimentary boolean,
               stripe_customer_id text, is_admin boolean, drones bigint, flight_logs bigint)
language sql stable security definer set search_path = public as $$
  select u.id, u.email::text, p.full_name, u.created_at, u.last_sign_in_at,
         o.id, coalesce(s.tier, 'free'), coalesce(s.status, 'active'), coalesce(s.complimentary, false),
         s.stripe_customer_id, exists (select 1 from platform_admins a where a.user_id = u.id),
         (select count(*) from drones d where d.organisation_id = o.id),
         (select count(*) from flight_logs f where f.organisation_id = o.id)
    from auth.users u
    left join profiles p on p.id = u.id
    left join organisations o on o.id = p.default_organisation_id
    left join subscriptions s on s.organisation_id = o.id
   where search is null or u.email ilike '%' || search || '%' or p.full_name ilike '%' || search || '%'
   order by u.created_at desc
   limit least(greatest(max_rows, 1), 500);
$$;
revoke all on function public.admin_users(text, int) from public, anon, authenticated;
grant execute on function public.admin_users(text, int) to service_role;
