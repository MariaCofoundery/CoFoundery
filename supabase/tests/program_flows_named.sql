\set ON_ERROR_STOP on
-- Benannte Programmablaeufe je Batch (02.12.2026): jeder Code/Link waehlt einen Ablauf, ein Team bleibt an seinem Ablauf,
-- Aenderungen treffen nur Codes, Links und Teams dieses Ablaufs.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'flows-named: %', label; end if; end $$;

-- 1 = Inhaberin, 2 = Founder Team A, 3 = Founder Team B, 4 = andere Organisation.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9400000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'fn' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 4) n;
insert into public.profiles(user_id, display_name, roles) values
  ('e9400000-0000-4000-8000-000000000001', 'Orga', array['advisor']), ('e9400000-0000-4000-8000-000000000002', 'A', array['founder']),
  ('e9400000-0000-4000-8000-000000000003', 'B', array['founder']), ('e9400000-0000-4000-8000-000000000004', 'Andere', array['advisor'])
on conflict (user_id) do update set roles = excluded.roles;
insert into public.advisor_orgs(id, name) values ('e9400000-0000-4000-8000-0000000000a0', 'Batches'), ('e9400000-0000-4000-8000-0000000000a1', 'Andere');
insert into public.advisor_org_members(org_id, user_id, role, status) values
  ('e9400000-0000-4000-8000-0000000000a0','e9400000-0000-4000-8000-000000000001','owner','active'),
  ('e9400000-0000-4000-8000-0000000000a1','e9400000-0000-4000-8000-000000000004','owner','active');

create function pg_temp.p(n integer) returns uuid language sql as $$ select ('e9400000-0000-4000-8000-00000000000' || n)::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.p(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.try(n integer, stmt text) returns text language plpgsql as $$
begin perform pg_temp.act(n); execute 'set local role authenticated'; execute stmt; execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.val(n integer, q text) returns text language plpgsql as $$
declare r text; begin perform pg_temp.act(n); execute 'set local role authenticated'; execute q into r; execute 'reset role'; return r; end $$;
create function pg_temp.flow(name text) returns uuid language sql as $$ select id from public.program_flows where org_id = 'e9400000-0000-4000-8000-0000000000a0' and name = $1 $$;
create function pg_temp.views(team text) returns text language sql as $$
  select array_to_string(tp.views, ',') from public.team_programs tp join public.founder_teams t on t.id = tp.team_id where t.name = $1 $$;

-- A) Standard und ein Batch-Ablauf als Kopie.
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9400000-0000-4000-8000-0000000000a0', '[{"view":"work"},{"view":"strengths"}]')$q$) is null, 'A: standard flow saved');
select pg_temp.ok((select is_default from public.program_flows where id = pg_temp.flow('Standard')), 'A: first flow is the default');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_program_flow('e9400000-0000-4000-8000-0000000000a0', 'Batch 2027/1', null)$q$) is null, 'A: batch flow created');
select pg_temp.ok((select count(*) from public.program_flow_steps where flow_id = pg_temp.flow('Batch 2027/1')) = 2, 'A: copied from the default');
select pg_temp.ok(pg_temp.try(1, format($q$select public.save_program_flow_steps(%L, 'Batch 2027/1', '[{"view":"work"},{"view":"values","required":false}]')$q$, pg_temp.flow('Batch 2027/1'))) is null, 'A: batch flow changed');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_program_flow('e9400000-0000-4000-8000-0000000000a0', 'standard ', null)$q$) like '%duplicate%' or pg_temp.try(1, $q$select public.create_program_flow('e9400000-0000-4000-8000-0000000000a0', 'standard ', null)$q$) like '%unique%', 'A: names are unique per org (ignoring case and spaces)');
select pg_temp.ok(pg_temp.try(4, $q$select public.create_program_flow('e9400000-0000-4000-8000-0000000000a0', 'Fremd', null)$q$) like '%owner_required%', 'A: other orgs cannot create');
select pg_temp.ok(pg_temp.val(4, $q$select count(*)::text from public.get_program_flows('e9400000-0000-4000-8000-0000000000a0')$q$) = '0', 'A: other orgs do not see the flows');

-- B) Zwei Codes: einer im Standard, einer im Batch-Ablauf.
select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_code('e9400000-0000-4000-8000-0000000000a0', 'STDA7345', 'Standard', 10, 30, now() + interval '200 days', false, array['work'])$q$) is null, 'B: code A');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_code('e9400000-0000-4000-8000-0000000000a0', 'BTCH7345', 'Batch', 10, 30, now() + interval '200 days', false, array['work'])$q$) is null, 'B: code B');
select pg_temp.ok(pg_temp.try(1, format($q$select public.assign_program_flow('code', %L, %L)$q$, (select id from public.team_program_codes where code = 'BTCH7345'), pg_temp.flow('Batch 2027/1'))) is null, 'B: code B gets the batch flow');
select pg_temp.ok((select array_to_string(views, ',') from public.team_program_codes where code = 'BTCH7345') = 'work,values', 'B: and offers its areas');
select pg_temp.ok(pg_temp.try(4, format($q$select public.assign_program_flow('code', %L, %L)$q$, (select id from public.team_program_codes where code = 'STDA7345'), pg_temp.flow('Batch 2027/1'))) like '%owner_required%', 'B: other orgs cannot assign');
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9400000-0000-4000-8000-0000000000a0', '[{"view":"work"},{"view":"strengths"}]')$q$) is null, 'B: saving the standard again');
select pg_temp.ok((select array_to_string(views, ',') from public.team_program_codes where code = 'STDA7345') = 'work,strengths', 'B: standard code follows the standard');
select pg_temp.ok((select array_to_string(views, ',') from public.team_program_codes where code = 'BTCH7345') = 'work,values', 'B: batch code is untouched by the standard');

-- C) Teams treten bei und bleiben an ihrem Ablauf.
select pg_temp.ok(pg_temp.val(2, $q$select public.create_team_for_program_code('STDA7345', 'Team A')::text$q$) is not null, 'C: team A joins with the standard code');
select pg_temp.ok(pg_temp.val(3, $q$select public.create_team_for_program_code('BTCH7345', 'Team B')::text$q$) is not null, 'C: team B joins with the batch code');
select pg_temp.ok((select flow_id from public.team_programs tp join public.founder_teams t on t.id = tp.team_id where t.name = 'Team B') = pg_temp.flow('Batch 2027/1'), 'C: team B remembers its flow');
select pg_temp.ok(pg_temp.val(3, $q$select string_agg(s->>'view', ',') from jsonb_array_elements((public.get_my_program_flow()->0)->'steps') s$q$) = 'work,values', 'C: team B sees the batch steps');
select pg_temp.ok(pg_temp.val(2, $q$select string_agg(s->>'view', ',') from jsonb_array_elements((public.get_my_program_flow()->0)->'steps') s$q$) = 'work,strengths', 'C: team A sees the standard steps');

-- D) Aenderungen treffen nur den eigenen Ablauf.
select pg_temp.ok(pg_temp.try(1, $q$select public.save_program_flow('e9400000-0000-4000-8000-0000000000a0', '[{"view":"work"}]')$q$) is null, 'D: standard drops strengths');
select pg_temp.ok(pg_temp.views('Team A') = 'work', 'D: team A sees less at once');
select pg_temp.ok(pg_temp.views('Team B') = 'work,values', 'D: team B (other batch) is untouched');
select pg_temp.ok(pg_temp.try(1, format($q$select public.save_program_flow_steps(%L, null, '[{"view":"work"},{"view":"values","required":false},{"view":"direction","required":false}]')$q$, pg_temp.flow('Batch 2027/1'))) is null, 'D: batch adds direction');
select pg_temp.ok((select count(*) from public.in_app_notices where kind = 'program_views_requested' and recipient_user_id = pg_temp.p(3)) = 1, 'D: team B is asked');
select pg_temp.ok((select count(*) from public.in_app_notices where kind = 'program_views_requested' and recipient_user_id = pg_temp.p(2)) = 0, 'D: team A is not asked');
select pg_temp.ok(pg_temp.try(3, format($q$select public.consent_team_program_views(%L, array['direction'])$q$, (select tp.id from public.team_programs tp join public.founder_teams t on t.id = tp.team_id where t.name = 'Team B'))) is null, 'D: team B (alone) consents');
select pg_temp.ok(pg_temp.views('Team B') = 'work,direction,values', 'D: then direction joins team B');

-- E) Liste und Loeschen.
select pg_temp.ok(pg_temp.val(1, $q$select string_agg(name || ':' || teams, ',' order by is_default desc) from public.get_program_flows('e9400000-0000-4000-8000-0000000000a0')$q$) = 'Standard:1,Batch 2027/1:1', 'E: flows with their teams');
select pg_temp.ok(pg_temp.try(1, format($q$select public.delete_program_flow(%L)$q$, pg_temp.flow('Batch 2027/1'))) like '%program_flow_in_use%', 'E: a flow in use cannot be deleted');
select pg_temp.ok(pg_temp.try(1, format($q$select public.delete_program_flow(%L)$q$, pg_temp.flow('Standard'))) like '%program_flow_is_default%', 'E: the default cannot be deleted');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_program_flow('e9400000-0000-4000-8000-0000000000a0', 'Leer', null)$q$) is null, 'E: unused flow');
select pg_temp.ok(pg_temp.try(1, format($q$select public.delete_program_flow(%L)$q$, pg_temp.flow('Leer'))) is null, 'E: an unused flow can be deleted');

-- F) Interne Helfer sind nicht aufrufbar.
select pg_temp.ok(pg_temp.try(2, $q$select public.program_flow_of('e9400000-0000-4000-8000-000000000001')$q$) like '%permission denied%', 'F: flow-of helper is internal');

select extensions.pass('named programme flows: per batch, teams keep their flow, changes stay inside the flow');
select * from extensions.finish();
rollback;
