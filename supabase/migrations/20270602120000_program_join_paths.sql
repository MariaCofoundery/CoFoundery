-- ---------------------------------------------------------------------------
-- Accelerator-Programm: Beitritt per Programmcode und per Einladungslink reparieren (02.12.2026)
-- ---------------------------------------------------------------------------
--
-- Befund (Maria hat beides mit einem neuen Konto getestet, beides scheiterte):
--   1. Ein neues Konto hat noch keine Founder-Rolle. create_team_for_program_code lief ueber create_solo_venture und brach mit
--      'not_a_founder' ab - ein Team liess sich ueber den Code nie anlegen.
--   2. Der Einladungslink bot nur Teams an, in denen man schon ist. Wer (noch) kein Team hatte, sah "Einladung ungueltig".
--
-- Entscheidungen (Maria, 02.12.2026):
--   - Wer ueber Code oder Einladungslink ein Team anlegt oder einem beitritt, bekommt die Founder-Rolle dazu (andere Rollen
--     bleiben). Das ist dieselbe Wirkung wie die Wahl "Founder" in der Einfuehrung (inkl. Netzwerk-Mitgliedschaft per Trigger).
--   - Programmcode = jedes Team legt sich selbst an und gibt sich einen Namen. Code-Team ist immer ein NEUES Team (nicht mehr das
--     Solo-Vorhaben von create_solo_venture, das sonst umbenannt und ins Programm gezogen wuerde).
--   - Einladungslink = genau EIN Team. Die Bezeichnung ist der Teamname. Die erste Person legt das Team an, alle weiteren mit
--     demselben Link treten genau diesem Team bei (hoechstens vier, die bestehende Teamgrenze). Sie sehen nur dieses Team.
--     Wer schon ein Team hat, kann stattdessen sein bestehendes Team anmelden (start_team_program, unveraendert; der Link ist
--     danach verbraucht).
--
-- Unveraendert: Jede Person stimmt selbst der Liste zu, die das Programm sieht (team_program_consents); das Programm wird erst
-- aktiv, wenn team_program_try_activate es erlaubt. Teambeitritt gewaehrt keine weiteren Freigaben. Advisor sehen keine Teams,
-- die sie nicht ueber das Programm sehen duerfen.
-- ---------------------------------------------------------------------------
begin;

-- Founder-Rolle ergaenzen (intern). Legt ein Profil an, wenn es noch keins gibt.
create function public.program_ensure_founder_role(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, roles) values (p_user, array['founder']::text[])
  on conflict (user_id) do update
    set roles = case when 'founder' = any(public.profiles.roles) then public.profiles.roles
                     else pg_catalog.array_append(public.profiles.roles, 'founder') end
    where not ('founder' = any(public.profiles.roles));
end $$;
revoke all on function public.program_ensure_founder_role(uuid) from public, anon, authenticated;

-- Neues Team fuer die aufrufende Person (intern). Name wie bei rename_founder_team: hoechstens 60 Zeichen.
create function public.program_create_team(p_user uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_team uuid; v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if v_name is not null and char_length(v_name) > 60 then
    raise exception 'team_name_too_long' using errcode = '22001';
  end if;
  insert into public.founder_teams (team_context, name) values ('pre_founder', v_name) returning id into v_team;
  insert into public.founder_team_members (team_id, user_id) values (v_team, p_user);
  return v_team;
end $$;
revoke all on function public.program_create_team(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Programmcode: immer ein neues Team, Founder-Rolle dazu
-- ---------------------------------------------------------------------------
create or replace function public.create_team_for_program_code(p_code text, p_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team uuid;
  v_program uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  -- Zuerst pruefen, ob der Code stimmt - sonst entstuende fuer einen falschen Code ein Team (oder eine Rolle).
  if not public.team_program_code_may_try() or not exists (
    select 1 from public.team_program_codes c
    join public.advisor_orgs o on o.id = c.org_id and o.status = 'active'
    where c.code = upper(btrim(coalesce(p_code, '')))
      and c.status = 'active' and c.expires_at > pg_catalog.now() and c.uses < c.max_uses
      and c.program_ends_at > pg_catalog.now()
  ) then
    insert into public.team_program_code_attempts (user_id) values (auth.uid());
    return null;
  end if;

  perform public.program_ensure_founder_role(auth.uid());
  v_team := public.program_create_team(auth.uid(), p_name);
  v_program := public.start_team_program_by_code(p_code, v_team);
  -- Kein Programm, kein Team: bricht ab, damit weder Team noch Rolle ohne Programm zurueckbleiben.
  if v_program is null then
    raise exception 'team_program_code_invalid' using errcode = '22023';
  end if;
  return v_program;
end;
$$;
revoke all on function public.create_team_for_program_code(text, text) from public, anon;
grant execute on function public.create_team_for_program_code(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Einladungslink fuer genau ein Team
-- ---------------------------------------------------------------------------
alter table public.team_program_invites
  add column team_id uuid references public.founder_teams(id) on delete set null;
comment on column public.team_program_invites.team_id is
  'Das Team, das ueber diesen Link entstanden ist (erste Person). Weitere Personen mit demselben Link treten diesem Team bei.';
-- Ein Teamlink bleibt nach der ersten Person offen (fuer die Mitgruender:innen); "used" heisst weiterhin: verbraucht.
alter table public.team_program_invites drop constraint team_program_invites_used;
alter table public.team_program_invites add constraint team_program_invites_used check (status <> 'used' or used_at is not null);

-- Was die Einladungsseite zeigt. Nur fuer angemeldete Personen mit dem Link; nennt keine Namen von Personen.
create function public.get_team_program_invite(p_token_hash text)
returns table (
  org_name text, team_name text, team_formed boolean, member_count integer, is_member boolean, team_full boolean,
  views text[], program_ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name,
         coalesce(t.name, nullif(btrim(i.label), '')),
         t.id is not null,
         coalesce((select count(*)::integer from public.founder_team_members m where m.team_id = t.id), 0),
         exists (select 1 from public.founder_team_members m where m.team_id = t.id and m.user_id = auth.uid()),
         coalesce((select count(*) from public.founder_team_members m where m.team_id = t.id), 0) >= 4,
         i.views, i.program_ends_at
  from public.team_program_invites i
  join public.advisor_orgs o on o.id = i.org_id and o.status = 'active'
  left join public.founder_teams t on t.id = i.team_id and t.archived_at is null
  where i.token_hash = p_token_hash and i.status = 'open' and i.expires_at > pg_catalog.now()
    and auth.uid() is not null;
$$;
revoke all on function public.get_team_program_invite(text) from public, anon;
grant execute on function public.get_team_program_invite(text) to authenticated;

-- Beitreten: erste Person legt das Team an und startet das Programm, alle weiteren treten bei und stimmen zu.
create function public.join_team_program_invite(p_token_hash text, p_team_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_invite public.team_program_invites%rowtype;
  v_team uuid;
  v_program uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  select * into v_invite from public.team_program_invites
  where token_hash = p_token_hash and status = 'open' and expires_at > pg_catalog.now()
  for update;
  if not found
     or not exists (select 1 from public.advisor_orgs o where o.id = v_invite.org_id and o.status = 'active') then
    raise exception 'team_program_invite_invalid' using errcode = '22023';
  end if;

  select t.id into v_team from public.founder_teams t where t.id = v_invite.team_id and t.archived_at is null;

  if v_team is null then
    -- Erste Person: Team anlegen (Name aus dem Link, sonst der eingegebene), Programm starten wie beim Code.
    perform public.program_ensure_founder_role(v_user);
    v_team := public.program_create_team(v_user, left(coalesce(nullif(btrim(v_invite.label), ''), p_team_name), 60));
    insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report, includes_setup, views)
    values (v_invite.org_id, v_team, v_user, v_invite.program_ends_at, 'team_compare' = any(v_invite.views), 'setup' = any(v_invite.views), v_invite.views)
    returning id into v_program;
    insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
    values (v_program, v_user, v_invite.views, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''));
    update public.team_program_invites
    set team_id = v_team, used_at = coalesce(used_at, pg_catalog.now()), used_by_user_id = coalesce(used_by_user_id, v_user)
    where id = v_invite.id;
    perform public.team_program_try_activate(v_program);
    return v_program;
  end if;

  -- Weitere Personen: genau diesem Team beitreten. Das Programm muss noch laufen.
  select p.id into v_program from public.team_programs p
  where p.org_id = v_invite.org_id and p.team_id = v_team and p.status <> 'ended'
  order by p.created_at desc limit 1;
  if v_program is null then
    raise exception 'team_program_invite_invalid' using errcode = '22023';
  end if;
  if not exists (select 1 from public.founder_team_members m where m.team_id = v_team and m.user_id = v_user) then
    if (select count(*) from public.founder_team_members m where m.team_id = v_team) >= 4 then
      raise exception 'team_program_team_full' using errcode = '23514';
    end if;
    perform public.program_ensure_founder_role(v_user);
    insert into public.founder_team_members (team_id, user_id) values (v_team, v_user);
  end if;
  insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
  values (v_program, v_user, (select p.views from public.team_programs p where p.id = v_program),
          nullif(pg_catalog.current_setting('app.consent_text_version', true), ''))
  on conflict do nothing;
  update public.in_app_notices set read_at = coalesce(read_at, pg_catalog.now())
  where recipient_user_id = v_user and kind = 'program_invited' and subject_id = v_program;
  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$$;
revoke all on function public.join_team_program_invite(text, text) from public, anon;
grant execute on function public.join_team_program_invite(text, text) to authenticated;

-- Liste fuer die Organisation: zeigt, ob aus dem Link schon ein Team entstanden ist und wie viele dabei sind (keine Namen).
drop function public.list_team_program_invites(uuid);
create function public.list_team_program_invites(p_org_id uuid)
returns table (
  invite_id uuid, label text, status text, created_at timestamptz, expires_at timestamptz,
  program_ends_at timestamptz, includes_team_report boolean, team_formed boolean, member_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.label, i.status, i.created_at, i.expires_at, i.program_ends_at, i.includes_team_report,
         i.team_id is not null,
         coalesce((select count(*)::integer from public.founder_team_members m where m.team_id = i.team_id), 0)
  from public.team_program_invites i
  where i.org_id = p_org_id and public.org_has_right(p_org_id, 'teams')
  order by i.created_at desc;
$$;
revoke all on function public.list_team_program_invites(uuid) from public, anon;
grant execute on function public.list_team_program_invites(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
