-- Altlasten entfernt (28.12.2026).
--
-- Maria hat am 28.12.2026 entschieden: Alles aus den frueheren Fassungen kann raus, es gab nur Testdaten.
-- Diese Migration entfernt in einem Schritt, was die App seit Phase 1-3 des Aufraeumens nicht mehr benutzt:
--
--   1. Der v1-Weg (founder-compatibility-v1): Basis-/Werte-Bogen, Berichtslaeufe, Matching-Sitzungen,
--      Arbeitsraeume, Werkbuch und die Verknuepfung Einladung -> Bogen.
--   2. Die fruehere Paar-Begleitung: relationship_advisors, advisor_team_invites, Setup-Freigaben fuer
--      Paar-Advisor. Begleitung laeuft ueber Programme (team_programs) und Team-Reviews.
--   3. Die Arbeitsweise v1-v4 und ihr Forschungsteil (workstyle_research_responses). Nur v5 bleibt.
--   4. Der Umstiegshinweis v1 -> v2.1 (instrument_transitions) und die v1-Personensnapshots.
--
-- Die Instrument-Kennungen bleiben in public.instruments (archiviert): Eine Kennung bekommt nie eine neue
-- Bedeutung, und item-Zeilen in workstyle_item_versions verweisen auf sie.
--
-- Vor dem Einspielen in Produktion: Sicherung ziehen. Die geloeschten Zeilen kommen nicht zurueck.

-- ---------------------------------------------------------------------------
-- 1. Trigger auf Tabellen, die bleiben
-- ---------------------------------------------------------------------------

drop trigger if exists trg_bind_inserted_base_to_discovery_sessions on public.assessments;
drop trigger if exists trg_bind_submitted_base_to_discovery_sessions on public.assessments;
drop trigger if exists trg_founder_team_members_pause_advisor_setup_grants on public.founder_team_members;
drop trigger if exists trg_founder_team_members_refresh_advisor_setup_grants_delete on public.founder_team_members;
drop trigger if exists research_preferences_withdraw_workstyle on public.research_consent_preferences;

-- ---------------------------------------------------------------------------
-- 2. Funktionen, die nur den alten Wegen dienten
-- ---------------------------------------------------------------------------

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname = any (array[
        -- v1-Berichte, Matching-Sitzungen, Arbeitsraeume, Werkbuch, Einladung -> Bogen
        'finalize_invitation_if_ready', 'finalize_invitation_if_ready_unchecked_20260823',
        'repair_report_run_payload', 'block_report_runs_mutation', 'block_matching_report_runs_mutation',
        'validate_invitation_matching_input', 'validate_matching_session_input',
        'bind_submitted_base_assessment_to_discovery_sessions',
        'create_matching_session_from_discovery_start', 'create_matching_report_run_from_session',
        'start_workspace_from_matching_session', 'create_or_get_matching_workspace_agreement',
        'is_matching_session_active_participant', 'delete_matching_session_on_account_cleanup_participant_delete',
        'ensure_founder_team_after_matching_workspace', 'set_matching_workspaces_updated_at',
        'set_matching_workspace_agreements_updated_at',
        'set_founder_alignment_workbook_updated_at', 'set_founder_alignment_workbook_advisor_updated_at',
        'guard_legacy_workbook_advisor_consent', 'scrub_deleted_advisor_from_workbook_payload',
        'workbook_payload_has_advisor_personal_data',
        'enforce_base_choice_value_matches_choice',
        'get_advisor_person_alignment', 'needs_instrument_transition_notice',
        -- Paar-Begleitung und ihre Setup-Freigaben
        'propose_relationship_advisor', 'approve_relationship_advisor', 'issue_relationship_advisor_invite',
        'revoke_relationship_advisor', 'enforce_relationship_advisor_client_identity',
        'enforce_relationship_advisor_revoked_terminal', 'set_relationship_advisors_updated_at',
        'advisor_relationship_has_founder_team',
        'create_advisor_team_invite', 'create_advisor_team_invite_reliable', 'claim_advisor_team_invite_founder',
        'record_advisor_team_invite_delivery', 'rotate_advisor_team_invite_founder_token',
        'revoke_pending_advisor_team_invite',
        'propose_founder_team_advisor_setup_grant', 'request_founder_team_advisor_setup_grant',
        'confirm_founder_team_advisor_setup_grant', 'revoke_founder_team_advisor_setup_grant',
        'refresh_founder_team_advisor_setup_grant', 'pause_founder_team_advisor_setup_grants_for_new_member',
        'refresh_founder_team_advisor_setup_grants_after_member_delete',
        'is_founder_team_setup_advisor_source_eligible',
        'get_founder_team_advisor_setup_access', 'get_advisor_founder_setup_access_status',
        'get_advisor_confirmed_founder_setup',
        -- Trigger-Funktionen der Tabellen, die in Abschnitt 3 fallen
        'block_unbound_legacy_advisor_claim', 'enforce_advisor_team_invite_terminal_tokens',
        'record_account_deletion_notice_for_advisor_link', 'set_advisor_team_invites_updated_at',
        'block_modifications',
        -- Arbeitsweise v1-v4 und Forschungsteil
        'start_workstyle_pretest', 'start_workstyle_product', 'start_workstyle_research', 'start_workstyle_v4',
        'save_workstyle_pretest_answer', 'save_workstyle_pretest_v3', 'save_workstyle_v4',
        'save_workstyle_feedback', 'finish_workstyle_pretest_v2', 'complete_workstyle_pretest',
        'set_workstyle_pretest_position', 'workstyle_v3_sync_completion', 'workstyle_v4_sync_completion',
        'workstyle_research_set_items', 'workstyle_research_order', 'get_workstyle_research_dataset',
        'get_workstyle_research_dataset_version', 'get_my_workstyle_pretest',
        'get_workstyle_team_inputs', 'withdraw_workstyle_research', 'erase_workstyle_research',
        'withdraw_workstyle_with_research_preferences'
      ])
  loop
    -- cascade nimmt nur die Trigger und Policies der alten Tabellen mit (die gleich darauf fallen).
    execute pg_catalog.format('drop function %s cascade', f);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Tabellen
-- ---------------------------------------------------------------------------

drop view public.relationship_advisor_backfill_unresolved;

drop table
  public.report_runs,
  public.matching_report_runs,
  public.matching_workspace_agreements,
  public.matching_workspaces,
  public.matching_session_inputs,
  public.matching_session_modules,
  public.matching_session_participants,
  public.matching_sessions,
  public.invitation_matching_inputs,
  public.invitation_modules,
  public.founder_alignment_workbook_advisors,
  public.founder_alignment_workbooks,
  public.founder_team_advisor_setup_consents,
  public.founder_team_advisor_setup_grants,
  public.advisor_team_invites,
  public.relationship_advisors,
  public.person_alignment_snapshots,
  public.instrument_transitions,
  public.workstyle_research_responses,
  public.assessment_answers,
  public.choices,
  public.questions;

-- ---------------------------------------------------------------------------
-- 4. Funktionen, die bleiben: ohne die alten Tabellen
-- ---------------------------------------------------------------------------

-- Lesen eines Teamvergleichs: Mitglied, Team-Review, Programm. Der Paar-Advisor-Zweig entfaellt.
CREATE OR REPLACE FUNCTION public.can_read_workstyle_team(p_team_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select auth.uid() is not null and (
 public.is_current_user_founder_team_member(p_team_id)
 or exists(select 1 from public.advisor_team_reviews r where r.team_id=p_team_id and r.team_access_ended_at is null and public.has_advisor_team_review_access(r.id,auth.uid())
 and not exists(select 1 from public.founder_team_members m where m.team_id=p_team_id and not exists(select 1 from public.advisor_team_review_members rm where rm.review_id=r.id and rm.subject_user_id=m.user_id and rm.decision='approved'))
 and (select count(*) from public.advisor_team_review_members rm where rm.review_id=r.id)=(select count(*) from public.founder_team_members m where m.team_id=p_team_id))
 or exists(select 1 from public.team_programs pr where pr.team_id=p_team_id and 'team_compare' = any(pr.views) and public.can_manage_team_program(pr.id)))
$function$;

-- Wem man die Arbeitsweise freigeben kann: ohne Paar-Advisor.
CREATE OR REPLACE FUNCTION public.get_workstyle_share_recipients()
 RETURNS TABLE(user_id uuid, display_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with eligible as (
  select other.user_id from public.founder_team_members mine join public.founder_team_members other on other.team_id=mine.team_id where mine.user_id=auth.uid()
  union select case when i.inviter_user_id=auth.uid() then i.invitee_user_id else i.inviter_user_id end from public.invitations i where i.status::text='accepted' and i.revoked_at is null and auth.uid() in (i.inviter_user_id,i.invitee_user_id)
  union select coalesce(g.advisor_user_id,m.user_id) from public.advisor_person_grants g left join public.advisor_org_members m on m.org_id=g.org_id and m.status='active' left join public.advisor_orgs o on o.id=g.org_id where g.subject_user_id=auth.uid() and g.status='active' and g.revoked_at is null and (g.org_id is null or o.status='active')
 ) select e.user_id,coalesce(nullif(p.display_name,''),'Kontakt') from eligible e left join public.profiles p on p.user_id=e.user_id where auth.uid() is not null and e.user_id<>auth.uid() order by 2,1
$function$;

-- Antworten einer Arbeitsweise-Sitzung: nur noch alignment_answers (der Forschungsteil ist weg).
CREATE OR REPLACE FUNCTION public.workstyle_answer_rows(p_assessment_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(x),'[]') from (
   select a.block_id item_key,a.item_version,(a.value->>'scale')::integer response_value,
     a.value->>'optionId' response_option,a.missing_code missing_reason,a.workstyle_rendered_order rendered_order,a.answered_at
   from public.alignment_answers a where a.assessment_id=p_assessment_id
 ) x
$function$;

-- Nur v5 ist eine Arbeitsweise-Fassung, die noch Sitzungen hat.
CREATE OR REPLACE FUNCTION public.workstyle_instrument_for(p_version text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select case p_version when '8.5a-v5' then 'founder-workstyle-pretest-8-5a-v5' end
$function$;

-- Das eigene Profil: nur v5. Der Rueckfall auf eine fruehere Fassung entfaellt mit ihren Daten.
CREATE OR REPLACE FUNCTION public.get_workstyle_product_profile(p_person_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.assessments; rows jsonb; manifest text; via_team boolean:=false; items_version text;
begin
 if auth.uid() is null then return null; end if;
 select * into a from public.assessments where id=public.workstyle_current_core_assessment(p_person_id);
 if a.id is null then return null; end if;
 if p_person_id<>auth.uid() then
  via_team:=public.team_share_visible(p_person_id,auth.uid()) or public.program_viewer_sees(p_person_id,'work');
  if not via_team and not public.alignment_share_is_effective(a.id,auth.uid()) then return null; end if;
 end if;
 select manifest_version into manifest from public.workstyle_pretest_sessions where assessment_id=a.id;
 if manifest is distinct from '5.0.0' then return null; end if;
 items_version:='v5.0';
 select coalesce(jsonb_agg(jsonb_build_object('item_key',r.block_id,'item_version',r.item_version,'value',r.value,'missing_reason',r.missing_code) order by i.position),'[]') into rows
 from public.alignment_answers r join public.workstyle_item_versions i on i.instrument_id=a.instrument_id and i.item_key=r.block_id and i.item_version=r.item_version
 where r.assessment_id=a.id and i.item_version=items_version and i.definition->>'scientific_status'='core'
 and i.definition->>'usage'='core' and i.definition->>'research_only'='false'
 and (p_person_id=auth.uid() or via_team or not exists(select 1 from public.alignment_shares s join public.alignment_share_hidden_blocks h on h.share_id=s.id where s.assessment_id=a.id and s.recipient_user_id=auth.uid() and h.block_id=r.block_id));
 if jsonb_array_length(rows)=0 then return null; end if;
 return jsonb_build_object('person_id',p_person_id,'assessment_id',a.id,'instrument_id',a.instrument_id,
  'assessment_version','8.5a-v5',
  'manifest_version',manifest,'item_version',items_version,'completed_at',a.submitted_at,'answers',rows);
end $function$;

-- Team-Intake fuer ein bestehendes Team: nur noch ueber die Intake-Runde selbst.
CREATE OR REPLACE FUNCTION public.team_intake_existing_team_allowed(p_team uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.team_intake_rounds r where r.founder_team_id=p_team and public.team_intake_can_read(r.id) and public.team_intake_is_reviewer(r.id));
$function$;

-- Discovery-Start -> Team: die Pruefung gegen abgebrochene Matching-Sitzungen entfaellt mit der Tabelle.
CREATE OR REPLACE FUNCTION public.open_discovery_workstyle_team(p_start_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s public.discovery_matching_starts; r uuid;
begin
 if auth.uid() is null then raise exception 'not_authenticated' using errcode='42501'; end if;
 select * into s from public.discovery_matching_starts where id=p_start_id for update;
 if s.id is null or auth.uid() not in(s.requester_user_id,s.recipient_user_id)
  or s.status<>'ready_for_matching' or s.confirmed_at is null or s.requested_by_user_id=s.confirmed_by_user_id
  or not exists(select 1 from public.discovery_intro_requests i where i.id=s.intro_request_id and i.status='accepted'
   and i.requester_user_id=s.requester_user_id and i.recipient_user_id=s.recipient_user_id)
 then raise exception 'discovery_start_unavailable' using errcode='42501'; end if;
 insert into public.relationships(user_a_id,user_b_id) values(s.requester_user_id,s.recipient_user_id)
 on conflict(user_low,user_high) do nothing;
 select id into r from public.relationships where user_low=least(s.requester_user_id,s.recipient_user_id) and user_high=greatest(s.requester_user_id,s.recipient_user_id);
 return public.ensure_founder_team_for_relationship(r,'pre_founder');
end $function$;

-- Austritt: Setup-Freigaben fuer Paar-Advisor gibt es nicht mehr.
CREATE OR REPLACE FUNCTION public.leave_founder_team(p_team_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare remaining integer;
begin
 if auth.uid() is null then raise exception 'not_authenticated' using errcode='42501'; end if;
 perform 1 from public.founder_teams where id=p_team_id for update;
 if not found or not exists(select 1 from public.founder_team_members where team_id=p_team_id and user_id=auth.uid()) then
  raise exception 'not_team_member' using errcode='42501'; end if;
 update public.team_shares set revoked_at=now(),updated_at=now()
  where team_id=p_team_id and owner_user_id=auth.uid() and revoked_at is null;
 delete from public.founder_team_members where team_id=p_team_id and user_id=auth.uid();
 -- Offene Einladungen dieser Person in dieses Team enden mit dem Austritt.
 update public.invitations set status='revoked',revoked_at=coalesce(revoked_at,now()),updated_at=now()
  where inviter_user_id=auth.uid() and target_founder_team_id=p_team_id and status::text in('sent','opened');
 select count(*) into remaining from public.founder_team_members where team_id=p_team_id;
 -- NEU: Bleibt jemand, entscheiden die Verbleibenden, wie es weitergeht. Frueher offene Fragen
 -- werden durch den neuen Austritt nicht ersetzt, sondern bleiben daneben stehen.
 if remaining > 0 then
  insert into public.team_departures(team_id) values (p_team_id);
 end if;
 return jsonb_build_object('team_id',p_team_id,'left',true,'remaining_members',remaining);
end $function$;

CREATE OR REPLACE FUNCTION public.delete_empty_founder_team_after_member_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if exists (select 1 from public.founder_team_members m where m.team_id = old.team_id) then
    return old;
  end if;
  -- Kontoloeschung der letzten Person: bisheriges Verhalten (Loeschpflicht hat
  -- Vorrang) - ohne Einladungshistorie wird das Team geloescht.
  if not exists (select 1 from auth.users u where u.id = old.user_id) then
    delete from public.founder_teams team
    where team.id = old.team_id
      and not exists (select 1 from public.invitations i where i.target_founder_team_id = old.team_id);
  end if;
  -- Sonst (Austritt, oder Einladungshistorie vorhanden): archivieren.
  update public.founder_teams set archived_at = coalesce(archived_at, pg_catalog.now()) where id = old.team_id;
  update public.invitations
  set status = 'revoked', revoked_at = coalesce(revoked_at, pg_catalog.now()), updated_at = pg_catalog.now()
  where target_founder_team_id = old.team_id and status::text in ('sent', 'opened');
  update public.team_shares set revoked_at = pg_catalog.now(), updated_at = pg_catalog.now()
  where team_id = old.team_id and revoked_at is null;
  return old;
end $function$;

CREATE OR REPLACE FUNCTION public.choose_team_departure(p_departure_id uuid, p_choice text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_departure public.team_departures%rowtype;
  v_members integer;
  v_continue integer;
  v_dissolve integer;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_choice not in ('continue', 'dissolve', 'later') then
    raise exception 'team_departure_choice_invalid' using errcode = '22023';
  end if;
  select * into v_departure from public.team_departures where id = p_departure_id for update;
  if not found or not public.is_current_user_founder_team_member(v_departure.team_id) then
    raise exception 'team_departure_unavailable' using errcode = '42501';
  end if;
  if v_departure.status <> 'open' then
    raise exception 'team_departure_closed' using errcode = '22023';
  end if;

  insert into public.team_departure_choices(departure_id, user_id, choice)
  values (p_departure_id, auth.uid(), p_choice)
  on conflict (departure_id, user_id) do update set choice = excluded.choice, chosen_at = now();

  -- Nur die Wahlen AKTUELLER Mitglieder zaehlen; wer inzwischen gegangen ist, zaehlt nicht mehr mit.
  select count(*) into v_members from public.founder_team_members where team_id = v_departure.team_id;
  select count(*) filter (where c.choice = 'continue'), count(*) filter (where c.choice = 'dissolve')
    into v_continue, v_dissolve
  from public.team_departure_choices c
  join public.founder_team_members m on m.team_id = v_departure.team_id and m.user_id = c.user_id
  where c.departure_id = p_departure_id;

  if v_members > 0 and v_continue = v_members then
    update public.team_departures set status = 'continue', decided_at = now() where id = p_departure_id;
    return 'continue';
  end if;
  if v_members > 0 and v_dissolve = v_members then
    update public.team_departures set status = 'dissolved', decided_at = now() where id = p_departure_id;
    -- Archivieren wie bei der letzten Person, die geht: Archivzeitpunkt, Einladungen und Teamfreigaben enden.
    update public.founder_teams set archived_at = coalesce(archived_at, pg_catalog.now()) where id = v_departure.team_id;
    update public.invitations
      set status = 'revoked', revoked_at = coalesce(revoked_at, pg_catalog.now()), updated_at = pg_catalog.now()
      where target_founder_team_id = v_departure.team_id and status::text in ('sent', 'opened');
    update public.team_shares set revoked_at = pg_catalog.now(), updated_at = pg_catalog.now()
      where team_id = v_departure.team_id and revoked_at is null;
    return 'dissolved';
  end if;
  return 'open';
end;
$function$;

-- Kontoloeschung einer Beziehung: Hinweis an beide Seiten; Paar-Advisor gibt es nicht mehr.
CREATE OR REPLACE FUNCTION public.record_account_deletion_notice_for_relationship()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if coalesce(current_setting('app.allow_account_cleanup', true), '') <> 'on' then
    return old;
  end if;

  -- BEIDE Seiten bekommen eine Zeile. Die der gehenden Person verschwindet
  -- gleich darauf mit ihrem Konto (on delete cascade) - deshalb muss hier
  -- nicht entschieden werden, wer von beiden geht, und die Entscheidung kann
  -- auch nicht falsch ausfallen.
  insert into public.account_deletion_notices (recipient_user_id, context)
  select participant.user_id, 'founder_connection'
  from (values (old.user_a_id), (old.user_b_id)) as participant(user_id)
  where participant.user_id is not null;

  return old;
end;
$function$;

CREATE OR REPLACE FUNCTION public.delete_unlinked_personal_data_for_auth_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  delete from public.event_participants participant
  where old.email is not null
    and lower(btrim(participant.email)) = lower(btrim(old.email));

  -- Neu am 14.10.2026: Impulse des Advisors haben keinen Fremdschluessel auf
  -- auth.users und blieben sonst mit der alten user_id stehen.
  delete from public.advisor_section_impulses impulse
  where impulse.advisor_user_id = old.id;

  -- Neu am 18.09.2026: Ohne das blockierte jede gespielte Lab-Runde die
  -- Loeschung des Kontos.
  delete from public.collaboration_experience_rounds round_row
  where round_row.created_by_user_id = old.id
     or exists (
       select 1 from public.collaboration_experience_round_participants participant
       where participant.round_id = round_row.id and participant.founder_user_id = old.id
     );

  return old;
end;
$function$;

-- Namen verbundener Personen: ohne Matching-Sitzungen.
CREATE OR REPLACE FUNCTION public.get_relationship_display_names(p_user_ids uuid[])
 RETURNS TABLE(user_id uuid, display_name text, discovery_active boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with me as (select auth.uid() as id),
  wanted as (
    select distinct candidate
    from unnest(coalesce(p_user_ids, '{}'::uuid[])) candidate, me
    where me.id is not null
  ),
  related as (
    select wanted.candidate
    from wanted, me
    where wanted.candidate = me.id
       or exists (select 1 from public.relationships r
                  where (r.user_a_id = me.id and r.user_b_id = wanted.candidate)
                     or (r.user_b_id = me.id and r.user_a_id = wanted.candidate))
       or exists (select 1 from public.founder_team_members mine
                  join public.founder_team_members theirs on theirs.team_id = mine.team_id
                  where mine.user_id = me.id and theirs.user_id = wanted.candidate)
       or exists (select 1 from public.discovery_intro_requests i
                  where (i.requester_user_id = me.id and i.recipient_user_id = wanted.candidate)
                     or (i.recipient_user_id = me.id and i.requester_user_id = wanted.candidate))
       or exists (select 1 from public.discovery_matching_starts s
                  where (s.requester_user_id = me.id and s.recipient_user_id = wanted.candidate)
                     or (s.recipient_user_id = me.id and s.requester_user_id = wanted.candidate))
  )
  select related.candidate,
         coalesce(nullif(btrim(discovery.display_name), ''), nullif(btrim(core.display_name), '')),
         coalesce(discovery.status = 'active' and public.discovery_profile_owner_is_founder(related.candidate), false)
  from related
  left join public.founder_discovery_profiles discovery on discovery.user_id = related.candidate
  left join public.person_core core on core.user_id = related.candidate;
$function$;

-- Warum ein Team nicht (mehr) lesbar ist: der Paar-Advisor-Zweig entfaellt.
CREATE OR REPLACE FUNCTION public.get_team_access_state(p_team_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_archived timestamptz;
  v_review record;
begin
  if v_user is null or p_team_id is null then return 'none'; end if;
  select archived_at into v_archived from public.founder_teams where id = p_team_id;
  if not found then return 'none'; end if;

  if exists (select 1 from public.founder_team_members where team_id = p_team_id and user_id = v_user) then
    return 'member';
  end if;

  if exists (select 1 from public.founder_team_member_exits where team_id = p_team_id and user_id = v_user) then
    return case when v_archived is not null then 'archived' else 'left' end;
  end if;

  if public.can_read_workstyle_team(p_team_id) then return 'readable'; end if;

  -- Teamreviews, die an genau dieses Team gebunden waren.
  select review.id, review.status, review.org_id, review.team_access_ended_at
  into v_review
  from public.advisor_team_reviews review
  where review.team_id = p_team_id
    and public.was_ever_advisor_for_team_review(review.id, v_user)
  order by review.team_bound_at desc nulls last, review.created_at desc
  limit 1;

  if found then
    if v_review.org_id is not null then
      if not exists (select 1 from public.advisor_org_members m
                     where m.org_id = v_review.org_id and m.user_id = v_user and m.status = 'active') then
        return 'org_membership_ended';
      end if;
      if exists (select 1 from public.advisor_orgs o where o.id = v_review.org_id and o.status <> 'active') then
        return 'org_suspended';
      end if;
    end if;
    if v_archived is not null then return 'team_inactive'; end if;
    if v_review.status <> 'active' then return 'review_ended'; end if;
    if v_review.team_access_ended_at is not null then return 'roster_changed'; end if;
    -- Gueltiger Review, aber der Bericht ist nicht lesbar: kein Grund je Person.
    return 'review_ended';
  end if;

  return 'none';
end $function$;

-- Programmzugang einer begleitenden Person: Setup nur noch ueber das Programm selbst.
CREATE OR REPLACE FUNCTION public.get_program_access_for_me(p_org_id uuid)
 RETURNS TABLE(program_id uuid, team_review text, founder_setup text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    p.id,
    case
      when p.includes_team_report then 'active'
      when exists (
        select 1 from public.advisor_team_reviews r
        where r.team_id = p.team_id
          and r.status = 'active'
          and (r.expires_at is null or r.expires_at > pg_catalog.now())
          and r.team_access_ended_at is null
          and (
            r.advisor_user_id = auth.uid()
            or (r.org_id = p.org_id and public.is_advisor_org_member(p.org_id))
          )
      ) then 'active'
      when exists (
        select 1 from public.advisor_team_reviews r
        where r.advisor_user_id = auth.uid() and r.status = 'requested'
          and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id)
          and not exists (
            select 1 from public.advisor_team_review_members x
            where x.review_id = r.id
              and not exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = x.subject_user_id)
          )
          and not exists (
            select 1 from public.founder_team_members m
            where m.team_id = p.team_id and m.user_id <> auth.uid()
              and not exists (select 1 from public.advisor_team_review_members x where x.review_id = r.id and x.subject_user_id = m.user_id)
          )
      ) then 'requested'
      else 'none'
    end,
    case when p.includes_setup then 'active' else 'none' end
  from public.team_programs p
  where p.org_id = p_org_id
    and p.status <> 'ended'
    and public.team_program_is_active(p.id)
    and public.is_advisor_org_member(p_org_id)
    and (
      public.is_advisor_org_lead_of(p_org_id)
      or exists (select 1 from public.team_program_contacts c where c.program_id = p.id and c.advisor_user_id = auth.uid())
    );
$function$;

-- Einladungen: kein Bogen-Modul mehr (invitation_modules entfaellt), kein Berichtsumfang.
drop function public.create_founder_team_invitation(uuid, text, text, text, text, text, text, text, timestamp with time zone);
drop function public.create_founder_invitation_reliable(text, text, text, text, text, text, text, timestamp with time zone);
CREATE FUNCTION public.create_founder_invitation_reliable(p_invitee_email text, p_label text, p_inviter_display_name text, p_inviter_email text, p_team_context text, p_token_hash text, p_expires_at timestamp with time zone)
 RETURNS TABLE(invitation_id uuid, reused boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_actor_email text := lower(btrim(coalesce(auth.jwt() ->> 'email', '')));
  v_invitee_email text := lower(btrim(coalesce(p_invitee_email, '')));
  v_invitation_id uuid;
  v_reused boolean := false;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if v_invitee_email = '' or position('@' in v_invitee_email) = 0 then
    raise exception 'invalid_invitee_email' using errcode = '22023';
  end if;
  if v_actor_email = '' or v_actor_email = v_invitee_email then
    raise exception 'self_invitation_not_allowed' using errcode = '42501';
  end if;
  if lower(btrim(coalesce(p_inviter_email, ''))) <> v_actor_email then
    raise exception 'inviter_email_mismatch' using errcode = '42501';
  end if;
  if p_team_context not in ('pre_founder', 'existing_team') then
    raise exception 'invalid_team_context' using errcode = '22023';
  end if;
  if char_length(coalesce(p_token_hash, '')) <> 64 or p_expires_at <= now() then
    raise exception 'invalid_invitation_token_state' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(
      v_uid::text || '|' || v_invitee_email || '|' || p_team_context,
      0
    )
  );

  update public.invitations
  set status = 'expired', updated_at = now()
  where inviter_user_id = v_uid
    and lower(btrim(invitee_email)) = v_invitee_email
    and coalesce(team_context, '') = p_team_context
    and status in ('sent', 'opened')
    and revoked_at is null
    and expires_at <= now();

  select id
    into v_invitation_id
  from public.invitations
  where inviter_user_id = v_uid
    and lower(btrim(invitee_email)) = v_invitee_email
    and coalesce(team_context, '') = p_team_context
    and status in ('sent', 'opened')
    and revoked_at is null
    and expires_at > now()
  order by updated_at desc, created_at desc
  limit 1
  for update;

  if v_invitation_id is null then
    insert into public.invitations (
      inviter_user_id,
      invitee_email,
      label,
      inviter_display_name,
      inviter_email,
      team_context,
      token_hash,
      expires_at,
      status
    ) values (
      v_uid,
      v_invitee_email,
      nullif(btrim(coalesce(p_label, '')), ''),
      nullif(btrim(coalesce(p_inviter_display_name, '')), ''),
      nullif(lower(btrim(coalesce(p_inviter_email, ''))), ''),
      p_team_context,
      p_token_hash,
      p_expires_at,
      'sent'
    )
    returning id into v_invitation_id;
  else
    raise exception 'duplicate_open_invitation' using errcode = '23505';
  end if;

  return query select v_invitation_id, v_reused;
end;
$function$;
CREATE FUNCTION public.create_founder_team_invitation(p_team_id uuid, p_invitee_email text, p_label text, p_inviter_display_name text, p_inviter_email text, p_team_context text, p_token_hash text, p_expires_at timestamp with time zone)
 RETURNS TABLE(invitation_id uuid, reused boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid;
begin
 perform 1 from public.founder_teams where id=p_team_id for update;
 if auth.uid() is null or not public.is_current_user_founder_team_member(p_team_id) then
  raise exception 'invitation_target_forbidden' using errcode='42501';
 end if;
 if (select count(*) from public.founder_team_members where team_id=p_team_id)>=4 then
  raise exception 'founder_team_member_limit_reached' using errcode='23514';
 end if;
 if exists(select 1 from public.founder_team_members m join auth.users u on u.id=m.user_id
  where m.team_id=p_team_id and lower(btrim(u.email))=lower(btrim(p_invitee_email))) then
  raise exception 'already_team_member' using errcode='22023';
 end if;
 select i.invitation_id into v_id from public.create_founder_invitation_reliable(
  p_invitee_email,p_label,p_inviter_display_name,p_inviter_email,p_team_context,p_token_hash,p_expires_at) i;
 update public.invitations set target_founder_team_id=p_team_id where id=v_id;
 return query select v_id,false;
end $function$;
revoke all on function public.create_founder_invitation_reliable(text, text, text, text, text, text, timestamp with time zone) from public, anon;
grant execute on function public.create_founder_invitation_reliable(text, text, text, text, text, text, timestamp with time zone) to authenticated, service_role;
revoke all on function public.create_founder_team_invitation(uuid, text, text, text, text, text, text, timestamp with time zone) from public, anon;
grant execute on function public.create_founder_team_invitation(uuid, text, text, text, text, text, text, timestamp with time zone) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.claim_founder_team_invite_link(p_token text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(btrim(coalesce(auth.jwt() ->> 'email', '')));
  v public.founder_team_invite_links%rowtype;
  v_team public.founder_teams%rowtype;
  v_inviter_email text;
  v_inviter_name text;
  v_invitation uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if v_email = '' then
    raise exception 'invitation_email_mismatch' using errcode = '42501';
  end if;
  -- Wie bei jeder Einladung: nur mit bestaetigter Adresse (an sie wird die Einladung gebunden).
  if not public.current_user_email_verified() then
    raise exception 'email_not_verified' using errcode = '42501';
  end if;
  select * into v from public.founder_team_invite_links where token_hash = public.founder_team_invite_link_hash(p_token) for update;
  if not found then
    raise exception 'invalid_token' using errcode = '22023';
  end if;
  -- Zweimal abgeschickt: dieselbe Person bekommt dieselbe Einladung.
  if v.claimed_at is not null then
    if v.claimed_by_user_id = v_uid and v.invitation_id is not null then
      return v.invitation_id;
    end if;
    raise exception 'invite_link_used' using errcode = '42501';
  end if;
  if v.revoked_at is not null then
    raise exception 'revoked' using errcode = '22023';
  end if;
  if v.expires_at <= pg_catalog.now() then
    raise exception 'expired' using errcode = '22023';
  end if;
  if v.created_by_user_id = v_uid then
    raise exception 'self_invitation_not_allowed' using errcode = '42501';
  end if;
  select * into v_team from public.founder_teams where id = v.team_id for update;
  if exists (select 1 from public.founder_team_members where team_id = v.team_id and user_id = v_uid) then
    raise exception 'already_team_member' using errcode = '22023';
  end if;
  -- Wer den Link angelegt hat, muss noch im Team sein - ein offener Link ist kein Recht fuer sich.
  if not exists (select 1 from public.founder_team_members where team_id = v.team_id and user_id = v.created_by_user_id) then
    raise exception 'invitation_target_forbidden' using errcode = '42501';
  end if;
  if (select count(*) from public.founder_team_members where team_id = v.team_id) >= 4 then
    raise exception 'founder_team_member_limit_reached' using errcode = '23514';
  end if;

  select lower(btrim(u.email)) into v_inviter_email from auth.users u where u.id = v.created_by_user_id;
  if v_inviter_email is null or v_inviter_email = '' or v_inviter_email = v_email then
    raise exception 'self_invitation_not_allowed' using errcode = '42501';
  end if;
  v_inviter_name := (select nullif(btrim(pc.display_name), '') from public.person_core pc where pc.user_id = v.created_by_user_id);

  -- Gibt es schon eine offene Einladung derselben Person an diese Adresse fuer dieses Team, gilt die.
  select i.id into v_invitation
  from public.invitations i
  where i.inviter_user_id = v.created_by_user_id
    and lower(btrim(i.invitee_email)) = v_email
    and i.target_founder_team_id = v.team_id
    and i.status in ('sent', 'opened')
    and i.revoked_at is null
    and i.expires_at > pg_catalog.now()
  order by i.created_at desc
  limit 1
  for update;

  if v_invitation is null then
    insert into public.invitations (inviter_user_id, invitee_email, label, inviter_display_name, inviter_email, team_context, token_hash, expires_at, status, target_founder_team_id)
    values (
      v.created_by_user_id, v_email, nullif(btrim(coalesce(v_team.name, '')), ''), v_inviter_name, v_inviter_email, v_team.team_context,
      encode(extensions.digest(extensions.gen_random_bytes(32), 'sha256'), 'hex'),
      pg_catalog.now() + interval '7 days', 'sent', v.team_id
    )
    returning id into v_invitation;
  end if;

  update public.founder_team_invite_links
  set claimed_by_user_id = v_uid, claimed_at = pg_catalog.now(), invitation_id = v_invitation
  where id = v.id;
  return v_invitation;
end;
$function$;

-- Aufraeumen alter Einladungen: die Ausnahmen fuer Bogen-Module, Berichte und Werkbuecher entfallen.
CREATE OR REPLACE FUNCTION public.purge_stale_personal_rows(p_feedback_days integer DEFAULT 60, p_invitation_days integer DEFAULT 60)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_feedback_days integer := coalesce(p_feedback_days, 60);
  v_invitation_days integer := coalesce(p_invitation_days, 60);
  v_feedback integer := 0;
  v_invitations integer := 0;
begin
  if v_feedback_days < 30 or v_feedback_days > 730 or v_invitation_days < 30 or v_invitation_days > 730 then
    raise exception 'invalid_retention_days';
  end if;

  update public.product_feedback
  set user_id = null, invitation_id = null
  where created_at < date_trunc('day', now()) - make_interval(days => v_feedback_days)
    and (user_id is not null or invitation_id is not null);
  get diagnostics v_feedback = row_count;

  delete from public.invitations i
  where i.accepted_at is null
    and i.status in ('sent', 'opened', 'expired', 'revoked')
    and i.expires_at < date_trunc('day', now()) - make_interval(days => v_invitation_days);
  get diagnostics v_invitations = row_count;

  return jsonb_build_object(
    'feedbackDays', v_feedback_days,
    'invitationDays', v_invitation_days,
    'anonymizedFeedback', v_feedback,
    'deletedInvitations', v_invitations
  );
end;
$function$;

-- Export der eingeschraenkten Daten: ohne Forschungsantworten der Arbeitsweise v3.
CREATE OR REPLACE FUNCTION public.export_my_restricted_data()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  return jsonb_build_object(
    'network_messages', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.created_at, m.id)
      from public.network_messages m where m.sender_user_id = uid), '[]'::jsonb),
    'network_blocks', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.created_at)
      from public.network_blocks b where b.blocker_user_id = uid), '[]'::jsonb),
    'workstyle_pretest_sessions', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.started_at)
      from public.workstyle_pretest_sessions s
      where s.assessment_id in (select a.id from public.assessments a where a.user_id = uid)), '[]'::jsonb),
    'team_program_consents', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.approved_at)
      from public.team_program_consents c where c.founder_user_id = uid), '[]'::jsonb),
    'team_program_updates', coalesce((
      select jsonb_agg(to_jsonb(u) order by u.submitted_at)
      from public.team_program_updates u where u.submitted_by_user_id = uid), '[]'::jsonb),
    'team_program_milestones', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.created_at)
      from public.team_program_milestones m where m.created_by_user_id = uid), '[]'::jsonb),
    'team_program_profiles', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.updated_at)
      from public.team_program_profiles p where p.updated_by_user_id = uid), '[]'::jsonb),
    'team_program_org_data', coalesce((
      select jsonb_agg(to_jsonb(d) order by d.updated_at)
      from public.team_program_org_data d where d.updated_by_user_id = uid), '[]'::jsonb),
    'team_check_in_reminders', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.due_on, r.team_id)
      from public.team_check_in_reminders r where r.user_id = uid), '[]'::jsonb),
    'team_program_event_rsvps', coalesce((
      select jsonb_agg(to_jsonb(v) order by v.set_at, v.event_id)
      from public.team_program_event_rsvps v where v.user_id = uid), '[]'::jsonb),
    -- Neu (20270531120000): Emotionale Kompetenzen, die eigenen Durchgaenge und Antworten, auch Block 8.
    'ec_runs', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.started_at, r.id)
      from public.ec_runs r where r.user_id = uid), '[]'::jsonb),
    'ec_answers', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.run_id, a.item_key)
      from public.ec_answers a where a.run_id in (select r.id from public.ec_runs r where r.user_id = uid)), '[]'::jsonb),
    'ec_strain_answers', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.run_id, s.item_key)
      from public.ec_strain_answers s where s.run_id in (select r.id from public.ec_runs r where r.user_id = uid)), '[]'::jsonb),
    -- Neu (20270604120000): Programmablauf, die eigenen Zustimmungen zu neuen Bereichen und die eigenen Erinnerungsstempel.
    'team_program_view_consents', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.created_at, c.view_key)
      from public.team_program_view_consents c where c.founder_user_id = uid), '[]'::jsonb),
    'program_step_reminders', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.created_at, r.view_key)
      from public.program_step_reminders r where r.user_id = uid), '[]'::jsonb),
    -- Neu (20270608120000): Hinweise und Antworten zum Founder Setup, die die Person selbst geschrieben hat.
    'program_setup_hints', coalesce((
      select jsonb_agg(to_jsonb(h) order by h.created_at)
      from public.program_setup_hints h where h.author_user_id = uid), '[]'::jsonb),
    'program_setup_hint_replies', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.created_at)
      from public.program_setup_hint_replies r where r.author_user_id = uid), '[]'::jsonb)
  );
end $function$;

-- Export-Spezifikation: die entfernten Tabellen fallen heraus.
CREATE OR REPLACE FUNCTION public.account_export_linked_spec()
 RETURNS TABLE(table_name text, person_columns text[], hidden_columns text[])
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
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
    ('founder_team_invite_links', array['claimed_by_user_id']::text[], array['token_hash']::text[]),
    ('founder_team_member_exits', array['user_id']::text[], array[]::text[]),
    ('founder_team_setup_confirmations', array['user_id']::text[], array[]::text[]),
    ('founder_team_setup_items', array['updated_by_user_id']::text[], array[]::text[]),
    ('founder_team_setup_revisions', array['proposed_by_user_id']::text[], array[]::text[]),
    ('founder_teams', array['name_changed_by']::text[], array[]::text[]),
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
$function$;

-- Kontoloeschung: ohne Berichtslaeufe, Werkbuecher, Bogen-Module und Matching-Eingaben.
CREATE OR REPLACE FUNCTION public.delete_founder_account_data(p_user_id uuid, p_research_hash_salt text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
declare
  v_user_id uuid := p_user_id;
  v_user_email text := null;
  v_assessment_ids uuid[] := '{}'::uuid[];
  v_invitation_ids uuid[] := '{}'::uuid[];
  v_relationship_ids uuid[] := '{}'::uuid[];
  v_subject_hash text;
  v_invitation_hashes text[] := '{}'::text[];
  v_assessment_hashes text[] := '{}'::text[];
  v_deleted_invitations integer := 0;
  v_deleted_relationships integer := 0;
  v_deleted_assessments integer := 0;
  v_deleted_founder_discovery_profiles integer := 0;
  v_deleted_founder_search_preferences integer := 0;
  v_deleted_profiles integer := 0;
  v_deleted_research_events integer := 0;
  v_deleted_product_feedback integer := 0;
  v_deleted_auth_users integer := 0;
  v_remaining_invitations integer := 0;
  v_remaining_assessments integer := 0;
  v_remaining_founder_discovery_profiles integer := 0;
  v_remaining_founder_search_preferences integer := 0;
  v_remaining_profiles integer := 0;
  v_remaining_research_events integer := 0;
  v_remaining_product_feedback integer := 0;
begin
  if v_user_id is null then
    raise exception 'missing_user_id';
  end if;

  perform set_config('app.allow_account_cleanup', 'on', true);

  select nullif(lower(btrim(u.email)), '')
    into v_user_email
  from auth.users u
  where u.id = v_user_id
  for update;

  if not found then
    raise exception 'user_not_found';
  end if;

  select coalesce(array_agg(a.id), '{}'::uuid[])
    into v_assessment_ids
  from public.assessments a
  where a.user_id = v_user_id;

  select coalesce(array_agg(distinct i.id), '{}'::uuid[])
    into v_invitation_ids
  from public.invitations i
  where i.inviter_user_id = v_user_id
     or i.invitee_user_id = v_user_id
     or (v_user_email is not null and lower(i.invitee_email) = v_user_email);

  select coalesce(array_agg(distinct r.id), '{}'::uuid[])
    into v_relationship_ids
  from public.relationships r
  where r.user_a_id = v_user_id
     or r.user_b_id = v_user_id;

  v_subject_hash := case
    when p_research_hash_salt is null or btrim(p_research_hash_salt) = '' then
      encode(digest(lower(btrim(v_user_id::text)), 'sha256'), 'hex')
    else
      encode(digest(btrim(p_research_hash_salt) || ':' || lower(btrim(v_user_id::text)), 'sha256'), 'hex')
  end;

  select coalesce(
    array_agg(
      case
        when p_research_hash_salt is null or btrim(p_research_hash_salt) = '' then
          encode(digest(lower(btrim(invitation_id::text)), 'sha256'), 'hex')
        else
          encode(digest(btrim(p_research_hash_salt) || ':' || lower(btrim(invitation_id::text)), 'sha256'), 'hex')
      end
    ),
    '{}'::text[]
  )
    into v_invitation_hashes
  from unnest(v_invitation_ids) as invitation_id;

  select coalesce(
    array_agg(
      case
        when p_research_hash_salt is null or btrim(p_research_hash_salt) = '' then
          encode(digest(lower(btrim(assessment_id::text)), 'sha256'), 'hex')
        else
          encode(digest(btrim(p_research_hash_salt) || ':' || lower(btrim(assessment_id::text)), 'sha256'), 'hex')
      end
    ),
    '{}'::text[]
  )
    into v_assessment_hashes
  from unnest(v_assessment_ids) as assessment_id;

  delete from public.invitations i
  where i.id = any(v_invitation_ids);

  get diagnostics v_deleted_invitations = row_count;

  delete from public.relationships r
  where r.id = any(v_relationship_ids);

  get diagnostics v_deleted_relationships = row_count;

  delete from public.assessments a
  where a.id = any(v_assessment_ids);

  get diagnostics v_deleted_assessments = row_count;

  delete from public.founder_search_preferences fsp
  where fsp.user_id = v_user_id;

  get diagnostics v_deleted_founder_search_preferences = row_count;

  delete from public.founder_discovery_profiles fdp
  where fdp.user_id = v_user_id;

  get diagnostics v_deleted_founder_discovery_profiles = row_count;

  delete from public.profiles p
  where p.user_id = v_user_id;

  get diagnostics v_deleted_profiles = row_count;

  delete from public.research_events re
  where re.subject_hash = v_subject_hash
     or re.invitation_hash = any(v_invitation_hashes)
     or re.assessment_hash = any(v_assessment_hashes);

  get diagnostics v_deleted_research_events = row_count;

  delete from public.product_feedback pf
  where pf.user_id = v_user_id
     or pf.invitation_id = any(v_invitation_ids);

  get diagnostics v_deleted_product_feedback = row_count;

  delete from auth.users u
  where u.id = v_user_id;

  get diagnostics v_deleted_auth_users = row_count;

  if v_deleted_auth_users <> 1 then
    raise exception 'auth_user_delete_failed';
  end if;

  select count(*)
    into v_remaining_invitations
  from public.invitations i
  where i.inviter_user_id = v_user_id
     or i.invitee_user_id = v_user_id
     or (v_user_email is not null and lower(i.invitee_email) = v_user_email);

  select count(*)
    into v_remaining_assessments
  from public.assessments a
  where a.user_id = v_user_id;

  select count(*)
    into v_remaining_founder_search_preferences
  from public.founder_search_preferences fsp
  where fsp.user_id = v_user_id;

  select count(*)
    into v_remaining_founder_discovery_profiles
  from public.founder_discovery_profiles fdp
  where fdp.user_id = v_user_id;

  select count(*)
    into v_remaining_profiles
  from public.profiles p
  where p.user_id = v_user_id;

  select count(*)
    into v_remaining_research_events
  from public.research_events re
  where re.subject_hash = v_subject_hash
     or re.invitation_hash = any(v_invitation_hashes)
     or re.assessment_hash = any(v_assessment_hashes);

  select count(*)
    into v_remaining_product_feedback
  from public.product_feedback pf
  where pf.user_id = v_user_id
     or pf.invitation_id = any(v_invitation_ids);

  if v_remaining_invitations <> 0
     or v_remaining_assessments <> 0
     or v_remaining_founder_search_preferences <> 0
     or v_remaining_founder_discovery_profiles <> 0
     or v_remaining_profiles <> 0
     or v_remaining_research_events <> 0
     or v_remaining_product_feedback <> 0 then
    raise exception 'account_cleanup_verification_failed';
  end if;

  return jsonb_build_object(
    'userId', v_user_id,
    'deletedInvitations', v_deleted_invitations,
    'deletedRelationships', v_deleted_relationships,
    'deletedAssessments', v_deleted_assessments,
    'deletedFounderSearchPreferences', v_deleted_founder_search_preferences,
    'deletedFounderDiscoveryProfiles', v_deleted_founder_discovery_profiles,
    'deletedProfiles', v_deleted_profiles,
    'deletedResearchEvents', v_deleted_research_events,
    'deletedProductFeedback', v_deleted_product_feedback,
    'deletedAuthUsers', v_deleted_auth_users,
    'remainingInvitations', v_remaining_invitations,
    'remainingAssessments', v_remaining_assessments,
    'remainingFounderSearchPreferences', v_remaining_founder_search_preferences,
    'remainingFounderDiscoveryProfiles', v_remaining_founder_discovery_profiles,
    'remainingProfiles', v_remaining_profiles,
    'remainingResearchEvents', v_remaining_research_events,
    'remainingProductFeedback', v_remaining_product_feedback
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- 5. Antworten der alten Fassungen
-- ---------------------------------------------------------------------------

-- Snapshots werden nur ausgeliefert, solange ihr Input dem aktuellen gleicht - die alten nie wieder.
delete from public.workstyle_product_snapshots
where input::text ~ 'founder-workstyle-pretest-8-5a-v[1-4]"';

-- Kaskadiert auf Sitzungen, Antworten, Freigaben und Teamfreigaben der Boegen.
delete from public.assessments
where instrument_id in (
  'founder-compatibility-v1',
  'founder-workstyle-pretest-8-5a-v1',
  'founder-workstyle-pretest-8-5a-v2',
  'founder-workstyle-pretest-8-5a-v3',
  'founder-workstyle-pretest-8-5a-v4'
);

update public.instruments
set status = 'archived'
where id in (
  'founder-compatibility-v1',
  'founder-workstyle-pretest-8-5a-v1',
  'founder-workstyle-pretest-8-5a-v2',
  'founder-workstyle-pretest-8-5a-v3',
  'founder-workstyle-pretest-8-5a-v4'
);

-- Genau eine Fassung ist aktiv: die, die neuen Menschen vorgelegt wird. Bisher war das formal v1.
update public.instruments set status = 'active' where id = 'founder-workstyle-pretest-8-5a-v5';

-- ---------------------------------------------------------------------------
-- 6. Anfragen ohne Konto (Workshops): taeglich nach 12 Monaten loeschen
-- ---------------------------------------------------------------------------
--
-- Bisher loeschte nur das naechste Absenden alte Anfragen. Die Datenschutzerklaerung sagt 12 Monate zu -
-- das muss auch gelten, wenn eine Weile niemand anfragt. Laeuft ueber /api/cron/privacy-retention.

create function public.purge_stale_m2f_public_requests()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requests integer;
begin
  delete from public.m2f_public_requests r
  where r.created_at < pg_catalog.now() - interval '12 months';
  get diagnostics v_requests = row_count;
  return jsonb_build_object('deletedPublicRequests', v_requests);
end;
$$;
revoke all on function public.purge_stale_m2f_public_requests() from public, anon, authenticated;
grant execute on function public.purge_stale_m2f_public_requests() to service_role;
