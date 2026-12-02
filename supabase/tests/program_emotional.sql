\set ON_ERROR_STOP on
-- Emotionale Kompetenzen im Programm (02.12.2026): optional im Ablauf, Programm liest nur mit Zustimmung, nur die sechs teilbaren
-- Bereiche, nie Block 8 (Belastung), nie Vertrauen (VER), nie Kontrollfragen. Dazu die Korrektur: nachtraegliche Zustimmung oeffnet.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'program-emotional: %', label; end if; end $$;

-- 1 = Inhaberin, 2 und 3 = Team, 4 = andere Organisation.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9300000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'pe' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 4) n;
insert into public.profiles(user_id, display_name, roles) values
  ('e9300000-0000-4000-8000-000000000001', 'Orga', array['advisor']), ('e9300000-0000-4000-8000-000000000002', 'Zwei', array['founder']),
  ('e9300000-0000-4000-8000-000000000003', 'Drei', array['founder']), ('e9300000-0000-4000-8000-000000000004', 'Vier', array['advisor'])
on conflict (user_id) do update set roles = excluded.roles;
insert into public.advisor_orgs(id, name) values ('e9300000-0000-4000-8000-0000000000a0', 'EK'), ('e9300000-0000-4000-8000-0000000000a1', 'Andere');
insert into public.advisor_org_members(org_id, user_id, role, status) values
  ('e9300000-0000-4000-8000-0000000000a0','e9300000-0000-4000-8000-000000000001','owner','active'),
  ('e9300000-0000-4000-8000-0000000000a1','e9300000-0000-4000-8000-000000000004','owner','active');
insert into public.founder_teams(id, name, team_context) values ('e9300000-0000-4000-8000-0000000000b0', 'Team', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
  ('e9300000-0000-4000-8000-0000000000b0','e9300000-0000-4000-8000-000000000002'), ('e9300000-0000-4000-8000-0000000000b0','e9300000-0000-4000-8000-000000000003');
-- Programm zunaechst OHNE den neuen Bereich.
insert into public.team_programs(id, org_id, team_id, started_by_user_id, access_ends_at, views) values
  ('e9300000-0000-4000-8000-0000000000c0','e9300000-0000-4000-8000-0000000000a0','e9300000-0000-4000-8000-0000000000b0','e9300000-0000-4000-8000-000000000002', now() + interval '200 days', array['work']);
insert into public.team_program_consents(program_id, founder_user_id, views) values
  ('e9300000-0000-4000-8000-0000000000c0','e9300000-0000-4000-8000-000000000002', array['work']), ('e9300000-0000-4000-8000-0000000000c0','e9300000-0000-4000-8000-000000000003', array['work']);
select public.team_program_try_activate('e9300000-0000-4000-8000-0000000000c0');

-- Person 2 hat einen Durchgang mit je einer Antwort in jedem Bereich, dazu VER, eine Kontrollfrage und Block 8.
do $$ declare r uuid; begin
  insert into public.ec_runs(user_id, started_at, submitted_at, strain_decision, strain_decided_at)
  values ('e9300000-0000-4000-8000-000000000002', now() - interval '1 hour', now(), 'consented', now()) returning id into r;
  insert into public.ec_answers(run_id,item_key,item_version,most_option,least_option) values
    (r,'WAHR-01','v1.0','B','C'),(r,'KON-01','v1.0','A','C'),(r,'REG-05','v1.0','B','A'),(r,'FB-05','v1.0','B','A'),(r,'REF-05','v1.0','B','C');
  insert into public.ec_answers(run_id,item_key,item_version,scale_value) values (r,'UNS-01','v1.0',4),(r,'QC-02','v1.0',1),(r,'VER-03','v1.0',5);
  insert into public.ec_strain_answers(run_id,item_key,item_version,value) values (r,'BEL-01','v1.0',2);
end $$;

create function pg_temp.p(n integer) returns uuid language sql as $$ select ('e9300000-0000-4000-8000-00000000000' || n)::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.p(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.try(n integer, stmt text) returns text language plpgsql as $$
begin perform pg_temp.act(n); execute 'set local role authenticated'; execute stmt; execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.val(n integer, q text) returns text language plpgsql as $$
declare r text; begin perform pg_temp.act(n); execute 'set local role authenticated'; execute q into r; execute 'reset role'; return r; end $$;
create function pg_temp.keys() returns text language plpgsql as $$
declare r text; begin perform pg_temp.act(1); execute 'set local role authenticated';
  select string_agg(a->>'item_key', ',' order by a->>'item_key') into r from jsonb_array_elements(public.get_program_person_emotional('e9300000-0000-4000-8000-000000000002')->'answers') a;
  execute 'reset role'; return r; end $$;

-- A) Ohne den Bereich im Programm: nichts.
select pg_temp.ok(pg_temp.try(1, $q$select public.get_program_person_emotional('e9300000-0000-4000-8000-000000000002')$q$) like '%program_view_not_granted%', 'A: not in the programme, nothing to read');

-- B) Im Ablauf nur optional.
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9300000-0000-4000-8000-0000000000a0', '[{"view":"work"},{"view":"emotional","required":true}]')$q$) like '%emotional_optional%', 'B: emotional competences can only be optional');
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9300000-0000-4000-8000-0000000000a0', '[{"view":"work"},{"view":"emotional","required":false}]')$q$) is null, 'B: optional is fine');
select pg_temp.ok((select views from public.team_programs where id = 'e9300000-0000-4000-8000-0000000000c0') = array['work'], 'B: adding it does not open it for the running team');
select pg_temp.ok(pg_temp.try(1, $q$select public.get_program_person_emotional('e9300000-0000-4000-8000-000000000002')$q$) like '%program_view_not_granted%', 'B: still closed');

-- C) Beide stimmen zu: offen (Korrektur - auch die Zustimmungsliste der Personen wird ergaenzt).
select pg_temp.ok(pg_temp.try(2, $q$select public.consent_team_program_views('e9300000-0000-4000-8000-0000000000c0', array['emotional'], 't')$q$) is null, 'C: first consent');
select pg_temp.ok(pg_temp.try(1, $q$select public.get_program_person_emotional('e9300000-0000-4000-8000-000000000002')$q$) like '%program_view_not_granted%', 'C: one consent is not enough');
select pg_temp.ok(pg_temp.try(3, $q$select public.consent_team_program_views('e9300000-0000-4000-8000-0000000000c0', array['emotional'], 't')$q$) is null, 'C: second consent');
select pg_temp.ok((select bool_and('emotional' = any(views)) from public.team_program_consents where program_id = 'e9300000-0000-4000-8000-0000000000c0'), 'C: consent lists now contain the area');
select pg_temp.ok(pg_temp.keys() = 'FB-05,KON-01,REF-05,REG-05,UNS-01,WAHR-01', 'C: exactly the six shareable areas');
select pg_temp.ok(pg_temp.val(1, $q$select public.get_program_person_emotional('e9300000-0000-4000-8000-000000000002')::text$q$) !~ 'BEL-|VER-|QC-', 'C: never strain, trust or check items');

-- D) Andere sehen nichts: fremde Organisation, Teamkollegin ueber diesen Weg, Person selbst.
select pg_temp.ok(pg_temp.try(4, $q$select public.get_program_person_emotional('e9300000-0000-4000-8000-000000000002')$q$) like '%program_view_not_granted%', 'D: other orgs read nothing');
select pg_temp.ok(pg_temp.try(3, $q$select public.get_program_person_emotional('e9300000-0000-4000-8000-000000000002')$q$) like '%program_view_not_granted%', 'D: team mates do not read through the programme path');

-- E) Gemacht? fuer den Ablauf: ja fuer 2, nein fuer 3.
select pg_temp.ok(public.program_step_done('e9300000-0000-4000-8000-0000000000c0', pg_temp.p(2), 'emotional') and not public.program_step_done('e9300000-0000-4000-8000-0000000000c0', pg_temp.p(3), 'emotional'), 'E: done means one submitted run');

-- F) Ergebnis geloescht: nichts mehr zu lesen.
delete from public.ec_runs where user_id = pg_temp.p(2);
select pg_temp.ok(pg_temp.val(1, $q$select jsonb_array_length(public.get_program_person_emotional('e9300000-0000-4000-8000-000000000002')->'answers')::text$q$) = '0', 'F: deleting the result leaves nothing');

select extensions.pass('emotional competences in a programme: optional, consent, six areas only, never strain/trust/checks');
select * from extensions.finish();
rollback;
