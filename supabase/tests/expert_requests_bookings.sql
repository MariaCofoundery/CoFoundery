\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(65);

-- Tuer Fachleute: Vorschlaege, Anfragen, Buchungen, Rueckmeldungen, Erinnerung und Auto-Pause (20270701120000).
--   F: Fachperson Stufe 3 mit Paket, A: Advisor Stufe 2 mit Sprechstunde, M und N: Mitglieder, G: Plattform-Admin.
-- Die Tests halten fest: Tor zu = keine Vorschlaege und keine Anfragen (ausser fuer Admins); eine Anfrage zeigt der
-- Fachperson Name, Team und Text und oeffnet erst mit dem Annehmen ein Gespraech; Absage braucht einen Satz; Buchung
-- nur aus angenommener Paket-Anfrage; Rueckmeldung einmal je bezahlter Buchung, ohne Note; nach fuenf Werktagen
-- pausiert das Profil von selbst; nach einer Kontoloeschung bleibt der Nachweis ohne Text.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now() - interval '30 days', now()
from (values
  ('fd00000f-0000-4000-8000-000000000000'::uuid, 'rf@example.com'),
  ('fd00000a-0000-4000-8000-000000000000'::uuid, 'ra@example.com'),
  ('fd00000c-0000-4000-8000-000000000000'::uuid, 'rm@example.com'),
  ('fd00000e-0000-4000-8000-000000000000'::uuid, 'rn@example.com'),
  ('fd00000d-0000-4000-8000-000000000000'::uuid, 'rg@example.com')
) v(id, email);
update public.person_core set display_name = 'Frieda Fach' where user_id = 'fd00000f-0000-4000-8000-000000000000';
update public.person_core set display_name = 'Mia Mitglied' where user_id = 'fd00000c-0000-4000-8000-000000000000';
insert into public.platform_admins (user_id) values ('fd00000d-0000-4000-8000-000000000000');
insert into public.advisor_tiers (user_id, tier) values
  ('fd00000f-0000-4000-8000-000000000000', 3), ('fd00000a-0000-4000-8000-000000000000', 2);
-- Fachleute haben die Advisor-Rolle (seit 20270713120000 ein eigener Grund, sonst unsichtbar).
insert into public.profiles (user_id, roles) select user_id, array['advisor']::text[] from public.advisor_tiers
  on conflict (user_id) do update set roles = array(select distinct r from unnest(coalesce(public.profiles.roles, '{}') || array['advisor']) r);
insert into public.consent_events (user_id, kind, action, actor_user_id, text_version)
select id, 'expert_pledge', 'granted', id, public.current_expert_pledge_version()
from (values ('fd00000f-0000-4000-8000-000000000000'::uuid), ('fd00000a-0000-4000-8000-000000000000'::uuid)) v(id);
insert into public.advisor_public_profiles (user_id, topics, helps_with, languages, office_hours, office_minutes, office_rhythm, calendar_url) values
  ('fd00000f-0000-4000-8000-000000000000', array['finance'], 'Ich helfe bei Finanzierung, Businessplan und Foerderantraegen.', array['de'], false, null, null, null),
  ('fd00000a-0000-4000-8000-000000000000', array['finance', 'team'], 'Ich helfe Teams, ihre erste Finanzierungsrunde vorzubereiten.', array['de'], true, 30, 'weekly', 'https://kalender.example/a');
insert into public.expert_packages (id, user_id) values ('fd0000aa-0000-4000-8000-000000000000', 'fd00000f-0000-4000-8000-000000000000');
insert into public.expert_package_versions (package_id, user_id, version_no, state, title, outcome, audience, process, duration, price_net_cents, vat_mode, limits, topics, submitted_at, reviewed_at)
values ('fd0000aa-0000-4000-8000-000000000000', 'fd00000f-0000-4000-8000-000000000000', 1, 'approved', 'Foerderantrag in zwei Wochen',
        'Ihr habt einen einreichfertigen Foerderantrag.', 'Teams vor der Gruendung', 'Auftakt, zwei Arbeitsrunden, Durchsicht.', 'zwei Wochen',
        150000, 'plus_vat', 'Keine Garantie auf Bewilligung.', array['finance'], now(), now());
insert into public.founder_teams (id, name, team_context) values ('fd0000bb-0000-4000-8000-000000000000', 'Team Mia', 'existing_team');
insert into public.founder_team_members (team_id, user_id) values ('fd0000bb-0000-4000-8000-000000000000', 'fd00000c-0000-4000-8000-000000000000');

create temp table t_ids (who text primary key, id uuid);
grant select, insert, update on t_ids to authenticated;
create temp table t_out (v jsonb);
grant select, insert, delete on t_out to authenticated, service_role;
grant select on t_ids to service_role;

-- Rechte
select ok(not has_function_privilege('anon', 'public.send_expert_request(uuid, text, uuid, uuid, text, date, text)', 'execute'), 'anon: keine Anfrage');
select ok(not has_function_privilege('anon', 'public.get_expert_directory()', 'execute'), 'anon: keine Uebersicht');
select ok(not has_function_privilege('authenticated', 'public.run_expert_request_maintenance()', 'execute'), 'Wartung nur fuer den Lauf');
select ok(not has_function_privilege('authenticated', 'public.purge_closed_expert_requests()', 'execute'), 'Aufbewahrung nur fuer den Lauf');

set local role authenticated;

-- Tor zu: Mitglieder finden und fragen nichts an.
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_expert_directory(), '[]'::jsonb, 'Tor zu: leere Uebersicht');
select is(public.suggest_experts('finance') - 'topic', '{"office":null,"package":null}'::jsonb, 'Tor zu: keine Vorschlaege');
select is(public.get_experts_door_open(), false, 'Tor zu: Tuer fuer Mitglieder zu');
select throws_ok($$ select public.send_expert_request('fd00000a-0000-4000-8000-000000000000', 'office_hours', null, null, 'Wir brauchen Hilfe bei unserer ersten Finanzierungsrunde.', null) $$,
  '42501', 'expert_unavailable', 'Tor zu: keine Anfrage');
set local request.jwt.claims = '{"sub":"fd00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select is(jsonb_array_length(public.get_expert_directory()), 2, 'Admin sieht hinter das Tor (Probelauf)');
select is(public.get_experts_door_open(), true, 'Admin: Tuer offen fuer den Probelauf');

set local role postgres;
update public.platform_switches set enabled = true where key = 'experts_visible';
set local role authenticated;

-- Uebersicht und Vorschlaege
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select array_agg(e->>'name' order by e->>'name') from jsonb_array_elements(public.get_expert_directory()) e),
  array['', 'Frieda Fach'], 'Tor offen: beide Fachleute in der Uebersicht');
select throws_ok($$ select public.suggest_experts('astrologie') $$, '22023', 'expert_topic_invalid', 'nur Themenfelder aus der Liste');
insert into t_out select public.suggest_experts('finance');
select is((select v->'package'->>'user_id' from t_out), 'fd00000f-0000-4000-8000-000000000000', 'Paket-Vorschlag: F');
select is((select v->'office'->>'user_id' from t_out), 'fd00000a-0000-4000-8000-000000000000', 'Sprechstunde: eine andere Person (A)');
set local role postgres;
select ok((select count(*) from public.advisor_public_profiles where last_suggested_at is not null) = 2, 'Datum des letzten Vorschlags gemerkt');
set local role authenticated;
delete from t_out;

-- Anfrage senden
select throws_ok($$ select public.send_expert_request('fd00000f-0000-4000-8000-000000000000', 'package', 'fd0000aa-0000-4000-8000-000000000000', null, 'zu kurz', null) $$,
  '22023', 'expert_request_invalid', 'Text mindestens 20 Zeichen');
set local request.jwt.claims = '{"sub":"fd00000e-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok($$ select public.send_expert_request('fd00000f-0000-4000-8000-000000000000', 'package', 'fd0000aa-0000-4000-8000-000000000000', 'fd0000bb-0000-4000-8000-000000000000', 'Wir brauchen Hilfe beim Foerderantrag fuer EXIST.', null) $$,
  '22023', 'expert_request_invalid', 'nur fuer das eigene Team');
select throws_ok($$ select public.send_expert_request('fd00000a-0000-4000-8000-000000000000', 'package', 'fd0000aa-0000-4000-8000-000000000000', null, 'Wir brauchen Hilfe beim Foerderantrag fuer EXIST.', null) $$,
  '42501', 'expert_unavailable', 'Paket nur bei der Person, der es gehoert');
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids select 'r1', public.send_expert_request('fd00000f-0000-4000-8000-000000000000', 'package', 'fd0000aa-0000-4000-8000-000000000000',
  'fd0000bb-0000-4000-8000-000000000000', 'Wir brauchen Hilfe beim Foerderantrag fuer EXIST.', current_date + 30, 'finance');
select isnt((select id from t_ids where who = 'r1'), null, 'M fragt das Paket an, als Team');
select throws_ok($$ select public.send_expert_request('fd00000f-0000-4000-8000-000000000000', 'package', 'fd0000aa-0000-4000-8000-000000000000', null, 'Noch eine Anfrage an dieselbe Person.', null) $$,
  '23505', 'expert_request_duplicate', 'eine offene Anfrage je Person');
select is((select count(*) from public.expert_requests)::int, 1, 'M liest die eigene Anfrage');
select is(public.suggest_experts('finance')->'package', 'null'::jsonb, 'wer schon angefragt ist, wird nicht noch einmal vorgeschlagen');
set local request.jwt.claims = '{"sub":"fd00000e-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select count(*) from public.expert_requests)::int, 0, 'N liest keine fremde Anfrage');

-- Die Fachperson sieht Name, Team und Text
set local request.jwt.claims = '{"sub":"fd00000f-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_out select public.get_my_expert_requests()->'received'->0;
select is((select v->>'team_name' from t_out), 'Team Mia', 'F sieht den Teamnamen');
select is((select v->'requester'->>'name' from t_out), 'Mia Mitglied', 'F sieht den Namen');
select is((select v->>'conversation_id' from t_out), null, 'vor dem Annehmen kein Gespraech');
select ok(exists (select 1 from public.in_app_notices where recipient_user_id = auth.uid() and kind = 'expert_request_new'), 'F bekommt einen Hinweis');
delete from t_out;

-- Antworten
select throws_ok(format($$ select public.answer_expert_request(%L, false, 'nein') $$, (select id from t_ids where who = 'r1')),
  '22023', 'expert_decline_reason_required', 'Absage braucht einen Satz');
insert into t_out select public.answer_expert_request((select id from t_ids where who = 'r1'), true);
select isnt((select v->>'conversation_id' from t_out), null, 'Annehmen oeffnet ein Gespraech');
insert into t_ids select 'c1', (v->>'conversation_id')::uuid from t_out;
delete from t_out;

set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(public.can_use_network_messaging(auth.uid()), 'M hat ein Postfach, auch ohne Netzwerk');
select is((select origin || '|' || counterpart_display_name || '|' || listing_title from public.list_network_conversations()),
  'expert_request|Frieda Fach|Foerderantrag in zwei Wochen', 'Gespraech erscheint in den Nachrichten');
select lives_ok(format($$ select public.send_network_message(%L, 'Danke! Passt euch Donnerstag?') $$, (select id from t_ids where who = 'c1')),
  'M schreibt in das Gespraech');
set local request.jwt.claims = '{"sub":"fd00000e-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(not public.can_use_network_conversation((select id from t_ids where who = 'c1')), 'N kommt nicht ins Gespraech');

-- Absage mit Satz, Zurueckziehen
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids select 'r2', public.send_expert_request('fd00000a-0000-4000-8000-000000000000', 'office_hours', null, null, 'Kurze Frage zu unserer Finanzierungsrunde.', null);
set local request.jwt.claims = '{"sub":"fd00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok(format($$ select public.answer_expert_request(%L, false, 'Gerade ausgebucht, Frieda passt besser.') $$, (select id from t_ids where who = 'r2')),
  'A sagt mit einem Satz ab');
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.suggest_experts('finance')->'office', 'null'::jsonb, 'nach einer Absage 90 Tage kein Vorschlag derselben Person');
select is((select e->>'decline_reason' from jsonb_array_elements(public.get_my_expert_requests()->'sent') e where e->>'id' = (select id::text from t_ids where who = 'r2')),
  'Gerade ausgebucht, Frieda passt besser.', 'M liest den Grund');
set local request.jwt.claims = '{"sub":"fd00000e-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids select 'r3', public.send_expert_request('fd00000a-0000-4000-8000-000000000000', 'office_hours', null, null, 'Wir haben eine Frage zur Teamaufteilung.', null);
select lives_ok(format($$ select public.withdraw_expert_request(%L) $$, (select id from t_ids where who = 'r3')), 'N zieht zurueck');
select throws_ok(format($$ select public.withdraw_expert_request(%L) $$, (select id from t_ids where who = 'r3')),
  '22023', 'expert_request_not_open', 'nur offene Anfragen');

-- Buchung
set local request.jwt.claims = '{"sub":"fd00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok(format($$ select public.record_expert_booking(%L, 50000, current_date + 7) $$, (select id from t_ids where who = 'r2')),
  '22023', 'expert_booking_not_possible', 'keine Buchung aus abgesagter Anfrage');
set local request.jwt.claims = '{"sub":"fd00000f-0000-4000-8000-000000000000","role":"authenticated"}';
select throws_ok(format($$ select public.record_expert_booking(%L, 50, current_date + 7) $$, (select id from t_ids where who = 'r1')),
  '22023', 'expert_booking_invalid', 'Nettobetrag mindestens 1 Euro');
insert into t_ids select 'b1', public.record_expert_booking((select id from t_ids where who = 'r1'), 150000, current_date + 7);
select isnt((select id from t_ids where who = 'b1'), null, 'F traegt die Buchung ein');
select throws_ok(format($$ select public.record_expert_booking(%L, 150000, current_date + 7) $$, (select id from t_ids where who = 'r1')),
  '23505', 'expert_booking_exists', 'eine Buchung je Anfrage');

set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select (e->'booking'->>'net_cents')::int from jsonb_array_elements(public.get_my_expert_requests()->'sent') e where e->>'id' = (select id::text from t_ids where who = 'r1')),
  150000, 'M sieht die Buchung');
select is((select e->'booking'->'commission_percent' from jsonb_array_elements(public.get_my_expert_requests()->'sent') e where e->>'id' = (select id::text from t_ids where who = 'r1')),
  'null'::jsonb, 'M sieht keine Provision');
select lives_ok(format($$ select public.team_expert_booking(%L, 'ok') $$, (select id from t_ids where who = 'b1')), 'M sagt: stimmt so');
select throws_ok(format($$ select public.give_package_feedback(%L, 'Sehr hilfreich gewesen.', false) $$, (select id from t_ids where who = 'b1')),
  '22023', 'expert_feedback_not_possible', 'Rueckmeldung erst nach "bezahlt"');

set local request.jwt.claims = '{"sub":"fd00000f-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok(format($$ select public.update_expert_booking(%L, 'paid') $$, (select id from t_ids where who = 'b1')), 'F setzt auf bezahlt');

-- Rueckmeldung
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select ok(exists (select 1 from public.in_app_notices where recipient_user_id = auth.uid() and kind = 'expert_feedback_asked'), 'M wird nach der Rueckmeldung gefragt');
select throws_ok(format($$ select public.give_package_feedback(%L, 'gut', false) $$, (select id from t_ids where who = 'b1')),
  '22023', 'expert_feedback_invalid', 'mindestens 10 Zeichen');
insert into t_ids select 'f1', public.give_package_feedback((select id from t_ids where who = 'b1'), 'Wir haben den Antrag in zwei Wochen eingereicht.', false);
select throws_ok(format($$ select public.give_package_feedback(%L, 'Noch eine Rueckmeldung dazu.', true) $$, (select id from t_ids where who = 'b1')),
  '23505', 'expert_feedback_exists', 'eine Rueckmeldung je Buchung');
set local request.jwt.claims = '{"sub":"fd00000e-0000-4000-8000-000000000000","role":"authenticated"}';
select is((select jsonb_agg(e - 'id' - 'created_at' - 'package_id') from jsonb_array_elements(public.get_expert_feedback('fd00000f-0000-4000-8000-000000000000')) e),
  '[{"body":"Wir haben den Antrag in zwei Wochen eingereicht.","author_name":null}]'::jsonb, 'am Paket: Text ohne Namen, ohne Note');

-- Die Fachperson kann nur melden; die Moderation blendet aus.
set local request.jwt.claims = '{"sub":"fd00000f-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok(format($$ select public.report_content('package_feedback', %L, 'misleading', 'Stimmt so nicht.') $$, (select id from t_ids where who = 'f1')),
  'F meldet die Rueckmeldung');
select is((select count(*) from public.package_feedback)::int, 0, 'F liest die Rueckmeldungszeile nicht direkt');
set local request.jwt.claims = '{"sub":"fd00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok(format($$ select public.moderation_create_action(p_user => null, p_level => 2::smallint, p_kind => 'hide', p_reason => 'Rueckmeldung nach Pruefung ausgeblendet', p_target_kind => 'package_feedback', p_target_id => %L) $$,
  (select id from t_ids where who = 'f1')), 'Moderation blendet aus');
set local request.jwt.claims = '{"sub":"fd00000e-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_expert_feedback('fd00000f-0000-4000-8000-000000000000'), '[]'::jsonb, 'ausgeblendet: nicht mehr am Paket');

-- Erinnerung nach zwei, Ablauf und Auto-Pause nach fuenf Werktagen
insert into t_ids select 'r4', public.send_expert_request('fd00000a-0000-4000-8000-000000000000', 'office_hours', null, null, 'Wir haben eine Frage zur Teamaufteilung.', null);
set local request.jwt.claims = '{"sub":"fd00000d-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids select 'r5', public.send_expert_request('fd00000f-0000-4000-8000-000000000000', 'package', 'fd0000aa-0000-4000-8000-000000000000', null, 'Probelauf: Anfrage an das Paket von Frieda.', null);
set local role postgres;
update public.expert_requests set created_at = now() - interval '4 days' where id = (select id from t_ids where who = 'r4');
update public.expert_requests set created_at = now() - interval '10 days' where id = (select id from t_ids where who = 'r5');
set local role service_role;
insert into t_out select public.run_expert_request_maintenance();
set local role postgres;
select is((select jsonb_agg(e order by e->>'kind') from jsonb_array_elements((select v from t_out)) e),
  jsonb_build_array(
    jsonb_build_object('kind', 'expert_auto_paused', 'user_id', 'fd00000f-0000-4000-8000-000000000000'),
    jsonb_build_object('kind', 'expert_request_expired', 'user_id', 'fd00000d-0000-4000-8000-000000000000'),
    jsonb_build_object('kind', 'expert_request_reminder', 'user_id', 'fd00000a-0000-4000-8000-000000000000')),
  'Lauf: Pause fuer F, ehrliche Nachricht an G, Erinnerung an A');
select is((select pause_kind from public.advisor_public_profiles where user_id = 'fd00000f-0000-4000-8000-000000000000'), 'auto', 'F automatisch pausiert');
select is((select status from public.expert_requests where id = (select id from t_ids where who = 'r5')), 'expired', 'Anfrage abgelaufen');
set local role service_role;
select is(public.run_expert_request_maintenance(), '[]'::jsonb, 'zweiter Lauf am selben Tag: nichts Neues');
set local role authenticated;
set local request.jwt.claims = '{"sub":"fd00000e-0000-4000-8000-000000000000","role":"authenticated"}';
select is(jsonb_array_length(public.get_expert_directory()), 1, 'pausiert: nicht in der Uebersicht');

-- Admin: Buchungen und Provision
select throws_ok($$ select public.admin_expert_activity() $$, '42501', 'not_admin', 'nur Admin sieht Buchungen');
set local request.jwt.claims = '{"sub":"fd00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select is((public.admin_expert_activity()->'bookings'->0->>'commission_cents')::int, 22500, 'faellige Provision: 15 % vom Nettobetrag');
select lives_ok(format($$ select public.admin_set_booking_commission(%L, 'invoiced') $$, (select id from t_ids where who = 'b1')), 'Admin haelt "gestellt" fest');

-- Seitenleiste kennt den neuen Bereich
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select lives_ok($$ select public.save_founder_nav_prefs(array['support'], array['support', 'events']) $$, 'Unterstuetzung laesst sich ausblenden und sortieren');

-- Kontoloeschung: Nachweis bleibt, Text geht
set local role postgres;
delete from auth.users where id = 'fd00000e-0000-4000-8000-000000000000';
select is((select coalesce(message, '<leer>') || '|' || coalesce(requester_user_id::text, '<leer>') from public.expert_requests where id = (select id from t_ids where who = 'r4')),
  '<leer>|<leer>', 'nach der Kontoloeschung: Anfrage ohne Namen und Text');

select * from finish();
rollback;
