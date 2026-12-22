\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(21);

-- Rechtstexte im Admin (20270704120000): ein Entwurf je Text, nummerierte Fassungen, die sich nie mehr aendern;
-- oeffentlich die neueste Fassung, der Entwurf nur, solange es keine gibt; schreiben nur Admins.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now(), now()
from (values
  ('fb00000d-0000-4000-8000-000000000000'::uuid, 'lg@example.com'),
  ('fb00000c-0000-4000-8000-000000000000'::uuid, 'lm@example.com')
) v(id, email);
insert into public.platform_admins (user_id) values ('fb00000d-0000-4000-8000-000000000000');

select ok(not has_table_privilege('anon', 'public.legal_text_versions', 'select'), 'kein Tabellenzugriff');
select ok(has_function_privilege('anon', 'public.get_legal_text(text)', 'execute'), 'lesen geht ohne Konto');
select ok(not has_function_privilege('anon', 'public.admin_save_legal_draft(text, text)', 'execute'), 'anon schreibt nichts');

-- Startfassungen
set local role anon;
select is(public.get_legal_text('terms') ->> 'state', 'draft', 'Nutzungsbedingungen: Entwurf, solange es keine Fassung gibt');
select ok(public.get_legal_text('terms') ->> 'body' like '# Teil A%Made2Found ist nicht Vertragspartei%', 'Teil A und B aus dem Entwurf');
select is(public.get_legal_text('imprint') ->> 'state', 'published', 'Impressum: Fassung 1');
select ok(public.get_legal_text('imprint') ->> 'body' like '%Am Juliusturm 89%', 'mit Anschrift');
select is(public.get_legal_text('privacy'), null, 'Datenschutz noch nicht hier');
reset role;

-- Mitglied: nichts
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.admin_save_legal_draft('imprint', 'Fremder Text') $$, '42501', 'not_admin', 'Mitglied aendert nichts');
select throws_ok($$ select public.admin_legal_texts() $$, '42501', 'not_admin', 'und sieht die Admin-Sicht nicht');

-- Admin: neuer Entwurf fuers Impressum bleibt privat, Veroeffentlichen macht Fassung 2
set local request.jwt.claims = '{"sub":"fb00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.admin_save_legal_draft('imprint', 'Neues Impressum, Fassung zwei.') $$, 'Entwurf speichern');
select lives_ok($$ select public.admin_save_legal_draft('imprint', 'Neues Impressum, Fassung zwei, korrigiert.') $$, 'Entwurf ueberschreiben');
select is((select count(*) from jsonb_array_elements(public.admin_legal_texts() -> 'imprint' -> 'history')), 1::bigint, 'Verlauf: eine Fassung');
reset role;
set local role anon;
select ok(public.get_legal_text('imprint') ->> 'body' like '%Am Juliusturm 89%', 'oeffentlich noch die alte Fassung');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.admin_publish_legal_text('imprint', 'Neue Anschrift'), 2, 'veroeffentlicht als Fassung 2');
select is(public.admin_legal_texts() -> 'imprint' -> 'draft', 'null'::jsonb, 'Entwurf ist jetzt die Fassung');
select throws_ok($$ select public.admin_publish_legal_text('imprint', null) $$, '22023', 'legal_text_no_draft', 'ohne Entwurf nichts zu veroeffentlichen');
select throws_ok($$ select public.admin_save_legal_draft('privacy', 'Noch nicht hier') $$, '22023', 'legal_text_invalid', 'Datenschutz noch nicht bearbeitbar');
reset role;
select is(public.get_legal_text('imprint') -> 'version_no', '2'::jsonb, 'oeffentlich Fassung 2');

-- Fassungen sind eingefroren
select throws_ok($$ update public.legal_text_versions set body = 'heimlich' where text_key = 'imprint' and version_no = 1 $$,
  '55000', 'legal_text_published_frozen', 'eine Fassung aendert sich nie mehr');

select lives_ok($$ delete from auth.users where id = 'fb00000d-0000-4000-8000-000000000000' $$, 'Admin-Konto loeschen geht, die Fassung bleibt ohne Namen');

select * from finish();
rollback;
