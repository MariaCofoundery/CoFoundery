begin;

-- ---------------------------------------------------------------------------
-- Hinweis im Postfach: „Bei einer Frage zum Vorhaben gibt es neue Antwortmöglichkeiten“ (09.12.2026)
-- ---------------------------------------------------------------------------
--
-- Rückmeldung aus dem Probelauf: Bei „Was müsste passieren, damit du das Vorhaben hauptberuflich machst?“ (C10) konnte man „Eine bestimmte
-- Auszahlung ist gesichert“ wählen, bei der Gegenfrage „Ab wann sollten die anderen hauptberuflich dabei sein?“ (C05) fehlte das Gegenstück.
-- Die Antworten C05_o7 („Sobald eine bestimmte Auszahlung gesichert ist“) und C05_o8 („Sobald eine andere Bedingung erfüllt ist“) sind
-- ergänzt (Registry, keine Datenbankänderung: die Datenbank prüft Fragen, nicht einzelne Antworten).
--
-- Wer C05 schon beantwortet hat, bekommt einen Hinweis. Er ändert nichts an der Abgabe: Eine abgegebene Antwort bleibt gültig, und wer
-- sie anpassen will, geht die Fragen noch einmal durch (die bisherigen Antworten sind vorbelegt) und gibt neu ab.
--
-- EINMALIG UND OHNE DOPPEL: je Person und Vorhaben ein Hinweis (Schlüssel Empfänger, Art, Vorgang = Team). Nur für aktuelle Mitglieder
-- eines nicht archivierten Teams. Kein Text in der Zeile; der Satz entsteht beim Anzeigen aus der Art. Erledigt wird er mit der nächsten
-- Abgabe der Beta 2 (Anwendung) oder per „Erledigt“.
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
  'venture_questions_extended', 'venture_payout_option_added'
]::text[]));

insert into public.in_app_notices (recipient_user_id, kind, subject_id, path)
select distinct a.user_id, 'venture_payout_option_added', a.venture_id,
       '/founder-alignment/vorhaben/beta?venture=' || a.venture_id::text
from public.assessments a
join public.alignment_answers c on c.assessment_id = a.id and c.block_id = 'C05'
join public.founder_team_members m on m.team_id = a.venture_id and m.user_id = a.user_id
join public.founder_teams t on t.id = a.venture_id and t.archived_at is null
where a.instrument_id = 'venture-alignment-v2-beta2'
on conflict on constraint in_app_notices_unique do nothing;

commit;
