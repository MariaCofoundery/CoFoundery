\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(44);

-- Einladen und Herkunft (20270626120000). A ladet ein (altes Konto, Name "Lena Brandt"), B..I sind neue Konten,
-- G ist Plattform-Admin. Die Tests halten die Datenschutz-Zusagen fest: Einladende sehen nur Klicks und Anmeldungen
-- (ab drei), nie Namen und nie Aktivitaet; ohne Konto gibt es nur den Vornamen und das auch nur mit Namensanzeige.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', created, now()
from (values
  ('fb000001-0000-4000-8000-000000000000'::uuid, 'inv-a@example.com', now() - interval '10 days'),
  ('fb000002-0000-4000-8000-000000000000'::uuid, 'inv-b@example.com', now()),
  ('fb000003-0000-4000-8000-000000000000'::uuid, 'inv-c@example.com', now()),
  ('fb000004-0000-4000-8000-000000000000'::uuid, 'inv-d@example.com', now()),
  ('fb000005-0000-4000-8000-000000000000'::uuid, 'inv-e@example.com', now()),
  ('fb000006-0000-4000-8000-000000000000'::uuid, 'inv-f@example.com', now()),
  ('fb000007-0000-4000-8000-000000000000'::uuid, 'inv-g@example.com', now() - interval '100 days'),
  ('fb000008-0000-4000-8000-000000000000'::uuid, 'inv-h@example.com', now()),
  ('fb000009-0000-4000-8000-000000000000'::uuid, 'inv-i@example.com', now())
) v(id, email, created);
insert into public.person_core (user_id, display_name) values ('fb000001-0000-4000-8000-000000000000', 'Lena Brandt')
on conflict (user_id) do update set display_name = excluded.display_name;
insert into public.platform_admins (user_id) values ('fb000007-0000-4000-8000-000000000000');

-- Codes merken (als postgres gelesen, fuer alle Rollen lesbar).
create temp table t_codes (who text primary key, code text, link_id uuid);
grant select on t_codes to anon, authenticated;

-- 1. A bekommt einen Link -------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.ensure_my_invite_link() ->> 'state', 'ok', 'A gets a link');
reset role;
insert into t_codes select 'A', code, id from public.invite_links where user_id = 'fb000001-0000-4000-8000-000000000000';
select extensions.ok((select code from t_codes where who = 'A') ~ '^[A-HJKMNP-Z2-9]{8}$', 'the code has eight unambiguous characters');
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.ensure_my_invite_link() ->> 'code', (select code from t_codes where who = 'A'), 'asking again returns the same code');

-- 2. Andere sehen den Link nicht --------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fb000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select count(*)::int from public.invite_links), 0, 'others cannot read anyone''s link');

-- 3. Ohne Konto: Einladungsseite --------------------------------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select extensions.is(public.open_invite_landing((select code from t_codes where who = 'A')) - 'own',
  '{"state":"open","name":"Lena"}'::jsonb, 'without an account: open, first name only');
select extensions.is(public.open_invite_landing('quatsch') ->> 'state', 'unavailable', 'an unknown code reveals nothing');
select extensions.is(public.open_invite_landing(' ' || lower(left((select code from t_codes where who = 'A'), 4)) || '-' ||
  lower(right((select code from t_codes where who = 'A'), 4))) ->> 'state', 'open', 'case, spaces and dashes are ignored');
reset role;
select extensions.is((select sum(clicks)::int from public.invite_link_clicks), 2, 'each visit counts one click, without personal data');

-- Der eigene Link zaehlt keinen Klick.
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select public.open_invite_landing((select code from t_codes where who = 'A'));
reset role;
select extensions.is((select sum(clicks)::int from public.invite_link_clicks), 2, 'opening one''s own link counts no click');

-- Die Startseite fragt den Namen noch einmal ab, ohne einen zweiten Klick zu zaehlen.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select public.open_invite_landing((select code from t_codes where who = 'A'), false);
reset role;
select extensions.is((select sum(clicks)::int from public.invite_link_clicks), 2, 'the start page repeats the name without counting a click');

-- Namensanzeige aus: kein Name.
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select public.set_my_invite_name_visibility(false);
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select extensions.ok(public.open_invite_landing((select code from t_codes where who = 'A')) -> 'name' = 'null'::jsonb,
  'with the name switched off the page shows no name');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select public.set_my_invite_name_visibility(true);

-- 4. Einloesen -------------------------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fb000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.ok(public.claim_signup_invite((select code from t_codes where who = 'A')), 'a new account claims an invitation');
select extensions.ok(not public.claim_signup_invite((select code from t_codes where who = 'A')), 'claiming twice changes nothing');
reset role;
select extensions.is((select source || ':' || (invite_link_id is not null)::text from public.signup_sources
  where user_id = 'fb000002-0000-4000-8000-000000000000'), 'invite:true', 'the source is stored with the link');

set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000003-0000-4000-8000-000000000000","role":"authenticated"}';
select public.ensure_my_invite_link();
reset role;
insert into t_codes select 'C', code, id from public.invite_links where user_id = 'fb000003-0000-4000-8000-000000000000';
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.ok(not public.claim_signup_invite((select code from t_codes where who = 'C')), 'an older account cannot claim');
set local request.jwt.claims = '{"sub":"fb000003-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.ok(not public.claim_signup_invite((select code from t_codes where who = 'C')), 'nobody claims their own link');

-- 5. Zahlen fuer Einladende ---------------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.ok(public.get_my_invite_stats() -> 'signups' = 'null'::jsonb, 'below three sign-ups the number stays hidden');
select extensions.is((public.get_my_invite_stats() ->> 'clicks')::int, 3, 'clicks are always shown');
set local request.jwt.claims = '{"sub":"fb000004-0000-4000-8000-000000000000","role":"authenticated"}';
select public.claim_signup_invite((select code from t_codes where who = 'A'));
set local request.jwt.claims = '{"sub":"fb000005-0000-4000-8000-000000000000","role":"authenticated"}';
select public.claim_signup_invite((select code from t_codes where who = 'A'));
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((public.get_my_invite_stats() ->> 'signups')::int, 3, 'from three sign-ups the number shows');
select extensions.is((select array_agg(k order by k) from jsonb_object_keys(public.get_my_invite_stats()) k),
  array['clicks', 'signups'], 'inviters get only clicks and sign-ups: no names, no activity');

-- 6. Sperren durch Admins ------------------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fb000007-0000-4000-8000-000000000000","role":"authenticated"}';
select public.admin_set_invite_link_disabled((select link_id from t_codes where who = 'A'), true);
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select extensions.is(public.open_invite_landing((select code from t_codes where who = 'A')) ->> 'state', 'unavailable', 'a blocked link looks like an unknown one');
select extensions.is(public.check_invite_code_for_signup((select code from t_codes where who = 'A')), 'unavailable', 'a blocked link allows no sign-up without beta code');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000006-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.ok(not public.claim_signup_invite((select code from t_codes where who = 'A')), 'a blocked link cannot be claimed');
set local request.jwt.claims = '{"sub":"fb000007-0000-4000-8000-000000000000","role":"authenticated"}';
reset role;
update public.invite_links set disabled_at = null, disabled_by = null where code = (select code from t_codes where who = 'A');

-- 7. Admin-Uebersicht ----------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.admin_signup_sources()$$, '42501', 'not_platform_admin', 'only platform admins see the overview');
set local request.jwt.claims = '{"sub":"fb000007-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select (e ->> 'signups')::int from jsonb_array_elements(public.admin_signup_sources() -> 'by_source') e where e ->> 'source' = 'invite'),
  3, 'admins see sign-ups per source');
select extensions.is((select (e ->> 'signups')::int from jsonb_array_elements(public.admin_signup_sources() -> 'by_inviter') e where e ->> 'name' = 'Lena Brandt'),
  3, 'admins see sign-ups per inviter, with the name');

-- 8. Laufendes Programm: kein Link -----------------------------------------------------------------------------------------
reset role;
insert into public.founder_teams (id, name, team_context) values ('fb200001-0000-4000-8000-000000000000', 'Programmteam', 'pre_founder');
insert into public.founder_team_members (team_id, user_id) values ('fb200001-0000-4000-8000-000000000000', 'fb000001-0000-4000-8000-000000000000');
insert into public.advisor_orgs (id, name) values ('fb300001-0000-4000-8000-000000000000', 'Beispiel-Accelerator');
insert into public.team_programs (id, org_id, team_id, status, access_ends_at)
values ('fb400001-0000-4000-8000-000000000000', 'fb300001-0000-4000-8000-000000000000', 'fb200001-0000-4000-8000-000000000000', 'active', now() + interval '30 days');
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.ensure_my_invite_link(), '{"state":"paused"}'::jsonb, 'during a running program there is no link');
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select extensions.is(public.open_invite_landing((select code from t_codes where who = 'A')) ->> 'state', 'unavailable', 'an older link rests during the program');
reset role;
update public.team_programs set access_ends_at = now() - interval '1 day' where id = 'fb400001-0000-4000-8000-000000000000';
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000001-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.ensure_my_invite_link() ->> 'state', 'ok', 'after the program the link is back');

-- 9. Frage im Einstieg -----------------------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fb000006-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.set_my_signup_source('podcast'), 'podcast', 'the answer is stored');
select extensions.is(public.set_my_signup_source('search'), 'podcast', 'a stored source is never overwritten');
set local request.jwt.claims = '{"sub":"fb000008-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.set_my_signup_source('quatsch')$$, '22023', 'invalid_signup_source', 'unknown answers are refused');
select extensions.is(public.set_my_signup_source('invite', lower((select code from t_codes where who = 'A'))), 'invite', 'a typed code counts like the link');
reset role;
select extensions.ok((select invite_link_id is not null from public.signup_sources where user_id = 'fb000008-0000-4000-8000-000000000000'), 'the typed code is tied to the link');
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000009-0000-4000-8000-000000000000","role":"authenticated"}';
select public.set_my_signup_source('invite', 'FALSCH99');
reset role;
select extensions.is((select source || ':' || (invite_link_id is null)::text from public.signup_sources where user_id = 'fb000009-0000-4000-8000-000000000000'),
  'invite:true', 'a wrong code still counts as invited, without a link');

-- 10. Eigene Herkunft im Konto -------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.get_my_signup_source() ->> 'inviter_name', 'Lena', 'the invited person sees who invited them');
select extensions.is((select count(*)::int from public.signup_sources), 1, 'everyone reads only their own source');

-- 11. Grenze: 20 Anmeldungen je Link in 30 Tagen --------------------------------------------------------------------------
reset role;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', ('fb1' || lpad(n::text, 5, '0') || '-0000-4000-8000-000000000000')::uuid, 'authenticated', 'authenticated',
  'inv-bulk-' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 20) n;
insert into public.signup_sources (user_id, source, invite_link_id)
select ('fb1' || lpad(n::text, 5, '0') || '-0000-4000-8000-000000000000')::uuid, 'invite',
  (select id from public.invite_links where code = (select code from t_codes where who = 'C'))
from generate_series(1, 20) n;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select extensions.is(public.check_invite_code_for_signup((select code from t_codes where who = 'C')), 'full', 'after 20 sign-ups in 30 days a link is full');
reset role;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', 'fb000010-0000-4000-8000-000000000000', 'authenticated', 'authenticated', 'inv-j@example.com', '', now(), '{}', '{}', now(), now());
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000010-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.ok(not public.claim_signup_invite((select code from t_codes where who = 'C')), 'a full link cannot be claimed');

-- 12. Kodex ---------------------------------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fb000002-0000-4000-8000-000000000000","role":"authenticated"}';
select public.accept_community_code('kodex-2026-12-18');
select extensions.ok(public.has_accepted_community_code('kodex-2026-12-18'), 'the code of conduct is confirmed');
select public.accept_community_code('kodex-2026-12-18');
reset role;
select extensions.is((select count(*)::int from public.consent_events where user_id = 'fb000002-0000-4000-8000-000000000000' and kind = 'community_code'),
  1, 'confirming the same version twice records it once');
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.accept_community_code('irgendwas')$$, '22023', 'invalid_text_version', 'only real text versions are recorded');
reset role;
select extensions.lives_ok($$insert into public.consent_events (user_id, kind, action) values ('fb000002-0000-4000-8000-000000000000', 'team_share', 'granted')$$,
  'all earlier kinds of consent stay allowed');

-- 13. Ohne Konto keine eigenen Funktionen -----------------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select extensions.throws_ok($$select public.ensure_my_invite_link()$$, '42501', null, 'without an account there is no own link');

select * from extensions.finish();
rollback;
