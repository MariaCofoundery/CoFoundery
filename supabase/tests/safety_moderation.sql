\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(53);

-- Melden, Moderation und Sperren (20270628120000).
--   A schreibt mit B. B schreibt etwas Uebergriffiges, A meldet es.
--   M ist Moderatorin, G und H sind Plattform-Admins, X ist unbeteiligt, N ist ein neues Konto.
-- Die Tests halten fest: Gemeldete sehen die Meldung nie, Moderation darf nur Stufe 1 und 2, Verwarnung erst nach der
-- Anhoerung, Sperre nur mit einer zweiten Person, gesperrte Konten schreiben nicht (melden aber schon), ueber den Einspruch
-- entscheidet nur, wer nicht beteiligt war.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}',
       case when email like 'n@%' then now() else now() - interval '30 days' end, now()
from (values
  ('fd00000a-0000-4000-8000-000000000000'::uuid, 'a@example.com'),
  ('fd00000b-0000-4000-8000-000000000000'::uuid, 'b@example.com'),
  ('fd00000c-0000-4000-8000-000000000000'::uuid, 'm@example.com'),
  ('fd00000d-0000-4000-8000-000000000000'::uuid, 'g@example.com'),
  ('fd00000e-0000-4000-8000-000000000000'::uuid, 'h@example.com'),
  ('fd00000f-0000-4000-8000-000000000000'::uuid, 'x@example.com'),
  ('fd000010-0000-4000-8000-000000000000'::uuid, 'n@example.com')
) v(id, email);
insert into public.network_memberships (user_id, status)
select id, 'active' from auth.users where id::text like 'fd0000%'
on conflict (user_id) do update set status = 'active';
update public.person_core set display_name = 'Bert Beispiel' where user_id = 'fd00000b-0000-4000-8000-000000000000';
insert into public.platform_admins (user_id) values ('fd00000d-0000-4000-8000-000000000000'), ('fd00000e-0000-4000-8000-000000000000');
insert into public.platform_moderators (user_id, confidentiality_confirmed_at) values ('fd00000c-0000-4000-8000-000000000000', now());

insert into public.network_profiles (user_id, display_name, headline, bio, network_roles, status, published_at)
select id, 'Person ' || left(id::text, 8), 'Baut etwas', 'Entwickelt seit zehn Jahren Anwendungen fuer kleine Organisationen und Teams.',
       array['founder'], 'active', now()
from auth.users where id in ('fd00000a-0000-4000-8000-000000000000', 'fd00000b-0000-4000-8000-000000000000');
insert into public.network_listings (id, owner_user_id, direction, category, title, summary, status, published_at, expires_at)
select ('fd1000' || lpad(n::text, 2, '0') || '-0000-4000-8000-000000000000')::uuid, 'fd00000a-0000-4000-8000-000000000000',
       'seeking', 'expertise', 'Anzeige ' || n, 'Eine hinreichend vollstaendige Zusammenfassung fuer diesen Test.',
       'active', now(), now() + interval '60 days'
from generate_series(1, 7) n;
insert into public.network_contact_requests
  (id, listing_id, sender_user_id, recipient_user_id, message, status,
   listing_title_snapshot, sender_display_name_snapshot, recipient_display_name_snapshot, responded_at)
values ('fd200000-0000-4000-8000-000000000000', 'fd100001-0000-4000-8000-000000000000',
        'fd00000b-0000-4000-8000-000000000000', 'fd00000a-0000-4000-8000-000000000000',
        'Ich wuerde gern mit dir sprechen.', 'accepted', 'Anzeige 1', 'Bert', 'Anna', now());
insert into public.network_conversations (id, contact_request_id, participant_a_user_id, participant_b_user_id)
values ('fd300000-0000-4000-8000-000000000000', 'fd200000-0000-4000-8000-000000000000',
        'fd00000b-0000-4000-8000-000000000000', 'fd00000a-0000-4000-8000-000000000000');

create temp table t_ids (who text primary key, id uuid);
grant select, insert, update on t_ids to authenticated, anon;
create temp table t_out (v text);
grant insert on t_out to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"fd00000b-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids values ('msg_b', public.send_network_message('fd300000-0000-4000-8000-000000000000', 'Eine Nachricht, die nicht in Ordnung ist.'));
set local request.jwt.claims = '{"sub":"fd00000a-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids values ('msg_a', public.send_network_message('fd300000-0000-4000-8000-000000000000', 'Bitte lass das.'));

-- 1. Der Seitenaufbau: Kodex und Sperre --------------------------------------------------------------------------------
select extensions.is(public.get_my_access_gate(), '{"restricted":false,"kodex_ok":false}'::jsonb, 'without the Kodex the gate says so');
set local role postgres;
insert into public.consent_events (user_id, kind, action, actor_user_id, text_version)
values ('fd00000a-0000-4000-8000-000000000000', 'community_code', 'granted', 'fd00000a-0000-4000-8000-000000000000', 'kodex-2026-12-18');
set local role authenticated;
select extensions.is(public.get_my_access_gate() ->> 'kodex_ok', 'false', 'an older Kodex version does not open the gate');
set local role postgres;
insert into public.consent_events (user_id, kind, action, actor_user_id, text_version)
values ('fd00000a-0000-4000-8000-000000000000', 'community_code', 'granted', 'fd00000a-0000-4000-8000-000000000000', public.current_community_code_version());
set local role authenticated;
select extensions.is(public.get_my_access_gate() ->> 'kodex_ok', 'true', 'the current Kodex opens the gate');

-- 2. Melden ------------------------------------------------------------------------------------------------------------
insert into t_ids values ('report', public.report_content('network_message', (select id from t_ids where who = 'msg_b'), 'harassment', 'Das war uebergriffig.'));
select extensions.ok((select id from t_ids where who = 'report') is not null, 'a participant can report a message');
select extensions.is(public.report_content('network_message', (select id from t_ids where who = 'msg_b'), 'threat', null),
  (select id from t_ids where who = 'report'), 'reporting the same thing again changes the open report');
select extensions.is((select category from public.safety_reports), 'threat', 'the reporter sees their own report');
select extensions.throws_ok($$select public.report_content('network_message', (select id from t_ids where who = 'msg_a'), 'spam')$$,
  '42501', 'report_target_unavailable', 'nobody reports their own message');
select extensions.throws_ok($$select public.report_content('network_message', (select id from t_ids where who = 'msg_b'), 'gossip')$$,
  '22023', 'report_invalid', 'only the listed reasons');
insert into t_ids values ('report_profile', public.report_content('profile', 'fd00000b-0000-4000-8000-000000000000', 'misleading'));
select extensions.ok((select id from t_ids where who = 'report_profile') is not null, 'a profile can be reported');
set local request.jwt.claims = '{"sub":"fd00000f-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.report_content('network_message', (select id from t_ids where who = 'msg_b'), 'spam')$$,
  '42501', 'report_target_unavailable', 'someone outside the conversation cannot report its messages');
set local request.jwt.claims = '{"sub":"fd00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select count(*) from public.safety_reports), 0::bigint, 'the reported person never sees the report');
select extensions.throws_ok($$select public.moderation_reports('open')$$, '42501', 'not_moderator', 'members cannot read the report list');
select extensions.is(public.get_my_moderation() -> 'actions', '[]'::jsonb, 'a report alone is no message to the reported person');

-- 3. Moderation: Stufe 1 und 2 -----------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(jsonb_array_length(public.moderation_reports('open')), 2, 'the moderator sees both open reports');
select extensions.is(public.moderation_reports('open') -> 0 ->> 'acute', 'true', 'the acute report comes first');
select extensions.is(public.moderation_reports('open') -> 0 -> 'reported' ->> 'name', 'Bert Beispiel', 'with a short view of the reported person');
select extensions.throws_ok($$select public.moderation_create_action('fd00000b-0000-4000-8000-000000000000', 3::smallint, 'warning', 'Uebergriffige Nachricht an A', 'Bitte halte dich an den Kodex, Satz 2.')$$,
  '42501', 'moderation_level_admin_only', 'a moderator cannot warn');
insert into t_ids values ('hide', (public.moderation_create_action(null, 2::smallint, 'hide', 'Uebergriffige Nachricht an A', null,
  (select id from t_ids where who = 'report'), null, 'network_message', (select id from t_ids where who = 'msg_b')) ->> 'id')::uuid);
set local role postgres;
select extensions.is((select user_id from public.moderation_actions where id = (select id from t_ids where who = 'hide')),
  'fd00000b-0000-4000-8000-000000000000'::uuid, 'hiding is recorded against the author, whoever the moderator names');
set local role authenticated;

set local request.jwt.claims = '{"sub":"fd00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select body from public.list_network_messages('fd300000-0000-4000-8000-000000000000') where id = (select id from t_ids where who = 'msg_b')),
  '', 'others no longer see the hidden text');
select extensions.is((select hidden from public.list_network_messages('fd300000-0000-4000-8000-000000000000') where id = (select id from t_ids where who = 'msg_b')),
  true, 'and are told it is hidden');
set local request.jwt.claims = '{"sub":"fd00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select body from public.list_network_messages('fd300000-0000-4000-8000-000000000000') where id = (select id from t_ids where who = 'msg_b')),
  'Eine Nachricht, die nicht in Ordnung ist.', 'the author still sees what they wrote');
select extensions.is(public.get_my_moderation() -> 'actions' -> 0 ->> 'kind', 'hide', 'and finds the hidden message on their moderation page');
select extensions.ok(not (public.get_my_moderation() -> 'actions' -> 0 ? 'reason'), 'without the internal reason');

set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select public.moderation_lift_action((select id from t_ids where who = 'hide'), 'Nach Pruefung doch in Ordnung');
set local request.jwt.claims = '{"sub":"fd00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select hidden from public.list_network_messages('fd300000-0000-4000-8000-000000000000') where id = (select id from t_ids where who = 'msg_b')),
  false, 'lifting shows the message again');

-- 4. Verwarnung mit Anhoerung ------------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fd00000d-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_ids values ('warning', (public.moderation_create_action('fd00000b-0000-4000-8000-000000000000', 3::smallint, 'warning',
  'Uebergriffige Nachricht an A', 'Deine Nachricht an eine andere Person war uebergriffig. Bitte halte dich an den Kodex, Satz 2.',
  (select id from t_ids where who = 'report')) ->> 'id')::uuid);
set local role postgres;
select extensions.is((select status from public.moderation_actions where id = (select id from t_ids where who = 'warning')), 'proposed', 'a warning starts as a proposal');
set local role authenticated;
select extensions.throws_ok($$select public.moderation_confirm_action((select id from t_ids where who = 'warning'))$$,
  '55000', 'moderation_hearing_running', 'not while the hearing is running');
set local request.jwt.claims = '{"sub":"fd00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select a ->> 'can_state' from jsonb_array_elements(public.get_my_moderation() -> 'actions') a where a ->> 'kind' = 'warning'),
  'true', 'the person is invited to the hearing');
select extensions.is((select count(*) from public.in_app_notices where kind = 'moderation_message'), 1::bigint, 'with a notice');
select public.submit_moderation_statement((select id from t_ids where who = 'warning'), 'Das war ein Missverstaendnis, es tut mir leid.');
select extensions.throws_ok($$select public.submit_moderation_statement((select id from t_ids where who = 'warning'), 'Noch etwas')$$,
  '55000', 'moderation_statement_exists', 'one statement per hearing');
set local request.jwt.claims = '{"sub":"fd00000d-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_out select (public.moderation_confirm_action((select id from t_ids where who = 'warning')) ->> 'kind');
set local role postgres;
select extensions.is((select status from public.moderation_actions where id = (select id from t_ids where who = 'warning')), 'active', 'after the statement the admin can confirm');
set local role authenticated;

-- 5. Sperre mit vier Augen ---------------------------------------------------------------------------------------------
insert into t_ids values ('suspension', (public.moderation_create_action('fd00000b-0000-4000-8000-000000000000', 4::smallint, 'suspension',
  'Erneute Drohung nach Verwarnung', 'Dein Konto ist fuer sieben Tage gesperrt, weil du eine andere Person bedroht hast.',
  null, null, null, null, now() + interval '7 days', null, true) ->> 'id')::uuid);
select extensions.throws_ok($$select public.moderation_confirm_action((select id from t_ids where who = 'suspension'))$$,
  '42501', 'moderation_second_person_required', 'whoever proposed a suspension cannot confirm it');
set local request.jwt.claims = '{"sub":"fd00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select count(*) from jsonb_array_elements(public.get_my_moderation() -> 'actions') a where a ->> 'kind' = 'suspension'),
  0::bigint, 'an acute proposal waiting for the second person is not shown yet');
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_out select (public.moderation_confirm_action((select id from t_ids where who = 'suspension')) ->> 'kind');
-- is_account_restricted ist seit 20270702120000 nur noch fuer Funktionen und den Lauf aufrufbar.
reset role;
select extensions.ok(public.is_account_restricted('fd00000b-0000-4000-8000-000000000000'), 'the moderator as second person makes it effective');
set local role authenticated;

set local request.jwt.claims = '{"sub":"fd00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(public.get_my_access_gate() ->> 'restricted', 'true', 'the gate knows');
select extensions.ok(not public.is_network_member('fd00000b-0000-4000-8000-000000000000'), 'a suspended account is not a network member');
select extensions.throws_ok($$select public.send_network_message('fd300000-0000-4000-8000-000000000000', 'Ich schreibe trotzdem.')$$,
  '42501', null, 'and cannot write');
select extensions.ok(public.report_content('profile', 'fd00000a-0000-4000-8000-000000000000', 'other') is not null, 'reporting still works');
set local request.jwt.claims = '{"sub":"fd00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.ok(not public.is_network_member('fd00000b-0000-4000-8000-000000000000'), 'others do not see them as a member either');

-- 6. Einspruch ---------------------------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fd00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select public.submit_moderation_appeal((select id from t_ids where who = 'suspension'), 'Ich bitte um eine zweite Pruefung.');
select extensions.throws_ok($$select public.submit_moderation_appeal((select id from t_ids where who = 'suspension'), 'Noch einmal')$$,
  '55000', 'moderation_appeal_exists', 'one appeal only');
set local request.jwt.claims = '{"sub":"fd00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.moderation_decide_appeal((select id from t_ids where who = 'suspension'), 'upheld', 'Die Sperre bleibt bestehen, weil die Drohung eindeutig war.')$$,
  '42501', 'moderation_appeal_involved', 'whoever proposed it cannot decide the appeal');
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.moderation_decide_appeal((select id from t_ids where who = 'suspension'), 'upheld', 'Die Sperre bleibt bestehen, weil die Drohung eindeutig war.')$$,
  '42501', 'moderation_appeal_involved', 'whoever confirmed it cannot decide either');
set local request.jwt.claims = '{"sub":"fd00000e-0000-4000-8000-000000000000","role":"authenticated"}';
insert into t_out select (public.moderation_decide_appeal((select id from t_ids where who = 'suspension'), 'lifted', 'Wir heben die Sperre auf; die Verwarnung bleibt bestehen.') ->> 'outcome');
-- is_account_restricted ist seit 20270702120000 nur noch fuer Funktionen und den Lauf aufrufbar.
reset role;
select extensions.ok(not public.is_account_restricted('fd00000b-0000-4000-8000-000000000000'), 'an uninvolved admin can lift it on appeal');
set local role authenticated;

-- 7. Meldung schliessen, Rueckmeldung an die meldende Person -----------------------------------------------------------
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select public.moderation_close_report('safety', (select id from t_ids where who = 'report'), 'action');
set local request.jwt.claims = '{"sub":"fd00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select count(*) from public.in_app_notices where kind = 'report_handled'), 1::bigint, 'the reporter hears that someone took care of it');
select extensions.is(public.get_my_moderation() -> 'reports' -> -1 ->> 'status', 'closed', 'and sees the report as closed, without details');
set local request.jwt.claims = '{"sub":"fd00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.moderation_create_action('fd00000b-0000-4000-8000-000000000000', 5::smallint, 'exclusion', 'Wiederholte Drohungen', 'Du bist dauerhaft ausgeschlossen.')$$,
  '42501', 'moderation_level_admin_only', 'a moderator cannot exclude');

-- 8. Rollen ------------------------------------------------------------------------------------------------------------
select extensions.throws_ok($$select public.admin_set_moderator('fd00000f-0000-4000-8000-000000000000', true, true)$$,
  '42501', 'not_platform_admin', 'only admins name moderators');
set local request.jwt.claims = '{"sub":"fd00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.admin_set_moderator('fd00000f-0000-4000-8000-000000000000', true, false)$$,
  '22023', 'moderator_confidentiality_required', 'not without the confidentiality pledge');

-- 9. Neue Konten: hoechstens fuenf Kontaktanfragen am Tag -------------------------------------------------------------
set local role postgres;
insert into public.network_contact_requests (listing_id, sender_user_id, recipient_user_id, message, status,
  listing_title_snapshot, sender_display_name_snapshot, recipient_display_name_snapshot)
select ('fd1000' || lpad(n::text, 2, '0') || '-0000-4000-8000-000000000000')::uuid, 'fd000010-0000-4000-8000-000000000000',
       'fd00000a-0000-4000-8000-000000000000', 'Hallo, ich wuerde gern sprechen.', 'pending', 'Anzeige', 'Neu', 'Anna'
from generate_series(2, 6) n;
select extensions.throws_ok($$insert into public.network_contact_requests (listing_id, sender_user_id, recipient_user_id, message, status,
  listing_title_snapshot, sender_display_name_snapshot, recipient_display_name_snapshot)
  values ('fd100007-0000-4000-8000-000000000000', 'fd000010-0000-4000-8000-000000000000', 'fd00000a-0000-4000-8000-000000000000',
          'Hallo, ich wuerde gern sprechen.', 'pending', 'Anzeige', 'Neu', 'Anna')$$,
  '54000', 'contact_request_daily_limit', 'a new account sends at most five contact requests a day');

-- 10. Aufbewahrung, Zugriff --------------------------------------------------------------------------------------------
update public.safety_reports set closed_at = now() - interval '4 years' where status = 'closed';
update public.moderation_actions set lifted_at = now() - interval '4 years' where status = 'lifted';
select extensions.is(public.purge_closed_moderation_records(), '{"deletedModerationActions": 2, "deletedSafetyReports": 1}'::jsonb,
  'the record goes three years after closing');
select extensions.ok(exists (select 1 from public.moderation_actions where kind = 'warning'), 'an active warning younger than three years stays');
select extensions.ok(exists (select 1 from pg_policies where tablename = 'advisor_org_chat_messages' and policyname = 'advisor_org_chat_messages_not_hidden' and permissive = 'RESTRICTIVE'),
  'hidden team-room messages are filtered by a restrictive rule');
set local role authenticated;
set local request.jwt.claims = '{"sub":"fd00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.throws_ok($$select public.purge_closed_moderation_records()$$, '42501', null, 'members cannot run the clean-up');
set local role anon;
select extensions.throws_ok($$select public.report_content('profile', 'fd00000a-0000-4000-8000-000000000000', 'spam')$$, '42501', null, 'not without an account');

select * from extensions.finish();
rollback;
