-- Freigaben, Schritt 7: Ein Programm verlaengern - nur mit der Zustimmung ALLER aktuellen Mitglieder - und eine Erinnerung vor dem Ende.
--
-- Das Programmende (`team_programs.access_ends_at`) ist Pflicht und gilt fuer alle Programm-Lesefunktionen zugleich
-- (`team_program_is_active`). Es soll nicht ohne die Betroffenen weiter hinausgeschoben werden. Deshalb:
--   * Nur die Organisation (Kontaktperson oder Leitung, `can_manage_team_program`) kann eine Verlaengerung VORSCHLAGEN, mit einem neuen Ende,
--     das nach dem heutigen liegt und hoechstens 36 Monate in der Zukunft.
--   * Jede aktuelle Teamperson entscheidet einzeln. Ein Nein beendet den Vorschlag, das Ende bleibt, wie es ist. Erst wenn jede aktuelle
--     Person zugestimmt hat, gilt das neue Ende. Wer erst nach dem Vorschlag ins Team kommt, muss ebenfalls zustimmen.
--   * Kein Vorschlag gilt je von selbst; ein neuer Vorschlag beendet den offenen als 'withdrawn'.
--   * Jede Entscheidung steht im Zustimmungsprotokoll (`consent_events`, kind 'program_code').
-- Die Erinnerung (`prepare_program_end_reminders`) legt sieben Tage vor dem Ende einen Hinweis in der App an, einmal je Programmende,
-- fuer die Teamleute und die Kontaktpersonen der Organisation. Sie enthaelt keinen Text (wie alle Hinweise), nur Art, Vorgang, Pfad.

begin;

alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind in (
  'contact_request', 'problem_interest', 'approach_interest', 'discovery_intro_request',
  'discovery_intro_accepted', 'read_my_mind_handoff', 'founder_in_the_wild_handoff',
  'collaboration_conversation_marker', 'program_update_due', 'program_invited',
  'program_review_requested', 'program_removed', 'program_reward_unlocked',
  'org_task_assigned', 'org_task_comment', 'org_task_due',
  'advisor_org_invited', 'advisor_person_invited', 'founder_invited',
  'program_task_assigned', 'program_task_comment', 'connect_thanks',
  'program_extension_requested', 'program_ending'
));

create table public.team_program_extensions (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.team_programs (id) on delete cascade,
  proposed_by_user_id uuid references auth.users (id) on delete set null,
  previous_end timestamptz not null,
  proposed_end timestamptz not null,
  note text check (note is null or char_length(note) <= 400),
  status text not null default 'open' check (status in ('open', 'approved', 'declined', 'withdrawn')),
  created_at timestamptz not null default pg_catalog.now(),
  closed_at timestamptz,
  constraint team_program_extensions_closed check ((status = 'open') = (closed_at is null)),
  constraint team_program_extensions_later check (proposed_end > previous_end)
);
create unique index team_program_extensions_one_open on public.team_program_extensions (program_id) where status = 'open';

create table public.team_program_extension_consents (
  extension_id uuid not null references public.team_program_extensions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  decision text not null check (decision in ('approved', 'declined')),
  decided_at timestamptz not null default pg_catalog.now(),
  primary key (extension_id, user_id)
);

alter table public.team_program_extensions enable row level security;
alter table public.team_program_extension_consents enable row level security;
revoke all on public.team_program_extensions, public.team_program_extension_consents from anon, authenticated;
-- Gelesen wird nur ueber die Funktionen unten.

-- ---------------------------------------------------------------------------
-- Vorschlagen (Organisation)
-- ---------------------------------------------------------------------------
create or replace function public.propose_program_extension(p_program_id uuid, p_new_end timestamptz, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_current timestamptz;
  v_team uuid;
  v_id uuid;
begin
  if v_user is null or not public.can_manage_team_program(p_program_id) then
    raise exception 'team_program_not_yours' using errcode = '42501';
  end if;
  select access_ends_at, team_id into v_current, v_team from public.team_programs where id = p_program_id;
  if p_new_end is null or p_new_end <= v_current + interval '1 day' or p_new_end > pg_catalog.now() + interval '36 months' then
    raise exception 'extension_end_invalid' using errcode = '22023';
  end if;

  update public.team_program_extensions set status = 'withdrawn', closed_at = pg_catalog.now()
  where program_id = p_program_id and status = 'open';

  insert into public.team_program_extensions (program_id, proposed_by_user_id, previous_end, proposed_end, note)
  values (p_program_id, v_user, v_current, p_new_end, left(nullif(pg_catalog.btrim(coalesce(p_note, '')), ''), 400))
  returning id into v_id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, v_user, 'program_extension_requested', v_id, '/programm'
  from public.founder_team_members m where m.team_id = v_team
  on conflict do nothing;

  return v_id;
end;
$$;
revoke all on function public.propose_program_extension(uuid, timestamptz, text) from public, anon;
grant execute on function public.propose_program_extension(uuid, timestamptz, text) to authenticated;

create or replace function public.withdraw_program_extension(p_extension_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_program uuid;
begin
  select program_id into v_program from public.team_program_extensions where id = p_extension_id and status = 'open';
  if v_program is null or not public.can_manage_team_program(v_program) then
    raise exception 'team_program_not_yours' using errcode = '42501';
  end if;
  update public.team_program_extensions set status = 'withdrawn', closed_at = pg_catalog.now() where id = p_extension_id and status = 'open';
end;
$$;
revoke all on function public.withdraw_program_extension(uuid) from public, anon;
grant execute on function public.withdraw_program_extension(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Entscheiden (jede aktuelle Teamperson)
-- ---------------------------------------------------------------------------
create or replace function public.decide_program_extension(p_extension_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_ext public.team_program_extensions%rowtype;
  v_team uuid;
  v_detail jsonb;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  select * into v_ext from public.team_program_extensions where id = p_extension_id for update;
  if not found or v_ext.status <> 'open' then
    raise exception 'extension_not_open' using errcode = '22023';
  end if;
  select team_id into v_team from public.team_programs where id = v_ext.program_id;
  if v_team is null or not public.is_current_user_founder_team_member(v_team) or not public.team_program_is_active(v_ext.program_id) then
    raise exception 'extension_not_yours' using errcode = '42501';
  end if;

  insert into public.team_program_extension_consents (extension_id, user_id, decision)
  values (p_extension_id, v_user, case when p_approve then 'approved' else 'declined' end)
  on conflict (extension_id, user_id) do update set decision = excluded.decision, decided_at = pg_catalog.now();

  v_detail := pg_catalog.jsonb_build_object('program_id', v_ext.program_id, 'extension_id', p_extension_id,
                                            'previous_end', v_ext.previous_end, 'proposed_end', v_ext.proposed_end);
  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id)
  values (v_user, 'program_code', v_ext.program_id, case when p_approve then 'granted' else 'declined' end, v_detail, v_user);

  if not p_approve then
    -- EIN NEIN BEENDET DEN VORSCHLAG. Das Ende bleibt, wie es war.
    update public.team_program_extensions set status = 'declined', closed_at = pg_catalog.now() where id = p_extension_id;
    return;
  end if;

  -- Gilt erst, wenn JEDE aktuelle Teamperson zugestimmt hat.
  if not exists (
    select 1 from public.founder_team_members m
    where m.team_id = v_team
      and not exists (
        select 1 from public.team_program_extension_consents c
        where c.extension_id = p_extension_id and c.user_id = m.user_id and c.decision = 'approved'
      )
  ) then
    update public.team_programs set access_ends_at = v_ext.proposed_end where id = v_ext.program_id;
    update public.team_program_extensions set status = 'approved', closed_at = pg_catalog.now() where id = p_extension_id;
  end if;
end;
$$;
revoke all on function public.decide_program_extension(uuid, boolean) from public, anon;
grant execute on function public.decide_program_extension(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Lesen
-- ---------------------------------------------------------------------------
-- Fuer die Teamleute: offene Vorschlaege fuer ihr Programm, mit der eigenen Entscheidung und wie viele noch fehlen (nie, wer).
create or replace function public.get_my_program_extensions()
returns table (extension_id uuid, program_id uuid, org_name text, previous_end timestamptz, proposed_end timestamptz, note text,
               my_decision text, pending_count integer, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.program_id, org.name, e.previous_end, e.proposed_end, e.note,
         coalesce((select c.decision from public.team_program_extension_consents c where c.extension_id = e.id and c.user_id = auth.uid()), 'pending'),
         (select count(*)::int from public.founder_team_members m
           where m.team_id = p.team_id
             and not exists (select 1 from public.team_program_extension_consents c
                             where c.extension_id = e.id and c.user_id = m.user_id and c.decision = 'approved')),
         e.created_at
  from public.team_program_extensions e
  join public.team_programs p on p.id = e.program_id
  left join public.advisor_orgs org on org.id = p.org_id
  where e.status = 'open'
    and auth.uid() is not null
    and public.is_current_user_founder_team_member(p.team_id)
    and public.team_program_is_active(p.id)
  order by e.created_at;
$$;
revoke all on function public.get_my_program_extensions() from public, anon;
grant execute on function public.get_my_program_extensions() to authenticated;

-- Fuer die Organisation: der letzte Vorschlag zu einem Programm und sein Stand. Keine Namen, nur wie viele noch fehlen.
create or replace function public.get_org_program_extension(p_program_id uuid)
returns table (extension_id uuid, status text, proposed_end timestamptz, previous_end timestamptz, pending_count integer, created_at timestamptz, closed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.status, e.proposed_end, e.previous_end,
         case when e.status = 'open'
              then (select count(*)::int from public.founder_team_members m
                    where m.team_id = p.team_id
                      and not exists (select 1 from public.team_program_extension_consents c
                                      where c.extension_id = e.id and c.user_id = m.user_id and c.decision = 'approved'))
              else 0 end,
         e.created_at, e.closed_at
  from public.team_program_extensions e
  join public.team_programs p on p.id = e.program_id
  where e.program_id = p_program_id and public.can_manage_team_program(p_program_id)
  order by e.created_at desc
  limit 1;
$$;
revoke all on function public.get_org_program_extension(uuid) from public, anon;
grant execute on function public.get_org_program_extension(uuid) to authenticated;

-- Das heutige Ende eines Programms, fuer die Organisation (Kontaktperson oder Leitung).
create or replace function public.get_org_program_end(p_program_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select p.access_ends_at from public.team_programs p where p.id = p_program_id and public.can_manage_team_program(p_program_id);
$$;
revoke all on function public.get_org_program_end(uuid) from public, anon;
grant execute on function public.get_org_program_end(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Erinnerung sieben Tage vor dem Ende (taeglicher Lauf, nur mit dem Service-Schluessel)
-- ---------------------------------------------------------------------------
create or replace function public.prepare_program_end_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer := 0; v_added integer;
begin
  -- Der Vorgang ist je Programm UND Ende eindeutig: nach einer Verlaengerung gibt es zum neuen Ende wieder genau einen Hinweis.
  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, null, 'program_ending', pg_catalog.md5(p.id::text || p.access_ends_at::text)::uuid, '/programm'
  from public.team_programs p
  join public.founder_team_members m on m.team_id = p.team_id
  where public.team_program_is_active(p.id)
    and p.access_ends_at between pg_catalog.now() and pg_catalog.now() + interval '7 days'
  on conflict do nothing;
  get diagnostics v_added = row_count;
  v_count := v_count + v_added;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select c.advisor_user_id, null, 'program_ending', pg_catalog.md5(p.id::text || p.access_ends_at::text || 'org')::uuid, '/advisor/dashboard'
  from public.team_programs p
  join public.team_program_contacts c on c.program_id = p.id
  where public.team_program_is_active(p.id)
    and p.access_ends_at between pg_catalog.now() and pg_catalog.now() + interval '7 days'
  on conflict do nothing;
  get diagnostics v_added = row_count;
  v_count := v_count + v_added;
  return v_count;
end;
$$;
revoke all on function public.prepare_program_end_reminders() from public, anon, authenticated;
grant execute on function public.prepare_program_end_reminders() to service_role;

commit;
