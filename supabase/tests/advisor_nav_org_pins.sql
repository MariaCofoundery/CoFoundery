\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(10);

-- Schnellzugriff je Organisation (20270623120000): M arbeitet in Org A und Org B, X nur in B. Team im Programm P gehoert zu A.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now(), now()
from (values ('f9000001-0000-4000-8000-000000000000'::uuid, 'pins-m@example.com'), ('f9000002-0000-4000-8000-000000000000'::uuid, 'pins-x@example.com')) v(id, email);
insert into public.advisor_orgs (id, name) values ('f9100001-0000-4000-8000-000000000000', 'Pins A'), ('f9100002-0000-4000-8000-000000000000', 'Pins B');
insert into public.advisor_org_members (org_id, user_id, role, status) values
 ('f9100001-0000-4000-8000-000000000000', 'f9000001-0000-4000-8000-000000000000', 'owner', 'active'),
 ('f9100002-0000-4000-8000-000000000000', 'f9000001-0000-4000-8000-000000000000', 'owner', 'active'),
 ('f9100002-0000-4000-8000-000000000000', 'f9000002-0000-4000-8000-000000000000', 'owner', 'active');
insert into public.founder_teams (id, name, team_context) values ('f9200001-0000-4000-8000-000000000000', 'Pins Team', 'pre_founder');
insert into public.team_programs (id, org_id, team_id, status, activated_at, solo_confirmed_at) values ('f9300001-0000-4000-8000-000000000000', 'f9100001-0000-4000-8000-000000000000', 'f9200001-0000-4000-8000-000000000000', 'active', now(), now());

set local role authenticated;
set local request.jwt.claims = '{"sub":"f9000001-0000-4000-8000-000000000000","role":"authenticated"}';
select public.save_advisor_nav_pins('f9100001-0000-4000-8000-000000000000', array['funding'], '[{"href":"/advisor/teams/f9300001-0000-4000-8000-000000000000","label":"Pins Team"}]'::jsonb);
select extensions.is((select jsonb_array_length(pinned_pages) from public.advisor_nav_org_pins where org_id = 'f9100001-0000-4000-8000-000000000000'), 1, 'a pin is stored for the organization it was made in');
select extensions.is((select count(*)::int from public.advisor_nav_org_pins where org_id = 'f9100002-0000-4000-8000-000000000000'), 0, 'and does not appear in the other organization');
select public.save_advisor_nav_pins('f9100002-0000-4000-8000-000000000000', array['chat'], '[]'::jsonb);
select extensions.is((select pinned from public.advisor_nav_org_pins where org_id = 'f9100002-0000-4000-8000-000000000000'), array['chat'], 'the other organization has its own quick access');
select extensions.is((select pinned from public.advisor_nav_org_pins where org_id = 'f9100001-0000-4000-8000-000000000000'), array['funding'], 'which leaves the first one untouched');
select extensions.throws_ok($$select public.save_advisor_nav_pins('f9100002-0000-4000-8000-000000000000', '{}', '[{"href":"/advisor/teams/f9300001-0000-4000-8000-000000000000","label":"Fremd"}]'::jsonb)$$, '22023', 'nav_prefs_invalid',
  'a team page of one organization cannot be pinned in another');
select extensions.throws_ok($$select public.save_advisor_nav_pins('f9100002-0000-4000-8000-000000000000', '{}', '[{"href":"/advisor/organisation?org=f9100001-0000-4000-8000-000000000000","label":"Fremd"}]'::jsonb)$$, '22023', 'nav_prefs_invalid',
  'nor a page addressed to another organization');
select extensions.throws_ok($$select public.save_advisor_nav_pins('f9100001-0000-4000-8000-000000000000', array['home'], '[]'::jsonb)$$, '22023', 'nav_prefs_invalid', 'Heute is never pinned');
select public.save_advisor_nav_pins('f9100002-0000-4000-8000-000000000000', '{}', '[]'::jsonb);
select extensions.is((select count(*)::int from public.advisor_nav_org_pins where org_id = 'f9100002-0000-4000-8000-000000000000'), 0, 'unpinning everything removes the row');

set local request.jwt.claims = '{"sub":"f9000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.save_advisor_nav_pins('f9100001-0000-4000-8000-000000000000', array['chat'], '[]'::jsonb)$$, '42501', 'org_not_allowed', 'only in an own organization');
select extensions.is((select count(*)::int from public.advisor_nav_org_pins), 0, 'nobody else reads the quick access');

select * from extensions.finish();
rollback;
