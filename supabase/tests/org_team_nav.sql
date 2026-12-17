\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(5);

-- Teams in der Begleiter-Leiste (20270625120000): Inhaberin O sieht alle Teams, Coach C nur die eigenen, Fremde X nichts.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now(), now()
from (values ('fb000001-0000-4000-8000-000000000000'::uuid, 'nav-o@example.com'), ('fb000002-0000-4000-8000-000000000000'::uuid, 'nav-c@example.com'),
             ('fb000003-0000-4000-8000-000000000000'::uuid, 'nav-x@example.com')) v(id, email);
insert into public.advisor_orgs (id, name) values ('fb100001-0000-4000-8000-000000000000', 'Nav Org');
insert into public.advisor_org_members (org_id, user_id, role, status) values
 ('fb100001-0000-4000-8000-000000000000', 'fb000001-0000-4000-8000-000000000000', 'owner', 'active'),
 ('fb100001-0000-4000-8000-000000000000', 'fb000002-0000-4000-8000-000000000000', 'advisor', 'active');
insert into public.founder_teams (id, name, team_context) values
 ('fb200001-0000-4000-8000-000000000000', 'Nav Eins', 'pre_founder'), ('fb200002-0000-4000-8000-000000000000', 'Nav Zwei', 'pre_founder');
insert into public.team_programs (id, org_id, team_id, status, activated_at, solo_confirmed_at, views) values
 ('fb300001-0000-4000-8000-000000000000', 'fb100001-0000-4000-8000-000000000000', 'fb200001-0000-4000-8000-000000000000', 'active', now(), now(), array['team_compare']),
 ('fb300002-0000-4000-8000-000000000000', 'fb100001-0000-4000-8000-000000000000', 'fb200002-0000-4000-8000-000000000000', 'active', now(), now(), '{}');
insert into public.team_program_contacts (program_id, advisor_user_id) values ('fb300001-0000-4000-8000-000000000000', 'fb000002-0000-4000-8000-000000000000');

set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select count(*)::int from public.get_org_team_nav('fb100001-0000-4000-8000-000000000000')), 2, 'the owner sees every team of the program');
select extensions.is((select views from public.get_org_team_nav('fb100001-0000-4000-8000-000000000000') where team_name = 'Nav Eins'), array['team_compare'], 'with the views the program grants');

set local request.jwt.claims = '{"sub":"fb000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select count(*)::int from public.get_org_team_nav('fb100001-0000-4000-8000-000000000000')), 1, 'a coach only sees the teams she is contact for');
select extensions.ok((select is_contact from public.get_org_team_nav('fb100001-0000-4000-8000-000000000000')), 'and they count as her own teams');

set local request.jwt.claims = '{"sub":"fb000003-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select count(*)::int from public.get_org_team_nav('fb100001-0000-4000-8000-000000000000')), 0, 'someone outside the organization sees nothing');

select * from extensions.finish();
rollback;
