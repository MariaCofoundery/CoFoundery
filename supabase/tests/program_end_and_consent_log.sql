\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(9);

-- Programmende als Pflichtangabe: gesetzt am Code, ins Programm kopiert, danach ist das Programm nicht mehr aktiv;
-- Zustimmung und Beenden stehen im Protokoll.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','f1000000-0000-4000-8000-000000000001','authenticated','authenticated','owner@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','f1000000-0000-4000-8000-000000000002','authenticated','authenticated','m1@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','f1000000-0000-4000-8000-000000000003','authenticated','authenticated','m2@example.com','',now(),'{}','{}',now(),now());
insert into public.advisor_orgs(id, name) values ('f1000000-0000-4000-8000-0000000000a0', 'Programm Ende');
insert into public.advisor_org_members(org_id, user_id, role, status) values
('f1000000-0000-4000-8000-0000000000a0','f1000000-0000-4000-8000-000000000001','owner','active');
insert into public.founder_teams(id, name, team_context) values ('f1000000-0000-4000-8000-0000000000b0', 'Team Ende', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
('f1000000-0000-4000-8000-0000000000b0','f1000000-0000-4000-8000-000000000002'),
('f1000000-0000-4000-8000-0000000000b0','f1000000-0000-4000-8000-000000000003');

set local role authenticated;
set local request.jwt.claims = '{"sub":"f1000000-0000-4000-8000-000000000001","role":"authenticated"}';

select extensions.throws_ok(
  $$select public.create_team_program_code('f1000000-0000-4000-8000-0000000000a0','ENDE2345','x',5,30, now() - interval '1 day')$$,
  '22023', null, 'a program end in the past is refused');
select extensions.throws_ok(
  $$select public.create_team_program_code('f1000000-0000-4000-8000-0000000000a0','ENDE2346','x',5,30, now() + interval '40 months')$$,
  '22023', null, 'a program end beyond 36 months is refused');

select public.create_team_program_code('f1000000-0000-4000-8000-0000000000a0','ENDE2347','Ohne Datum',5,30);
reset role;
select extensions.ok(
  (select program_ends_at from public.team_program_codes where code = 'ENDE2347') between now() + interval '364 days' and now() + interval '367 days',
  'without a date the program ends after 12 months');
set local role authenticated;
set local request.jwt.claims = '{"sub":"f1000000-0000-4000-8000-000000000001","role":"authenticated"}';

select public.create_team_program_code('f1000000-0000-4000-8000-0000000000a0','ENDE2348','Mit Datum',5,30, now() + interval '6 months');

-- Ein Mitglied loest den Code mit Datum ein.
set local request.jwt.claims = '{"sub":"f1000000-0000-4000-8000-000000000002","role":"authenticated"}';
create temp table prog as select public.start_team_program_by_code('ende2348','f1000000-0000-4000-8000-0000000000b0') as id;
grant select on prog to authenticated;

reset role;
select extensions.ok(
  (select access_ends_at from public.team_programs where id = (select id from prog)) between now() + interval '179 days' and now() + interval '184 days',
  'the program takes over the end date of the code');

set local role authenticated;
set local request.jwt.claims = '{"sub":"f1000000-0000-4000-8000-000000000002","role":"authenticated"}';
reset role;
-- Zustimmung der ersten Person steht im Protokoll (der Code-Einloeser stimmt mit dem Einloesen zu).
select extensions.is(
  (select count(*)::int from public.consent_events where ref_id = (select id from prog) and kind = 'program_code' and action = 'granted'),
  1, 'the first consent is logged');

-- Die zweite Person stimmt zu: aktiv.
set local request.jwt.claims = '{"sub":"f1000000-0000-4000-8000-000000000003","role":"authenticated"}';
select public.consent_team_program((select id from prog));
reset role;
select extensions.ok(public.team_program_is_active((select id from prog)), 'with all consents and before the end the program is active');
select extensions.is(
  (select count(*)::int from public.consent_events where ref_id = (select id from prog) and kind = 'program_code' and action = 'granted'),
  2, 'the second consent is logged as well');

-- Nach dem Ende ist es nicht mehr aktiv.
update public.team_programs set access_ends_at = now() - interval '1 day' where id = (select id from prog);
select extensions.ok(not public.team_program_is_active((select id from prog)), 'after the end the program is not active any more');

-- Beenden steht fuer alle Zustimmenden im Protokoll.
update public.team_programs set access_ends_at = now() + interval '30 days' where id = (select id from prog);
set local role authenticated;
set local request.jwt.claims = '{"sub":"f1000000-0000-4000-8000-000000000003","role":"authenticated"}';
select public.end_team_program((select id from prog));
reset role;
select extensions.is(
  (select count(*)::int from public.consent_events where ref_id = (select id from prog) and action = 'revoked'),
  2, 'ending the program is logged for every consenting person');

select * from extensions.finish();
rollback;
