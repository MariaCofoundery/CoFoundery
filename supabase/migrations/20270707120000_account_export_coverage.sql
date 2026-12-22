-- Datenexport lueckenlos (22.12.2026, mit Maria): jede Spalte, die auf ein Konto zeigt, ist eingeordnet.
--
-- Bis hierher lasen der Export (accountExport.ts) und export_my_restricted_data rund 150 Tabellen. Gut 110 weitere
-- Tabellen zeigen auf ein Konto und waren nirgends eingeordnet - darunter das Zustimmungsprotokoll (consent_events), die Werte, eigene
-- Eintraege in Problem-Raeumen, Teamaustritte, Einladungen und alles, was jemand im Programm als Advisor angelegt hat.
--
-- Diese Migration bringt den Rest ueber EINE schmale Funktion: export_my_linked_rows() liest nach einer festen Liste
-- (Tabelle, Personenspalten, ausgeblendete Spalten) genau die Zeilen, in denen das aufrufende Konto in einer der
-- genannten Spalten steht. Keine Eingabe der Person fliesst in das SQL - Tabellen- und Spaltennamen stehen fest in
-- account_export_linked_spec().
--
-- AUSGEBLENDET: Zugangsschluessel von Einladungen (token_hash), die Schluessel fuer Mitteilungen aufs Handy
-- (endpoint, p256dh, auth) und an eigenen Meldungen die interne Notiz der Moderation (admin_note, moderated_by).
-- Eine Datei auf einem Rechner ist kein Ort fuer Schluessel, und die Notiz der Moderation gehoert nicht zur Meldung.
--
-- BEWUSST NICHT: Welche Spalten nicht in den Export gehoeren und warum, steht im Waechter
-- supabase/tests/account_export_coverage.sql. Dort schlaegt jede neue Tabelle mit Kontospalte fehl, bis sie eingeordnet ist.
--
-- Eine Tabelle, die nicht gelesen werden kann (umbenannt, Spalte weg), bricht die Funktion nicht ab: Sie steht unter
-- "errors" und im Export unter nichtEnthalten - nie stillschweigend weniger.

create or replace function public.account_export_linked_spec()
returns table (table_name text, person_columns text[], hidden_columns text[])
language sql
immutable
set search_path = ''
as $$
  values
    ('advisor_org_campaigns', array['contact_user_id']::text[], array[]::text[]),
    ('advisor_org_chats', array['direct_a', 'direct_b']::text[], array[]::text[]),
    ('advisor_org_content_defaults', array['approver_user_id']::text[], array[]::text[]),
    ('advisor_org_guests', array['rights_updated_by']::text[], array[]::text[]),
    ('advisor_org_invite_suggestions', array['suggested_by_user_id', 'decided_by_user_id']::text[], array[]::text[]),
    ('advisor_org_invites', array['invited_by_user_id', 'claimed_by_user_id']::text[], array['token_hash']::text[]),
    ('advisor_org_members', array['user_id', 'rights_updated_by']::text[], array[]::text[]),
    ('advisor_org_pages', array['updated_by_user_id']::text[], array[]::text[]),
    ('advisor_org_post_templates', array['created_by_user_id']::text[], array[]::text[]),
    ('advisor_org_posts', array['approver_user_id', 'assignee_user_id']::text[], array[]::text[]),
    ('advisor_org_tasks', array['assignee_user_id']::text[], array[]::text[]),
    ('advisor_orgs', array['created_by_user_id']::text[], array[]::text[]),
    ('advisor_person_grants', array['advisor_user_id', 'requested_by_user_id']::text[], array[]::text[]),
    ('advisor_person_invites', array['advisor_user_id', 'claimed_by_user_id']::text[], array['token_hash']::text[]),
    ('advisor_section_impulses', array['advisor_user_id']::text[], array[]::text[]),
    ('advisor_team_invites', array['advisor_user_id', 'founder_a_user_id', 'founder_b_user_id']::text[], array['founder_a_token_hash', 'founder_b_token_hash']::text[]),
    ('advisor_team_review_members', array['subject_user_id']::text[], array[]::text[]),
    ('advisor_team_reviews', array['advisor_user_id', 'requested_by_user_id']::text[], array[]::text[]),
    ('collaboration_experience_conversation_markers', array['participant_user_id']::text[], array[]::text[]),
    ('collaboration_experience_prompt_assignments', array['target_user_id']::text[], array[]::text[]),
    ('collaboration_experience_responses', array['respondent_user_id']::text[], array[]::text[]),
    ('collaboration_experience_reveal_receipts', array['participant_user_id']::text[], array[]::text[]),
    ('collaboration_experience_round_participants', array['founder_user_id']::text[], array[]::text[]),
    ('collaboration_experience_rounds', array['created_by_user_id']::text[], array[]::text[]),
    ('commitment_lab_discussion_entries', array['author_user_id']::text[], array[]::text[]),
    ('connect_highlight_placements', array['owner_user_id']::text[], array[]::text[]),
    ('discovery_matching_starts', array['initiator_user_id', 'requester_user_id', 'recipient_user_id', 'requested_by_user_id', 'confirmed_by_user_id']::text[], array[]::text[]),
    ('founder_alignment_workbook_advisors', array['requested_by']::text[], array['token_hash']::text[]),
    ('founder_team_advisor_setup_consents', array['founder_user_id']::text[], array[]::text[]),
    ('founder_team_advisor_setup_grants', array['advisor_user_id', 'created_by_user_id']::text[], array[]::text[]),
    ('founder_team_invite_links', array['claimed_by_user_id']::text[], array['token_hash']::text[]),
    ('founder_team_member_exits', array['user_id']::text[], array[]::text[]),
    ('founder_team_setup_confirmations', array['user_id']::text[], array[]::text[]),
    ('founder_team_setup_items', array['updated_by_user_id']::text[], array[]::text[]),
    ('founder_team_setup_revisions', array['proposed_by_user_id']::text[], array[]::text[]),
    ('founder_teams', array['name_changed_by']::text[], array[]::text[]),
    ('matching_session_inputs', array['user_id']::text[], array[]::text[]),
    ('matching_session_participants', array['user_id']::text[], array[]::text[]),
    ('matching_sessions', array['created_by_user_id']::text[], array[]::text[]),
    ('network_conversations', array['participant_a_user_id', 'participant_b_user_id']::text[], array[]::text[]),
    ('network_notification_claims', array['recipient_user_id']::text[], array[]::text[]),
    ('network_problem_opportunities', array['created_by']::text[], array[]::text[]),
    ('network_problem_workspace_entries', array['author_user_id']::text[], array[]::text[]),
    ('network_problem_workspace_invites', array['claimed_by']::text[], array['token_hash']::text[]),
    ('network_problem_workspace_members', array['user_id']::text[], array[]::text[]),
    ('network_problem_workspaces', array['owner_user_id']::text[], array[]::text[]),
    ('network_recommendation_reports', array['reporter_user_id']::text[], array[]::text[]),
    ('network_reports', array['reporter_user_id']::text[], array['admin_note', 'moderated_by']::text[]),
    ('newsletter_deliveries', array['user_id']::text[], array[]::text[]),
    ('platform_moderators', array['user_id']::text[], array[]::text[]),
    ('program_check_ins', array['created_by_user_id']::text[], array[]::text[]),
    ('program_event_formats', array['created_by_user_id']::text[], array[]::text[]),
    ('program_flow_steps', array['updated_by']::text[], array[]::text[]),
    ('program_invite_recipients', array['sent_by_user_id']::text[], array[]::text[]),
    ('program_outcome_comments', array['updated_by_user_id']::text[], array[]::text[]),
    ('program_outcomes', array['reported_by_user_id', 'confirmed_by_user_id']::text[], array[]::text[]),
    ('program_reward_unlocks', array['redeemed_by_user_id']::text[], array[]::text[]),
    ('program_step_nudges', array['sent_by']::text[], array[]::text[]),
    ('push_subscriptions', array['user_id']::text[], array['endpoint', 'p256dh', 'auth']::text[]),
    ('relationship_advisors', array['requested_by_user_id']::text[], array['invite_token_hash']::text[]),
    ('team_ai_checklist_items', array['updated_by_user_id']::text[], array[]::text[]),
    ('team_check_in_settings', array['updated_by_user_id']::text[], array[]::text[]),
    ('team_check_ins', array['started_by_user_id', 'retro_offered_by_user_id']::text[], array[]::text[]),
    ('team_financing_alignments', array['started_by_user_id']::text[], array[]::text[]),
    ('team_intake_answers', array['author_user_id']::text[], array[]::text[]),
    ('team_intake_pair_answers', array['author_user_id']::text[], array[]::text[]),
    ('team_intake_participants', array['user_id']::text[], array['token_hash']::text[]),
    ('team_intake_private_notes', array['author_user_id']::text[], array[]::text[]),
    ('team_intake_reviewers', array['user_id']::text[], array[]::text[]),
    ('team_intake_rounds', array['advisor_user_id', 'created_by']::text[], array[]::text[]),
    ('team_program_attendance', array['set_by_user_id']::text[], array[]::text[]),
    ('team_program_code_arrivals', array['user_id']::text[], array[]::text[]),
    ('team_program_code_attempts', array['user_id']::text[], array[]::text[]),
    ('team_program_codes', array['created_by_user_id']::text[], array[]::text[]),
    ('team_program_contacts', array['advisor_user_id', 'assigned_by_user_id']::text[], array[]::text[]),
    ('team_program_events', array['created_by_user_id']::text[], array[]::text[]),
    ('team_program_extension_consents', array['user_id']::text[], array[]::text[]),
    ('team_program_extensions', array['proposed_by_user_id']::text[], array[]::text[]),
    ('team_program_invites', array['created_by_user_id', 'used_by_user_id']::text[], array['token_hash']::text[]),
    ('team_program_materials', array['created_by_user_id']::text[], array[]::text[]),
    ('team_program_module_shares', array['subject_user_id']::text[], array[]::text[]),
    ('team_program_modules', array['created_by_user_id']::text[], array[]::text[]),
    ('team_program_tasks', array['assignee_user_id']::text[], array[]::text[]),
    ('team_programs', array['started_by_user_id', 'ended_by_user_id', 'solo_confirmed_by']::text[], array[]::text[])
$$;

revoke all on function public.account_export_linked_spec() from public, anon, authenticated;

create or replace function public.export_my_linked_rows()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  spec record;
  found jsonb;
  tables jsonb := '{}'::jsonb;
  errors jsonb := '[]'::jsonb;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  for spec in select s.table_name, s.person_columns, s.hidden_columns from public.account_export_linked_spec() s loop
    begin
      execute format(
        'select coalesce(jsonb_agg(to_jsonb(x) - $2), ''[]''::jsonb) from public.%I x where $1 in (%s)',
        spec.table_name,
        (select string_agg(format('x.%I', c), ', ') from unnest(spec.person_columns) c)
      )
      into found
      using uid, spec.hidden_columns;
      tables := tables || jsonb_build_object(spec.table_name, found);
    exception when others then
      errors := errors || jsonb_build_array(jsonb_build_object('tabelle', spec.table_name, 'grund', sqlerrm));
    end;
  end loop;
  return jsonb_build_object('tables', tables, 'errors', errors);
end
$$;

revoke all on function public.export_my_linked_rows() from public, anon;
grant execute on function public.export_my_linked_rows() to authenticated;
