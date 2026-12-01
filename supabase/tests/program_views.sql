\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(28);

-- Accelerator-Programm (01.12.2026): Das Programm legt vorher fest, was es sieht (`views`). Jede Person stimmt genau dieser Liste
-- zu. Sehen duerfen Programmleitung und zugeordnete Bezugspersonen, nur solange das Programm aktiv ist (alle zugestimmt, Besetzung
-- stimmt, Ende nicht erreicht) - und nur die Bereiche auf der Liste. Eine fremde Organisation sieht nie etwas.

insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000',('a5000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated','pv-'||n||'@example.test','',now(),'{}','{}',now(),now()
from generate_series(1,7) n;
-- 1 Leitung, 2 Coach (Bezugsperson), 3 Leitung einer fremden Organisation, 4 und 5 Team, 6 kommt spaeter dazu,
-- 7 Mitglied der Organisation ohne Zuordnung zum Team.
insert into public.profiles(user_id,display_name,roles)
select ('a5000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'PV '||n,array['founder'] from generate_series(4,6) n
on conflict(user_id) do update set roles=excluded.roles;
insert into public.person_core(user_id, display_name) values
('a5000000-0000-4000-8000-000000000004','Anna'),('a5000000-0000-4000-8000-000000000005','Ben')
on conflict (user_id) do update set display_name = excluded.display_name;

create function pg_temp.u(n integer) returns uuid language sql as $$ select ('a5000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated')::text,true)
$$;
-- Beantwortet alle 29 Fragen der aktuellen Arbeitsweise als Person n (die 29. Antwort gibt ab) und teilt mit dem Team.
create function pg_temp.workstyle(n integer, team uuid) returns void language plpgsql as $$
declare a uuid; i public.workstyle_item_versions;
begin
 perform pg_temp.act(n); execute 'set local role authenticated';
 a:=(public.start_workstyle_v5(false)->>'assessment_id')::uuid;
 for i in select * from public.workstyle_item_versions where instrument_id='founder-workstyle-pretest-8-5a-v5' order by position loop
  perform public.save_workstyle_v5(a,i.item_key,i.item_version,
   case when i.definition->>'response_format'<>'comparative' then 3 end,case when i.definition->>'response_format'='comparative' then 'lean_a' end,
   null,nullif(i.definition->'rendered_order','null'::jsonb));
 end loop;
 perform public.set_team_share(team,true);
 execute 'reset role';
end $$;
create function pg_temp.profile_as(viewer integer, person integer) returns jsonb language plpgsql as $$
declare r jsonb;
begin
 perform pg_temp.act(viewer); execute 'set local role authenticated';
 r:=public.get_workstyle_product_profile(pg_temp.u(person));
 execute 'reset role'; return r;
end $$;
create function pg_temp.sees(viewer integer, person integer, v text) returns boolean language plpgsql as $$
declare r boolean;
begin
 perform pg_temp.act(viewer); execute 'set local role authenticated';
 r:=public.program_viewer_sees(pg_temp.u(person), v);
 execute 'reset role'; return r;
end $$;
create function pg_temp.scope(viewer integer, person integer, s text) returns boolean language plpgsql as $$
declare r boolean;
begin
 perform pg_temp.act(viewer); execute 'set local role authenticated';
 r:=public.has_advisor_person_access(pg_temp.u(person), s);
 execute 'reset role'; return r;
end $$;
create function pg_temp.checklist(viewer integer, program uuid) returns jsonb language plpgsql as $$
declare r jsonb;
begin
 perform pg_temp.act(viewer); execute 'set local role authenticated';
 r:=public.get_program_team_checklist(program);
 execute 'reset role'; return r;
exception when insufficient_privilege then execute 'reset role'; return jsonb_build_object('denied', true);
end $$;
create function pg_temp.team_status(viewer integer, team uuid) returns text language plpgsql as $$
declare r text;
begin
 perform pg_temp.act(viewer); execute 'set local role authenticated';
 r:=public.get_workstyle_product_team(team)->>'status';
 execute 'reset role'; return r;
exception when others then execute 'reset role'; return 'error';
end $$;

insert into public.advisor_orgs(id, name) values
('a5000000-0000-4000-8000-0000000000a0', 'Beispiel-Accelerator'),
('a5000000-0000-4000-8000-0000000000a1', 'Fremde Organisation');
insert into public.advisor_org_members(org_id, user_id, role, status) values
('a5000000-0000-4000-8000-0000000000a0', pg_temp.u(1), 'owner', 'active'),
('a5000000-0000-4000-8000-0000000000a0', pg_temp.u(2), 'advisor', 'active'),
('a5000000-0000-4000-8000-0000000000a1', pg_temp.u(3), 'owner', 'active'),
('a5000000-0000-4000-8000-0000000000a0', pg_temp.u(7), 'advisor', 'active');
insert into public.founder_teams(id, name, team_context) values ('a5000000-0000-4000-8000-0000000000b0', 'Pflegeleicht', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
('a5000000-0000-4000-8000-0000000000b0', pg_temp.u(4)),
('a5000000-0000-4000-8000-0000000000b0', pg_temp.u(5));

select pg_temp.workstyle(4, 'a5000000-0000-4000-8000-0000000000b0');
select pg_temp.workstyle(5, 'a5000000-0000-4000-8000-0000000000b0');

-- Die Leitung legt zwei Codes an: einen mit Liste, einen alten Aufruf ohne Liste.
select pg_temp.act(1);
set local role authenticated;
select public.create_team_program_code('a5000000-0000-4000-8000-0000000000a0','PVMXTX22','Mit Liste',5,30, now() + interval '6 months', false,
  array['work','capability','team_compare']);
select public.create_team_program_code('a5000000-0000-4000-8000-0000000000a0','PVAXTX23','Alt',5,30, now() + interval '6 months', true);
reset role;

select extensions.is((select views from public.team_program_codes where code='PVAXTX23'), array['team_compare','setup']::text[],
  'a call without a list keeps today''s behaviour (team report as flagged, setup)');
select extensions.throws_ok($$ select public.program_views_or_default(array['work','secret_research'], false) $$, '22023', 'program_view_unknown',
  'unknown areas are refused');

-- Anna startet das Programm mit dem Code.
select pg_temp.act(4);
set local role authenticated;
create temp table prog as select public.start_team_program_by_code('pvmxtx22','a5000000-0000-4000-8000-0000000000b0') as id;
reset role;
grant select on prog to authenticated;
insert into public.team_program_contacts(program_id, advisor_user_id) values ((select id from prog), pg_temp.u(2));

select extensions.is((select views from public.team_programs where id=(select id from prog)), array['capability','team_compare','work']::text[], 'the list is copied from the code');
select extensions.ok((select includes_team_report and not includes_setup from public.team_programs where id=(select id from prog)), 'the old flags follow the list');
select extensions.is((select views from public.team_program_consents where program_id=(select id from prog) and founder_user_id=pg_temp.u(4)), array['capability','team_compare','work']::text[], 'the starter''s consent holds the list');
-- Beitritt: Die Person sieht VOR der Zustimmung die Liste und das Ende; die eigene Programmuebersicht kennt sie auch.
-- Person 7 hat ein eigenes Team, das noch nicht im Programm ist.
insert into public.profiles(user_id,display_name,roles) values (pg_temp.u(7),'Gast',array['founder']) on conflict(user_id) do update set roles=excluded.roles;
insert into public.founder_teams(id, name, team_context) values ('a5000000-0000-4000-8000-0000000000b9', 'Anderes Team', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values ('a5000000-0000-4000-8000-0000000000b9', pg_temp.u(7));
select pg_temp.act(7);
set local role authenticated;
select extensions.is((select views from public.get_team_program_code_options('pvmxtx22') limit 1), array['capability','team_compare','work']::text[], 'the code options show the list before agreeing');
select extensions.ok((select program_ends_at is not null from public.get_team_program_code_options('pvmxtx22') limit 1), 'and the program end');
select pg_temp.act(5);
select extensions.is((select views from public.get_my_team_programs() limit 1), array['capability','team_compare','work']::text[], 'my program shows its list');
reset role;
select extensions.ok((select detail->'views' ? 'work' from public.consent_events where user_id=pg_temp.u(4) and kind='program_code' order by created_at desc limit 1), 'the consent log names the list');

-- Stammdaten fuer die Teamseite des Accelerators: Leitung und Bezugsperson ja, fremde Organisation und nicht zugeordnetes Mitglied nein.
select extensions.is((select team_name from (select pg_temp.act(1)) a, lateral (select set_config('role','authenticated',true)) b, public.get_program_staff_meta((select id from prog)) m limit 1), 'Pflegeleicht', 'the leadership reads the program meta');
reset role;
select extensions.is((select count(*)::int from (select pg_temp.act(3)) a, lateral (select set_config('role','authenticated',true)) b, public.get_program_staff_meta((select id from prog)) m), 0, 'a foreign organisation reads no meta');
reset role;
select extensions.is((select count(*)::int from (select pg_temp.act(7)) a, lateral (select set_config('role','authenticated',true)) b, public.get_program_staff_meta((select id from prog)) m), 0, 'an unassigned organisation member reads no meta');
reset role;

-- Ben hat noch nicht zugestimmt: nichts ist offen.
select extensions.ok(not pg_temp.sees(1, 4, 'work'), 'before everybody consented the leadership sees nothing');
select extensions.is(pg_temp.profile_as(1, 4), null, 'and the work profile stays closed');
select extensions.ok((select (m->>'name') is null and (m->>'person_id') is null from jsonb_array_elements(pg_temp.checklist(1,(select id from prog))->'members') m where m->>'consented'='false'),
  'the checklist does not name people who have not consented yet');

select pg_temp.act(5);
set local role authenticated;
select public.consent_team_program((select id from prog));
reset role;

select extensions.isnt(pg_temp.profile_as(1, 4), null, 'after everybody consented the leadership reads Anna''s work profile');
select extensions.isnt(pg_temp.profile_as(2, 5), null, 'the assigned coach reads Ben''s work profile');
select extensions.is(pg_temp.profile_as(3, 4), null, 'a foreign organisation reads nothing');
select extensions.is(pg_temp.profile_as(7, 4), null, 'an organisation member who is not assigned to the team reads nothing');
select extensions.ok(pg_temp.scope(1, 4, 'capability') and pg_temp.scope(1, 4, 'capability_depth'), 'capability on the list opens the capability readers');
select extensions.ok(not pg_temp.scope(1, 4, 'strengths') and not pg_temp.scope(1, 4, 'direction') and not pg_temp.scope(1, 4, 'base'), 'areas not on the list stay closed');
select extensions.ok(not pg_temp.scope(1, 4, 'alignment_report'), 'the legacy report is never part of a program');
select extensions.is(pg_temp.team_status(1, 'a5000000-0000-4000-8000-0000000000b0'), 'ready', 'the team report is ready for the program without extra shares to the coach');
select extensions.ok((pg_temp.checklist(1,(select id from prog))->'members'->0->'steps'->>'work')::boolean, 'the checklist marks the work profile as done');
select extensions.ok((pg_temp.checklist(1,(select id from prog))->'members'->0->'steps') ? 'strengths' = false, 'the checklist only lists areas on the list');
select extensions.ok((pg_temp.checklist(3,(select id from prog))->>'denied')::boolean, 'a foreign organisation gets no checklist');

-- Ein neues Mitglied ohne Zustimmung schliesst den Zugang wieder.
insert into public.founder_team_members(team_id, user_id) values ('a5000000-0000-4000-8000-0000000000b0', pg_temp.u(6));
select extensions.is(pg_temp.profile_as(1, 4), null, 'a new member without consent closes the access again');
delete from public.founder_team_members where team_id='a5000000-0000-4000-8000-0000000000b0' and user_id=pg_temp.u(6);

-- Programmende: danach nichts mehr.
update public.team_programs set access_ends_at = now() - interval '1 minute' where id=(select id from prog);
select extensions.is(pg_temp.profile_as(1, 4), null, 'after the program end the leadership reads nothing');

select * from extensions.finish();
rollback;
