\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(9);

-- ---------------------------------------------------------------------------
-- Altlasten entfernt (20270711120000, 28.12.2026)
-- ---------------------------------------------------------------------------
-- Der v1-Weg, die fruehere Paar-Begleitung, die Arbeitsweise v1-v4 samt Forschungsteil und der
-- Umstiegshinweis sind entfernt. Diese Suite haelt fest, dass nichts davon zurueckkommt.

select extensions.is(
  (select coalesce(array_agg(t order by t), '{}') from unnest(array[
    'report_runs','matching_report_runs','matching_sessions','matching_session_inputs','matching_session_modules',
    'matching_session_participants','matching_workspaces','matching_workspace_agreements','relationship_advisors',
    'founder_team_advisor_setup_grants','founder_team_advisor_setup_consents','founder_alignment_workbooks',
    'founder_alignment_workbook_advisors','advisor_team_invites','invitation_modules','invitation_matching_inputs',
    'person_alignment_snapshots','instrument_transitions','workstyle_research_responses','assessment_answers',
    'choices','questions','relationship_advisor_backfill_unresolved']) t
   where to_regclass('public.' || t) is not null),
  '{}'::text[],
  'keine der alten Tabellen gibt es noch');

select extensions.is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}') from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = any(array[
    'finalize_invitation_if_ready','propose_relationship_advisor','revoke_relationship_advisor',
    'create_advisor_team_invite_reliable','get_advisor_confirmed_founder_setup','revoke_founder_team_advisor_setup_grant',
    'start_workstyle_v4','start_workstyle_pretest','save_workstyle_pretest_v3','complete_workstyle_pretest',
    'get_workstyle_research_dataset','withdraw_workstyle_research','needs_instrument_transition_notice',
    'get_advisor_person_alignment','start_workspace_from_matching_session'])),
  '{}'::text[],
  'keine der alten Funktionen gibt es noch');

select extensions.is(
  (select count(*)::int from public.assessments where instrument_id in ('founder-compatibility-v1',
    'founder-workstyle-pretest-8-5a-v1','founder-workstyle-pretest-8-5a-v2','founder-workstyle-pretest-8-5a-v3','founder-workstyle-pretest-8-5a-v4')),
  0,
  'keine Antworten der alten Fassungen');

select extensions.is(
  (select count(*)::int from public.instruments where status = 'archived' and id in ('founder-compatibility-v1',
    'founder-workstyle-pretest-8-5a-v1','founder-workstyle-pretest-8-5a-v2','founder-workstyle-pretest-8-5a-v3','founder-workstyle-pretest-8-5a-v4')),
  5,
  'die alten Kennungen bleiben, archiviert');

select extensions.is(
  (select array_agg(id) from public.instruments where status = 'active'),
  array['founder-workstyle-pretest-8-5a-v5'],
  'aktiv ist genau die Arbeitsweise v5');

select extensions.ok(
  public.workstyle_instrument_for('8.5a-v4') is null and public.workstyle_instrument_for('8.5a-v5') = 'founder-workstyle-pretest-8-5a-v5',
  'nur v5 hat noch eine Sitzungsfassung');

select extensions.ok(
  to_regprocedure('public.create_founder_invitation_reliable(text,text,text,text,text,text,timestamp with time zone)') is not null
  and not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('create_founder_invitation_reliable','create_founder_team_invitation')
    and pg_get_function_identity_arguments(p.oid) ~ 'p_report_scope'),
  'Einladungen tragen keinen Berichtsumfang mehr');

-- Anfragen ohne Konto (Workshops): taeglich nach 12 Monaten weg, nur ueber den Loeschlauf.
insert into public.m2f_public_requests(offer_title_snapshot, name, email, for_kind, message, privacy_accepted_at, created_at)
values ('Alt', 'Alt', 'alt@example.com', 'self', 'Eine alte Anfrage zum Workshop.', now() - interval '13 months', now() - interval '13 months'),
       ('Neu', 'Neu', 'neu@example.com', 'self', 'Eine neue Anfrage zum Workshop.', now(), now());
-- Eigene Anweisung: Eine Abfrage sieht den Stand von ihrem Anfang, nicht das, was der Aufruf darin loescht.
create temp table purge_result as select public.purge_stale_m2f_public_requests() r;
select extensions.ok(
  (select (r->>'deletedPublicRequests')::int >= 1 from purge_result)
  and not exists (select 1 from public.m2f_public_requests where email = 'alt@example.com')
  and exists (select 1 from public.m2f_public_requests where email = 'neu@example.com'),
  'der Loeschlauf nimmt Anfragen nach 12 Monaten mit und laesst neue stehen');

select extensions.ok(
  not has_function_privilege('authenticated', 'public.purge_stale_m2f_public_requests()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.purge_stale_m2f_public_requests()', 'EXECUTE')
  and has_function_privilege('service_role', 'public.purge_stale_m2f_public_requests()', 'EXECUTE'),
  'nur der Loeschlauf (service_role) darf ihn aufrufen');

select * from extensions.finish();
rollback;
