\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(17);

-- Datenschutz in den Rechtstexten (20270705120000): Fassung 1 ist der bisherige Text der Seite; interne Notizen ("%%")
-- sieht nur der Admin - get_legal_text liefert sie fuer keinen Text aus.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', 'fb00000e-0000-4000-8000-000000000000', 'authenticated', 'authenticated', 'lp@example.com', '', now(), '{}', '{}', now(), now());
insert into public.platform_admins (user_id) values ('fb00000e-0000-4000-8000-000000000000');

select ok((select count(*) = 1 from public.legal_text_versions where text_key = 'privacy' and state = 'published' and version_no = 1), 'Datenschutz: Fassung 1');
select ok((select body ~ '(^|\n)%% LEGAL REVIEW REQUIRED' from public.legal_text_versions where text_key = 'privacy' and version_no = 1), 'die Pruefhinweise stehen als Notizen im Text');
select is(public.legal_text_public_body(E'a\n%% weg\n%%\n\nb\n%%bleibt'), E'a\n\nb\n%%bleibt', 'Notizzeilen fallen weg, nur mit %% am Zeilenanfang');
select ok(not has_function_privilege('anon', 'public.legal_text_public_body(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.legal_text_public_body(text)', 'execute'), 'Hilfsfunktion nicht direkt aufrufbar');

set local role anon;
select is(public.get_legal_text('privacy') ->> 'state', 'published', 'oeffentlich die Fassung');
select ok(public.get_legal_text('privacy') ->> 'body' like '%Quelle: [https://www.e-recht24.de](https://www.e-recht24.de)%', 'Quellenzeile von eRecht24 steht');
select ok(public.get_legal_text('privacy') ->> 'body' like 'Diese Datenschutzerklärung beschreibt%Stand: 19. Dezember 2026%# Teil A%## 26 · Kontakt%', 'Einleitung, Stand, Teile und Abschnitte');
select ok(public.get_legal_text('privacy') ->> 'body' !~ '(^|\n)%%' and public.get_legal_text('privacy') ->> 'body' not like '%LEGAL REVIEW%', 'ohne Notizen');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"fb00000e-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(public.admin_legal_texts() -> 'privacy' -> 'published' ->> 'body' ~ '(^|\n)%% LEGAL REVIEW REQUIRED', 'Admin sieht die Notizen');
select lives_ok($$ select public.admin_save_legal_draft('privacy', E'Stand: 1. Januar 2027\n\n%% Anwaeltin fragen\nNeuer Absatz.') $$, 'Admin speichert einen Datenschutz-Entwurf');
select is(public.admin_publish_legal_text('privacy', 'Neuer Absatz'), 2, 'veroeffentlicht als Fassung 2');
select lives_ok($$ select public.admin_save_legal_draft('terms', E'# Teil A\n%% intern: Haftung klaeren\nText.') $$, 'Notiz im Entwurf der Nutzungsbedingungen');
reset role;

set local role anon;
select is(public.get_legal_text('privacy') -> 'version_no', '2'::jsonb, 'oeffentlich Fassung 2');
select is(public.get_legal_text('privacy') ->> 'body', E'Stand: 1. Januar 2027\n\nNeuer Absatz.', 'ohne die Notiz');
select is(public.get_legal_text('terms') ->> 'state', 'draft', 'Nutzungsbedingungen weiter als Entwurf lesbar');
select is(public.get_legal_text('terms') ->> 'body', E'# Teil A\nText.', 'auch der oeffentliche Entwurf ohne Notiz');
reset role;

select throws_ok($$ update public.legal_text_versions set body = 'x' where text_key = 'privacy' and version_no = 1 $$, '55000', 'legal_text_published_frozen', 'Fassung 1 bleibt, wie sie ist');

select * from finish();
rollback;
