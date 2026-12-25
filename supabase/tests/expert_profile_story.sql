\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(16);

-- Fachleute-Profil neu (20270708120000): Titelzeile, Satz, Ueber mich, Was ich mitbringe, eigener Satz.
--   A: Advisor Stufe 2 mit Profil, O: Advisor Stufe 1, M: Mitglied, G: Plattform-Admin mit Profil (Stufe 3).
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now() - interval '30 days', now()
from (values
  ('fb00000a-0000-4000-8000-000000000000'::uuid, 'sa@example.com'),
  ('fb000001-0000-4000-8000-000000000000'::uuid, 'so@example.com'),
  ('fb00000c-0000-4000-8000-000000000000'::uuid, 'sm@example.com'),
  ('fb00000d-0000-4000-8000-000000000000'::uuid, 'sg@example.com')
) v(id, email);
insert into public.platform_admins (user_id) values ('fb00000d-0000-4000-8000-000000000000');
insert into public.advisor_tiers (user_id, tier) values
  ('fb00000a-0000-4000-8000-000000000000', 2), ('fb00000d-0000-4000-8000-000000000000', 3);
insert into public.advisor_public_profiles (user_id, topics, helps_with, languages) values
  ('fb00000a-0000-4000-8000-000000000000', array['team'], repeat('h', 50), array['de']),
  ('fb00000d-0000-4000-8000-000000000000', array['team'], repeat('h', 50), array['de']);

select ok(not has_function_privilege('anon', 'public.save_my_expert_story(text, text, text, text, text, text, text, text)', 'execute'), 'anon: kein Speichern');
select ok(has_function_privilege('authenticated', 'public.save_my_expert_story(text, text, text, text, text, text, text, text)', 'execute'), 'Angemeldete duerfen aufrufen, die Funktion prueft die Stufe');

set local role authenticated;

set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.save_my_expert_story('T', null, null, null, null, null, null, null) $$,
  '42501', 'not_admitted', 'Stufe 1 hat keinen Steckbrief');

set local request.jwt.claims = '{"sub":"fb00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.save_my_expert_story(repeat('t', 91), null, null, null, null, null, null, null) $$,
  '22023', 'expert_profile_invalid', 'Titelzeile hoechstens 90 Zeichen');
select throws_ok($$ select public.save_my_expert_story(null, null, repeat('u', 1501), null, null, null, null, null) $$,
  '22023', 'expert_profile_invalid', 'Ueber mich hoechstens 1500 Zeichen');
select throws_ok($$ select public.save_my_expert_story(null, null, null, null, null, null, null, repeat('q', 281)) $$,
  '22023', 'expert_profile_invalid', 'eigener Satz hoechstens 280 Zeichen');
select lives_ok($$ select public.save_my_expert_story('  Coachin fuer Gruendungsteams ', 'Ich begleite Teams.', 'Meine Geschichte.', 'B.Sc.', '', 'Accelerator', 'Rollenspiele', 'Ein Satz.') $$,
  'Stufe 2 speichert den Steckbrief');
select is((select headline from public.advisor_public_profiles where user_id = 'fb00000a-0000-4000-8000-000000000000'), 'Coachin fuer Gruendungsteams', 'Leerzeichen am Rand fallen weg');
select is((select background_training from public.advisor_public_profiles where user_id = 'fb00000a-0000-4000-8000-000000000000'), null, 'leeres Feld wird null, erscheint also nicht');
select is((public.get_my_expert_profile()->'profile'->>'about'), 'Meine Geschichte.', 'eigener Stand enthaelt Ueber mich');
select is((public.get_expert_profile('fb00000a-0000-4000-8000-000000000000')->'background'->>'experience'), 'Accelerator', 'Vorschau enthaelt Was ich mitbringe');
select is((public.get_expert_profile('fb00000a-0000-4000-8000-000000000000')->>'platform_team')::boolean, false, 'kein Team von Made2Found');

-- Tor zu: ein Mitglied sieht weiterhin nichts, auch nicht die neuen Felder.
set local request.jwt.claims = '{"sub":"fb00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_expert_profile('fb00000a-0000-4000-8000-000000000000'), null, 'Tor zu: Mitglied sieht nichts');
select throws_ok($$ select public.save_my_expert_story('T', null, null, null, null, null, null, null) $$,
  '42501', 'not_admitted', 'Mitglied ohne Stufe speichert nichts');

-- Wer zum Team von Made2Found gehoert, steht offen am Profil.
set local request.jwt.claims = '{"sub":"fb00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select is((public.get_expert_profile('fb00000d-0000-4000-8000-000000000000')->>'platform_team')::boolean, true, 'Admin-Fachperson ist als Team von Made2Found erkennbar');

-- Ohne Profilzeile gibt es nichts zu ergaenzen.
reset role;
delete from public.advisor_public_profiles where user_id = 'fb00000d-0000-4000-8000-000000000000';
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.save_my_expert_story('T', null, null, null, null, null, null, null) $$,
  '22023', 'expert_profile_missing', 'erst das Profil, dann der Steckbrief');

select * from finish();
rollback;
