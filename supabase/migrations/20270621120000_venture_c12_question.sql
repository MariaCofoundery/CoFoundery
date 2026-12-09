begin;

-- ---------------------------------------------------------------------------
-- Vorhaben-Fragen Beta 2: neue freiwillige Frage C12 (09.12.2026)
-- ---------------------------------------------------------------------------
--
-- „Wie viele Stunden pro Woche sollten die anderen Founder:innen aus deiner Sicht einbringen, sobald das Vorhaben ihre berufliche
-- Haupttätigkeit ist?“ - das Gegenstück zu C08 (eigene Stunden als Haupttätigkeit), für das Stundenbild „jetzt und später“
-- (Skizze https://claude.ai/artifact/NmtaxBVh7GnhMLuSdac6Fc).
--
-- FREIWILLIG: C12 wird speicherbar und für das Team sichtbar, aber NICHT Pflicht (`required_block_ids` bleibt bei 22). Damit bleiben alle
-- bisherigen Abgaben vollständig und vergleichbar; wer C12 ergänzen will, geht die Fragen noch einmal durch (vorbelegt) und gibt neu ab.
-- Die Programm-Lesepfade lesen über `team_visible_block_ids` und bekommen C12 damit mit, sobald es geteilt ist.
--
-- HINWEIS: einmalig je Person und Vorhaben an alle aktuellen Mitglieder eines nicht archivierten Teams, die in Beta 2 die erwarteten Stunden
-- (C09) beantwortet haben. Gleiches Muster wie 20270619120000/20270620120000; erledigt mit der nächsten Abgabe oder per „Erledigt“.
-- ---------------------------------------------------------------------------

update public.assessment_share_instruments
set allowed_block_ids = array_append(allowed_block_ids, 'C12'),
    team_visible_block_ids = array_append(team_visible_block_ids, 'C12')
where instrument_id = 'venture-alignment-v2-beta2'
  and not ('C12' = any (allowed_block_ids));

alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[
  'contact_request', 'problem_interest', 'approach_interest', 'discovery_intro_request', 'discovery_intro_accepted',
  'read_my_mind_handoff', 'founder_in_the_wild_handoff', 'collaboration_conversation_marker', 'program_update_due',
  'program_invited', 'program_review_requested', 'program_removed', 'program_reward_unlocked', 'org_task_assigned',
  'org_task_comment', 'org_task_due', 'advisor_org_invited', 'advisor_person_invited', 'founder_invited',
  'program_task_assigned', 'program_task_comment', 'connect_thanks', 'program_extension_requested', 'program_ending',
  'program_step_due', 'program_step_nudge', 'program_views_requested', 'program_setup_hint', 'program_setup_hint_reply',
  'program_team_active', 'program_compare_ready', 'program_setup_confirmed', 'program_step_overdue',
  'venture_questions_extended', 'venture_payout_option_added', 'venture_time_option_added', 'venture_hours_question_added'
]::text[]));

insert into public.in_app_notices (recipient_user_id, kind, subject_id, path)
select distinct a.user_id, 'venture_hours_question_added', a.venture_id,
       '/founder-alignment/vorhaben/beta?venture=' || a.venture_id::text
from public.assessments a
join public.alignment_answers c on c.assessment_id = a.id and c.block_id = 'C09'
join public.founder_team_members m on m.team_id = a.venture_id and m.user_id = a.user_id
join public.founder_teams t on t.id = a.venture_id and t.archived_at is null
where a.instrument_id = 'venture-alignment-v2-beta2'
on conflict on constraint in_app_notices_unique do nothing;

commit;
