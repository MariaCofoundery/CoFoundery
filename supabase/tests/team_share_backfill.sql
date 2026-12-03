\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(6);

-- Mitglieder von vor dem Umbau bekommen das Ja nachtraeglich; eine bewusste Zuruecknahme bleibt zurueckgenommen.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','e7000000-0000-4000-8000-000000000001','authenticated','authenticated','bf1@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','e7000000-0000-4000-8000-000000000002','authenticated','authenticated','bf2@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','e7000000-0000-4000-8000-000000000003','authenticated','authenticated','bf3@example.com','',now(),'{}','{}',now(),now());
insert into public.profiles(user_id,display_name,roles) values
('e7000000-0000-4000-8000-000000000001','Alt 1',array['founder']),('e7000000-0000-4000-8000-000000000002','Alt 2',array['founder']),('e7000000-0000-4000-8000-000000000003','Aussen',array['founder'])
on conflict(user_id) do update set roles=excluded.roles;
insert into public.founder_teams(id,name,team_context) values ('e7001000-0000-4000-8000-000000000001','Altes Team','existing_team');
insert into public.founder_team_members(team_id,user_id) values
('e7001000-0000-4000-8000-000000000001','e7000000-0000-4000-8000-000000000001'),
('e7001000-0000-4000-8000-000000000001','e7000000-0000-4000-8000-000000000002');
-- Person 2 hat die Teamfreigabe bewusst zurueckgenommen.
insert into public.team_shares(team_id,owner_user_id,revoked_at) values ('e7001000-0000-4000-8000-000000000001','e7000000-0000-4000-8000-000000000002', now());

select extensions.ok(public.backfill_team_member_shares('backfill-test') >= 2, 'both members of the old team are touched');
select extensions.is((select count(*)::int from public.team_shares where team_id='e7001000-0000-4000-8000-000000000001' and owner_user_id='e7000000-0000-4000-8000-000000000001' and revoked_at is null), 1, 'person 1 now shares workstyle and capability');
select extensions.is((select count(*)::int from public.team_shares where team_id='e7001000-0000-4000-8000-000000000001' and owner_user_id='e7000000-0000-4000-8000-000000000002' and revoked_at is null), 0, 'a deliberate withdrawal stays withdrawn');
select extensions.is((select count(*)::int from public.team_profile_shares where team_id='e7001000-0000-4000-8000-000000000001'), 2, 'strengths and direction are shared for both');
-- Nur die beiden Personen dieses Tests zaehlen: die lokale Datenbank kann weitere Teams haben, die der Nachtrag ebenfalls beruehrt.
select extensions.is((select count(*)::int from public.consent_events where kind='team_invite' and text_version='backfill-test' and (detail->>'backfill')::boolean and user_id in ('e7000000-0000-4000-8000-000000000001','e7000000-0000-4000-8000-000000000002')), 2, 'every change is in the consent log');
select extensions.is(public.backfill_team_member_shares('backfill-test') , 0, 'a second run changes nothing');

select * from extensions.finish();
rollback;
