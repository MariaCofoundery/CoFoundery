\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(12);

-- Datenexport lueckenlos (20270707120000): Jede Spalte, die auf ein Konto zeigt (Fremdschluessel auf auth.users), ist
-- eingeordnet - im Export oder bewusst nicht, mit Grund. Kommt eine Tabelle mit Kontospalte dazu, schlaegt Test 1 fehl,
-- bis sie hier, in accountExport.ts oder in account_export_linked_spec() steht.
--
-- Arten:
--   client      accountExport.ts liest mit dem Konto der Person (EXPORTED_TABLES / PAIR_TABLES). Ein Node-Test
--               (accountExportCoverage.test.ts) prueft, dass diese Liste und die Datei uebereinstimmen.
--   restricted  export_my_restricted_data()
--   moderation  get_my_moderation()
--   (linked)    export_my_linked_rows() - kommt aus account_export_linked_spec(), steht deshalb nicht in der Liste.
--   nicht ...   bewusst nicht im Export; der Grund steht dabei. In Worten fuer die Person: BEWUSST_NICHT_DABEI.

create temp table export_classification (table_name text, column_name text, how text) on commit drop;
insert into export_classification values
  ('person_core', 'user_id', 'client'),
  ('program_notes', 'author_user_id', 'client'),
  ('profiles', 'user_id', 'client'),
  ('research_consent_preferences', 'user_id', 'client'),
  ('consent_events', 'user_id', 'client'),
  ('research_consent_audit_log', 'user_id', 'client'),
  ('notification_opt_outs', 'user_id', 'client'),
  ('notification_opt_ins', 'user_id', 'client'),
  ('newsletter_subscriptions', 'user_id', 'client'),
  ('onboarding_reminders', 'user_id', 'client'),
  ('notification_quiet_hours', 'user_id', 'client'),
  ('notification_delivery_prefs', 'user_id', 'client'),
  ('announcement_receipts', 'user_id', 'client'),
  ('assessments', 'user_id', 'client'),
  ('person_capability_entries', 'user_id', 'client'),
  ('capability_interview_sessions', 'user_id', 'client'),
  ('person_strengths', 'user_id', 'client'),
  ('direction_statements', 'user_id', 'client'),
  ('person_resources', 'user_id', 'client'),
  ('person_alignment_snapshots', 'user_id', 'client'),
  ('person_section_marks', 'user_id', 'client'),
  ('person_values', 'user_id', 'client'),
  ('person_value_settings', 'user_id', 'client'),
  ('person_value_team_shares', 'user_id', 'client'),
  ('person_short_profiles', 'user_id', 'client'),
  ('discovery_alignment_topics', 'user_id', 'client'),
  ('discovery_preference_sets', 'user_id', 'client'),
  ('network_doors', 'user_id', 'client'),
  ('network_memberships', 'user_id', 'client'),
  ('network_introduction_outcomes', 'user_id', 'client'),
  ('founder_only_accounts', 'user_id', 'client'),
  ('team_profile_shares', 'owner_user_id', 'client'),
  ('account_deletion_notices', 'recipient_user_id', 'client'),
  ('ai_jobs', 'subject_user_id', 'client'),
  ('alignment_shares', 'recipient_user_id', 'client'),
  ('advisor_follow_ups', 'advisor_user_id', 'client'),
  ('advisor_private_notes', 'advisor_user_id', 'client'),
  ('advisor_setup_state', 'user_id', 'client'),
  ('advisor_org_guests', 'user_id', 'client'),
  ('commitment_lab_founder_entries', 'user_id', 'client'),
  ('relationship_test_projects', 'created_by_user_id', 'client'),
  ('relationship_test_project_agreements', 'user_id', 'client'),
  ('relationship_test_project_responses', 'user_id', 'client'),
  ('relationship_test_project_contributions', 'user_id', 'client'),
  ('team_check_in_answers', 'user_id', 'client'),
  ('team_check_in_submissions', 'user_id', 'client'),
  ('team_check_in_retro_invites', 'user_id', 'client'),
  ('team_check_in_retro_answers', 'user_id', 'client'),
  ('team_departure_choices', 'user_id', 'client'),
  ('team_financing_items', 'updated_by_user_id', 'client'),
  ('team_financing_notes', 'updated_by_user_id', 'client'),
  ('team_financing_alignment_answers', 'user_id', 'client'),
  ('team_financing_alignment_submissions', 'user_id', 'client'),
  ('founder_team_setup_discussion_entries', 'author_user_id', 'client'),
  ('advisor_org_tasks', 'created_by_user_id', 'client'),
  ('advisor_org_member_cards', 'user_id', 'client'),
  ('advisor_nav_prefs', 'user_id', 'client'),
  ('advisor_nav_org_pins', 'user_id', 'client'),
  ('founder_team_invite_links', 'created_by_user_id', 'client'),
  ('invite_links', 'user_id', 'client'),
  ('signup_sources', 'user_id', 'client'),
  ('advisor_admissions', 'user_id', 'client'),
  ('advisor_tiers', 'user_id', 'client'),
  ('advisor_tier_events', 'user_id', 'client'),
  ('safety_reports', 'reporter_user_id', 'client'),
  ('moderation_statements', 'user_id', 'client'),
  ('moderation_appeals', 'user_id', 'client'),
  ('advisor_public_profiles', 'user_id', 'client'),
  ('expert_packages', 'user_id', 'client'),
  ('expert_package_versions', 'user_id', 'client'),
  ('package_feedback', 'author_user_id', 'client'),
  ('expert_commission_agreements', 'user_id', 'client'),
  ('founder_nav_prefs', 'user_id', 'client'),
  ('research_consent_prompt_seen', 'user_id', 'client'),
  ('feedback_moments', 'user_id', 'client'),
  ('team_program_tasks', 'created_by_user_id', 'client'),
  ('team_program_task_comments', 'author_user_id', 'client'),
  ('team_program_goals', 'created_by_user_id', 'client'),
  ('advisor_org_task_comments', 'author_user_id', 'client'),
  ('advisor_org_task_assignees', 'user_id', 'client'),
  ('ecosystem_events', 'submitted_by_user_id', 'client'),
  ('ecosystem_event_saves', 'user_id', 'client'),
  ('advisor_org_member_presence', 'user_id', 'client'),
  ('advisor_org_pages', 'created_by_user_id', 'client'),
  ('advisor_org_chat_messages', 'author_user_id', 'client'),
  ('advisor_org_chat_reads', 'user_id', 'client'),
  ('advisor_org_chat_reactions', 'user_id', 'client'),
  ('advisor_org_chat_members', 'user_id', 'client'),
  ('advisor_org_chats', 'created_by_user_id', 'client'),
  ('advisor_org_posts', 'created_by_user_id', 'client'),
  ('advisor_org_campaigns', 'created_by_user_id', 'client'),
  ('advisor_org_grants', 'created_by_user_id', 'client'),
  ('advisor_org_requirements', 'created_by_user_id', 'client'),
  ('advisor_org_requirement_entries', 'created_by_user_id', 'client'),
  ('advisor_org_funding_snapshots', 'taken_by_user_id', 'client'),
  ('founder_team_members', 'user_id', 'client'),
  ('assessment_team_shares', 'owner_user_id', 'client'),
  ('team_shares', 'owner_user_id', 'client'),
  ('ec_team_shares', 'owner_user_id', 'client'),
  ('advisor_person_grants', 'subject_user_id', 'client'),
  ('founder_discovery_profiles', 'user_id', 'client'),
  ('founder_search_preferences', 'user_id', 'client'),
  ('saved_searches', 'user_id', 'client'),
  ('founder_discovery_saves', 'owner_user_id', 'client'),
  ('discovery_intro_requests', 'requester_user_id', 'client'),
  ('network_profiles', 'user_id', 'client'),
  ('network_listings', 'owner_user_id', 'client'),
  ('network_ventures', 'owner_user_id', 'client'),
  ('network_problems', 'author_user_id', 'client'),
  ('network_problem_approaches', 'author_user_id', 'client'),
  ('network_contact_requests', 'sender_user_id', 'client'),
  ('network_problem_interests', 'user_id', 'client'),
  ('network_problem_confirmations', 'user_id', 'client'),
  ('connect_suggestions', 'recipient_user_id', 'client'),
  ('in_app_notices', 'recipient_user_id', 'client'),
  ('product_feedback', 'user_id', 'client'),
  ('instrument_transitions', 'user_id', 'client'),
  ('invitation_matching_inputs', 'user_id', 'client'),
  ('relationship_advisors', 'advisor_user_id', 'client'),
  ('founder_alignment_workbook_advisors', 'advisor_user_id', 'client'),
  ('invitations', 'inviter_user_id', 'client'),
  ('invitations', 'invitee_user_id', 'client'),
  ('relationships', 'user_a_id', 'client'),
  ('relationships', 'user_b_id', 'client'),
  ('network_thanks', 'thanker_user_id', 'client'),
  ('network_thanks', 'helper_user_id', 'client'),
  ('expert_requests', 'requester_user_id', 'client'),
  ('expert_requests', 'expert_user_id', 'client'),
  -- Angebote von Made2Found (20270709120000): eigene Anfragen und wo man als Leitung eingetragen ist.
  ('m2f_offer_requests', 'user_id', 'client'),
  ('m2f_offer_leads', 'user_id', 'client'),
  ('expert_bookings', 'requester_user_id', 'client'),
  ('expert_bookings', 'expert_user_id', 'client'),
  ('network_recommendations', 'author_user_id', 'client'),
  ('network_recommendations', 'subject_user_id', 'client'),
  ('ec_runs', 'user_id', 'restricted'),
  ('network_blocks', 'blocker_user_id', 'restricted'),
  ('network_messages', 'sender_user_id', 'restricted'),
  ('program_setup_hint_replies', 'author_user_id', 'restricted'),
  ('program_setup_hints', 'author_user_id', 'restricted'),
  ('program_step_reminders', 'user_id', 'restricted'),
  ('team_check_in_reminders', 'user_id', 'restricted'),
  ('team_program_consents', 'founder_user_id', 'restricted'),
  ('team_program_event_rsvps', 'user_id', 'restricted'),
  ('team_program_milestones', 'created_by_user_id', 'restricted'),
  ('team_program_org_data', 'updated_by_user_id', 'restricted'),
  ('team_program_profiles', 'updated_by_user_id', 'restricted'),
  ('team_program_updates', 'submitted_by_user_id', 'restricted'),
  ('team_program_view_consents', 'founder_user_id', 'restricted'),
  ('account_restrictions', 'user_id', 'moderation'),
  ('moderation_actions', 'user_id', 'moderation'),
  ('advisor_org_member_cards', 'updated_by_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('advisor_org_member_presence', 'stand_in_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('connect_suggestions', 'person_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('connect_suggestions', 'subject_owner_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('consent_events', 'actor_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('discovery_intro_requests', 'recipient_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('in_app_notices', 'actor_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('network_contact_requests', 'recipient_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('package_feedback', 'expert_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('program_setup_hints', 'resolved_by', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('team_program_event_rsvps', 'set_by_user_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('workstyle_product_snapshots', 'viewer_id', 'nicht andere: Nachricht, Angabe oder Zustimmung einer anderen Person'),
  ('admin_area_seen', 'admin_user_id', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('admin_feedback_reads', 'admin_user_id', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('admin_newsletter_seen', 'admin_user_id', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('admin_reminders', 'done_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('advisor_admission_notes', 'updated_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('advisor_admissions', 'decided_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('advisor_tier_events', 'set_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('advisor_tiers', 'set_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('ai_worker_heartbeats', 'worker_user_id', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('ai_workers', 'user_id', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('connect_highlight_placements', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('expert_commission_agreements', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('expert_package_versions', 'reviewed_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('invite_links', 'disabled_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('legal_text_versions', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('legal_text_versions', 'published_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('moderation_actions', 'confirmed_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('moderation_actions', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('moderation_actions', 'lifted_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('moderation_appeals', 'decided_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('network_recommendations', 'decided_by_user_id', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('network_reports', 'moderated_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('platform_admins', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('platform_admins', 'user_id', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('platform_announcements', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('platform_moderators', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('platform_switches', 'changed_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_hypotheses', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_hypotheses', 'reviewed_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_hypothesis_events', 'actor', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_review_events', 'actor', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_signals', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_signals', 'reviewed_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_sources', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_sources', 'reviewed_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_workspace_handoff_items', 'redacted_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('radar_workspace_handoffs', 'actor', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('safety_reports', 'closed_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('m2f_offers', 'created_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('m2f_offers', 'updated_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('m2f_offer_requests', 'answered_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('m2f_offer_request_notes', 'updated_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('m2f_offer_formats', 'updated_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('m2f_public_requests', 'handled_by', 'nicht betrieb: Werkzeug oder Vermerk des Plattform-Teams'),
  ('push_bundle_windows', 'user_id', 'nicht fluechtig: technischer Zaehler ohne Inhalt'),
  ('founder_alignment_workbooks', 'created_by', 'nicht gemeinsam: gemeinsames Dokument frueherer Fassungen mit Angaben einer anderen Person'),
  ('founder_alignment_workbooks', 'updated_by', 'nicht gemeinsam: gemeinsames Dokument frueherer Fassungen mit Angaben einer anderen Person'),
  ('matching_report_runs', 'created_by_user_id', 'nicht gemeinsam: gemeinsames Dokument frueherer Fassungen mit Angaben einer anderen Person'),
  ('matching_workspace_agreements', 'created_by_user_id', 'nicht gemeinsam: gemeinsames Dokument frueherer Fassungen mit Angaben einer anderen Person'),
  ('matching_workspace_agreements', 'updated_by_user_id', 'nicht gemeinsam: gemeinsames Dokument frueherer Fassungen mit Angaben einer anderen Person'),
  ('matching_workspaces', 'created_by_user_id', 'nicht gemeinsam: gemeinsames Dokument frueherer Fassungen mit Angaben einer anderen Person'),
  ('advisor_org_contacts', 'created_by_user_id', 'nicht kontakte: Kontaktliste der Organisation mit Angaben Dritter'),
  ('advisor_org_contacts', 'owner_user_id', 'nicht kontakte: Kontaktliste der Organisation mit Angaben Dritter'),
  ('network_blocks', 'blocked_user_id', 'nicht meldeschutz: wer meldet oder blockiert, bleibt geschuetzt'),
  ('network_reports', 'reported_user_id', 'nicht meldeschutz: wer meldet oder blockiert, bleibt geschuetzt'),
  ('safety_reports', 'reported_user_id', 'nicht meldeschutz: wer meldet oder blockiert, bleibt geschuetzt'),
  ('advisor_follow_ups', 'subject_user_id', 'nicht notiz: Arbeitsnotiz einer begleitenden Person ueber dich (offen fuer die Anwaeltin, Art. 15)'),
  ('advisor_private_notes', 'subject_user_id', 'nicht notiz: Arbeitsnotiz einer begleitenden Person ueber dich (offen fuer die Anwaeltin, Art. 15)'),
  ('workstyle_product_snapshots', 'subject_id', 'nicht zwischenspeicher: wird aus deinen Antworten neu berechnet, die Antworten sind dabei');

create temp view export_classified as
  select table_name, column_name, how from export_classification
  union all
  select s.table_name, c, 'linked' from public.account_export_linked_spec() s, unnest(s.person_columns) c;

create temp view export_account_columns as
  select k.conrelid::regclass::text as table_name, a.attname::text as column_name
  from pg_constraint k
  join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any(k.conkey)
  where k.contype = 'f' and k.confrelid = 'auth.users'::regclass and k.connamespace = 'public'::regnamespace;

-- 1: nichts ist uneingeordnet
select is(
  (select coalesce(array_agg(f.table_name || '.' || f.column_name order by 1), '{}') from export_account_columns f
   where not exists (select 1 from export_classified c where c.table_name = f.table_name and c.column_name = f.column_name)),
  '{}'::text[], 'jede Kontospalte ist eingeordnet (Export oder bewusst nicht)');

-- 2: keine Einordnung zeigt ins Leere
select is(
  (select coalesce(array_agg(c.table_name || '.' || c.column_name order by 1), '{}') from export_classified c
   where not exists (select 1 from information_schema.columns i
     where i.table_schema = 'public' and i.table_name = c.table_name and i.column_name = c.column_name)),
  '{}'::text[], 'jede eingeordnete Spalte gibt es');

-- 3: eine Spalte hat genau eine Einordnung
select is(
  (select coalesce(array_agg(x order by x), '{}') from (
    select table_name || '.' || column_name as x from export_classified group by table_name, column_name having count(*) > 1) d),
  '{}'::text[], 'keine Spalte ist doppelt eingeordnet');

-- 4: ausgeblendete Spalten gibt es (sonst blendet die Liste nichts aus)
select is(
  (select coalesce(array_agg(s.table_name || '.' || h order by 1), '{}')
   from public.account_export_linked_spec() s, unnest(s.hidden_columns) h
   where not exists (select 1 from information_schema.columns i
     where i.table_schema = 'public' and i.table_name = s.table_name and i.column_name = h)),
  '{}'::text[], 'jede ausgeblendete Spalte gibt es');

-- 5: jede Spalte namens token_hash wird ausgeblendet, wo die Tabelle ueber die Funktion kommt
select is(
  (select coalesce(array_agg(s.table_name order by 1), '{}')
   from public.account_export_linked_spec() s
   join information_schema.columns i on i.table_schema = 'public' and i.table_name = s.table_name and i.column_name like '%token_hash'
   where not (i.column_name = any(s.hidden_columns))),
  '{}'::text[], 'Einladungsschluessel kommen nie in den Export');

-- 6: Rechte
select ok(not has_function_privilege('anon', 'public.export_my_linked_rows()', 'execute')
  and has_function_privilege('authenticated', 'public.export_my_linked_rows()', 'execute'), 'nur angemeldet');
select ok(not has_function_privilege('authenticated', 'public.account_export_linked_spec()', 'execute')
  and not has_function_privilege('anon', 'public.account_export_linked_spec()', 'execute'), 'die Liste selbst ist nicht aufrufbar');

-- Verhalten: zwei Konten, je ein Versuch mit einem Programmcode, eine Handy-Anmeldung
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now(), now()
from (values
  ('fe00001a-0000-4000-8000-000000000000'::uuid, 'ea@example.com'),
  ('fe00001b-0000-4000-8000-000000000000'::uuid, 'eb@example.com')
) v(id, email);
insert into public.team_program_code_attempts (user_id) values
  ('fe00001a-0000-4000-8000-000000000000'), ('fe00001b-0000-4000-8000-000000000000');
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
values ('fe00001a-0000-4000-8000-000000000000', 'https://push.example/geheim', repeat('s', 87), 'geheimgeheim1234', 'Testgeraet');

set local role authenticated;
set local request.jwt.claims = '{"sub":"fe00001a-0000-4000-8000-000000000000","role":"authenticated"}';
create temp table export_result on commit drop as select public.export_my_linked_rows() as r;
select is((select r -> 'errors' from export_result), '[]'::jsonb, 'jede Tabelle der Liste laesst sich lesen');
select is((select jsonb_array_length(r -> 'tables' -> 'team_program_code_attempts') from export_result), 1, 'nur die eigene Zeile');
select is((select r -> 'tables' -> 'push_subscriptions' -> 0 ->> 'user_agent' from export_result), 'Testgeraet', 'die Handy-Anmeldung ist dabei');
select ok((select not (r -> 'tables' -> 'push_subscriptions' -> 0 ?| array['endpoint', 'p256dh', 'auth']) from export_result), 'ohne Schluessel');
set local request.jwt.claims = '{"role":"authenticated"}';
select throws_ok($$ select public.export_my_linked_rows() $$, '42501', 'not_authenticated', 'ohne Konto nichts');
reset role;

select * from finish();
rollback;
