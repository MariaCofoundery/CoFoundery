\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(7);

-- ---------------------------------------------------------------------------
-- Advisor-Rolle in der Datenbank (Migration 20270713120000, 28.12.2026)
--
-- GEPRUEFT WIRD: Ohne Organisation laedt nur ein Konto mit Advisor-Rolle Personen ein oder startet eine
-- Team-Runde. Und wer die Rolle abgibt, ist als Fachperson nicht mehr sichtbar ('no_role').
-- ---------------------------------------------------------------------------

insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','e9130000-0000-4000-8000-000000000001','authenticated','authenticated','ohne-rolle@example.test','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','e9130000-0000-4000-8000-000000000002','authenticated','authenticated','mit-rolle@example.test','',now(),'{}','{}',now(),now());
insert into public.profiles (user_id, roles) values
  ('e9130000-0000-4000-8000-000000000001', array['founder']::text[]),
  ('e9130000-0000-4000-8000-000000000002', array['advisor']::text[]);

set local role authenticated;
set local request.jwt.claims = '{"sub":"e9130000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.throws_ok(
  $$select public.create_advisor_person_invite('jemand@example.test', repeat('a', 64), array['base']::text[])$$,
  '42501', 'advisor_role_required', 'without the advisor role nobody invites a person on their own');
select extensions.throws_ok(
  $$select public.create_team_intake('selection', 'Runde', array['a@example.test','b@example.test'], array[repeat('b', 64), repeat('c', 64)])$$,
  '42501', 'advisor_role_required', 'and nobody starts a team round on their own');

set local request.jwt.claims = '{"sub":"e9130000-0000-4000-8000-000000000002","role":"authenticated"}';
select extensions.lives_ok(
  $$select public.create_advisor_person_invite('jemand@example.test', repeat('d', 64), array['base']::text[])$$,
  'with the advisor role the invitation works as before');
select extensions.lives_ok(
  $$select public.create_team_intake('selection', 'Runde', array['a@example.test','b@example.test'], array[repeat('e', 64), repeat('f', 64)])$$,
  'and so does the team round');

reset role;
select extensions.ok(
  'no_role' = any (public.expert_profile_hidden_reasons('e9130000-0000-4000-8000-000000000001')),
  'an account without the advisor role is not visible as an expert');
select extensions.ok(
  not ('no_role' = any (public.expert_profile_hidden_reasons('e9130000-0000-4000-8000-000000000002'))),
  'with the role this reason does not apply');

update public.profiles set roles = array['founder']::text[] where user_id = 'e9130000-0000-4000-8000-000000000002';
select extensions.ok(
  'no_role' = any (public.expert_profile_hidden_reasons('e9130000-0000-4000-8000-000000000002')),
  'giving up the role hides the expert profile right away');

select * from extensions.finish();
rollback;
