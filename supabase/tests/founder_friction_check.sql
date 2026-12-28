\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(16);

-- Unabhaengig von lokalen Klickdaten: leer anfangen (rollback stellt alles wieder her).
delete from public.friction_check_counters;
delete from public.friction_check_responses;
delete from public.friction_check_mail_brake;

-- ---------------------------------------------------------------------------
-- Founder Friction Check (Migration 20270717120000, 28.12.2026)
--
-- GEPRUEFT WIRD: Zaehler kennen nur Namen und Tage. Antworten speichern nur IDs und den Tag - keine Person, keine
-- Uhrzeit, keine Adresse. Niemand ausser dem Server schreibt, niemand ausser Admins liest, und auch die nur in Summe.
-- ---------------------------------------------------------------------------

select extensions.is(
  (select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'friction_check_responses'
     and (column_name ~ '(user|email|ip|account|profile|session|created_at|name)' )),
  0, 'the stored answers have no column that could point to a person or a time of day');

select extensions.ok(not has_function_privilege('anon', 'public.friction_check_count(text)', 'execute'), 'browsers cannot count directly');
select extensions.ok(not has_function_privilege('authenticated', 'public.friction_check_submit(jsonb)', 'execute'), 'accounts cannot write answers directly');
select extensions.ok(not has_function_privilege('anon', 'public.friction_check_mail_allowed(text)', 'execute'), 'the mail brake is server-only');
select extensions.ok(not has_table_privilege('authenticated', 'public.friction_check_responses', 'select'), 'nobody reads the rows');
select extensions.ok(not has_function_privilege('anon', 'public.admin_friction_check_stats(date)', 'execute'), 'no statistics without an account');

-- Zaehlen: bekannte Namen ja, alles andere wird still verworfen.
select public.friction_check_count('start');
select public.friction_check_count('start');
select public.friction_check_count('b1_reibung');
select public.friction_check_count(null);
select extensions.is((select n from public.friction_check_counters where event = 'start' and day = (now() at time zone 'Europe/Berlin')::date), 2, 'a known step is counted per day');
select extensions.is((select count(*)::int from public.friction_check_counters where event not in ('start')), 0, 'an answer id is never a counter');

-- Antworten mit Ja.
select extensions.ok(public.friction_check_submit('{"content_version":"2.0.0","stage":"solo","goal":"goal_test","answers":{"identity":"b1_reibung","courage":"shared_skip"},"focus":"identity","need":"reflexion","q1":"b1_q1_anerkennen","q2":"b1_q2_satz","pattern":null}'::jsonb), 'a consented answer is stored');
select extensions.ok(not public.friction_check_submit('{"content_version":"2.0.0","stage":"solo","answers":{"identity":"Ich heisse Anna"}}'::jsonb), 'free text never gets in');
select extensions.ok(not public.friction_check_submit('{"content_version":"2.0.0","stage":"solo","answers":{"email":"b1_reibung"}}'::jsonb), 'unknown keys never get in');
select extensions.ok(not public.friction_check_submit('{"content_version":"2.0.0","stage":"ceo","answers":{}}'::jsonb), 'unknown stages never get in');
select extensions.is((select count(*)::int from public.friction_check_responses), 1, 'only the valid answer was stored');

-- Mailbremse: drei je Adresse und Tag.
select public.friction_check_mail_allowed(repeat('a', 64));
select public.friction_check_mail_allowed(repeat('a', 64));
select public.friction_check_mail_allowed(repeat('a', 64));
select extensions.ok(not public.friction_check_mail_allowed(repeat('a', 64)), 'the fourth mail to the same address on one day is refused');
select extensions.ok(public.friction_check_mail_allowed(repeat('b', 64)), 'another address is fine');

-- Auswertung: nur Admins.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','f7170000-0000-4000-8000-000000000001','authenticated','authenticated','jemand@example.test','',now(),'{}','{}',now(),now());
set local role authenticated;
set local request.jwt.claims = '{"sub":"f7170000-0000-4000-8000-000000000001","role":"authenticated"}';
select extensions.throws_ok($$select public.admin_friction_check_stats(null)$$, '42501', 'admin_required', 'a normal account gets no statistics');

select * from extensions.finish();
rollback;
