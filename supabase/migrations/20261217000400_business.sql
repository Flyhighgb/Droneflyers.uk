-- Stage 4: batteries, maintenance reminders, Business Hub documents.

-- ---------------------------------------------------------------------
-- Batteries: user-entered reminder thresholds. FlightDesk does not read
-- battery telemetry; every value here is entered by the pilot.
-- ---------------------------------------------------------------------
alter table public.batteries
  add column cycle_alert_at integer check (cycle_alert_at is null or cycle_alert_at > 0),
  add column next_check_on date;

-- Maintenance: optional repeat interval so a completed task schedules the next one.
alter table public.maintenance_records
  add column repeat_days integer check (repeat_days is null or repeat_days between 1 and 3650);

create index batteries_drone_idx on public.batteries(drone_id);
create index documents_job_idx on public.documents(job_id);
create index documents_mission_idx on public.documents(mission_id);
create index documents_drone_idx on public.documents(drone_id);
create index jobs_customer_idx on public.jobs(customer_id);
create index missions_job_idx on public.missions(job_id);

-- Deliverables and uploaded documents: a wider set of file types, up to 50 MB.
update storage.buckets
   set file_size_limit = 52428800,
       allowed_mime_types = array[
         'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/tiff', 'text/csv', 'text/plain',
         'application/zip', 'video/mp4', 'application/vnd.google-earth.kml+xml',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
 where id = 'documents';

-- ---------------------------------------------------------------------
-- Notifications from verified data conditions only.
-- Called by the app for the signed-in user. Each condition has a dedupe key,
-- so a reminder is created once per condition (e.g. once when a task becomes
-- due soon and once when it becomes overdue). Respects in-app preferences.
-- ---------------------------------------------------------------------
create or replace function public.refresh_notifications() returns integer
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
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
  if coalesce((prefs -> 'maintenance_due' ->> 'inApp')::boolean, true) then
    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key)
    select uid, m.organisation_id, 'maintenance_due',
           case when m.due_on < today then 'Maintenance overdue' else 'Maintenance due soon' end,
           m.title || case when m.due_on < today then ' was due on ' else ' is due on ' end || to_char(m.due_on, 'FMDD Mon YYYY')
             || coalesce(' (' || coalesce(d.nickname, d.manufacturer || ' ' || d.model) || ')', '') || '.',
           '/app/maintenance/' || m.id,
           'maint:' || m.id || ':' || m.due_on || ':' || case when m.due_on < today then 'overdue' else 'soon' end
      from maintenance_records m
      join memberships ms on ms.organisation_id = m.organisation_id and ms.user_id = uid
      left join drones d on d.id = m.drone_id
     where not m.completed and m.due_on is not null and m.due_on <= today + 7
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics c = row_count; added := added + c;
  end if;

  -- Batteries: the pilot's own cycle threshold or check date.
  if coalesce((prefs -> 'battery_maintenance' ->> 'inApp')::boolean, true) then
    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key)
    select uid, b.organisation_id, 'battery_maintenance', 'Battery reached your cycle threshold',
           b.label || ' is recorded at ' || b.charge_cycles || ' charge cycles. You set a reminder at ' || b.cycle_alert_at || '.',
           '/app/batteries/' || b.id,
           'batt-cycles:' || b.id || ':' || b.cycle_alert_at
      from batteries b
      join memberships ms on ms.organisation_id = b.organisation_id and ms.user_id = uid
     where b.condition <> 'retired' and b.cycle_alert_at is not null and b.charge_cycles >= b.cycle_alert_at
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics c = row_count; added := added + c;

    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key)
    select uid, b.organisation_id, 'battery_maintenance',
           case when b.next_check_on < today then 'Battery check overdue' else 'Battery check due' end,
           b.label || case when b.next_check_on < today then ' was due a check on ' else ' is due a check on ' end || to_char(b.next_check_on, 'FMDD Mon YYYY') || '.',
           '/app/batteries/' || b.id,
           'batt-check:' || b.id || ':' || b.next_check_on || ':' || case when b.next_check_on < today then 'overdue' else 'soon' end
      from batteries b
      join memberships ms on ms.organisation_id = b.organisation_id and ms.user_id = uid
     where b.condition <> 'retired' and b.next_check_on is not null and b.next_check_on <= today + 7
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics c = row_count; added := added + c;
  end if;

  -- Planned missions starting in the next 24 hours.
  if coalesce((prefs -> 'mission_upcoming' ->> 'inApp')::boolean, true) then
    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key)
    select uid, mi.organisation_id, 'mission_upcoming', 'Mission in the next 24 hours',
           mi.name || ' starts ' || to_char(mi.scheduled_start at time zone 'Europe/London', 'FMDy FMDD Mon "at" HH24:MI') || ' (UK time).',
           '/app/missions/' || mi.id,
           'mission:' || mi.id || ':' || extract(epoch from mi.scheduled_start)::bigint
      from missions mi
      join memberships ms on ms.organisation_id = mi.organisation_id and ms.user_id = uid
     where mi.status = 'planned' and mi.scheduled_start > now() and mi.scheduled_start <= now() + interval '24 hours'
    on conflict (user_id, dedupe_key) do nothing;
    get diagnostics c = row_count; added := added + c;
  end if;

  -- Scheduled Business Hub jobs starting in the next 48 hours.
  if coalesce((prefs -> 'job_reminder' ->> 'inApp')::boolean, true) then
    insert into notifications (user_id, organisation_id, kind, title, body, href, dedupe_key)
    select uid, j.organisation_id, 'job_reminder', 'Job coming up',
           j.title || coalesce(' for ' || cu.name, '') || ' is scheduled for ' || to_char(j.scheduled_start at time zone 'Europe/London', 'FMDy FMDD Mon "at" HH24:MI') || ' (UK time).',
           '/app/jobs/' || j.id,
           'job:' || j.id || ':' || extract(epoch from j.scheduled_start)::bigint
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

revoke all on function public.refresh_notifications() from public, anon;
grant execute on function public.refresh_notifications() to authenticated;

-- ---------------------------------------------------------------------
-- System document templates (organisation_id null). Read-only starting
-- points: organisations copy one to customise it. They are generic and do
-- not replace an operator's own approved procedures.
-- Field types: text, textarea, date, number, yesno, check, select, risks.
-- ---------------------------------------------------------------------
insert into public.document_templates (id, organisation_id, kind, name, schema) values
('00000000-0000-4000-8000-00000000d001', null, 'site_assessment', 'Site assessment', $json$[
  {"id":"site","title":"Site details","fields":[
    {"id":"site_name","label":"Site name or address","type":"text"},
    {"id":"site_ref","label":"Grid reference, coordinates or what3words","type":"text"},
    {"id":"survey_date","label":"Date assessed","type":"date"},
    {"id":"assessed_by","label":"Assessed by","type":"text"},
    {"id":"landowner_permission","label":"Landowner permission to take off and land","type":"yesno"},
    {"id":"landowner_contact","label":"Landowner or site contact","type":"text"}]},
  {"id":"surroundings","title":"Surroundings","fields":[
    {"id":"tola","label":"Take-off and landing area","type":"textarea","help":"Surface, size, and how it will be kept clear."},
    {"id":"uninvolved_people","label":"Uninvolved people likely to be present","type":"yesno"},
    {"id":"people_notes","label":"People and crowds","type":"textarea"},
    {"id":"structures","label":"Buildings and structures nearby","type":"textarea"},
    {"id":"transport","label":"Roads, railways and public rights of way","type":"textarea"},
    {"id":"obstacles","label":"Obstacles (wires, trees, masts, cranes)","type":"textarea"}]},
  {"id":"airspace","title":"Airspace and permissions","fields":[
    {"id":"airspace_sources","label":"Airspace and NOTAM sources checked, and when","type":"textarea","help":"Record the official sources you checked. A map showing no restriction does not mean you are authorised to fly."},
    {"id":"permissions","label":"Permissions or authorisations needed","type":"textarea"}]},
  {"id":"access","title":"Access and emergencies","fields":[
    {"id":"access_route","label":"Access route and parking","type":"textarea"},
    {"id":"emergency","label":"Nearest emergency services and access point","type":"text"},
    {"id":"signal","label":"Mobile signal on site","type":"select","options":["Good","Limited","None","Not checked"]}]},
  {"id":"conclusion","title":"Conclusion","fields":[
    {"id":"suitability","label":"Site suitability","type":"select","options":["Suitable","Suitable with mitigations","Not suitable"]},
    {"id":"conclusion_notes","label":"Notes and mitigations","type":"textarea"}]}
]$json$::jsonb),
('00000000-0000-4000-8000-00000000d002', null, 'risk_assessment', 'Risk assessment', $json$[
  {"id":"operation","title":"Operation","fields":[
    {"id":"description","label":"Description of the operation","type":"textarea"},
    {"id":"category","label":"Operating category","type":"select","options":["Open A1","Open A2","Open A3","Specific (operational authorisation)","Other"]},
    {"id":"operation_date","label":"Date of operation","type":"date"},
    {"id":"remote_pilot","label":"Remote pilot","type":"text"},
    {"id":"crew","label":"Observers and crew","type":"text"}]},
  {"id":"register","title":"Risk register","fields":[
    {"id":"risks","label":"Hazards","type":"risks","help":"Score likelihood and severity from 1 to 5 using the definitions in your own procedures. Scores are your judgement; FlightDesk only multiplies them."}]},
  {"id":"signoff","title":"Sign-off","fields":[
    {"id":"residual_acceptable","label":"Residual risk accepted by the remote pilot","type":"yesno"},
    {"id":"signed_by","label":"Assessed by","type":"text"},
    {"id":"signed_on","label":"Date","type":"date"},
    {"id":"signoff_notes","label":"Notes","type":"textarea"}]}
]$json$::jsonb),
('00000000-0000-4000-8000-00000000d003', null, 'preflight_checklist', 'Pre-flight checklist', $json$[
  {"id":"aircraft","title":"Aircraft","fields":[
    {"id":"frame","label":"Airframe and arms undamaged and locked","type":"check"},
    {"id":"props","label":"Propellers undamaged and secure","type":"check"},
    {"id":"batteries","label":"Batteries charged, undamaged and seated","type":"check"},
    {"id":"camera","label":"Camera, gimbal and payload secure","type":"check"},
    {"id":"firmware","label":"Firmware and app status checked","type":"check"},
    {"id":"compass","label":"Compass and GNSS status normal","type":"check"}]},
  {"id":"control","title":"Control and link","fields":[
    {"id":"controller","label":"Controller charged and linked","type":"check"},
    {"id":"rth","label":"Return-to-home height and failsafe set","type":"check"},
    {"id":"remote_id","label":"Remote ID on, where required","type":"check"}]},
  {"id":"site","title":"Site and conditions","fields":[
    {"id":"weather","label":"Weather reviewed against your own limits","type":"check"},
    {"id":"airspace","label":"Airspace and NOTAMs checked from official sources","type":"check"},
    {"id":"tola_clear","label":"Take-off and landing area clear","type":"check"},
    {"id":"briefing","label":"Crew and bystanders briefed","type":"check"}]},
  {"id":"paperwork","title":"Registration and paperwork","fields":[
    {"id":"operator_id","label":"Operator ID displayed on the aircraft","type":"check"},
    {"id":"competency","label":"Flyer ID or required competency held","type":"check"},
    {"id":"insurance","label":"Insurance in place, where required","type":"check"},
    {"id":"notes","label":"Notes","type":"textarea"}]}
]$json$::jsonb),
('00000000-0000-4000-8000-00000000d004', null, 'operational_notes', 'Operational notes', $json$[
  {"id":"summary","title":"Summary","fields":[
    {"id":"date","label":"Date","type":"date"},
    {"id":"location","label":"Location","type":"text"},
    {"id":"crew","label":"Crew","type":"text"},
    {"id":"flights","label":"Number of flights","type":"number"}]},
  {"id":"notes","title":"Notes","fields":[
    {"id":"notes","label":"Operational notes","type":"textarea"},
    {"id":"occurrences","label":"Incidents or occurrences","type":"textarea"},
    {"id":"actions","label":"Follow-up actions","type":"textarea"}]}
]$json$::jsonb),
('00000000-0000-4000-8000-00000000d005', null, 'postflight_report', 'Post-flight report', $json$[
  {"id":"flights","title":"Flights","fields":[
    {"id":"date","label":"Date","type":"date"},
    {"id":"aircraft","label":"Aircraft used","type":"text"},
    {"id":"flight_count","label":"Number of flights","type":"number"},
    {"id":"flight_minutes","label":"Total flight time (minutes)","type":"number"}]},
  {"id":"outcome","title":"Outcome","fields":[
    {"id":"objectives_met","label":"Objectives met","type":"select","options":["Yes","Partly","No"]},
    {"id":"data_captured","label":"Data or imagery captured","type":"textarea"},
    {"id":"occurrence","label":"Any incident or occurrence","type":"yesno","help":"Follow your own procedures and any legal reporting requirements."},
    {"id":"occurrence_details","label":"Incident details","type":"textarea"}]},
  {"id":"equipment","title":"Equipment","fields":[
    {"id":"equipment_issues","label":"Equipment issues","type":"textarea","help":"Record follow-up work in Maintenance so it gets a reminder."},
    {"id":"battery_notes","label":"Battery notes","type":"textarea"}]}
]$json$::jsonb),
('00000000-0000-4000-8000-00000000d006', null, 'client_report', 'Client report', $json$[
  {"id":"job","title":"Client and job","fields":[
    {"id":"client","label":"Client","type":"text"},
    {"id":"reference","label":"Job reference","type":"text"},
    {"id":"dates","label":"Date(s) of work","type":"text"},
    {"id":"location","label":"Location","type":"text"}]},
  {"id":"report","title":"Report","fields":[
    {"id":"summary","label":"Summary","type":"textarea"},
    {"id":"work","label":"Work carried out","type":"textarea"},
    {"id":"deliverables","label":"Deliverables provided","type":"textarea"},
    {"id":"findings","label":"Observations and findings","type":"textarea"},
    {"id":"limitations","label":"Limitations","type":"textarea","help":"For example weather, access, or areas that could not be captured."},
    {"id":"prepared_by","label":"Prepared by","type":"text"}]}
]$json$::jsonb)
on conflict (id) do nothing;

-- Uploading into the documents bucket is part of the Professional plan.
-- Aircraft photos stay available on every plan.
drop policy "storage: org writers upload" on storage.objects;
create policy "storage: org writers upload" on storage.objects for insert to authenticated
  with check (
    (bucket_id = 'aircraft-images' and public.can_write_org(((storage.foldername(name))[1])::uuid))
    or (bucket_id = 'documents' and public.can_write_org(((storage.foldername(name))[1])::uuid)
        and public.org_has_feature(((storage.foldername(name))[1])::uuid, 'documents')));
