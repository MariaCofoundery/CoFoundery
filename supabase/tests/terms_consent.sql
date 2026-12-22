\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(30);

-- Zustimmung zu den Nutzungsbedingungen (20270706120000): erst ab der ersten Fassung, eigene Art member_terms mit
-- Fassungsnummer, Pflicht nur bei der Anfrage an eine Fachperson; spaetere Fassungen: Korrektur oder neue Zustimmung.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now(), now()
from (values
  ('fb00001a-0000-4000-8000-000000000000'::uuid, 'ta@example.com'),
  ('fb00001b-0000-4000-8000-000000000000'::uuid, 'tm@example.com')
) v(id, email);
insert into public.platform_admins (user_id) values ('fb00001a-0000-4000-8000-000000000000');

select ok(not has_function_privilege('anon', 'public.get_my_terms_status()', 'execute')
  and not has_function_privilege('anon', 'public.accept_terms(integer)', 'execute'), 'ohne Konto nichts');
select ok(not has_function_privilege('authenticated', 'public.has_accepted_terms(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.current_terms_version()', 'execute'), 'Hilfsfunktionen nicht direkt aufrufbar');
select throws_ok($$ insert into public.legal_text_versions (text_key, state, version_no, body, published_at, requires_consent)
  values ('imprint', 'published', 99, 'x', now(), true) $$, '23514', null, 'Zustimmung nur bei den Nutzungsbedingungen');

-- Entwurf: niemand muss zustimmen
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb00001b-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_my_terms_status() -> 'required_version', 'null'::jsonb, 'solange Entwurf: keine Fassung');
select is((public.get_my_terms_status() ->> 'accepted')::boolean, true, 'und nichts offen');
select throws_ok($$ select public.accept_terms(1) $$, '22023', 'terms_version_mismatch', 'einem Entwurf stimmt man nicht zu');
select throws_ok($$ select public.send_expert_request('fb00001a-0000-4000-8000-000000000000', 'office_hours', null, null, 'Ich brauche Hilfe beim Finanzplan, bitte.', null) $$,
  '42501', 'expert_unavailable', 'Anfrage ohne Fassung: keine Zustimmung noetig');

-- Admin veroeffentlicht Fassung 1: verlangt immer eine Zustimmung
set local request.jwt.claims = '{"sub":"fb00001a-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.admin_publish_legal_text('terms', null), 1, 'Fassung 1');
select is(public.admin_legal_texts() -> 'terms' -> 'history' -> 0 -> 'requires_consent', 'true'::jsonb, 'Fassung 1 verlangt Zustimmung');
select is(public.admin_legal_texts() -> 'terms' ->> 'accepted_count', '0', 'noch niemand');

set local request.jwt.claims = '{"sub":"fb00001b-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_my_terms_status() -> 'required_version', '1'::jsonb, 'Mitglied: Fassung 1 gilt');
select is((public.get_my_terms_status() ->> 'accepted')::boolean, false, 'noch nicht zugestimmt');
select throws_ok($$ select public.send_expert_request('fb00001a-0000-4000-8000-000000000000', 'office_hours', null, null, 'Ich brauche Hilfe beim Finanzplan, bitte.', null) $$,
  '42501', 'terms_required', 'Anfrage nur nach Zustimmung');
select throws_ok($$ select public.accept_terms(2) $$, '22023', 'terms_version_mismatch', 'nur der geltenden Fassung');
select lives_ok($$ select public.accept_terms(1) $$, 'zustimmen');
select lives_ok($$ select public.accept_terms(1) $$, 'zweimal ist einmal');
select throws_ok($$ select public.send_expert_request('fb00001a-0000-4000-8000-000000000000', 'office_hours', null, null, 'Ich brauche Hilfe beim Finanzplan, bitte.', null) $$,
  '42501', 'expert_unavailable', 'danach geht es an der Zustimmung vorbei');
reset role;
select is((select count(*) from public.consent_events where user_id = 'fb00001b-0000-4000-8000-000000000000' and kind = 'member_terms'
  and text_version = 'nutzungsbedingungen-1'), 1::bigint, 'eine Zeile im Protokoll, mit Fassung');

-- Fassung 2 als kleine Korrektur, Fassung 3 als inhaltliche Aenderung
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb00001a-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.admin_save_legal_draft('terms', 'Korrigiert.') $$, 'neuer Entwurf');
select throws_ok($$ select public.admin_publish_legal_text('terms', null) $$, '22023', 'legal_text_consent_choice', 'ab Fassung 2 muss man waehlen');
select throws_ok($$ select public.admin_publish_legal_text('terms', null, true) $$, '22023', 'legal_text_note_required', 'neue Zustimmung braucht "Was ist neu?"');
select is(public.admin_publish_legal_text('terms', 'Tippfehler', false), 2, 'Fassung 2 als Korrektur');
select is(public.admin_legal_texts() -> 'terms' ->> 'accepted_count', '1', 'Zustimmung zu Fassung 1 zaehlt weiter');
set local request.jwt.claims = '{"sub":"fb00001b-0000-4000-8000-000000000000","role":"authenticated"}';
select is((public.get_my_terms_status() ->> 'accepted')::boolean, true, 'nach einer Korrektur nichts Neues');
set local request.jwt.claims = '{"sub":"fb00001a-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.admin_save_legal_draft('terms', 'Neue Regel.') $$, 'noch ein Entwurf');
select is(public.admin_publish_legal_text('terms', 'Neue Regel zu Folgeauftraegen', true), 3, 'Fassung 3 mit neuer Zustimmung');
set local request.jwt.claims = '{"sub":"fb00001b-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_my_terms_status(), jsonb_build_object('required_version', 3, 'accepted', false, 'accepted_before', true,
  'change_note', 'Neue Regel zu Folgeauftraegen'), 'Mitglied sieht, was neu ist');
reset role;

select throws_ok($$ update public.legal_text_versions set requires_consent = false where text_key = 'terms' and version_no = 1 $$,
  '55000', 'legal_text_published_frozen', 'die Wahl bleibt, wie sie war');
select ok((select body like '%### Nutzungsbedingungen%Sobald unsere Nutzungsbedingungen gelten%' from public.legal_text_versions
  where text_key = 'privacy' and state = 'draft'), 'Datenschutz: Entwurf mit dem neuen Absatz');
select ok((select body not like '%Sobald unsere Nutzungsbedingungen gelten%' from public.legal_text_versions
  where text_key = 'privacy' and state = 'published' and version_no = 1), 'oeffentlich noch Fassung 1');

select * from finish();
rollback;
