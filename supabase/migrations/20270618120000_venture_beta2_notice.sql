begin;

-- ---------------------------------------------------------------------------
-- Hinweis im Postfach: „Die Fragen zu eurem Vorhaben sind erweitert worden“ (07.12.2026)
-- ---------------------------------------------------------------------------
--
-- Marias Wunsch: Wer die Vorhaben-Fragen schon abgegeben hat (Beta 1), bekommt einen kleinen Hinweis im Nachrichtenfeld und
-- beantwortet nur die neuen Fragen (die bisherigen übernimmt er auf Klick, nie still). Bis alle im Team die neue Fassung
-- geteilt haben, pausiert der Vorhaben-Vergleich - der Hinweis sagt, warum.
--
-- EINMALIG UND OHNE DOPPEL: je Person und Vorhaben ein Hinweis (Schlüssel Empfänger, Art, Vorgang = Team). Nur für aktuelle
-- Mitglieder des Teams, nur wenn es für dieses Team noch keine Abgabe der Beta 2 gibt. Kein Text in der Zeile; der Satz
-- entsteht beim Anzeigen aus der Art. Erledigt wird er beim Abgeben der Beta 2 (Anwendung) oder per „Erledigt“.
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
  'venture_questions_extended'
]::text[]));

insert into public.in_app_notices (recipient_user_id, kind, subject_id, path)
select distinct a.user_id, 'venture_questions_extended', a.venture_id,
       '/founder-alignment/vorhaben/beta?venture=' || a.venture_id::text
from public.assessments a
join public.founder_team_members m on m.team_id = a.venture_id and m.user_id = a.user_id
join public.founder_teams t on t.id = a.venture_id and t.archived_at is null
where a.instrument_id = 'venture-alignment-v2-beta1'
  and a.submitted_at is not null
  and not exists (
    select 1 from public.assessments b
    where b.user_id = a.user_id and b.venture_id = a.venture_id
      and b.instrument_id = 'venture-alignment-v2-beta2' and b.submitted_at is not null
  )
on conflict on constraint in_app_notices_unique do nothing;

commit;
