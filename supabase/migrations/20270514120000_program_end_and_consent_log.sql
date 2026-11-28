-- Freigaben, Schritt 3a: Programmende als Pflichtangabe und Zustimmungsprotokoll fuer Programme.
--
-- WAS DAS TUT
--   1. Ein Programm hat ein Ende (`team_programs.access_ends_at`). Das Programm (die Organisation) gibt es beim Erzeugen des
--      Codes an; ohne Angabe gelten 12 Monate, hoechstens 36. Nach dem Ende gilt das Programm nicht mehr als aktiv
--      (`team_program_is_active`) - dort laufen fast alle Programm-Lesefunktionen zusammen, deshalb endet der Zugriff
--      ueberall mit einer einzigen Aenderung.
--   2. Das Ende steht am Code (`team_program_codes.program_ends_at`) und an der Einladung (`team_program_invites`), wird beim
--      Start eines Programms ins Programm kopiert und ist danach unabhaengig vom Code.
--   3. Zustimmung zum Programm und Beenden werden im Zustimmungsprotokoll (`consent_events`, kind 'program_code') festgehalten,
--      mit Programm, Organisation, Ende und Setup-Einschluss.
--
-- BEWUSST NICHT IN DIESEM SCHRITT: Verlaengern (braucht eine erneute Zustimmung aller aktuellen Mitglieder, eigene Migration),
-- der Teambericht als Teil der Teilnahme (3b), Erinnerung vor Ablauf.
--
-- HINWEIS ZU BESTEHENDEN PROGRAMMEN: Sie bekommen `access_ends_at` = jetzt + 12 Monate. Das ist eine Ablaufregel, die es
-- vorher nicht gab; sie wird im Zustimmungsbildschirm sichtbar gemacht.

begin;

-- ---------------------------------------------------------------------------
-- Spalten
-- ---------------------------------------------------------------------------
alter table public.team_programs
  add column access_ends_at timestamptz not null default (pg_catalog.now() + interval '12 months');
alter table public.team_program_codes
  add column program_ends_at timestamptz not null default (pg_catalog.now() + interval '12 months');
alter table public.team_program_invites
  add column program_ends_at timestamptz not null default (pg_catalog.now() + interval '12 months');

comment on column public.team_programs.access_ends_at is
  'Freigaben 11/2026: bis wann das Programm Zugriff hat. Danach ist team_program_is_active false. Beim Start aus Code oder Einladung kopiert.';

-- ---------------------------------------------------------------------------
-- Nach dem Ende ist das Programm nicht mehr aktiv (alles andere wie in 20270203120000)
-- ---------------------------------------------------------------------------
create or replace function public.team_program_is_active(p_program_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_programs program
    join public.founder_teams team on team.id = program.team_id and team.archived_at is null
    where program.id = p_program_id
      and program.status = 'active'
      and program.access_ends_at > pg_catalog.now()
      and (
        (select count(*) from public.founder_team_members m where m.team_id = program.team_id) >= 2
        or (program.solo_confirmed_at is not null
            and (select count(*) from public.founder_team_members m where m.team_id = program.team_id) = 1)
      )
      and not exists (
        select 1 from public.founder_team_members m
        where m.team_id = program.team_id
          and not exists (
            select 1 from public.team_program_consents c
            where c.program_id = program.id and c.founder_user_id = m.user_id
          )
      )
  );
$$;
revoke all on function public.team_program_is_active(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Code anlegen: Programmende als Parameter (Standard 12 Monate, hoechstens 36)
-- ---------------------------------------------------------------------------
drop function if exists public.create_team_program_code(uuid, text, text, integer, integer);

create function public.create_team_program_code(
  p_org_id uuid,
  p_code text,
  p_label text default null,
  p_max_uses integer default 10,
  p_valid_days integer default 90,
  p_program_ends_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_end timestamptz := coalesce(p_program_ends_at, pg_catalog.now() + interval '12 months');
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.org_has_right(p_org_id, 'teams') then
    raise exception 'advisor_org_owner_required' using errcode = '42501';
  end if;
  -- Das Ende muss in der Zukunft liegen und darf nicht ueber drei Jahre hinausgehen.
  if v_end <= pg_catalog.now() + interval '1 day' or v_end > pg_catalog.now() + interval '36 months' then
    raise exception 'invalid_program_end' using errcode = '22023';
  end if;
  if (select count(*) from public.team_program_codes c
      where c.org_id = p_org_id and c.status = 'active' and c.expires_at > pg_catalog.now()) >= 5 then
    raise exception 'team_program_code_limit' using errcode = '53400';
  end if;
  insert into public.team_program_codes (org_id, created_by_user_id, label, code, max_uses, expires_at, program_ends_at)
  values (
    p_org_id, auth.uid(), nullif(btrim(coalesce(p_label, '')), ''), p_code,
    least(greatest(coalesce(p_max_uses, 10), 1), 100),
    pg_catalog.now() + make_interval(days => least(greatest(coalesce(p_valid_days, 90), 1), 365)),
    v_end
  )
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.create_team_program_code(uuid, text, text, integer, integer, timestamptz) from public, anon;
grant execute on function public.create_team_program_code(uuid, text, text, integer, integer, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- Programm starten: Ende aus Code bzw. Einladung ins Programm kopieren (sonst unveraendert zu 20270128/20270117)
-- ---------------------------------------------------------------------------
create or replace function public.start_team_program_by_code(p_code text, p_team_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_code public.team_program_codes%rowtype;
  v_program uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.team_program_code_may_try() then
    return null;
  end if;
  if not exists (
    select 1 from public.founder_team_members m
    join public.founder_teams t on t.id = m.team_id and t.archived_at is null
    where m.team_id = p_team_id and m.user_id = v_user
  ) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;

  select * into v_code from public.team_program_codes c
  where c.code = upper(btrim(coalesce(p_code, '')))
    and c.status = 'active' and c.expires_at > pg_catalog.now() and c.uses < c.max_uses
    and c.program_ends_at > pg_catalog.now()
    and exists (select 1 from public.advisor_orgs o where o.id = c.org_id and o.status = 'active')
  for update;
  if not found then
    insert into public.team_program_code_attempts (user_id) values (v_user);
    return null;
  end if;
  if exists (select 1 from public.team_programs p where p.org_id = v_code.org_id and p.team_id = p_team_id and p.status <> 'ended') then
    raise exception 'team_program_already_in' using errcode = '23505';
  end if;

  insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at)
  values (v_code.org_id, p_team_id, v_user, v_code.program_ends_at)
  returning id into v_program;
  insert into public.team_program_consents (program_id, founder_user_id) values (v_program, v_user);
  update public.team_program_codes set uses = uses + 1 where id = v_code.id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, v_user, 'program_invited', v_program, '/programm'
  from public.founder_team_members m
  where m.team_id = p_team_id and m.user_id <> v_user
  on conflict do nothing;

  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$$;
revoke all on function public.start_team_program_by_code(text, uuid) from public, anon;
grant execute on function public.start_team_program_by_code(text, uuid) to authenticated;

create or replace function public.start_team_program(p_token_hash text, p_team_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_invite public.team_program_invites%rowtype;
  v_program uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.founder_team_members m
    join public.founder_teams t on t.id = m.team_id and t.archived_at is null
    where m.team_id = p_team_id and m.user_id = v_user
  ) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;

  select * into v_invite from public.team_program_invites
  where token_hash = p_token_hash and status = 'open' and expires_at > pg_catalog.now()
  for update;
  if not found
     or not exists (select 1 from public.advisor_orgs o where o.id = v_invite.org_id and o.status = 'active') then
    raise exception 'team_program_invite_invalid' using errcode = '22023';
  end if;

  insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at)
  values (v_invite.org_id, p_team_id, v_user, v_invite.program_ends_at)
  returning id into v_program;

  insert into public.team_program_consents (program_id, founder_user_id) values (v_program, v_user);
  update public.team_program_invites
  set status = 'used', used_at = pg_catalog.now(), used_by_user_id = v_user
  where id = v_invite.id;

  -- Die anderen im Team: ein Hinweis, dass sie dran sind.
  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, v_user, 'program_invited', v_program, '/programm'
  from public.founder_team_members m
  where m.team_id = p_team_id and m.user_id <> v_user
  on conflict do nothing;

  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$$;
revoke all on function public.start_team_program(text, uuid) from public, anon;
grant execute on function public.start_team_program(text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Zustimmungsprotokoll fuer Programme
-- ---------------------------------------------------------------------------
create or replace function public.log_team_program_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_program public.team_programs%rowtype;
begin
  select * into v_program from public.team_programs where id = new.program_id;
  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  values (
    new.founder_user_id, 'program_code', new.program_id, 'granted',
    pg_catalog.jsonb_build_object(
      'org_id', v_program.org_id,
      'team_id', v_program.team_id,
      'access_ends_at', v_program.access_ends_at,
      'includes_setup', v_program.includes_setup
    ),
    coalesce(auth.uid(), new.founder_user_id),
    nullif(pg_catalog.current_setting('app.consent_text_version', true), '')
  );
  return new;
end;
$$;
revoke all on function public.log_team_program_consent() from public, anon, authenticated;
create trigger trg_log_team_program_consent
after insert on public.team_program_consents
for each row execute function public.log_team_program_consent();

create or replace function public.log_team_program_end()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'ended' and old.status is distinct from 'ended' then
    insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id)
    select c.founder_user_id, 'program_code', new.id, 'revoked',
      pg_catalog.jsonb_build_object('org_id', new.org_id, 'team_id', new.team_id, 'ended_by_user_id', new.ended_by_user_id),
      new.ended_by_user_id
    from public.team_program_consents c
    where c.program_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.log_team_program_end() from public, anon, authenticated;
create trigger trg_log_team_program_end
after update of status on public.team_programs
for each row execute function public.log_team_program_end();

commit;
