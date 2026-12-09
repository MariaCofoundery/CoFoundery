begin;

-- ---------------------------------------------------------------------------
-- Hinweis im Postfach: „Bei einer Frage zum Vorhaben gibt es eine neue Antwortmöglichkeit“ (09.12.2026, C06)
-- ---------------------------------------------------------------------------
--
-- Bei „Wäre es für dich in Ordnung, wenn du mehr Zeit einbringst als die anderen?“ (C06) ist die Antwort C06_o4 „Gleiche Zeit bei gleichen
-- Anteilen“ ergänzt (Registry, keine Datenbankänderung: die Datenbank prüft Fragen, nicht einzelne Antworten). Wer C06 schon beantwortet hat,
-- bekommt einen Hinweis; eine abgegebene Antwort bleibt gültig, wer sie anpassen will, geht die Fragen noch einmal durch (vorbelegt) und gibt neu ab.
--
-- Gleiches Muster wie 20270619120000 (C05): einmalig je Person und Vorhaben (in_app_notices_unique), nur aktuelle Mitglieder eines nicht
-- archivierten Teams, kein Text in der Zeile. Erledigt mit der nächsten Abgabe der Beta 2 (Anwendung) oder per „Erledigt“.
-- ---------------------------------------------------------------------------

alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[
  'contact_request', 'problem_interest', 'approach_interest', 'discovery_intro_request', 'discovery_intro_accepted',
  'read_my_mind_handoff', 'founder_in_the_wild_handoff', 'collaboration_conversation_marker', 'program_update_due',
  'program_invited', 'program_review_requested', 'program_removed', 'program_reward_unlocked', 'org_task_assigned',
  'org_task_comment', 'org_task_due', 'advisor_org_invited', 'advisor_person_invited', 'founder_invited',
  'program_task_assigned', 'program_task_comment', 'connect_thanks', 'program_extension_requested', 'program_ending',
  'program_step_due', 'program_step_nudge', 'program_views_requested', 'program_setup_hint', 'program_setup_hint_reply',
  'program_team_active', 'program_compare_ready', 'program_setup_confirmed', 'program_step_overdue',
  'venture_questions_extended', 'venture_payout_option_added', 'venture_time_option_added'
]::text[]));

insert into public.in_app_notices (recipient_user_id, kind, subject_id, path)
select distinct a.user_id, 'venture_time_option_added', a.venture_id,
       '/founder-alignment/vorhaben/beta?venture=' || a.venture_id::text
from public.assessments a
join public.alignment_answers c on c.assessment_id = a.id and c.block_id = 'C06'
join public.founder_team_members m on m.team_id = a.venture_id and m.user_id = a.user_id
join public.founder_teams t on t.id = a.venture_id and t.archived_at is null
where a.instrument_id = 'venture-alignment-v2-beta2'
on conflict on constraint in_app_notices_unique do nothing;

commit;
