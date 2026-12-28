\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(34);

-- Angebote von Made2Found (20270709120000).
--   G: Plattform-Admin (leitet), M: Mitglied mit Team, P: Programm-Koordination, X: Mitglied ohne Bedingungen, A: Advisor Stufe 2.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now() - interval '30 days', now()
from (values
  ('0f00000d-0000-4000-8000-000000000000'::uuid, 'og@example.com'),
  ('0f00000c-0000-4000-8000-000000000000'::uuid, 'om@example.com'),
  ('0f00000b-0000-4000-8000-000000000000'::uuid, 'op@example.com'),
  ('0f00000e-0000-4000-8000-000000000000'::uuid, 'ox@example.com'),
  ('0f00000a-0000-4000-8000-000000000000'::uuid, 'oa@example.com')
) v(id, email);
update public.person_core set display_name = 'Gina Team' where user_id = '0f00000d-0000-4000-8000-000000000000';
insert into public.platform_admins (user_id) values ('0f00000d-0000-4000-8000-000000000000');
insert into public.advisor_tiers (user_id, tier) values ('0f00000a-0000-4000-8000-000000000000', 2);
create temp table t_ids (who text primary key, id uuid);
grant select, insert, update on t_ids to authenticated;
insert into public.founder_teams (name, team_context) values ('Team Om', 'existing_team');
insert into t_ids select 'team', id from public.founder_teams where name = 'Team Om';
insert into public.founder_team_members (team_id, user_id) select id, '0f00000c-0000-4000-8000-000000000000' from t_ids where who = 'team';
insert into public.advisor_orgs (name) values ('Programm Op');
insert into t_ids select 'org', id from public.advisor_orgs where name = 'Programm Op';
insert into public.advisor_org_members (org_id, user_id, role, status) select id, '0f00000b-0000-4000-8000-000000000000', 'coordinator', 'active' from t_ids where who = 'org';
insert into public.advisor_org_members (org_id, user_id, role, status) select id, '0f00000c-0000-4000-8000-000000000000', 'advisor', 'active' from t_ids where who = 'org';

-- Nutzungsbedingungen Fassung 1 gilt; M und P haben zugestimmt, X nicht.
set local role authenticated;
set local request.jwt.claims = '{"sub":"0f00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select public.admin_publish_legal_text('terms', null);
set local request.jwt.claims = '{"sub":"0f00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select public.accept_terms(1);
set local request.jwt.claims = '{"sub":"0f00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select public.accept_terms(1);
reset role;

-- Seit 20270712120000 sind sechs Workshops veroeffentlicht; diese Suite prueft das Tor mit eigenen Faellen.
update public.m2f_offers set status = 'draft' where status = 'published';
-- Rechte und Entwuerfe
select ok(not has_function_privilege('anon', 'public.get_m2f_offers()', 'execute'), 'anon: kein Katalog');
select ok(not has_function_privilege('authenticated', 'public.offers_visible()', 'execute'), 'Torfrage nur intern');
select ok(not has_function_privilege('authenticated', 'public.m2f_offer_leads_json(uuid)', 'execute'), 'Hilfsfunktion nur intern');
select is((select count(*)::int from public.m2f_offers where status = 'draft' and number between 1 and 40), 40, 'die 40 Themen kommen als Entwuerfe');
select is((select count(*)::int from public.m2f_offers where summary ilike '%Begerow%' or title ilike '%Begerow%' or focus ilike '%Begerow%'), 0,
  'Markus Begerow steht nur in der internen Notiz');
select is((select count(*)::int from public.m2f_offers where summary ilike '%Früherer Titel%'), 0, 'frueherer Titel nur intern');

set local role authenticated;

-- Admin legt an, veroeffentlicht, traegt sich als Leitung ein
set local request.jwt.claims = '{"sub":"0f00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.admin_save_m2f_offer(null, 'workshop', 'Gross Und Falsch!', null, null, 'Titel', null, 'Eine kurze Beschreibung.', null, array['teams'], array['online'], null, null, null) $$,
  '22023', 'offer_invalid', 'Kurzname nur klein, Ziffern und Bindestrich');
select throws_ok($$ select public.admin_save_m2f_offer(null, 'workshop', 'streit-aber-richtig', null, null, 'Titel', null, 'Eine kurze Beschreibung.', null, array['teams'], array['online'], null, null, null) $$,
  '23505', 'offer_slug_taken', 'Kurzname nur einmal');
insert into t_ids select 'offer', public.admin_save_m2f_offer(null, 'workshop', 'probe-workshop', 41::smallint, 'team', 'Probe-Workshop', 'Probe',
  'Ein Workshop zum Ausprobieren.', 'Ablauf in drei Schritten.', array['teams', 'programs'], array['online'], '3 Stunden', 'ab 199 Euro je Team', 'Nur intern: Preis pruefen');
select lives_ok($$ select public.admin_set_m2f_offer_status((select id from t_ids where who = 'offer'), 'published') $$, 'veroeffentlichen');
select throws_ok($$ select public.admin_set_m2f_offer_leads((select id from t_ids where who = 'offer'), array['0f00000c-0000-4000-8000-000000000000'::uuid]) $$,
  '22023', 'offer_lead_invalid', 'ein beliebiges Mitglied kann nicht als Leitung eingetragen werden');
select lives_ok($$ select public.admin_set_m2f_offer_leads((select id from t_ids where who = 'offer'), array['0f00000d-0000-4000-8000-000000000000'::uuid, '0f00000a-0000-4000-8000-000000000000'::uuid]) $$,
  'Team und Advisor koennen leiten');
select is((public.get_m2f_offer('wuerdest-du-mit-dir-selbst-gruenden')->>'preview')::boolean, true, 'Admin sieht Entwuerfe als Vorschau, auch bei geschlossenem Tor');

-- Tor zu: Mitglieder sehen nichts
set local request.jwt.claims = '{"sub":"0f00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_m2f_offers(), '[]'::jsonb, 'Tor zu: leerer Katalog');
select is(public.get_m2f_offer('probe-workshop'), null, 'Tor zu: kein Angebot');
select throws_ok($$ select public.send_m2f_offer_request((select id from t_ids where who = 'offer'), 'self', null, null, repeat('a', 30), 'either', null) $$,
  '42501', 'offer_unavailable', 'Tor zu: keine Anfrage');
select throws_ok($$ select count(*) from public.m2f_offers $$, '42501', null, 'Mitglied liest die Tabelle nicht direkt');

reset role;
update public.platform_switches set enabled = true where key = 'offers_visible';
set local role authenticated;

-- Tor offen: nur Veroeffentlichtes, ohne Interna
set local request.jwt.claims = '{"sub":"0f00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(jsonb_array_length(public.get_m2f_offers()), 1, 'nur das veroeffentlichte Angebot');
select is(public.get_m2f_offer('wuerdest-du-mit-dir-selbst-gruenden'), null, 'Entwurf bleibt fuer Mitglieder unsichtbar');
select ok(not (public.get_m2f_offer('probe-workshop') ? 'internal_note'), 'keine interne Notiz an Mitglieder');
select is(public.get_m2f_offer('probe-workshop')->'leads'->0->>'name', 'Gina Team', 'Leitung mit Namen');
select is((public.get_m2f_offers_led_by('0f00000d-0000-4000-8000-000000000000')->0->>'slug'), 'probe-workshop', 'Fachleute-Profil: leitet Workshops');

-- Anfragen
select throws_ok($$ select public.send_m2f_offer_request((select id from t_ids where who = 'offer'), 'self', null, null, 'zu kurz', 'either', null) $$,
  '22023', 'offer_request_invalid', 'Nachricht mindestens 20 Zeichen');
select throws_ok($$ select public.send_m2f_offer_request((select id from t_ids where who = 'offer'), 'program', null, (select id from t_ids where who = 'org'), repeat('a', 30), 'either', null) $$,
  '22023', 'offer_request_invalid', 'fuer ein Programm nur aus der Koordination');
select lives_ok($$ select public.send_m2f_offer_request((select id from t_ids where who = 'offer'), 'team', (select id from t_ids where who = 'team'), null, 'Wir wuerden das gern im Februar machen.', 'onsite', 3::smallint) $$,
  'Anfrage fuer das eigene Team');
select throws_ok($$ select public.send_m2f_offer_request((select id from t_ids where who = 'offer'), 'self', null, null, repeat('b', 30), 'either', null) $$,
  '23505', 'offer_request_duplicate', 'nicht zweimal gleichzeitig dasselbe Angebot');
select is((public.get_my_m2f_offer_requests()->0->>'team_name'), 'Team Om', 'eigene Anfrage mit Teamname');
select is((select count(*)::int from public.m2f_offer_requests), 1, 'eigene Zeile lesbar (Export)');
insert into t_ids select 'req', id from public.m2f_offer_requests;

set local request.jwt.claims = '{"sub":"0f00000e-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.send_m2f_offer_request((select id from t_ids where who = 'offer'), 'self', null, null, repeat('c', 30), 'either', null) $$,
  '42501', 'terms_required', 'ohne Nutzungsbedingungen keine Anfrage');
select is((select count(*)::int from public.m2f_offer_requests), 0, 'fremde Anfragen nicht lesbar');

set local request.jwt.claims = '{"sub":"0f00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.send_m2f_offer_request((select id from t_ids where who = 'offer'), 'program', null, (select id from t_ids where who = 'org'), 'Fuer unsere Kohorte im Maerz, etwa zehn Teams.', 'either', 25::smallint) $$,
  'Programm-Koordination fragt fuer das Programm an');

-- Admin antwortet, Notiz bleibt beim Team
set local request.jwt.claims = '{"sub":"0f00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*)::int from public.in_app_notices where recipient_user_id = '0f00000d-0000-4000-8000-000000000000' and kind = 'offer_request_new'), 2,
  'das Team erfaehrt jede Anfrage in der App');
select lives_ok($$ select public.admin_set_m2f_offer_request_note((select id from t_ids where who = 'req'), 'Rueckruf Montag') $$, 'Notiz');
select lives_ok($$ select public.admin_answer_m2f_offer_request((select id from t_ids where who = 'req'), 'in_contact', 'Ich melde mich per Mail.') $$, 'Antwort');

set local request.jwt.claims = '{"sub":"0f00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(not (public.get_my_m2f_offer_requests()->0 ? 'note') and public.get_my_m2f_offer_requests()->0->>'reply' = 'Ich melde mich per Mail.',
  'Person sieht die Antwort, nie die Notiz');

select * from finish();
rollback;
