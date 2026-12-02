\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(16);

-- Rueckfall-Tests zur Sicherheitsdurchsicht vom 01.12.2026 (Migration 20270530120000). Jeder Test entspricht einem Fund.

insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000',('a8000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated','ph-'||n||'@example.test','',now(),'{}','{}',now(),now()
from generate_series(1,9) n;
-- 1 Leitung, 2 Coach (Bezugsperson), 3 Fremde mit widerrufener Freigabe, 4 Anna, 5 Ben, 6 Carla (verlaesst das Team), 7 Dora (anderes Team), 8 Ehemalige.
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('a8000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated')::text,true)
$$;
create function pg_temp.call(n integer, q text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
 perform pg_temp.act(n); execute 'set local role authenticated';
 execute q into r;
 execute 'reset role'; return r;
exception when insufficient_privilege then execute 'reset role'; return jsonb_build_object('denied', true);
end $$;
insert into public.profiles(user_id,display_name,roles) select pg_temp.u(n),'PH '||n,array['founder'] from generate_series(4,8) n on conflict(user_id) do update set display_name=excluded.display_name, roles=excluded.roles;
insert into public.person_core(user_id, display_name, headline, bio, location_region, industries) values
(pg_temp.u(4),'Anna','Geheime Kurzzeile','Geheime Beschreibung','Koeln',array['Pflege'])
on conflict (user_id) do update set headline=excluded.headline, bio=excluded.bio, location_region=excluded.location_region, industries=excluded.industries;

insert into public.advisor_orgs(id, name) values ('a8000000-0000-4000-8000-0000000000a0','Beispiel-Accelerator');
insert into public.advisor_org_members(org_id,user_id,role,status) values
('a8000000-0000-4000-8000-0000000000a0',pg_temp.u(1),'owner','active'),('a8000000-0000-4000-8000-0000000000a0',pg_temp.u(2),'advisor','active');
insert into public.founder_teams(id,name,team_context) values ('a8000000-0000-4000-8000-0000000000b0','Pflegeleicht','existing_team');
insert into public.founder_team_members(team_id,user_id) values
('a8000000-0000-4000-8000-0000000000b0',pg_temp.u(4)),('a8000000-0000-4000-8000-0000000000b0',pg_temp.u(5)),
('a8000000-0000-4000-8000-0000000000b0',pg_temp.u(6)),('a8000000-0000-4000-8000-0000000000b0',pg_temp.u(8));

-- Finanzierungs-Abgleich von allen vier, danach verlaesst die Ehemalige (8) das Team.
insert into public.team_financing_alignments(id,team_id,status,started_at) values ('a8000000-0000-4000-8000-0000000000d1','a8000000-0000-4000-8000-0000000000b0','closed', now()-interval '5 days');
insert into public.team_financing_alignment_answers(alignment_id,user_id,question_key,answer)
select 'a8000000-0000-4000-8000-0000000000d1'::uuid, pg_temp.u(n), 'exit', 'a' from generate_series(4,6) n
union all select 'a8000000-0000-4000-8000-0000000000d1'::uuid, pg_temp.u(8), 'exit', 'c';
insert into public.team_financing_alignment_submissions(alignment_id,user_id) select 'a8000000-0000-4000-8000-0000000000d1'::uuid, pg_temp.u(n) from unnest(array[4,5,6,8]) n;
delete from public.founder_team_members where team_id='a8000000-0000-4000-8000-0000000000b0' and user_id=pg_temp.u(8);

-- Ein Testprojekt von Anna und Ben aus einem anderen Zusammenhang (kein Team).
insert into public.relationships(id,user_a_id,user_b_id) values ('a8000000-0000-4000-8000-0000000000e9',pg_temp.u(4),pg_temp.u(5));
insert into public.relationship_test_projects(id,relationship_id,title,status,started_at) values ('a8000000-0000-4000-8000-0000000000ea','a8000000-0000-4000-8000-0000000000e9','Anderswo','active',now());

-- Eine widerrufene Freigabe von Anna an eine fremde Person (3).
insert into public.advisor_person_grants(subject_user_id, advisor_user_id, scope, status, revoked_at)
values (pg_temp.u(4), pg_temp.u(3), 'base', 'revoked', now());

-- Programm-Code: Teamvergleich ohne Arbeitsweise angekreuzt.
select pg_temp.act(1);
set local role authenticated;
select public.create_team_program_code('a8000000-0000-4000-8000-0000000000a0','PHMXTX22','Haertung',5,30, now()+interval '6 months', false,
  array['team_compare','background','strengths','financing','testproject']);
reset role;
select extensions.ok((select 'work' = any(views) from public.team_program_codes where code='PHMXTX22'), 'ticking the team comparison brings the work style along');

-- Zusammenfassung des Codes fuer den Neues-Team-Weg (Dora hat kein passendes Team).
select pg_temp.act(7);
set local role authenticated;
select extensions.ok((select 'financing' = any(views) and program_ends_at is not null from public.get_team_program_code_summary('phmxtx22')), 'the code summary shows the list without a fitting team');
reset role;

-- Anna startet, Ben und Carla stimmen zu; Coach 2 wird zugeordnet.
select pg_temp.act(4);
set local role authenticated;
create temp table prog as select public.start_team_program_by_code('phmxtx22','a8000000-0000-4000-8000-0000000000b0') as id;
reset role;
grant select on prog to authenticated;
insert into public.team_program_contacts(program_id, advisor_user_id) values ((select id from prog), pg_temp.u(2));
select pg_temp.act(5); set local role authenticated; select public.consent_team_program((select id from prog)); reset role;
select pg_temp.act(6); set local role authenticated; select public.consent_team_program((select id from prog)); reset role;

select extensions.is((select text_version from public.team_program_consents where program_id=(select id from prog) and founder_user_id=pg_temp.u(5)), 'program-views-2026-12-02',
  'the consent records the text version of the list');
select extensions.is(jsonb_array_length(pg_temp.call(1, $$select public.get_program_team_financing('a8000000-0000-4000-8000-0000000000b0')$$)->'alignments'->0->'people'), 3,
  'a former member''s financing answers do not reach the program');
select extensions.is(jsonb_array_length(pg_temp.call(1, $$select public.get_program_team_test_projects('a8000000-0000-4000-8000-0000000000b0')$$)->'projects'), 0,
  'a test project from another context does not reach the program');
select extensions.is((pg_temp.call(1, $$select to_jsonb(b) from public.get_program_person_background('a8000000-0000-4000-8000-000000000004') b$$)->>'location_region'), 'Koeln',
  'background shows place, industries and expertise');
select extensions.ok((pg_temp.call(1, $$select jsonb_agg(b) from public.get_advisor_person_base('a8000000-0000-4000-8000-000000000004') b$$)->>'denied')::boolean,
  'the general base reader (with bio and headline) does not open through a program');
select extensions.ok((pg_temp.call(1, $$select jsonb_agg(s) from public.get_advisor_person_strengths('a8000000-0000-4000-8000-000000000004') s$$)->>'denied')::boolean,
  'the general strengths reader (with third-party reflections) does not open through a program');
select extensions.is(pg_temp.call(1, $$select to_jsonb(public.get_advisor_person_access_state('a8000000-0000-4000-8000-000000000004'))$$)#>>'{}', 'none',
  'someone else''s revoked grant does not make the advisor person page look active');

-- Gesperrte Organisation: auch die Bezugsperson sieht nichts mehr.
select extensions.ok(not (pg_temp.call(2, $$select jsonb_agg(b) from public.get_program_person_background('a8000000-0000-4000-8000-000000000004') b$$) ? 'denied'),
  'the assigned coach reads while the organisation is active');
update public.advisor_orgs set status='suspended' where id='a8000000-0000-4000-8000-0000000000a0';
select extensions.ok((pg_temp.call(2, $$select jsonb_agg(b) from public.get_program_person_background('a8000000-0000-4000-8000-000000000004') b$$)->>'denied')::boolean,
  'a suspended organisation''s coach reads nothing');
select extensions.ok((pg_temp.call(2, $$select public.get_program_team_checklist((select id from prog))$$)->>'denied')::boolean,
  'and gets no checklist');
update public.advisor_orgs set status='active' where id='a8000000-0000-4000-8000-0000000000a0';

-- Austritt und Wiedereintritt: die Zustimmung lebt nicht wieder auf.
delete from public.founder_team_members where team_id='a8000000-0000-4000-8000-0000000000b0' and user_id=pg_temp.u(6);
select extensions.ok(not exists (select 1 from public.team_program_consents where program_id=(select id from prog) and founder_user_id=pg_temp.u(6)), 'leaving the team ends the consent');
select extensions.ok(exists (select 1 from public.consent_events where user_id=pg_temp.u(6) and kind='program_code' and action='revoked'), 'and the end is logged');
insert into public.founder_team_members(team_id,user_id) values ('a8000000-0000-4000-8000-0000000000b0',pg_temp.u(6));
select extensions.ok((pg_temp.call(1, $$select jsonb_agg(b) from public.get_program_person_background('a8000000-0000-4000-8000-000000000004') b$$)->>'denied')::boolean,
  'after rejoining without a new consent the program is closed again');

-- Programmende: keine Checkliste mehr.
update public.team_programs set access_ends_at = now() - interval '1 minute' where id=(select id from prog);
select extensions.ok((pg_temp.call(1, $$select public.get_program_team_checklist((select id from prog))$$)->>'denied')::boolean,
  'after the program end there is no checklist with names');

select * from extensions.finish();
rollback;
