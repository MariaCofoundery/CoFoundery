\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(26);

-- Die Psychologie des Gruendens oeffentlich (20270710120000).
--   G: Plattform-Admin, M: Mitglied ohne Admin-Rechte.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now() - interval '30 days', now()
from (values
  ('0f10000d-0000-4000-8000-000000000000'::uuid, 'pg@example.com'),
  ('0f10000c-0000-4000-8000-000000000000'::uuid, 'pm@example.com')
) v(id, email);
insert into public.platform_admins (user_id) values ('0f10000d-0000-4000-8000-000000000000');
create temp table t_ids (who text primary key, id uuid);
grant select, insert, update on t_ids to authenticated, anon;
-- Seit 20270712120000 sind sechs Workshops veroeffentlicht; diese Suite prueft das Tor mit eigenen Faellen.
update public.m2f_offers set status = 'draft' where status = 'published';
-- Ein veroeffentlichter Workshop mit interner Notiz, ein Entwurf.
update public.m2f_offers set status = 'published', published_at = now(), internal_note = 'GEHEIM intern' where number = 3;
insert into t_ids select 'pub', id from public.m2f_offers where number = 3;
insert into t_ids select 'draft', id from public.m2f_offers where number = 4;
create temp table t_s (who text primary key, slug text);
grant select on t_s to authenticated, anon;
insert into t_s select 'pub', slug from public.m2f_offers where number = 3;
insert into t_s select 'draft', slug from public.m2f_offers where number = 4;

-- Rechte
select ok(has_function_privilege('anon', 'public.public_m2f_catalog()', 'execute'), 'anon darf den oeffentlichen Katalog fragen');
select ok(has_function_privilege('anon', 'public.submit_m2f_public_request(uuid, text, text, text, text, text)', 'execute'), 'anon darf anfragen');
select ok(not has_function_privilege('anon', 'public.admin_m2f_public_requests(text)', 'execute'), 'anon liest keine Anfragen');
select ok(not has_function_privilege('authenticated', 'public.m2f_formats_json()', 'execute'), 'Hilfsfunktion nur intern');
select ok(not has_table_privilege('anon', 'public.m2f_public_requests', 'select'), 'Tabelle fuer anon zu');
select ok(not has_table_privilege('authenticated', 'public.m2f_public_requests', 'select'), 'Tabelle fuer Mitglieder zu');
select is((select count(*)::int from public.m2f_offer_formats), 3, 'drei Formate');

-- Tor zu: nichts oeffentlich, keine Anfrage
set local role anon;
select is(public.public_m2f_catalog(), '{"open": false}'::jsonb, 'Tor zu: Katalog sagt nur "zu"');
select is(public.public_m2f_offer((select slug from t_s where who = 'pub')), null, 'Tor zu: kein Workshop');
select throws_ok($$ select public.submit_m2f_public_request(null, 'Lea Probe', 'lea@example.com', 'team', null, 'Wir streiten seit Wochen ueber dasselbe Thema.') $$,
  '42501', 'offers_closed', 'Tor zu: keine Anfrage');
reset role;

update public.platform_switches set enabled = true where key = 'offers_public';

-- Tor auf: nur Veroeffentlichtes, ohne Interna
set local role anon;
select is((select count(*)::int from jsonb_array_elements(public.public_m2f_catalog() -> 'offers')), 1, 'nur der veroeffentlichte Workshop');
select ok(position('GEHEIM' in public.public_m2f_catalog()::text) = 0 and position('GEHEIM' in public.public_m2f_offer((select slug from t_s where who = 'pub'))::text) = 0,
  'interne Notiz nie oeffentlich');
select ok(public.public_m2f_offer((select slug from t_s where who = 'pub')) -> 'leads' is null, 'keine Leitungen oeffentlich');
select is(public.public_m2f_offer((select slug from t_s where who = 'draft')), null, 'Entwurf bleibt verborgen');
select is(jsonb_array_length(public.public_m2f_catalog() -> 'formats'), 3, 'Formate im Katalog');

-- Anfragen ohne Konto
select throws_ok($$ select public.submit_m2f_public_request(null, 'Lea Probe', 'keine-adresse', 'team', null, 'Wir streiten seit Wochen ueber dasselbe Thema.') $$,
  '22023', 'offer_public_invalid', 'E-Mail muss wie eine aussehen');
select throws_ok($$ select public.submit_m2f_public_request((select id from t_ids where who = 'draft'), 'Lea Probe', 'lea@example.com', 'team', null, 'Wir streiten seit Wochen ueber dasselbe Thema.') $$,
  '22023', 'offer_public_invalid', 'nicht zu einem Entwurf');
select lives_ok($$ select public.submit_m2f_public_request((select id from t_ids where who = 'pub'), ' Lea Probe ', 'Lea@Example.com', 'team', 'Startup Lea', 'Wir streiten seit Wochen ueber dasselbe Thema.') $$,
  'Anfrage ohne Konto geht');
select lives_ok($$ select public.submit_m2f_public_request(null, 'Lea Probe', 'lea@example.com', 'program', null, 'Noch eine Frage zu einer Reihe fuer unser Programm.') $$, 'zweite');
select lives_ok($$ select public.submit_m2f_public_request(null, 'Lea Probe', 'lea@example.com', 'self', null, 'Und eine dritte Nachricht, ganz ehrlich.') $$, 'dritte');
select throws_ok($$ select public.submit_m2f_public_request(null, 'Lea Probe', 'LEA@example.com', 'self', null, 'Die vierte am selben Tag ist zu viel.') $$,
  '22023', 'offer_public_limit', 'hoechstens drei je Adresse und Tag');
reset role;

select is((select email from public.m2f_public_requests where offer_id = (select id from t_ids where who = 'pub')), 'lea@example.com', 'Adresse klein und ohne Leerzeichen gespeichert');
select is((select count(*)::int from public.in_app_notices where kind = 'offer_public_request_new' and recipient_user_id = '0f10000d-0000-4000-8000-000000000000'), 3,
  'das Team bekommt einen Hinweis je Anfrage');

-- Admin
set local role authenticated;
set local request.jwt.claims = '{"sub":"0f10000c-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.admin_m2f_public_requests('open') $$, '42501', 'not_platform_admin', 'Mitglied liest keine Anfragen');
set local request.jwt.claims = '{"sub":"0f10000d-0000-4000-8000-000000000000","role":"authenticated"}';
select is(jsonb_array_length(public.admin_m2f_public_requests('open')), 3, 'Admin sieht die offenen Anfragen');
select public.admin_save_m2f_format('begleitung', 'Begleitung', 'drei Termine', array['eins', ' ', 'zwei'], 120000, true);
reset role;
select ok((select highlighted from public.m2f_offer_formats where key = 'begleitung')
          and not exists (select 1 from public.m2f_offer_formats where key <> 'begleitung' and highlighted)
          and (select details from public.m2f_offer_formats where key = 'begleitung') = array['eins', 'zwei'],
  'nur ein Vorschlag, leere Zeilen fallen weg');

select * from finish();
rollback;
