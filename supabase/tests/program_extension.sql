\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(17);

-- Verlaengern: nur die Organisation schlaegt vor, jede aktuelle Teamperson stimmt einzeln zu, ein Nein beendet den Vorschlag.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','f2000000-0000-4000-8000-000000000001','authenticated','authenticated','ext-owner@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','f2000000-0000-4000-8000-000000000002','authenticated','authenticated','ext-m1@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','f2000000-0000-4000-8000-000000000003','authenticated','authenticated','ext-m2@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','f2000000-0000-4000-8000-000000000004','authenticated','authenticated','ext-out@example.com','',now(),'{}','{}',now(),now());
insert into public.advisor_orgs(id, name) values ('f2000000-0000-4000-8000-0000000000a0', 'Verlaengern Org');
insert into public.advisor_org_members(org_id, user_id, role, status) values
('f2000000-0000-4000-8000-0000000000a0','f2000000-0000-4000-8000-000000000001','owner','active');
insert into public.founder_teams(id, name, team_context) values ('f2000000-0000-4000-8000-0000000000b0', 'Team Verlaengern', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
('f2000000-0000-4000-8000-0000000000b0','f2000000-0000-4000-8000-000000000002'),
('f2000000-0000-4000-8000-0000000000b0','f2000000-0000-4000-8000-000000000003');
insert into public.team_programs(id, org_id, team_id, status, started_by_user_id, activated_at, access_ends_at) values
('f2000000-0000-4000-8000-0000000000c0','f2000000-0000-4000-8000-0000000000a0','f2000000-0000-4000-8000-0000000000b0','active','f2000000-0000-4000-8000-000000000002', now(), now() + interval '5 days');
insert into public.team_program_consents(program_id, founder_user_id) values
('f2000000-0000-4000-8000-0000000000c0','f2000000-0000-4000-8000-000000000002'),
('f2000000-0000-4000-8000-0000000000c0','f2000000-0000-4000-8000-000000000003');

-- Nur die Organisation kann vorschlagen.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000002","role":"authenticated"}';
select extensions.throws_ok($$select public.propose_program_extension('f2000000-0000-4000-8000-0000000000c0', now() + interval '6 months')$$, '42501', 'team_program_not_yours', 'a team member cannot propose an extension');
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.throws_ok($$select public.propose_program_extension('f2000000-0000-4000-8000-0000000000c0', now() + interval '4 days')$$, '22023', 'extension_end_invalid', 'the new end must lie after the current one');
select extensions.throws_ok($$select public.propose_program_extension('f2000000-0000-4000-8000-0000000000c0', now() + interval '40 months')$$, '22023', 'extension_end_invalid', 'and at most 36 months ahead');
create temp table ext as select public.propose_program_extension('f2000000-0000-4000-8000-0000000000c0', now() + interval '6 months', 'Zweite Runde') as id;
grant select on ext to authenticated;

reset role;
select extensions.is((select count(*)::int from public.in_app_notices where kind='program_extension_requested' and subject_id=(select id from ext)), 2, 'both team members get a notice');
select extensions.ok((select access_ends_at < now() + interval '6 days' from public.team_programs where id='f2000000-0000-4000-8000-0000000000c0'), 'proposing changes nothing yet');

-- Ein Aussenstehender kann nicht entscheiden.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000004","role":"authenticated"}';
select extensions.throws_ok($$select public.decide_program_extension((select id from ext), true)$$, '42501', 'extension_not_yours', 'an outsider cannot decide');

-- Eine Zustimmung allein verlaengert nicht.
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000002","role":"authenticated"}';
select public.decide_program_extension((select id from ext), true);
select extensions.is((select pending_count from public.get_my_program_extensions() limit 1), 1, 'one person is still missing');
reset role;
select extensions.ok((select access_ends_at < now() + interval '6 days' from public.team_programs where id='f2000000-0000-4000-8000-0000000000c0'), 'one yes alone does not extend');

-- Die zweite Zustimmung: jetzt gilt das neue Ende.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000003","role":"authenticated"}';
select public.decide_program_extension((select id from ext), true);
reset role;
select extensions.ok((select access_ends_at > now() + interval '5 months' from public.team_programs where id='f2000000-0000-4000-8000-0000000000c0'), 'with every yes the new end applies');
select extensions.is((select count(*)::int from public.consent_events where ref_id='f2000000-0000-4000-8000-0000000000c0' and kind='program_code' and action='granted' and detail ? 'extension_id'), 2, 'both decisions are in the consent log');

-- Ein Nein beendet einen weiteren Vorschlag, das Ende bleibt.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000001","role":"authenticated"}';
create temp table ext2 as select public.propose_program_extension('f2000000-0000-4000-8000-0000000000c0', now() + interval '12 months') as id;
grant select on ext2 to authenticated;
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000003","role":"authenticated"}';
select public.decide_program_extension((select id from ext2), false);
reset role;
select extensions.is((select status from public.team_program_extensions where id=(select id from ext2)), 'declined', 'one no ends the proposal');
select extensions.ok((select access_ends_at < now() + interval '8 months' from public.team_programs where id='f2000000-0000-4000-8000-0000000000c0'), 'and the end stays as it was');

set local role authenticated;
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.ok(public.get_org_program_end('f2000000-0000-4000-8000-0000000000c0') is not null, 'the organization sees the current end');
set local request.jwt.claims = '{"sub":"f2000000-0000-4000-8000-000000000004","role":"authenticated"}';
select extensions.is(public.get_org_program_end('f2000000-0000-4000-8000-0000000000c0'), null, 'an outsider gets nothing');
reset role;

-- Erinnerung: einmal je Programmende, in sieben Tagen. Mit dem neuen Ende (in sechs Monaten) gibt es heute keine.
select extensions.is(public.prepare_program_end_reminders(), 0, 'no reminder while the end is more than seven days away');

update public.team_programs set access_ends_at = now() + interval '3 days' where id='f2000000-0000-4000-8000-0000000000c0';
select extensions.is(public.prepare_program_end_reminders(), 2, 'three days before the end each team member gets one reminder');
select extensions.is(public.prepare_program_end_reminders(), 0, 'and a second run adds nothing');

select * from extensions.finish();
rollback;
