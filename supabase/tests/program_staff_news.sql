\set ON_ERROR_STOP on
-- "Neu bei deinen Teams" (02.12.2026, Etappe 3): Hinweise fuer die Begleitung bei Aktivwerden, Teamvergleich bereit, bestaetigter
-- Vereinbarung und verpasster Frist. Nur fuer die richtige Organisation, hoechstens einmal je Ereignis, nur bei aktivem Programm.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'staff-news: %', label; end if; end $$;

-- 1 = Inhaberin, 2 = zugeordneter Coach, 3 = nicht zugeordneter Coach (Mitglied), 4 = andere Organisation, 5/6 = Founder.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9600000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'sn' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 6) n;
insert into public.profiles(user_id, display_name, roles) values
  ('e9600000-0000-4000-8000-000000000001', 'Leitung', array['advisor']), ('e9600000-0000-4000-8000-000000000002', 'Coach', array['advisor']),
  ('e9600000-0000-4000-8000-000000000003', 'Anderer Coach', array['advisor']), ('e9600000-0000-4000-8000-000000000004', 'Fremd', array['advisor']),
  ('e9600000-0000-4000-8000-000000000005', 'Fuenf', array['founder']), ('e9600000-0000-4000-8000-000000000006', 'Sechs', array['founder'])
on conflict (user_id) do update set roles = excluded.roles;
insert into public.advisor_orgs(id, name) values ('e9600000-0000-4000-8000-0000000000a0', 'News'), ('e9600000-0000-4000-8000-0000000000a1', 'Fremd');
insert into public.advisor_org_members(org_id, user_id, role, status) values
  ('e9600000-0000-4000-8000-0000000000a0','e9600000-0000-4000-8000-000000000001','owner','active'),
  ('e9600000-0000-4000-8000-0000000000a0','e9600000-0000-4000-8000-000000000002','advisor','active'),
  ('e9600000-0000-4000-8000-0000000000a0','e9600000-0000-4000-8000-000000000003','advisor','active'),
  ('e9600000-0000-4000-8000-0000000000a1','e9600000-0000-4000-8000-000000000004','owner','active');
insert into public.founder_teams(id, name, team_context) values ('e9600000-0000-4000-8000-0000000000b0', 'Team', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
  ('e9600000-0000-4000-8000-0000000000b0','e9600000-0000-4000-8000-000000000005'), ('e9600000-0000-4000-8000-0000000000b0','e9600000-0000-4000-8000-000000000006');
-- Programm im Zustand "eingeladen": Teamvergleich und Setup auf der Liste, Ablauf mit einer ueberfaelligen Pflicht.
insert into public.program_flows(id, org_id, name, is_default) values ('e9600000-0000-4000-8000-0000000000f0','e9600000-0000-4000-8000-0000000000a0','Standard', true);
insert into public.program_flow_steps(org_id, flow_id, view_key, step_order, required, due_on) values
  ('e9600000-0000-4000-8000-0000000000a0','e9600000-0000-4000-8000-0000000000f0','work',1,true, current_date - 3);
insert into public.team_programs(id, org_id, team_id, started_by_user_id, access_ends_at, includes_setup, views, status) values
  ('e9600000-0000-4000-8000-0000000000c0','e9600000-0000-4000-8000-0000000000a0','e9600000-0000-4000-8000-0000000000b0','e9600000-0000-4000-8000-000000000005', now() + interval '200 days', true, array['work','team_compare','setup'], 'invited');
insert into public.team_program_contacts(program_id, advisor_user_id) values ('e9600000-0000-4000-8000-0000000000c0','e9600000-0000-4000-8000-000000000002');

create function pg_temp.n(u integer, kind text) returns integer language sql as $$
  select count(*)::integer from public.in_app_notices where recipient_user_id = ('e9600000-0000-4000-8000-00000000000' || $1)::uuid and kind = $2 and subject_id = 'e9600000-0000-4000-8000-0000000000c0' $$;

-- A) Wer zur Begleitung gehoert: Leitung und zugeordneter Coach, nicht der andere Coach, nicht die fremde Organisation.
select pg_temp.ok((select array_agg(u order by u) from public.program_staff_user_ids('e9600000-0000-4000-8000-0000000000c0') u) = array['e9600000-0000-4000-8000-000000000001','e9600000-0000-4000-8000-000000000002']::uuid[], 'A: staff = lead + assigned coach');

-- B) Solange nicht alle zugestimmt haben: nichts.
select pg_temp.ok(public.prepare_program_staff_news(true) = 0, 'B: nothing before the programme is active');

-- C) Alle stimmen zu -> aktiv -> Hinweis (sofort per Ausloeser), je Person der Begleitung einmal.
insert into public.team_program_consents(program_id, founder_user_id, views) values
  ('e9600000-0000-4000-8000-0000000000c0','e9600000-0000-4000-8000-000000000005', array['work','team_compare','setup']),
  ('e9600000-0000-4000-8000-0000000000c0','e9600000-0000-4000-8000-000000000006', array['work','team_compare','setup']);
select public.team_program_try_activate('e9600000-0000-4000-8000-0000000000c0');
select pg_temp.ok(pg_temp.n(1, 'program_team_active') = 1 and pg_temp.n(2, 'program_team_active') = 1, 'C: lead and assigned coach are told at once');
select pg_temp.ok(pg_temp.n(3, 'program_team_active') = 0 and pg_temp.n(4, 'program_team_active') = 0, 'C: others are not');
select pg_temp.ok((select path from public.in_app_notices where recipient_user_id = 'e9600000-0000-4000-8000-000000000001' and kind = 'program_team_active') = '/advisor/teams/e9600000-0000-4000-8000-0000000000c0', 'C: the notice leads to the team workspace');

-- D) Taeglicher Lauf: Frist vorbei (Founder 5 hat nichts), einmal; ein zweiter Lauf meldet nichts erneut.
select pg_temp.ok(public.prepare_program_staff_news(true) >= 1, 'D: the run finds the missed deadline');
select pg_temp.ok(pg_temp.n(1, 'program_step_overdue') = 1 and pg_temp.n(2, 'program_step_overdue') = 1, 'D: overdue notice for the staff');
select pg_temp.ok(pg_temp.n(3, 'program_step_overdue') = 0, 'D: not for the other coach');
select pg_temp.ok(public.prepare_program_staff_news(true) = 0, 'D: a second run reports nothing again');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.prepare_program_staff_news(boolean)', 'execute'), 'D: users cannot trigger the run');

-- E) Gelesene Hinweise leben wieder auf, wenn dasselbe Ereignis spaeter mit anderem Bezug neu kommt (neue Frist).
update public.in_app_notices set read_at = now() where kind = 'program_step_overdue' and recipient_user_id = 'e9600000-0000-4000-8000-000000000001';
insert into public.program_flow_steps(org_id, flow_id, view_key, step_order, required, due_on) values
  ('e9600000-0000-4000-8000-0000000000a0','e9600000-0000-4000-8000-0000000000f0','team_compare',2,true, current_date - 1);
select public.prepare_program_staff_news(true);
select pg_temp.ok((select read_at is null from public.in_app_notices where kind = 'program_step_overdue' and recipient_user_id = 'e9600000-0000-4000-8000-000000000001'), 'E: a new overdue step re-opens the notice');
select pg_temp.ok(pg_temp.n(1, 'program_step_overdue') = 1, 'E: still one notice per programme');

-- F) Vereinbarung bestaetigt (Ausloeser am Founder Setup); nur mit Founder Setup auf der Liste.
insert into public.founder_team_setup_items(id, team_id, item_key, work_status) values ('e9600000-0000-4000-8000-0000000000d0','e9600000-0000-4000-8000-0000000000b0','equity','discussing');
insert into public.founder_team_setup_revisions(id, setup_item_id, resolution_status, note, proposed_by_user_id) values
  ('e9600000-0000-4000-8000-0000000000e0','e9600000-0000-4000-8000-0000000000d0','clarified','50/50','e9600000-0000-4000-8000-000000000005');
update public.founder_team_setup_revisions set confirmed_at = now() where id = 'e9600000-0000-4000-8000-0000000000e0';
select pg_temp.ok(pg_temp.n(1, 'program_setup_confirmed') = 1 and pg_temp.n(2, 'program_setup_confirmed') = 1, 'F: staff is told about the confirmed agreement');
select pg_temp.ok((select path from public.in_app_notices where recipient_user_id = 'e9600000-0000-4000-8000-000000000001' and kind = 'program_setup_confirmed') = '/advisor/teams/e9600000-0000-4000-8000-0000000000c0/setup', 'F: it leads to the setup tab');
select pg_temp.ok(not exists(select 1 from public.in_app_notices where kind = 'program_setup_confirmed' and path !~ '^/advisor/teams/[0-9a-f-]{36}/setup$'), 'F: notices carry only a path, never content');
update public.team_programs set views = array['work','team_compare'] where id = 'e9600000-0000-4000-8000-0000000000c0';
insert into public.founder_team_setup_items(id, team_id, item_key, work_status) values ('e9600000-0000-4000-8000-0000000000d1','e9600000-0000-4000-8000-0000000000b0','vesting','discussing');
insert into public.founder_team_setup_revisions(id, setup_item_id, resolution_status, proposed_by_user_id) values
  ('e9600000-0000-4000-8000-0000000000e1','e9600000-0000-4000-8000-0000000000d1','clarified','e9600000-0000-4000-8000-000000000005');
delete from public.program_news_stamps where kind = 'program_setup_confirmed';
delete from public.in_app_notices where kind = 'program_setup_confirmed';
update public.founder_team_setup_revisions set confirmed_at = now() where id = 'e9600000-0000-4000-8000-0000000000e1';
select pg_temp.ok(pg_temp.n(1, 'program_setup_confirmed') = 0, 'F: no notice when the programme does not have Founder Setup on its list');

-- G) Beendetes Programm: keine neuen Hinweise.
update public.team_programs set status = 'ended', ended_at = now() where id = 'e9600000-0000-4000-8000-0000000000c0';
delete from public.program_news_stamps where program_id = 'e9600000-0000-4000-8000-0000000000c0';
select pg_temp.ok(public.prepare_program_staff_news(true) = 0, 'G: ended programmes are never reported');

select extensions.pass('staff news: right people, once per event, only for active programmes, never content');
select * from extensions.finish();
rollback;
