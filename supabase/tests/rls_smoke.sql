-- RLS smoke test. Run against a database with the migrations applied
-- (see docs/DATABASE.md). Raises an exception on the first failed assertion.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'alice@example.test', '{"full_name":"Alice Pilot"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'bob@example.test', '{"full_name":"Bob Operator","pilot_type":"professional"}');

do $$
declare a_org uuid; b_org uuid; n int; ok boolean;
begin
  select default_organisation_id into a_org from profiles where id = '00000000-0000-0000-0000-0000000000a1';
  select default_organisation_id into b_org from profiles where id = '00000000-0000-0000-0000-0000000000b2';
  assert a_org is not null and b_org is not null and a_org <> b_org, 'bootstrap created personal orgs';
  assert (select tier from subscriptions where organisation_id = a_org) = 'free', 'free subscription created';
  perform set_config('test.a_org', a_org::text, true);
  perform set_config('test.b_org', b_org::text, true);
end $$;

-- Act as Alice
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);

do $$
declare a_org uuid := current_setting('test.a_org')::uuid; b_org uuid := current_setting('test.b_org')::uuid; n int; failed boolean;
begin
  insert into drones (organisation_id, manufacturer, model) values (a_org, 'DJI', 'Mini 4 Pro');
  -- Free plan: second drone must be refused
  failed := false;
  begin insert into drones (organisation_id, manufacturer, model) values (a_org, 'DJI', 'Air 3');
  exception when others then failed := sqlerrm like 'PLAN_LIMIT%'; end;
  assert failed, 'free plan limited to 1 drone';
  -- Cannot write into another org
  failed := false;
  begin insert into drones (organisation_id, manufacturer, model) values (b_org, 'X', 'Y');
  exception when insufficient_privilege then failed := true; end;
  assert failed, 'cannot insert into another organisation';
  -- Missions are a Pro feature
  failed := false;
  begin insert into missions (organisation_id, name) values (a_org, 'Test');
  exception when insufficient_privilege then failed := true; end;
  assert failed, 'missions gated on free plan';
  -- Flight log allowed on free
  insert into flight_logs (organisation_id, started_at, duration_min) values (a_org, now(), 12);
  -- Cannot upgrade own subscription
  update subscriptions set tier = 'teams' where organisation_id = a_org;
  get diagnostics n = row_count;
  assert n = 0, 'cannot self-upgrade subscription';
  -- Cannot grant self platform admin
  failed := false;
  begin insert into platform_admins (user_id) values ('00000000-0000-0000-0000-0000000000a1');
  exception when insufficient_privilege then failed := true; end;
  assert failed, 'cannot self-assign platform admin';
  -- Audit trail written
  select count(*) into n from audit_logs where organisation_id = a_org;
  assert n >= 2, 'audit entries visible to org owner';
end $$;

-- Act as Bob: sees none of Alice's data
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
do $$
declare n int;
begin
  select count(*) into n from drones; assert n = 0, 'bob sees no drones';
  select count(*) into n from flight_logs; assert n = 0, 'bob sees no logs';
  select count(*) into n from profiles; assert n = 1, 'bob sees only own profile';
  select count(*) into n from audit_logs where organisation_id = current_setting('test.a_org')::uuid; assert n = 0, 'bob sees no alice audit';
end $$;

-- Upgrade Alice (as service code would) and confirm missions unlock
reset role;
update subscriptions set tier = 'pro' where organisation_id = current_setting('test.a_org')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
insert into missions (organisation_id, name) values (current_setting('test.a_org')::uuid, 'Coastal survey');
insert into drones (organisation_id, manufacturer, model) values (current_setting('test.a_org')::uuid, 'DJI', 'Air 3');

-- past_due keeps access; canceled falls back to free limits for new writes
reset role;
update subscriptions set status = 'canceled' where organisation_id = current_setting('test.a_org')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
do $$
declare failed boolean := false; n int;
begin
  begin insert into missions (organisation_id, name) values (current_setting('test.a_org')::uuid, 'X');
  exception when insufficient_privilege then failed := true; end;
  assert failed, 'cancelled plan loses mission writes';
  select count(*) into n from missions; assert n = 1, 'but existing missions stay readable';
end $$;

-- Stage 4: batteries/maintenance on Pro; Business Hub and documents on Professional.
reset role;
update subscriptions set status = 'active', tier = 'pro' where organisation_id = current_setting('test.a_org')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
do $$
declare a_org uuid := current_setting('test.a_org')::uuid; failed boolean; n int; d uuid; bat uuid; m uuid;
begin
  select id into d from drones where organisation_id = a_org limit 1;
  insert into batteries (organisation_id, drone_id, label, charge_cycles, cycle_alert_at, next_check_on)
    values (a_org, d, 'Pack 1', 150, 150, (now() at time zone 'Europe/London')::date + 2) returning id into bat;
  insert into maintenance_records (organisation_id, drone_id, kind, title, due_on)
    values (a_org, d, 'inspection', 'Prop check', (now() at time zone 'Europe/London')::date - 1) returning id into m;
  failed := false;
  begin insert into customers (organisation_id, name) values (a_org, 'Client');
  exception when insufficient_privilege then failed := true; end;
  assert failed, 'customers gated on pro plan';
  failed := false;
  begin insert into documents (organisation_id, kind, title) values (a_org, 'risk_assessment', 'RA');
  exception when insufficient_privilege then failed := true; end;
  assert failed, 'documents gated on pro plan';
  -- System templates are readable but not writable.
  select count(*) into n from document_templates where organisation_id is null; assert n = 6, 'six system templates readable';
  update document_templates set name = 'Hacked' where organisation_id is null;
  get diagnostics n = row_count; assert n = 0, 'system templates are read-only';
  -- Notifications come only from recorded conditions, once each.
  select refresh_notifications() into n; assert n = 3, format('three reminders created (got %s)', n);
  select refresh_notifications() into n; assert n = 0, 'reminders are deduplicated';
  select count(*) into n from notifications where kind = 'maintenance_due' and title = 'Maintenance overdue'; assert n = 1, 'overdue maintenance reminder';
  select count(*) into n from notifications where kind = 'battery_maintenance'; assert n = 2, 'battery threshold and check reminders';
  -- Users can't insert notifications directly.
  failed := false;
  begin insert into notifications (user_id, kind, title) values ('00000000-0000-0000-0000-0000000000a1', 'system', 'Fake');
  exception when insufficient_privilege then failed := true; end;
  assert failed, 'notifications cannot be forged';
  -- Respect the in-app preference.
  update profiles set notification_prefs = '{"maintenance_due":{"inApp":false}}' where id = '00000000-0000-0000-0000-0000000000a1';
  insert into maintenance_records (organisation_id, drone_id, kind, title, due_on) values (a_org, d, 'repair', 'Arm', (now() at time zone 'Europe/London')::date);
  select refresh_notifications() into n; assert n = 0, 'maintenance reminders respect preferences';
end $$;

reset role;
update subscriptions set tier = 'professional' where organisation_id = current_setting('test.a_org')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
do $$
declare a_org uuid := current_setting('test.a_org')::uuid; c uuid; j uuid; n int;
begin
  insert into customers (organisation_id, name) values (a_org, 'Client') returning id into c;
  insert into jobs (organisation_id, customer_id, title, status, scheduled_start) values (a_org, c, 'Survey', 'scheduled', now() + interval '3 hours') returning id into j;
  insert into document_templates (organisation_id, kind, name) values (a_org, 'risk_assessment', 'Our RA');
  insert into documents (organisation_id, kind, title, job_id) values (a_org, 'risk_assessment', 'RA', j);
  select refresh_notifications() into n; assert n = 1, 'job reminder created';
end $$;

-- Bob sees none of Alice's Stage 4 records or templates.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
do $$
declare n int;
begin
  select count(*) into n from batteries; assert n = 0, 'bob sees no batteries';
  select count(*) into n from customers; assert n = 0, 'bob sees no customers';
  select count(*) into n from documents; assert n = 0, 'bob sees no documents';
  select count(*) into n from document_templates; assert n = 6, 'bob sees only system templates';
  select count(*) into n from notifications; assert n = 0, 'bob sees no alice notifications';
end $$;

-- Stage 5: billing and admin data is server-only.
do $$
declare b_org uuid := current_setting('test.b_org')::uuid; failed boolean; n int;
begin
  -- Users cannot change their own plan.
  update subscriptions set tier = 'teams' where organisation_id = b_org;
  assert (select tier from subscriptions where organisation_id = b_org) <> 'teams', 'user cannot upgrade own plan';
  failed := false;
  begin insert into stripe_events (id, type) values ('evt_x', 'x'); exception when insufficient_privilege then failed := true; end;
  assert failed, 'stripe_events not writable';
  foreach n in array array[1,2,3,4] loop
    failed := false;
    begin
      case n
        when 1 then perform refresh_all_notifications();
        when 2 then perform admin_users(null, 10);
        when 3 then perform admin_overview();
        when 4 then perform refresh_notifications_for('00000000-0000-0000-0000-0000000000a1');
      end case;
    exception when insufficient_privilege then failed := true; end;
    assert failed, 'admin/job function ' || n || ' refused to users';
  end loop;
  failed := false;
  begin insert into platform_admins (user_id) values ('00000000-0000-0000-0000-0000000000b2'); exception when insufficient_privilege then failed := true; end;
  assert failed, 'cannot make self platform admin';
  select count(*) into n from audit_logs where organisation_id <> b_org; assert n = 0, 'bob reads no other audit logs';
end $$;

-- Scheduled job (service role) covers every user; email-only reminders are hidden in-app.
reset role;
do $$
declare a_org uuid := current_setting('test.a_org')::uuid; n int;
begin
  update profiles set notification_prefs = '{"maintenance_due":{"inApp":false,"email":true}}' where id = '00000000-0000-0000-0000-0000000000a1';
  insert into maintenance_records (organisation_id, kind, title, due_on) values (a_org, 'inspection', 'Email-only check', current_date + 2);
  select refresh_all_notifications() into n; assert n >= 1, 'scheduled job creates reminders';
  select count(*) into n from notifications where user_id = '00000000-0000-0000-0000-0000000000a1' and body like 'Email-only check%' and not show_in_app and emailed_at is null;
  assert n = 1, 'email-only reminder queued and hidden in-app';
  select refresh_all_notifications() into n; assert n = 0, 'scheduled job is idempotent';
  update profiles set notification_prefs = '{"maintenance_due":{"inApp":false,"email":false}}' where id = '00000000-0000-0000-0000-0000000000a1';
  insert into maintenance_records (organisation_id, kind, title, due_on) values (a_org, 'inspection', 'Muted check', current_date + 1);
  select refresh_all_notifications() into n; assert n = 0, 'no reminder when both channels are off';
end $$;

select 'RLS SMOKE TEST PASSED' as result;
rollback;
