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

select 'RLS SMOKE TEST PASSED' as result;
rollback;
