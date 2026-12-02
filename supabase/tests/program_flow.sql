\set ON_ERROR_STOP on
-- Programmablauf (02.12.2026): einmal je Organisation, Pflicht/optional, Reihenfolge als Empfehlung, freiwillige Fristen mit
-- Erinnerungen. Zustimmung bleibt die Grenze: herausnehmen wirkt sofort, hinzunehmen erst nach Zustimmung aller Mitglieder.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'program-flow: %', label; end if; end $$;

-- 1 = Inhaberin der Organisation, 2 und 3 = Team im Programm, 4 = Founder ohne Bezug, 5 = Mitglied einer anderen Organisation.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9200000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'pf' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 5) n;
insert into public.profiles(user_id, display_name, roles) values
  ('e9200000-0000-4000-8000-000000000001', 'Orga', array['advisor']),
  ('e9200000-0000-4000-8000-000000000002', 'Zwei', array['founder']),
  ('e9200000-0000-4000-8000-000000000003', 'Drei', array['founder']),
  ('e9200000-0000-4000-8000-000000000004', 'Vier', array['founder']),
  ('e9200000-0000-4000-8000-000000000005', 'Fuenf', array['advisor'])
on conflict (user_id) do update set roles = excluded.roles;
insert into public.advisor_orgs(id, name) values ('e9200000-0000-4000-8000-0000000000a0', 'Ablauf'), ('e9200000-0000-4000-8000-0000000000a1', 'Andere');
insert into public.advisor_org_members(org_id, user_id, role, status) values
  ('e9200000-0000-4000-8000-0000000000a0','e9200000-0000-4000-8000-000000000001','owner','active'),
  ('e9200000-0000-4000-8000-0000000000a1','e9200000-0000-4000-8000-000000000005','owner','active');
insert into public.founder_teams(id, name, team_context) values ('e9200000-0000-4000-8000-0000000000b0', 'Team', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
  ('e9200000-0000-4000-8000-0000000000b0','e9200000-0000-4000-8000-000000000002'),
  ('e9200000-0000-4000-8000-0000000000b0','e9200000-0000-4000-8000-000000000003');
insert into public.team_programs(id, org_id, team_id, started_by_user_id, access_ends_at, includes_setup, views) values
  ('e9200000-0000-4000-8000-0000000000c0','e9200000-0000-4000-8000-0000000000a0','e9200000-0000-4000-8000-0000000000b0',
   'e9200000-0000-4000-8000-000000000002', now() + interval '200 days', true, array['setup','strengths','work']);
insert into public.team_program_consents(program_id, founder_user_id, views) values
  ('e9200000-0000-4000-8000-0000000000c0','e9200000-0000-4000-8000-000000000002', array['setup','strengths','work']),
  ('e9200000-0000-4000-8000-0000000000c0','e9200000-0000-4000-8000-000000000003', array['setup','strengths','work']);
select public.team_program_try_activate('e9200000-0000-4000-8000-0000000000c0');

create function pg_temp.p(n integer) returns uuid language sql as $$ select ('e9200000-0000-4000-8000-00000000000' || n)::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.p(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.try(n integer, stmt text) returns text language plpgsql as $$
begin perform pg_temp.act(n); execute 'set local role authenticated'; execute stmt; execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.val(n integer, q text) returns text language plpgsql as $$
declare r text; begin perform pg_temp.act(n); execute 'set local role authenticated'; execute q into r; execute 'reset role'; return r; end $$;
create function pg_temp.views() returns text language sql as $$ select array_to_string(views, ',') from public.team_programs where id = 'e9200000-0000-4000-8000-0000000000c0' $$;

select pg_temp.ok(public.team_program_is_active('e9200000-0000-4000-8000-0000000000c0'), 'setup: programme active');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_code('e9200000-0000-4000-8000-0000000000a0', 'PFLW7345', 'Batch', 10, 30, now() + interval '200 days', false, array['setup'])$q$) is null, 'setup: open code');

-- A) Nur die Organisation mit Teamrecht speichert; ungueltige Ablaeufe werden abgewiesen.
select pg_temp.ok(pg_temp.try(5, $q$select public.save_program_flow('e9200000-0000-4000-8000-0000000000a0', '[{"view":"work"}]')$q$) like '%advisor_org_owner_required%', 'A: other orgs cannot save');
select pg_temp.ok(pg_temp.try(2, $q$select public.save_program_flow('e9200000-0000-4000-8000-0000000000a0', '[{"view":"work"}]')$q$) like '%advisor_org_owner_required%', 'A: founders cannot save');
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9200000-0000-4000-8000-0000000000a0', '[{"view":"team_compare"}]')$q$) like '%needs_work%', 'A: team comparison needs the workstyle');
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9200000-0000-4000-8000-0000000000a0', '[{"view":"work"},{"view":"work"}]')$q$) like '%duplicate%', 'A: no duplicates');
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9200000-0000-4000-8000-0000000000a0', '[{"view":"values","required":false,"due_on":"2030-01-01"}]')$q$) like '%due_only_required%', 'A: deadlines only for required steps');
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9200000-0000-4000-8000-0000000000a0', '[{"view":"emotional"}]')$q$) like '%program_view_unknown%', 'A: unknown areas (e.g. emotional competences) are refused');

-- B) Speichern: Pflicht Arbeitsweise (Frist in 7 Tagen), Pflicht Staerken, optional Werte. Setup ist nicht mehr dabei.
select pg_temp.ok(pg_temp.try(1, format($q$select public.save_program_flow('e9200000-0000-4000-8000-0000000000a0', '[{"view":"strengths","required":true},{"view":"work","required":true,"due_on":"%s"},{"view":"values","required":false}]')$q$, public.berlin_today() + 7)) is null, 'B: owner saves the flow');
select pg_temp.ok(pg_temp.val(1, $q$select string_agg(view_key || ':' || required::text, ',' order by step_order) from public.get_program_flow('e9200000-0000-4000-8000-0000000000a0')$q$) = 'strengths:true,work:true,values:false', 'B: order and required kept');
select pg_temp.ok(pg_temp.val(5, $q$select count(*)::text from public.get_program_flow('e9200000-0000-4000-8000-0000000000a0')$q$) = '0', 'B: other orgs do not read it');
select pg_temp.ok((select array_to_string(views, ',') from public.team_program_codes where code = 'PFLW7345') = 'work,strengths,values', 'B: open codes now offer the flow');
select pg_temp.ok(pg_temp.views() = 'work,strengths', 'B: removed area (setup) leaves the running programme at once');
select pg_temp.ok(not (select includes_setup from public.team_programs where id = 'e9200000-0000-4000-8000-0000000000c0'), 'B: and the old setup switch follows');
select pg_temp.ok((select count(*) from public.in_app_notices where kind = 'program_views_requested' and subject_id = 'e9200000-0000-4000-8000-0000000000c0') = 2, 'B: both members are asked about the new area');

-- C) Founder sehen ihren Weg in Reihenfolge; Werte warten auf Zustimmung und sind fuer das Programm noch zu.
select pg_temp.ok(pg_temp.val(2, $q$select string_agg(s->>'view', ',') from jsonb_array_elements((public.get_my_program_flow()->0)->'steps') s$q$) = 'strengths,work', 'C: steps in the chosen order, only consented areas');
select pg_temp.ok(pg_temp.val(2, $q$select (public.get_my_program_flow()->0)->'pending'->0->>'view'$q$) = 'values', 'C: new area shown as pending');
select pg_temp.ok(pg_temp.val(4, $q$select jsonb_array_length(public.get_my_program_flow())::text$q$) = '0', 'C: outsiders see nothing');
select pg_temp.ok(pg_temp.try(2, $q$select public.consent_team_program_views('e9200000-0000-4000-8000-0000000000c0', array['setup'])$q$) like '%program_view_not_requested%', 'C: only requested areas can be consented');
select pg_temp.ok(pg_temp.try(4, $q$select public.consent_team_program_views('e9200000-0000-4000-8000-0000000000c0', array['values'])$q$) like '%not_your_team%', 'C: only members consent');
select pg_temp.ok(pg_temp.try(2, $q$select public.consent_team_program_views('e9200000-0000-4000-8000-0000000000c0', array['values'], 'test')$q$) is null, 'C: first member consents');
select pg_temp.ok(pg_temp.views() = 'work,strengths', 'C: one consent is not enough');
select pg_temp.ok(exists(select 1 from public.consent_events where user_id = pg_temp.p(2) and kind = 'program_code' and detail->>'scope' = 'views_extension'), 'C: consent is logged');
select pg_temp.ok(pg_temp.try(3, $q$select public.consent_team_program_views('e9200000-0000-4000-8000-0000000000c0', array['values'], 'test')$q$) is null, 'C: second member consents');
select pg_temp.ok(pg_temp.views() = 'work,strengths,values', 'C: with everyone, the area joins the programme');

-- D) Fristen-Erinnerung: 7 Tage vorher an alle mit offenem Pflichtschritt, je Stufe einmal.
select pg_temp.ok((select count(*) from public.prepare_program_step_reminders(100)) >= 0, 'D: reminder run');
select pg_temp.ok((select count(*) from public.program_step_reminders where program_id = 'e9200000-0000-4000-8000-0000000000c0' and view_key = 'work' and stage = 'week') = 2, 'D: both get the week reminder for the open workstyle');
select pg_temp.ok((select count(*) from public.in_app_notices where kind = 'program_step_due' and recipient_user_id in (pg_temp.p(2), pg_temp.p(3))) = 2, 'D: as an in-app notice');
select public.prepare_program_step_reminders(100);
select pg_temp.ok((select count(*) from public.program_step_reminders where program_id = 'e9200000-0000-4000-8000-0000000000c0') = 2, 'D: a second run sends nothing again');
select pg_temp.ok(pg_temp.try(2, $q$select public.prepare_program_step_reminders(10)$q$) like '%permission denied%', 'D: founders cannot trigger the run');

-- E) Stand fuer die Organisation: nur Zahlen offen/Mitglieder, keine Inhalte. Erinnern einmal je Woche.
select pg_temp.ok(pg_temp.val(1, $q$select (public.get_program_flow_status('e9200000-0000-4000-8000-0000000000c0')->'steps'->0)->>'open'$q$) = '2', 'E: org sees how many have a step open');
select pg_temp.ok(pg_temp.try(5, $q$select public.get_program_flow_status('e9200000-0000-4000-8000-0000000000c0')$q$) like '%not_staff%', 'E: other orgs see nothing');
select pg_temp.ok(pg_temp.val(1, $q$select count(*)::text from public.nudge_program_team('e9200000-0000-4000-8000-0000000000c0')$q$) is not null, 'E: owner nudges the team');
select pg_temp.ok((select count(*) from public.in_app_notices where kind = 'program_step_nudge' and recipient_user_id in (pg_temp.p(2), pg_temp.p(3))) = 2, 'E: everyone with an open required step is nudged');
select pg_temp.ok(pg_temp.try(1, $q$select public.nudge_program_team('e9200000-0000-4000-8000-0000000000c0')$q$) like '%program_nudge_too_soon%', 'E: at most once a week');
select pg_temp.ok(pg_temp.try(2, $q$select public.nudge_program_team('e9200000-0000-4000-8000-0000000000c0')$q$) like '%not_staff%', 'E: founders cannot nudge');

-- F) Neuer Bereich wartet nur noch auf eine Person, die geht: dann wird er wirksam.
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9200000-0000-4000-8000-0000000000a0', '[{"view":"work"},{"view":"strengths"},{"view":"values","required":false},{"view":"direction","required":false}]')$q$) is null, 'F: owner adds direction');
select pg_temp.ok(pg_temp.try(2, $q$select public.consent_team_program_views('e9200000-0000-4000-8000-0000000000c0', array['direction'])$q$) is null, 'F: one member consents');
insert into public.founder_team_members(team_id, user_id) values ('e9200000-0000-4000-8000-0000000000b0', pg_temp.p(4));
delete from public.founder_team_members where team_id = 'e9200000-0000-4000-8000-0000000000b0' and user_id = pg_temp.p(3);
select pg_temp.ok(pg_temp.views() not like '%direction%', 'F: a new member must consent too');
select pg_temp.ok(pg_temp.try(4, $q$select public.consent_team_program_views('e9200000-0000-4000-8000-0000000000c0', array['direction'])$q$) is null, 'F: new member consents');
select pg_temp.ok(pg_temp.views() like '%direction%', 'F: then the area joins');

-- G) Interne Helfer sind nicht direkt aufrufbar.
select pg_temp.ok(pg_temp.try(2, $q$select public.program_step_done('e9200000-0000-4000-8000-0000000000c0', 'e9200000-0000-4000-8000-000000000003', 'work')$q$) like '%permission denied%', 'G: step check is internal');
select pg_temp.ok(pg_temp.try(2, $q$select public.program_set_views('e9200000-0000-4000-8000-0000000000c0', array['work','setup'])$q$) like '%permission denied%', 'G: view setter is internal');

select extensions.pass('programme flow: org-wide, required/optional, order, deadlines with reminders, consent stays the boundary');
select * from extensions.finish();
rollback;
