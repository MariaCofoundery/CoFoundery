\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(42);

-- Profil und Pakete der Fachleute (20270630120000).
--   A: Advisor Stufe 2, F: Fachperson Stufe 3, O: Advisor Stufe 1, M: Mitglied, G: Plattform-Admin.
-- Die Tests halten fest: Ohne Tor sieht kein Mitglied etwas; sichtbar nur mit Stufe, Zusage, ohne Pause und Sperre;
-- Pakete nur ab Stufe 3 und nur freigegeben; die alte Freigabe bleibt sichtbar, bis die neue freigegeben ist.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now() - interval '30 days', now()
from (values
  ('fe00000a-0000-4000-8000-000000000000'::uuid, 'ea@example.com'),
  ('fe00000f-0000-4000-8000-000000000000'::uuid, 'ef@example.com'),
  ('fe000001-0000-4000-8000-000000000000'::uuid, 'eo@example.com'),
  ('fe00000c-0000-4000-8000-000000000000'::uuid, 'em@example.com'),
  ('fe00000d-0000-4000-8000-000000000000'::uuid, 'eg@example.com')
) v(id, email);
update public.person_core set display_name = 'Anna Advisor' where user_id = 'fe00000a-0000-4000-8000-000000000000';
insert into public.platform_admins (user_id) values ('fe00000d-0000-4000-8000-000000000000');
insert into public.advisor_tiers (user_id, tier) values
  ('fe00000a-0000-4000-8000-000000000000', 2), ('fe00000f-0000-4000-8000-000000000000', 3);
-- Fachleute haben die Advisor-Rolle (seit 20270713120000 ein eigener Grund, sonst unsichtbar).
insert into public.profiles (user_id, roles) select user_id, array['advisor']::text[] from public.advisor_tiers
  on conflict (user_id) do update set roles = array(select distinct r from unnest(coalesce(public.profiles.roles, '{}') || array['advisor']) r);
insert into public.consent_events (user_id, kind, action, actor_user_id, text_version)
select id, 'expert_pledge', 'granted', id, public.current_expert_pledge_version()
from (values ('fe00000a-0000-4000-8000-000000000000'::uuid)) v(id);

create temp table t_ids (who text primary key, id uuid);
grant select, insert, update on t_ids to authenticated, anon;
create temp table t_out (v jsonb);
grant select, insert, delete on t_out to authenticated;

-- Direkt liest niemand fremde Zeilen; Anonyme duerfen die Funktion gar nicht aufrufen.
select ok(not has_function_privilege('anon', 'public.get_expert_profile(uuid)', 'execute'), 'anon: kein Profil');
select ok(not has_function_privilege('authenticated', 'public.experts_visible()', 'execute'), 'Torfrage nur intern');

set local role authenticated;

-- Stufe 1 hat kein Profil.
set local request.jwt.claims = '{"sub":"fe000001-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.save_my_expert_profile(array['strategy'], repeat('x', 50), array['de'], false) $$,
  '42501', 'not_admitted', 'Stufe 1 legt kein Profil an');

-- A legt ein Profil an; falsche Felder werden abgewiesen.
set local request.jwt.claims = '{"sub":"fe00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.save_my_expert_profile(array['astrologie'], repeat('x', 50), array['de'], false) $$,
  '22023', 'expert_profile_invalid', 'nur Themenfelder aus der Liste');
select throws_ok($$ select public.save_my_expert_profile(array['strategy'], repeat('x', 50), array['de'], true, 30::smallint, 'weekly', 'http://kalender.example') $$,
  '22023', 'expert_profile_invalid', 'Sprechstunde nur mit https-Kalenderlink');
select lives_ok($$ select public.save_my_expert_profile(array['strategy', 'team'], 'Ich helfe Teams, ihre Rollen und Entscheidungen zu klaeren.', array['de', 'en'], true, 30::smallint, 'biweekly', 'https://kalender.example/anna') $$,
  'Stufe 2 legt ein Profil an');
select is((public.get_my_expert_profile()->'hidden_reasons'), '["gate"]'::jsonb, 'eigener Stand: nur das Tor fehlt');

-- Tor zu: Mitglieder sehen nichts, die Person selbst und Admins sehen die Vorschau.
set local request.jwt.claims = '{"sub":"fe00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_expert_profile('fe00000a-0000-4000-8000-000000000000'), null, 'Tor zu: Mitglied sieht nichts');
select is((select count(*) from public.advisor_public_profiles)::int, 0, 'Mitglied liest keine fremde Profilzeile');
set local request.jwt.claims = '{"sub":"fe00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select is((public.get_expert_profile('fe00000a-0000-4000-8000-000000000000')->>'preview')::boolean, true, 'eigene Vorschau');
set local request.jwt.claims = '{"sub":"fe00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select is((public.get_expert_profile('fe00000a-0000-4000-8000-000000000000')->>'name'), 'Anna Advisor', 'Admin sieht die Vorschau');

-- Das Tor oeffnen nur Admins.
set local request.jwt.claims = '{"sub":"fe00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.admin_set_platform_switch('experts_visible', true) $$, '42501', 'not_platform_admin', 'Mitglied oeffnet kein Tor');
set local request.jwt.claims = '{"sub":"fe00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.admin_set_platform_switch('experts_visible', true) $$, 'Admin oeffnet das Tor');

set local request.jwt.claims = '{"sub":"fe00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is((public.get_expert_profile('fe00000a-0000-4000-8000-000000000000')->>'helps_with'),
  'Ich helfe Teams, ihre Rollen und Entscheidungen zu klaeren.', 'Tor offen: Mitglied sieht Stufe 2 mit Zusage');
select is((public.get_expert_profile('fe00000a-0000-4000-8000-000000000000')->'hidden_reasons'), '[]'::jsonb, 'Mitglied sieht keine Gruende');

-- Ohne Zusage nicht sichtbar (F hat keine).
set local request.jwt.claims = '{"sub":"fe00000f-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.save_my_expert_profile(array['finance'], 'Ich helfe bei Businessplan, Finanzierung und Foerderantraegen.', array['de'], false) $$, 'F legt ein Profil an');
set local request.jwt.claims = '{"sub":"fe00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_expert_profile('fe00000f-0000-4000-8000-000000000000'), null, 'ohne Zusage nicht sichtbar');

-- Pause: weg; mit abgelaufenem Enddatum wieder da.
set local request.jwt.claims = '{"sub":"fe00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.set_my_expert_pause(true, current_date - 3) $$, '22023', 'expert_pause_invalid', 'Enddatum nicht in der Vergangenheit');
select lives_ok($$ select public.set_my_expert_pause(true, null) $$, 'A pausiert');
set local request.jwt.claims = '{"sub":"fe00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_expert_profile('fe00000a-0000-4000-8000-000000000000'), null, 'pausiert: nicht sichtbar');
set local role postgres;
update public.advisor_public_profiles set pause_until = current_date - 1 where user_id = 'fe00000a-0000-4000-8000-000000000000';
set local role authenticated;
select isnt(public.get_expert_profile('fe00000a-0000-4000-8000-000000000000'), null, 'Pause abgelaufen: wieder sichtbar');

-- Pakete: Bedingungen noetig, vollstaendig, hoechstens drei.
set local request.jwt.claims = '{"sub":"fe00000a-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids values ('p1', public.save_my_package_draft(null, 'Rollen-Klaerung', null, null, null, null, null, null, null, array['team']));
select throws_ok($$ select public.submit_my_package((select id from t_ids where who = 'p1')) $$, '42501', 'expert_terms_required', 'ohne Bedingungen keine Pruefung');
select lives_ok($$ select public.accept_expert_terms() $$, 'Bedingungen bestaetigt');
select throws_ok($$ select public.submit_my_package((select id from t_ids where who = 'p1')) $$, '22023', 'expert_package_incomplete', 'unvollstaendig keine Pruefung');
select lives_ok($$ select public.save_my_package_draft((select id from t_ids where who = 'p1'), 'Rollen-Klaerung',
  'Ihr wisst, wer was entscheidet und wo es knirscht.', 'Teams mit zwei bis vier Gruendenden', 'Vorab ein Fragebogen, dann 90 Minuten online, danach eine Seite Zusammenfassung.',
  '90 Minuten', 45000, 'plus_vat', 'Keine Rechtsberatung, keine Vertragspruefung.', array['team']) $$, 'Entwurf vervollstaendigt');
select lives_ok($$ select public.submit_my_package((select id from t_ids where who = 'p1')) $$, 'zur Pruefung');
select throws_ok($$ select public.save_my_package_draft((select id from t_ids where who = 'p1'), 'Neu', null, null, null, null, null, null, null, array['team']) $$,
  '55000', 'expert_package_in_review', 'waehrend der Pruefung keine Aenderung');
insert into t_ids values ('p2', public.save_my_package_draft(null, 'Zweites Paket', null, null, null, null, null, null, null, array['team']));
insert into t_ids values ('p3', public.save_my_package_draft(null, 'Drittes Paket', null, null, null, null, null, null, null, array['team']));
select throws_ok($$ select public.save_my_package_draft(null, 'Viertes Paket', null, null, null, null, null, null, null, array['team']) $$,
  '54000', 'expert_package_limit', 'hoechstens drei Pakete');

-- Pruefung: nur Admins, Rueckgabe nur mit Hinweis.
select throws_ok($$ select public.admin_expert_packages('review') $$, '42501', 'not_platform_admin', 'Fachperson sieht keine Pruefliste');
set local request.jwt.claims = '{"sub":"fe00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select is(jsonb_array_length(public.admin_expert_packages('review')), 1, 'Admin sieht das Paket in Pruefung');
select is((public.admin_attention_breakdown()->>'packages')::int, 1, 'Admin-Herz zaehlt Pakete in Pruefung');
select throws_ok($$ select public.admin_review_package((select (public.admin_expert_packages('review')->0->'version'->>'id')::uuid), 'return', 'kurz') $$,
  '22023', 'expert_review_note_required', 'Rueckgabe braucht einen Hinweis');
select lives_ok($$ select public.admin_review_package((select (public.admin_expert_packages('review')->0->'version'->>'id')::uuid), 'approve') $$, 'freigegeben');

-- Stufe 2: Paket freigegeben, aber noch nicht sichtbar. Stufe 3: sichtbar.
set local request.jwt.claims = '{"sub":"fe00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(jsonb_array_length(public.get_expert_profile('fe00000a-0000-4000-8000-000000000000')->'packages'), 0, 'Stufe 2: keine Pakete sichtbar');
set local role postgres;
update public.advisor_tiers set tier = 3 where user_id = 'fe00000a-0000-4000-8000-000000000000';
select is((select count(*) from public.in_app_notices where kind = 'expert_package_reviewed' and recipient_user_id = 'fe00000a-0000-4000-8000-000000000000')::int,
  1, 'Hinweis an die Person');
set local role authenticated;
select is((public.get_expert_profile('fe00000a-0000-4000-8000-000000000000')->'packages'->0->>'title'), 'Rollen-Klaerung', 'Stufe 3: freigegebenes Paket sichtbar');

-- Neue Fassung: die alte bleibt sichtbar, bis die neue freigegeben ist.
set local request.jwt.claims = '{"sub":"fe00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.save_my_package_draft((select id from t_ids where who = 'p1'), 'Rollen und Anteile',
  'Ihr wisst, wer was entscheidet und wo es knirscht.', 'Teams mit zwei bis vier Gruendenden', 'Vorab ein Fragebogen, dann 90 Minuten online, danach eine Seite Zusammenfassung.',
  '90 Minuten', 52000, 'plus_vat', 'Keine Rechtsberatung, keine Vertragspruefung.', array['team']) $$, 'neue Fassung als Entwurf');
set local request.jwt.claims = '{"sub":"fe00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is((public.get_expert_profile('fe00000a-0000-4000-8000-000000000000')->'packages'->0->>'price_net_cents')::int, 45000, 'alte Fassung bleibt sichtbar');

-- Offline und Sperre: weg.
set local request.jwt.claims = '{"sub":"fe00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.set_my_package_offline((select id from t_ids where who = 'p1'), true) $$, 'offline genommen');
set local request.jwt.claims = '{"sub":"fe00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(jsonb_array_length(public.get_expert_profile('fe00000a-0000-4000-8000-000000000000')->'packages'), 0, 'offline: nicht sichtbar');
set local role postgres;
insert into public.moderation_actions (id, user_id, level, kind, reason, message, status, ends_at, created_by)
values ('fe100000-0000-4000-8000-000000000001', 'fe00000a-0000-4000-8000-000000000000', 4, 'suspension', 'Grund intern, lang genug',
        'Nachricht an die Person, lang genug fuer die Pruefung.', 'active', now() + interval '7 days', 'fe00000d-0000-4000-8000-000000000000');
insert into public.account_restrictions (user_id, kind, until, action_id)
values ('fe00000a-0000-4000-8000-000000000000', 'suspended', now() + interval '7 days', 'fe100000-0000-4000-8000-000000000001');
set local role authenticated;
select is(public.get_expert_profile('fe00000a-0000-4000-8000-000000000000'), null, 'gesperrt: nicht sichtbar');
set local request.jwt.claims = '{"sub":"fe00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.save_my_expert_profile(array['strategy'], repeat('x', 50), array['de'], false) $$,
  '42501', 'account_restricted', 'gesperrt: kein Schreiben');

select * from extensions.finish();
rollback;
