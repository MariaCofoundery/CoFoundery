\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(48);

-- Advisor-Stufen und Aufnahme (20270627120000). A, E, F, H, I sind Advisors mit geltendem Kodex; B ist Advisor mit der
-- alten Kodex-Fassung; C ist nur Founder; D ist Advisor, aber als Programm-Konto markiert; G ist Plattform-Admin.
-- Die Tests halten fest: Stufen setzen nur Admins, Notizen sieht nur der Admin, die Person sieht nur sich selbst,
-- Absagen haben Grund und Begruendung, die Zusage der Fachleute gibt es erst ab Stufe 2.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now(), now()
from (values
  ('fc000001-0000-4000-8000-000000000000'::uuid, 'adv-a@example.com'),
  ('fc000002-0000-4000-8000-000000000000'::uuid, 'adv-b@example.com'),
  ('fc000003-0000-4000-8000-000000000000'::uuid, 'adv-c@example.com'),
  ('fc000004-0000-4000-8000-000000000000'::uuid, 'adv-d@example.com'),
  ('fc000005-0000-4000-8000-000000000000'::uuid, 'adv-e@example.com'),
  ('fc000006-0000-4000-8000-000000000000'::uuid, 'adv-f@example.com'),
  ('fc000007-0000-4000-8000-000000000000'::uuid, 'adv-g@example.com'),
  ('fc000008-0000-4000-8000-000000000000'::uuid, 'adv-h@example.com'),
  ('fc000009-0000-4000-8000-000000000000'::uuid, 'adv-i@example.com')
) v(id, email);
insert into public.profiles (user_id, roles)
select id, case when id = 'fc000003-0000-4000-8000-000000000000'::uuid then array['founder'] else array['founder', 'advisor'] end
from auth.users where id::text like 'fc00000%'
on conflict (user_id) do update set roles = excluded.roles;
update public.person_core set display_name = 'Anna Advisor' where user_id = 'fc000001-0000-4000-8000-000000000000';
update public.person_core set display_name = 'Hanna Hilfe' where user_id = 'fc000008-0000-4000-8000-000000000000';
insert into public.founder_only_accounts (user_id, reason) values ('fc000004-0000-4000-8000-000000000000', 'program_code');
insert into public.platform_admins (user_id) values ('fc000007-0000-4000-8000-000000000000');
insert into public.consent_events (user_id, kind, action, actor_user_id, text_version)
select id, 'community_code', 'granted', id,
       case when id = 'fc000002-0000-4000-8000-000000000000'::uuid then 'kodex-2026-12-18' else 'kodex-2026-12-21' end
from auth.users where id::text like 'fc00000%';

create temp table t_ids (who text primary key, id uuid);
grant select, insert on t_ids to authenticated;

-- 1. Wo stehe ich? ---------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fc000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.get_my_advisor_standing() - 'tier_since',
  '{"is_advisor":true,"tier":1,"blocker":null,"kodex_ok":true,"pledge_ok":false,"admission":null}'::jsonb,
  'an advisor with the current Kodex starts on tier 1 and may ask for the conversation');
set local request.jwt.claims = '{"sub":"fc000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.get_my_advisor_standing() ->> 'blocker', 'kodex', 'the old Kodex version does not count');
set local request.jwt.claims = '{"sub":"fc000003-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.get_my_advisor_standing() ->> 'blocker', 'not_advisor', 'a founder without the advisor role cannot ask');
set local request.jwt.claims = '{"sub":"fc000004-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.get_my_advisor_standing() ->> 'blocker', 'founder_only', 'an account from a programme code cannot ask');

-- 2. Anfragen --------------------------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fc000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.request_advisor_admission(array['sales'], repeat('x', 30), repeat('y', 30))$$,
  '42501', 'admission_kodex', 'without the current Kodex there is no request');
set local request.jwt.claims = '{"sub":"fc000003-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.request_advisor_admission(array['sales'], repeat('x', 30), repeat('y', 30))$$,
  '42501', 'admission_not_advisor', 'a founder cannot ask');
set local request.jwt.claims = '{"sub":"fc000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.request_advisor_admission(array['astrology'], repeat('x', 30), repeat('y', 30))$$,
  '23514', null, 'only the ten topic fields are accepted');
select extensions.throws_ok($$select public.request_advisor_admission(array['sales', 'legal', 'team', 'brand'], repeat('x', 30), repeat('y', 30))$$,
  '23514', null, 'at most three topic fields');
select extensions.throws_ok($$select public.request_advisor_admission(array['sales'], 'kurz', repeat('y', 30))$$,
  '23514', null, 'the profile needs a few sentences');
select extensions.throws_ok($$select public.request_advisor_admission(array['sales'], repeat('x', 30), repeat('y', 30), 'javascript:alert(1)')$$,
  '23514', null, 'a link must be a web address');
insert into t_ids values ('A', public.request_advisor_admission(array['sales', 'finance', 'sales'], ' Zehn Jahre Vertrieb im Mittelstand. ', 'Ich hoere erst zu, dann frage ich nach.', 'https://example.com/anna'));
select extensions.is((select topics from public.advisor_admissions where id = (select id from t_ids where who = 'A')),
  array['finance', 'sales'], 'topics are de-duplicated');
select extensions.throws_ok($$select public.request_advisor_admission(array['sales'], repeat('x', 30), repeat('y', 30))$$,
  '42501', 'admission_open', 'only one open request at a time');
select extensions.is((select count(*)::int from public.advisor_admissions), 1, 'the person sees her own request');
set local request.jwt.claims = '{"sub":"fc000005-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select count(*)::int from public.advisor_admissions), 0, 'nobody sees someone else''s request');
select extensions.throws_ok($$select * from public.advisor_admission_notes$$, '42501', null, 'notes are not readable for members');
select extensions.throws_ok($$insert into public.advisor_tiers (user_id, tier) values ('fc000005-0000-4000-8000-000000000000', 3)$$,
  '42501', null, 'nobody sets a tier directly');
select extensions.throws_ok($$select public.admin_advisor_admissions()$$, '42501', 'not_platform_admin', 'members cannot read the waiting list');
select extensions.throws_ok($$select public.admin_decide_admission((select id from t_ids where who = 'A'), 'admitted')$$,
  '42501', 'not_platform_admin', 'members cannot decide');
select extensions.throws_ok($$select public.admin_set_advisor_tier('fc000005-0000-4000-8000-000000000000', 3::smallint, 'ich will das so')$$,
  '42501', 'not_platform_admin', 'members cannot promote themselves');
select extensions.throws_ok($$select public.accept_expert_pledge()$$, '42501', 'not_admitted', 'the pledge needs tier 2');

-- 3. Admin: Warteliste, Notiz, spaeter -------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fc000007-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(jsonb_array_length(public.admin_advisor_admissions('open')), 1, 'the admin sees the open request');
select extensions.is(public.admin_advisor_admissions('open') -> 0 ->> 'email', 'adv-a@example.com', 'with an address to arrange the conversation');
select public.admin_set_admission_note((select id from t_ids where who = 'A'), 'Termin am Montag, sehr klar in der Haltung.');
select extensions.is(public.admin_advisor_admissions('open') -> 0 ->> 'note', 'Termin am Montag, sehr klar in der Haltung.', 'the note is kept');
select extensions.is(public.admin_decide_admission((select id from t_ids where who = 'A'), 'later') ->> 'status', 'later', 'later keeps the request waiting');
set local request.jwt.claims = '{"sub":"fc000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.ok(public.get_my_advisor_standing()::text not like '%Montag%', 'the person never sees the note');
select extensions.is(public.get_my_advisor_standing() ->> 'blocker', 'open', 'a postponed request still counts as open');

-- 4. Aufnehmen -------------------------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fc000007-0000-4000-8000-000000000000","role":"authenticated"}';
select public.admin_decide_admission((select id from t_ids where who = 'A'), 'admitted', 'Schön, dass du dabei bist.');
select extensions.throws_ok($$select public.admin_decide_admission((select id from t_ids where who = 'A'), 'declined', repeat('z', 50), 'stance')$$,
  '55000', 'admission_already_decided', 'a decision is not overwritten');
reset role;
select extensions.is((select tier from public.advisor_tiers where user_id = 'fc000001-0000-4000-8000-000000000000'), 2::smallint, 'admitted means tier 2');
select extensions.is((select from_tier || '>' || to_tier || ':' || reason from public.advisor_tier_events where user_id = 'fc000001-0000-4000-8000-000000000000'),
  '1>2:Aufnahmegespraech', 'the change is recorded with a reason');
select extensions.is((select path from public.in_app_notices where recipient_user_id = 'fc000001-0000-4000-8000-000000000000' and kind = 'expert_admission_decided'),
  '/advisor/anbieten', 'the person gets a notice that leads to her page');
set local role authenticated;
set local request.jwt.claims = '{"sub":"fc000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.get_my_advisor_standing() ->> 'blocker', 'already_admitted', 'once admitted there is nothing to ask for');
select public.accept_expert_pledge();
select public.accept_expert_pledge();
select extensions.ok((public.get_my_advisor_standing() ->> 'pledge_ok')::boolean, 'tier 2 can give the pledge');
reset role;
select extensions.is((select count(*)::int from public.consent_events where user_id = 'fc000001-0000-4000-8000-000000000000' and kind = 'expert_pledge'),
  1, 'giving the pledge twice records it once, with its own kind');

-- 5. Absagen ---------------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fc000005-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids values ('E', public.request_advisor_admission(array['team'], repeat('e', 30), repeat('e', 30)));
set local request.jwt.claims = '{"sub":"fc000006-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids values ('F', public.request_advisor_admission(array['brand'], repeat('f', 30), repeat('f', 30)));
set local request.jwt.claims = '{"sub":"fc000007-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.admin_decide_admission((select id from t_ids where who = 'E'), 'declined', repeat('z', 50))$$,
  '22023', 'admission_decline_reason_required', 'a refusal needs a reason');
select extensions.throws_ok($$select public.admin_decide_admission((select id from t_ids where who = 'E'), 'declined', 'Passt nicht.', 'not_yet')$$,
  '22023', 'admission_message_required', 'a refusal needs a few sentences');
select public.admin_decide_admission((select id from t_ids where who = 'E'), 'declined',
  'Danke für das offene Gespräch. Uns fehlt noch Erfahrung mit Teams in der Gründung. Melde dich gern wieder.', 'not_yet');
select public.admin_decide_admission((select id from t_ids where who = 'F'), 'declined',
  'Danke für das Gespräch. Deine Art, über Gründerinnen zu sprechen, passt nicht zu unserem Kodex.', 'stance');
set local request.jwt.claims = '{"sub":"fc000005-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.get_my_advisor_standing() ->> 'blocker', 'wait', '"not yet" means waiting');
select extensions.is((public.get_my_advisor_standing() -> 'admission' ->> 'retry_after')::date,
  ((now() at time zone 'Europe/Berlin')::date + interval '6 months')::date, 'six months, set by the tool');
set local request.jwt.claims = '{"sub":"fc000006-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.get_my_advisor_standing() ->> 'blocker', 'closed', '"stance" allows no automatic new request');
select extensions.ok(public.get_my_advisor_standing() -> 'admission' ->> 'message' like 'Danke%', 'the person reads the reasons');

-- 6. Direkt Fachperson, Stufe setzen ---------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fc000008-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids values ('H', public.request_advisor_admission(array['legal'], repeat('h', 30), repeat('h', 30)));
set local request.jwt.claims = '{"sub":"fc000007-0000-4000-8000-000000000000","role":"authenticated"}';
select public.admin_decide_admission((select id from t_ids where who = 'H'), 'direct_expert');
select extensions.is(jsonb_path_query_array(public.admin_advisor_tiers(), '$[*].name'), '["Anna Advisor", "Hanna Hilfe"]'::jsonb,
  'tiers 2 and 3, sorted by name');
select extensions.throws_ok($$select public.admin_set_advisor_tier('fc000008-0000-4000-8000-000000000000', 1::smallint, 'kurz')$$,
  '22023', 'advisor_tier_reason_required', 'changing a tier needs a reason');
select public.admin_set_advisor_tier('fc000008-0000-4000-8000-000000000000', 1::smallint, 'Pakete passen nicht zum Kodex');
select extensions.throws_ok($$select public.admin_set_advisor_tier('fc000003-0000-4000-8000-000000000000', 2::smallint, 'ist eigentlich Advisor')$$,
  '42501', 'admission_not_advisor', 'only people with the advisor role get a tier');
reset role;
select extensions.is((select count(*)::int from public.advisor_tier_events where user_id = 'fc000008-0000-4000-8000-000000000000'), 2,
  'promotion and demotion are both in the history');
select extensions.ok(not exists (select 1 from public.advisor_tiers where user_id = 'fc000008-0000-4000-8000-000000000000'), 'back to tier 1');

-- 7. Zurueckziehen, Notizen aufraeumen, ohne Konto ------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fc000009-0000-4000-8000-000000000000","role":"authenticated"}';
select public.request_advisor_admission(array['product'], repeat('i', 30), repeat('i', 30));
select public.withdraw_my_advisor_admission();
select extensions.ok(public.get_my_advisor_standing() ->> 'blocker' is null, 'after withdrawing a new request is possible');
select extensions.throws_ok($$select public.purge_expired_admission_notes()$$, '42501', null, 'members cannot run the clean-up');
reset role;
update public.advisor_admissions set decided_at = now() - interval '13 months' where id = (select id from t_ids where who = 'A');
select extensions.is(public.purge_expired_admission_notes(), '{"deletedAdmissionNotes": 1}'::jsonb, 'notes go twelve months after the decision');
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select extensions.throws_ok($$select public.get_my_advisor_standing()$$, '42501', null, 'nothing without an account');

select * from extensions.finish();
rollback;
