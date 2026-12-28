\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(14);

-- ---------------------------------------------------------------------------
-- Nach der Anfrage: Begleitung anbieten (Migration 20270714120000, 28.12.2026)
--
-- GEPRUEFT WIRD: Das Angebot ist kein Zugang, nur eine Anfrage je Bereich. Jede Person im Team wird fuer sich gefragt,
-- eine Zustimmung gilt nicht fuer die anderen. Nur die Fachperson der angenommenen Anfrage darf anbieten.
-- ---------------------------------------------------------------------------

insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9140000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated',
       'begleitung-' || n || '@example.test', '', now(), '{}', '{}', now(), now()
from generate_series(1, 5) n;
-- 1 Fachperson, 2 fragt an (Team), 3 im Team, 4 nicht im Team, 5 andere Fachperson
insert into public.profiles (user_id, roles) values
  ('e9140000-0000-4000-8000-000000000001', array['advisor']::text[]),
  ('e9140000-0000-4000-8000-000000000005', array['advisor']::text[])
  on conflict (user_id) do update set roles = excluded.roles;
insert into public.founder_teams (id, name, team_context) values ('e9141000-0000-4000-8000-000000000001', 'Begleitteam', 'existing_team');
insert into public.founder_team_members (team_id, user_id) values
  ('e9141000-0000-4000-8000-000000000001', 'e9140000-0000-4000-8000-000000000002'),
  ('e9141000-0000-4000-8000-000000000001', 'e9140000-0000-4000-8000-000000000003');
insert into public.expert_requests (id, requester_user_id, expert_user_id, team_id, kind, message, status) values
  ('e9142000-0000-4000-8000-000000000001', 'e9140000-0000-4000-8000-000000000002', 'e9140000-0000-4000-8000-000000000001',
   'e9141000-0000-4000-8000-000000000001', 'office_hours', 'Wir wollen unsere Rollen klaeren, bevor es knallt.', 'accepted'),
  ('e9142000-0000-4000-8000-000000000002', 'e9140000-0000-4000-8000-000000000004', 'e9140000-0000-4000-8000-000000000001',
   null, 'office_hours', 'Ich brauche einen Blick von aussen auf meine Idee.', 'open');

set local role authenticated;

set local request.jwt.claims = '{"sub":"e9140000-0000-4000-8000-000000000005","role":"authenticated"}';
select extensions.throws_ok(
  $$select public.offer_accompaniment_from_request('e9142000-0000-4000-8000-000000000001', array['base'])$$,
  '42501', 'request_not_yours', 'only the expert of the request can offer');

set local request.jwt.claims = '{"sub":"e9140000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.throws_ok(
  $$select public.offer_accompaniment_from_request('e9142000-0000-4000-8000-000000000002', array['base'])$$,
  '22023', 'request_not_accepted', 'only after the request was accepted');
select extensions.throws_ok(
  $$select public.offer_accompaniment_from_request('e9142000-0000-4000-8000-000000000001', array['research'])$$,
  '22023', 'scopes_required', 'unknown areas are not offered');
select extensions.is(
  public.offer_accompaniment_from_request('e9142000-0000-4000-8000-000000000001', array['base', 'strengths'], 'Gern weiter, wenn ihr mögt.'),
  2, 'a team request asks every person in the team');

reset role;
select extensions.is((select count(*)::int from public.advisor_person_grants
  where advisor_user_id = 'e9140000-0000-4000-8000-000000000001' and status = 'requested'), 4, 'two areas for two people, all only requested');
select extensions.is((select count(*)::int from public.advisor_person_grants
  where advisor_user_id = 'e9140000-0000-4000-8000-000000000001' and status = 'active'), 0, 'the offer opens nothing by itself');
select extensions.is((select count(*)::int from public.advisor_person_grants
  where subject_user_id = 'e9140000-0000-4000-8000-000000000004'), 0, 'nobody outside the team is asked');
select extensions.is((select count(*)::int from public.in_app_notices
  where kind = 'expert_accompaniment_offered' and subject_id = 'e9142000-0000-4000-8000-000000000001'), 2, 'each person gets a notice');
select extensions.is((select path from public.in_app_notices
  where kind = 'expert_accompaniment_offered' and recipient_user_id = 'e9140000-0000-4000-8000-000000000003'), '/account#person-access', 'that leads to their own decision');

-- Eine Person stimmt zu: nur sie, nur dieser Bereich.
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9140000-0000-4000-8000-000000000002","role":"authenticated"}';
select public.decide_advisor_person_access(
  (select id from public.advisor_person_grants where subject_user_id = 'e9140000-0000-4000-8000-000000000002'
     and advisor_user_id = 'e9140000-0000-4000-8000-000000000001' and scope = 'base'), 'approve');
reset role;
select extensions.is((select status from public.advisor_person_grants where subject_user_id = 'e9140000-0000-4000-8000-000000000003'
  and advisor_user_id = 'e9140000-0000-4000-8000-000000000001' and scope = 'base'), 'requested', 'one yes never counts for the others in the team');

-- Ein zweites Angebot macht aus einem geltenden Zugang keinen offenen und aus einem offenen keinen geltenden.
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9140000-0000-4000-8000-000000000001","role":"authenticated"}';
select public.offer_accompaniment_from_request('e9142000-0000-4000-8000-000000000001', array['base']);
reset role;
select extensions.is((select status from public.advisor_person_grants where subject_user_id = 'e9140000-0000-4000-8000-000000000002'
  and advisor_user_id = 'e9140000-0000-4000-8000-000000000001' and scope = 'base'), 'active', 'an active access stays as it is');

-- Nach einem Widerruf darf wieder gefragt werden, aber die Frage macht daraus keinen Zugang.
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9140000-0000-4000-8000-000000000002","role":"authenticated"}';
select public.decide_advisor_person_access(
  (select id from public.advisor_person_grants where subject_user_id = 'e9140000-0000-4000-8000-000000000002'
     and advisor_user_id = 'e9140000-0000-4000-8000-000000000001' and scope = 'base'), 'revoke');
set local request.jwt.claims = '{"sub":"e9140000-0000-4000-8000-000000000001","role":"authenticated"}';
select public.offer_accompaniment_from_request('e9142000-0000-4000-8000-000000000001', array['base']);
reset role;
select extensions.is((select status from public.advisor_person_grants where subject_user_id = 'e9140000-0000-4000-8000-000000000002'
  and advisor_user_id = 'e9140000-0000-4000-8000-000000000001' and scope = 'base'), 'requested', 'asking again after a revocation does not restore access');

-- Ohne Advisor-Rolle kein Angebot.
update public.profiles set roles = array['founder']::text[] where user_id = 'e9140000-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9140000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.throws_ok(
  $$select public.offer_accompaniment_from_request('e9142000-0000-4000-8000-000000000001', array['base'])$$,
  '42501', 'advisor_role_required', 'without the advisor role there is no offer');

reset role;
select extensions.ok(
  not has_function_privilege('anon', 'public.offer_accompaniment_from_request(uuid, text[], text)', 'execute'),
  'not callable without an account');

select * from extensions.finish();
rollback;
