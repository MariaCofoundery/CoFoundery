-- Nach der Anfrage: Begleitung anbieten (28.12.2026, mit Maria abgestimmt).
--
-- Eine Fachperson hat eine Anfrage angenommen und bietet danach an, die Person (oder bei einer Team-Anfrage jede Person
-- im Team) weiter zu begleiten. Das Angebot ist KEIN Zugang: Es legt je Bereich eine Anfrage an (advisor_person_grants,
-- Status 'requested'), wie bei jeder Advisor-Einladung. Jede Person gibt unter "Konto" Bereich fuer Bereich frei, mit
-- Frist, und kann jederzeit widerrufen. Eine Zustimmung gilt nie fuer die anderen im Team.
--
-- Bis zur Zustimmung zu "Wer du bist" (base) bleibt die Person fuer die Fachperson namenlos (get_advisor_person_base).
-- Die Anfrage und eine Buchung geben weiterhin keinen Einblick. Eine Blockierung gilt auch hier.

begin;

alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[

    'contact_request',
    'problem_interest',
    'approach_interest',
    'discovery_intro_request',
    'discovery_intro_accepted',
    'read_my_mind_handoff',
    'founder_in_the_wild_handoff',
    'collaboration_conversation_marker',
    'program_update_due',
    'program_invited',
    'program_review_requested',
    'program_removed',
    'program_reward_unlocked',
    'org_task_assigned',
    'org_task_comment',
    'org_task_due',
    'advisor_org_invited',
    'advisor_person_invited',
    'founder_invited',
    'program_task_assigned',
    'program_task_comment',
    'connect_thanks',
    'program_extension_requested',
    'program_ending',
    'program_step_due',
    'program_step_nudge',
    'program_views_requested',
    'program_setup_hint',
    'program_setup_hint_reply',
    'program_team_active',
    'program_compare_ready',
    'program_setup_confirmed',
    'program_step_overdue',
    'venture_questions_extended',
    'venture_payout_option_added',
    'venture_time_option_added',
    'venture_hours_question_added',
    'program_note_shared',
    'expert_admission_decided',
    'moderation_message',
    'report_handled',
    'expert_package_reviewed',
    'expert_request_new',
    'expert_request_withdrawn',
    'expert_request_answered',
    'expert_request_reminder',
    'expert_request_expired',
    'expert_auto_paused',
    'expert_booking_new',
    'expert_booking_changed',
    'expert_feedback_asked',
    'expert_feedback_new',
    'expert_agreement_new',
    'offer_request_new',
    'offer_request_answered',
    'offer_public_request_new',
    'expert_accompaniment_offered'
]::text[]));

create function public.offer_accompaniment_from_request(p_request uuid, p_scopes text[], p_note text default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_request public.expert_requests%rowtype;
  v_scopes text[];
  v_note text := left(nullif(btrim(coalesce(p_note, '')), ''), 400);
  v_subject uuid;
  v_scope text;
  v_asked integer := 0;
begin
  if v_uid is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  select * into v_request from public.expert_requests where id = p_request;
  if not found or v_request.expert_user_id is distinct from v_uid then
    raise exception 'request_not_yours' using errcode = '42501';
  end if;
  if v_request.status <> 'accepted' or v_request.requester_user_id is null then
    raise exception 'request_not_accepted' using errcode = '22023';
  end if;
  if not public.advisor_has_role(v_uid) then
    raise exception 'advisor_role_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_uid) then
    raise exception 'account_restricted' using errcode = '42501';
  end if;
  select array_agg(distinct s order by s) into v_scopes
  from unnest(coalesce(p_scopes, '{}'::text[])) s
  where s in ('base', 'alignment_report', 'capability', 'capability_depth', 'strengths', 'direction');
  if v_scopes is null then
    raise exception 'scopes_required' using errcode = '22023';
  end if;

  -- Wer gefragt wird: die anfragende Person und, bei einer Team-Anfrage, jede Person im Team. Jede fuer sich.
  for v_subject in
    select v_request.requester_user_id
    union
    select m.user_id from public.founder_team_members m where v_request.team_id is not null and m.team_id = v_request.team_id
  loop
    continue when v_subject is null or v_subject = v_uid;
    continue when public.is_network_interaction_blocked(v_uid, v_subject);
    foreach v_scope in array v_scopes loop
      insert into public.advisor_person_grants (subject_user_id, advisor_user_id, scope, requested_by_user_id, request_note)
      values (v_subject, v_uid, v_scope, v_uid, v_note)
      -- Wie bei request_advisor_person_access: Ein geltender Zugang bleibt, wie er ist; nach Absage oder Widerruf
      -- wird wieder gefragt (nie wieder freigegeben).
      on conflict (subject_user_id, advisor_user_id, scope) where advisor_user_id is not null do update
        set status = 'requested', requested_by_user_id = v_uid, request_note = v_note, approved_at = null, revoked_at = null
        where public.advisor_person_grants.status in ('declined', 'revoked');
    end loop;
    -- Der Hinweis sagt nur, DASS es ein Angebot gibt; was die Fachperson sehen moechte, steht unter "Konto".
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (v_subject, v_uid, 'expert_accompaniment_offered', p_request, '/account#person-access')
    on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
    v_asked := v_asked + 1;
  end loop;

  return v_asked;
end;
$$;
revoke all on function public.offer_accompaniment_from_request(uuid, text[], text) from public, anon;
grant execute on function public.offer_accompaniment_from_request(uuid, text[], text) to authenticated;

notify pgrst, 'reload schema';

commit;
