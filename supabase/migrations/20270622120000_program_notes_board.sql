begin;

-- ---------------------------------------------------------------------------
-- Notizblock der Begleitung (09.12.2026, Skizze https://claude.ai/artifact/BoDTfeYWpEgksNXhCucu7c)
-- ---------------------------------------------------------------------------
--
-- Statt einem langen Textfeld je Team und Person (advisor_private_notes mit program_id): jede Notiz ein eigener Zettel mit Thema und
-- Sichtbarkeit. Drei Sichtbarkeiten, getrennte Vertraege, nichts wird still geteilt:
--   me    - nur die Person, die ihn geschrieben hat (Standard).
--   org   - die Begleitung dieses Teams: genau wer heute Notizen fuehren darf (`can_keep_program_notes`: Programmleitung und zugeordnete
--           Coaches, solange das Programm laeuft). Das Team sieht sie nicht.
--   team  - alle aktuellen Mitglieder des Teams, solange das Programm laeuft. Nur durch ausdrueckliche Wahl; das Team bekommt eine Nachricht.
--
-- ZUGRIFF: Lesen und Schreiben nur ueber die Funktionen unten. Direkt lesbar sind nur die eigenen Zettel (fuer den Datenexport).
-- ENDE: Endet das Programm, sind alle Zettel weg (wie bisher die Notizen). Wer ein Konto loescht, nimmt seine Zettel mit.
-- UEBERNAHME: Die bisherigen Notizen je Programm werden je ein Zettel „Frühere Notizen“ (nur ich) und dann aus der alten Tabelle entfernt.
-- ---------------------------------------------------------------------------

create table public.program_notes (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.team_programs (id) on delete cascade,
  author_user_id uuid not null references auth.users (id) on delete cascade,
  visibility text not null default 'me' check (visibility in ('me', 'org', 'team')),
  topic text check (topic is null or char_length(topic) <= 80),
  body text not null check (char_length(btrim(body)) between 1 and 20000),
  done_at timestamptz,
  shared_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index program_notes_program_created on public.program_notes (program_id, created_at desc);
create index program_notes_author on public.program_notes (author_user_id);
comment on table public.program_notes is
  'Zettel der Begleitung zu einem Team im Programm, mit Sichtbarkeit me/org/team. Lesen und Schreiben nur ueber list_program_notes, save_program_note, set_program_note_state, delete_program_note, get_team_program_notes.';

alter table public.program_notes enable row level security;
revoke all on public.program_notes from anon, authenticated;
grant select on public.program_notes to authenticated;
create policy program_notes_select_own on public.program_notes for select to authenticated using (author_user_id = auth.uid());

-- Wer einen Zettel sehen darf (Begleitung). Das Team liest nur ueber get_team_program_notes.
create function public.program_note_visible_to_staff(n public.program_notes) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    n.author_user_id = auth.uid()
    or (n.visibility in ('org', 'team') and public.can_keep_program_notes(n.program_id))
  );
$$;
revoke all on function public.program_note_visible_to_staff(public.program_notes) from public, anon, authenticated;

create function public.program_note_json(n public.program_notes) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', n.id, 'program_id', n.program_id, 'team_id', p.team_id,
    'team_name', coalesce(nullif(btrim(t.name), ''), ''),
    'visibility', n.visibility, 'topic', n.topic, 'body', n.body,
    'done', n.done_at is not null, 'created_at', n.created_at, 'updated_at', n.updated_at, 'shared_at', n.shared_at,
    'author', public.program_display_name(n.author_user_id), 'is_mine', n.author_user_id = auth.uid())
  from public.team_programs p join public.founder_teams t on t.id = p.team_id
  where p.id = n.program_id;
$$;
revoke all on function public.program_note_json(public.program_notes) from public, anon, authenticated;

-- Alle Zettel, die die Begleitung sehen darf - fuer ein Programm oder ueber alle.
create function public.list_program_notes(p_program_id uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.program_note_json(n) order by n.created_at desc), '[]'::jsonb)
  from public.program_notes n
  where (p_program_id is null or n.program_id = p_program_id)
    and public.program_note_visible_to_staff(n);
$$;
revoke all on function public.list_program_notes(uuid) from public, anon;
grant execute on function public.list_program_notes(uuid) to authenticated;

-- Benachrichtigung, wenn ein Zettel fuers Team sichtbar wird.
create function public.notify_team_program_note(n public.program_notes) returns void
language sql security definer set search_path = '' as $$
  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, n.author_user_id, 'program_note_shared', n.id, '/teams/' || p.team_id || '#gespraeche'
  from public.team_programs p join public.founder_team_members m on m.team_id = p.team_id
  where p.id = n.program_id
  on conflict do nothing;
$$;
revoke all on function public.notify_team_program_note(public.program_notes) from public, anon, authenticated;

-- Anlegen (p_note_id null) oder aendern (nur eigene Zettel). Wird ein Zettel fuers Team sichtbar, bekommt das Team eine Nachricht.
create function public.save_program_note(p_note_id uuid, p_program_id uuid, p_body text, p_topic text, p_visibility text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_note public.program_notes; v_was text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_visibility not in ('me', 'org', 'team') then raise exception 'invalid_visibility' using errcode = '22023'; end if;
  if p_note_id is null then
    if not public.can_keep_program_notes(p_program_id) then raise exception 'program_notes_forbidden' using errcode = '42501'; end if;
    insert into public.program_notes (program_id, author_user_id, visibility, topic, body, shared_at)
    values (p_program_id, auth.uid(), p_visibility, nullif(btrim(coalesce(p_topic, '')), ''), btrim(p_body), case when p_visibility = 'team' then now() end)
    returning * into v_note;
    if p_visibility = 'team' then perform public.notify_team_program_note(v_note); end if;
    return v_note.id;
  end if;
  select visibility into v_was from public.program_notes where id = p_note_id and author_user_id = auth.uid();
  if v_was is null then raise exception 'program_note_not_found' using errcode = '42501'; end if;
  update public.program_notes
  set body = btrim(p_body), topic = nullif(btrim(coalesce(p_topic, '')), ''), visibility = p_visibility, updated_at = now(),
      shared_at = case when p_visibility = 'team' and v_was <> 'team' then now() when p_visibility <> 'team' then null else shared_at end
  where id = p_note_id and author_user_id = auth.uid() and public.can_keep_program_notes(program_id)
  returning * into v_note;
  if v_note.id is null then raise exception 'program_notes_forbidden' using errcode = '42501'; end if;
  if p_visibility = 'team' and v_was <> 'team' then perform public.notify_team_program_note(v_note); end if;
  return v_note.id;
end $$;
revoke all on function public.save_program_note(uuid, uuid, text, text, text) from public, anon;
grant execute on function public.save_program_note(uuid, uuid, text, text, text) to authenticated;

-- Sichtbarkeit aendern oder als erledigt markieren (nur eigene Zettel, solange das Programm laeuft).
create function public.set_program_note_state(p_note_id uuid, p_visibility text default null, p_done boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_note public.program_notes; v_was text;
begin
  if p_visibility is not null and p_visibility not in ('me', 'org', 'team') then raise exception 'invalid_visibility' using errcode = '22023'; end if;
  select visibility into v_was from public.program_notes where id = p_note_id and author_user_id = auth.uid();
  if v_was is null then raise exception 'program_note_not_found' using errcode = '42501'; end if;
  update public.program_notes
  set visibility = coalesce(p_visibility, visibility),
      done_at = case when p_done is null then done_at when p_done then coalesce(done_at, now()) else null end,
      shared_at = case when p_visibility = 'team' and v_was <> 'team' then now() when p_visibility is not null and p_visibility <> 'team' then null else shared_at end,
      updated_at = now()
  where id = p_note_id and author_user_id = auth.uid() and public.can_keep_program_notes(program_id)
  returning * into v_note;
  if v_note.id is null then raise exception 'program_notes_forbidden' using errcode = '42501'; end if;
  if p_visibility = 'team' and v_was <> 'team' then perform public.notify_team_program_note(v_note); end if;
end $$;
revoke all on function public.set_program_note_state(uuid, text, boolean) from public, anon;
grant execute on function public.set_program_note_state(uuid, text, boolean) to authenticated;

create function public.delete_program_note(p_note_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.program_notes where id = p_note_id and author_user_id = auth.uid();
$$;
revoke all on function public.delete_program_note(uuid) from public, anon;
grant execute on function public.delete_program_note(uuid) to authenticated;

-- Fuer das Team: nur Zettel mit Sichtbarkeit „team“, nur fuer aktuelle Mitglieder, nur solange das Programm laeuft.
create function public.get_team_program_notes(p_team_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', n.id, 'topic', n.topic, 'body', n.body, 'shared_at', n.shared_at,
      'author', public.program_display_name(n.author_user_id), 'org_name', o.name) order by n.shared_at desc, n.created_at desc), '[]'::jsonb)
  from public.program_notes n
  join public.team_programs p on p.id = n.program_id and p.team_id = p_team_id and p.status <> 'ended'
  join public.advisor_orgs o on o.id = p.org_id
  where n.visibility = 'team'
    and auth.uid() is not null
    and exists (select 1 from public.founder_team_members m where m.team_id = p_team_id and m.user_id = auth.uid());
$$;
revoke all on function public.get_team_program_notes(uuid) from public, anon;
grant execute on function public.get_team_program_notes(uuid) to authenticated;

-- Benachrichtigungsart
alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[
  'contact_request', 'problem_interest', 'approach_interest', 'discovery_intro_request', 'discovery_intro_accepted',
  'read_my_mind_handoff', 'founder_in_the_wild_handoff', 'collaboration_conversation_marker', 'program_update_due',
  'program_invited', 'program_review_requested', 'program_removed', 'program_reward_unlocked', 'org_task_assigned',
  'org_task_comment', 'org_task_due', 'advisor_org_invited', 'advisor_person_invited', 'founder_invited',
  'program_task_assigned', 'program_task_comment', 'connect_thanks', 'program_extension_requested', 'program_ending',
  'program_step_due', 'program_step_nudge', 'program_views_requested', 'program_setup_hint', 'program_setup_hint_reply',
  'program_team_active', 'program_compare_ready', 'program_setup_confirmed', 'program_step_overdue',
  'venture_questions_extended', 'venture_payout_option_added', 'venture_time_option_added', 'venture_hours_question_added',
  'program_note_shared'
]::text[]));

-- Mit dem Ende des Programms sind die Zettel weg (neueste Fassung aus 20270307120000_program_event_rsvps.sql, eine Zeile ergaenzt).
create or replace function public.delete_attendance_when_program_ends()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'ended' and old.status <> 'ended' then
    delete from public.team_program_attendance where program_id = new.id;
    delete from public.team_program_event_rsvps where program_id = new.id;
    delete from public.advisor_private_notes where program_id = new.id;
    delete from public.advisor_follow_ups where program_id = new.id;
    delete from public.program_notes where program_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.delete_attendance_when_program_ends() from public, anon, authenticated;

-- Uebernahme der bisherigen Notizen je Programm: je Person und Team ein Zettel „Frühere Notizen“ (nur ich), dann aus der alten Tabelle.
insert into public.program_notes (program_id, author_user_id, visibility, topic, body, created_at, updated_at)
select n.program_id, n.advisor_user_id, 'me', 'Frühere Notizen', n.body, n.created_at, n.updated_at
from public.advisor_private_notes n
join public.team_programs p on p.id = n.program_id
where n.program_id is not null and btrim(coalesce(n.body, '')) <> '';
delete from public.advisor_private_notes where program_id is not null;

commit;
