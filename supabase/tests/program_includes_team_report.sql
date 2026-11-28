\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(10);

-- Der Teambericht als Teil der Programm-Teilnahme: das Programm waehlt es beim Code, Leitung und Bezugspersonen lesen ihn,
-- aber nur wenn das Programm aktiv ist (alle zugestimmt, Besetzung stimmt, Ende nicht erreicht) und das Flag gesetzt ist.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','a4000000-0000-4000-8000-000000000001','authenticated','authenticated','leitung@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','a4000000-0000-4000-8000-000000000002','authenticated','authenticated','kontakt@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','a4000000-0000-4000-8000-000000000003','authenticated','authenticated','fremd@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','a4000000-0000-4000-8000-000000000004','authenticated','authenticated','g1@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','a4000000-0000-4000-8000-000000000005','authenticated','authenticated','g2@example.com','',now(),'{}','{}',now(),now());
insert into public.advisor_orgs(id, name) values ('a4000000-0000-4000-8000-0000000000a0', 'Programm Bericht');
insert into public.advisor_org_members(org_id, user_id, role, status) values
('a4000000-0000-4000-8000-0000000000a0','a4000000-0000-4000-8000-000000000001','owner','active'),
('a4000000-0000-4000-8000-0000000000a0','a4000000-0000-4000-8000-000000000002','advisor','active');
insert into public.founder_teams(id, name, team_context) values
('a4000000-0000-4000-8000-0000000000b0', 'Team Mit', 'existing_team'),
('a4000000-0000-4000-8000-0000000000b1', 'Team Ohne', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
('a4000000-0000-4000-8000-0000000000b0','a4000000-0000-4000-8000-000000000004'),
('a4000000-0000-4000-8000-0000000000b0','a4000000-0000-4000-8000-000000000005'),
('a4000000-0000-4000-8000-0000000000b1','a4000000-0000-4000-8000-000000000004'),
('a4000000-0000-4000-8000-0000000000b1','a4000000-0000-4000-8000-000000000005');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-4000-8000-000000000001","role":"authenticated"}';
select public.create_team_program_code('a4000000-0000-4000-8000-0000000000a0','BERPTX22','Mit Bericht',5,30, now() + interval '6 months', true);
select public.create_team_program_code('a4000000-0000-4000-8000-0000000000a0','BERPTX23','Ohne Bericht',5,30, now() + interval '6 months', false);

-- Team Mit tritt mit dem Code mit Bericht bei, Team Ohne mit dem Code ohne Bericht.
set local request.jwt.claims = '{"sub":"a4000000-0000-4000-8000-000000000004","role":"authenticated"}';
create temp table prog as select
  public.start_team_program_by_code('berptx22','a4000000-0000-4000-8000-0000000000b0') as with_report,
  public.start_team_program_by_code('berptx23','a4000000-0000-4000-8000-0000000000b1') as without_report;
grant select on prog to authenticated;

reset role;
select extensions.is((select includes_team_report from public.team_programs where id=(select with_report from prog)), true, 'the flag is copied from the code');
select extensions.is((select includes_team_report from public.team_programs where id=(select without_report from prog)), false, 'a code without the choice leaves the flag off');

-- Die Leitung ist dran, aber das Programm ist noch nicht aktiv: die zweite Person fehlt.
-- Bezugsperson: der Programmleitung zugeordnet.
insert into public.team_program_contacts(program_id, advisor_user_id) values ((select with_report from prog),'a4000000-0000-4000-8000-000000000002'),((select without_report from prog),'a4000000-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.ok(not public.can_read_workstyle_team('a4000000-0000-4000-8000-0000000000b0'), 'before everybody consented the program reads nothing');

-- Alle stimmen zu.
set local request.jwt.claims = '{"sub":"a4000000-0000-4000-8000-000000000005","role":"authenticated"}';
select public.consent_team_program((select with_report from prog));
select public.consent_team_program((select without_report from prog));

set local request.jwt.claims = '{"sub":"a4000000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.ok(public.can_read_workstyle_team('a4000000-0000-4000-8000-0000000000b0'), 'the program leadership reads the team report of an active program with the flag');
set local request.jwt.claims = '{"sub":"a4000000-0000-4000-8000-000000000002","role":"authenticated"}';
select extensions.ok(public.can_read_workstyle_team('a4000000-0000-4000-8000-0000000000b0'), 'a contact person of the team reads it too');
select extensions.ok(not public.can_read_workstyle_team('a4000000-0000-4000-8000-0000000000b1'), 'without the flag nobody of the program reads the report');
set local request.jwt.claims = '{"sub":"a4000000-0000-4000-8000-000000000003","role":"authenticated"}';
select extensions.ok(not public.can_read_workstyle_team('a4000000-0000-4000-8000-0000000000b0'), 'an outsider reads nothing');

-- Nach dem Programmende: nichts.
reset role;
update public.team_programs set access_ends_at = now() - interval '1 day' where id = (select with_report from prog);
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.ok(not public.can_read_workstyle_team('a4000000-0000-4000-8000-0000000000b0'), 'after the program end the access is gone');

-- Eine dritte Person ohne Zustimmung: nichts, bis sie zustimmt.
reset role;
update public.team_programs set access_ends_at = now() + interval '30 days' where id = (select with_report from prog);
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','a4000000-0000-4000-8000-000000000006','authenticated','authenticated','g3@example.com','',now(),'{}','{}',now(),now());
insert into public.founder_team_members(team_id, user_id) values ('a4000000-0000-4000-8000-0000000000b0','a4000000-0000-4000-8000-000000000006');
set local role authenticated;
set local request.jwt.claims = '{"sub":"a4000000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.ok(not public.can_read_workstyle_team('a4000000-0000-4000-8000-0000000000b0'), 'a new member without consent closes the access until they agree');

-- Protokoll: das Flag steht im Zustimmungseintrag.
reset role;
select extensions.is(
  (select count(*)::int from public.consent_events where ref_id = (select with_report from prog) and (detail ->> 'includes_team_report')::boolean),
  2, 'the consent log says that the team report was part of it');

select * from extensions.finish();
rollback;
