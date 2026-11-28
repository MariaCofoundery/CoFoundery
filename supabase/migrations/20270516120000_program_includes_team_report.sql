-- Freigaben, Schritt 3b: Der Teambericht kann Teil der Programm-Teilnahme sein.
--
-- ENTSCHEIDUNG (Maria, 28.11.2026): Ein Accelerator, der mit dem Team arbeitet, braucht den Teambericht. Deshalb waehlt das
-- PROGRAMM beim Erzeugen des Codes bzw. der Einladung, ob der Teambericht zur Teilnahme gehoert (`includes_team_report`).
-- Es gibt keinen vorangekreuzten Schalter fuer die Gruender: Der Zustimmungstext nennt den Teambericht ausdruecklich, die
-- Zustimmung zum Programm ist die Zustimmung (wie beim Founder Setup, `includes_setup`). Wer nicht zustimmt, ist nicht dabei.
--
-- WAS DAS TUT
--   1. `includes_team_report` an Programm, Code und Einladung. Bestehende Programme: false. Es wird beim Start kopiert.
--   2. Ein zweiter Weg durch dasselbe Tor: `can_read_workstyle_team` laesst zusaetzlich Personen durch, die
--      `can_manage_team_program` fuer ein Programm dieses Teams erfuellen (Organisationsleitung und Bezugspersonen, Programm
--      aktiv = alle aktuellen Mitglieder zugestimmt, Besetzung stimmt, Ende nicht erreicht) - und nur, wenn das Flag gesetzt ist.
--      Kein neuer Lesepfad: Der Bericht selbst erscheint weiter nur, wenn jedes Mitglied mit dem Team teilt.
--   3. Einladung per Link/Mail bekommt dieselben zwei Angaben wie der Code (Programmende, Teambericht).
--   4. Zustimmungsprotokoll und Listen kennen das Flag.

begin;

alter table public.team_programs add column includes_team_report boolean not null default false;
alter table public.team_program_codes add column includes_team_report boolean not null default false;
alter table public.team_program_invites add column includes_team_report boolean not null default false;

-- ---------------------------------------------------------------------------
-- Das Tor fuer den Teambericht: ein zweiter Weg fuer aktive Programme mit Teambericht
-- (alles andere wie in der bisherigen Fassung)
-- ---------------------------------------------------------------------------
create or replace function public.can_read_workstyle_team(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
 select auth.uid() is not null and (
 public.is_current_user_founder_team_member(p_team_id)
 or exists(select 1 from public.advisor_team_reviews r where r.team_id=p_team_id and r.team_access_ended_at is null and public.has_advisor_team_review_access(r.id,auth.uid())
 and not exists(select 1 from public.founder_team_members m where m.team_id=p_team_id and not exists(select 1 from public.advisor_team_review_members rm where rm.review_id=r.id and rm.subject_user_id=m.user_id and rm.decision='approved'))
 and (select count(*) from public.advisor_team_review_members rm where rm.review_id=r.id)=(select count(*) from public.founder_team_members m where m.team_id=p_team_id))
 or exists(select 1 from public.team_programs pr where pr.team_id=p_team_id and pr.includes_team_report and public.can_manage_team_program(pr.id))
 or ((select count(*) from public.founder_team_members where team_id=p_team_id)=2 and exists(
 select 1 from public.relationships r join public.relationship_advisors ra on ra.relationship_id=r.id
 where r.founder_team_id=p_team_id and ra.advisor_user_id=auth.uid() and ra.status='linked'
 and ra.revoked_at is null and ra.founder_a_approved and ra.founder_b_approved
 and exists(select 1 from public.founder_team_members m where m.team_id=p_team_id and m.user_id=r.user_a_id)
 and exists(select 1 from public.founder_team_members m where m.team_id=p_team_id and m.user_id=r.user_b_id))))
$$;

-- ---------------------------------------------------------------------------
-- Code anlegen: zusaetzlich die Wahl "Teambericht gehoert zur Teilnahme" (ohne Angabe: nein)
-- ---------------------------------------------------------------------------
drop function if exists public.create_team_program_code(uuid, text, text, integer, integer, timestamptz);

create function public.create_team_program_code(
  p_org_id uuid,
  p_code text,
  p_label text default null,
  p_max_uses integer default 10,
  p_valid_days integer default 90,
  p_program_ends_at timestamptz default null,
  p_includes_team_report boolean default false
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
  if v_end <= pg_catalog.now() + interval '1 day' or v_end > pg_catalog.now() + interval '36 months' then
    raise exception 'invalid_program_end' using errcode = '22023';
  end if;
  if (select count(*) from public.team_program_codes c
      where c.org_id = p_org_id and c.status = 'active' and c.expires_at > pg_catalog.now()) >= 5 then
    raise exception 'team_program_code_limit' using errcode = '53400';
  end if;
  insert into public.team_program_codes (org_id, created_by_user_id, label, code, max_uses, expires_at, program_ends_at, includes_team_report)
  values (
    p_org_id, auth.uid(), nullif(btrim(coalesce(p_label, '')), ''), p_code,
    least(greatest(coalesce(p_max_uses, 10), 1), 100),
    pg_catalog.now() + make_interval(days => least(greatest(coalesce(p_valid_days, 90), 1), 365)),
    v_end,
    coalesce(p_includes_team_report, false)
  )
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.create_team_program_code(uuid, text, text, integer, integer, timestamptz, boolean) from public, anon;
grant execute on function public.create_team_program_code(uuid, text, text, integer, integer, timestamptz, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Einladung per Link/Mail: dieselben zwei Angaben
-- ---------------------------------------------------------------------------
drop function if exists public.create_team_program_invite(uuid, text, text);

create function public.create_team_program_invite(
  p_org_id uuid,
  p_token_hash text,
  p_label text default null,
  p_program_ends_at timestamptz default null,
  p_includes_team_report boolean default false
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
  if v_end <= pg_catalog.now() + interval '1 day' or v_end > pg_catalog.now() + interval '36 months' then
    raise exception 'invalid_program_end' using errcode = '22023';
  end if;
  if (
    select count(*) from public.team_program_invites i
    where i.org_id = p_org_id and i.status = 'open' and i.expires_at > pg_catalog.now()
  ) >= 25 then
    raise exception 'team_program_invite_limit' using errcode = '53400';
  end if;
  insert into public.team_program_invites (org_id, created_by_user_id, token_hash, label, program_ends_at, includes_team_report)
  values (p_org_id, auth.uid(), p_token_hash, nullif(btrim(coalesce(p_label, '')), ''), v_end, coalesce(p_includes_team_report, false))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.create_team_program_invite(uuid, text, text, timestamptz, boolean) from public, anon;
grant execute on function public.create_team_program_invite(uuid, text, text, timestamptz, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Programm starten: Flag aus Code bzw. Einladung kopieren (sonst unveraendert zu 20270514120000)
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

  insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report)
  values (v_code.org_id, p_team_id, v_user, v_code.program_ends_at, v_code.includes_team_report)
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

  insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report)
  values (v_invite.org_id, p_team_id, v_user, v_invite.program_ends_at, v_invite.includes_team_report)
  returning id into v_program;

  insert into public.team_program_consents (program_id, founder_user_id) values (v_program, v_user);
  update public.team_program_invites
  set status = 'used', used_at = pg_catalog.now(), used_by_user_id = v_user
  where id = v_invite.id;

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
-- Protokoll: das Flag steht im Zustimmungseintrag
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
      'includes_setup', v_program.includes_setup,
      'includes_team_report', v_program.includes_team_report
    ),
    coalesce(auth.uid(), new.founder_user_id),
    nullif(pg_catalog.current_setting('app.consent_text_version', true), '')
  );
  return new;
end;
$$;
revoke all on function public.log_team_program_consent() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Listen: Flag und Ende sichtbar (jeweils eine Spalte am Ende)
-- ---------------------------------------------------------------------------
drop function if exists public.get_my_team_programs();
create function public.get_my_team_programs()
returns table (
  program_id uuid, team_id uuid, org_name text, status text, is_active boolean, i_approved boolean,
  member_count integer, approved_count integer, contact_names text[], admin_names text[],
  solo_confirmed boolean, includes_setup boolean, access_ends_at timestamptz, includes_team_report boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id, p.team_id, o.name, p.status,
    public.team_program_is_active(p.id),
    exists (select 1 from public.team_program_consents c where c.program_id = p.id and c.founder_user_id = auth.uid()),
    (select count(*)::integer from public.founder_team_members m where m.team_id = p.team_id),
    (select count(*)::integer from public.founder_team_members m
       join public.team_program_consents c on c.program_id = p.id and c.founder_user_id = m.user_id
       where m.team_id = p.team_id),
    coalesce((select array_agg(coalesce(nullif(btrim(core.display_name), ''), '') order by c.created_at)
              from public.team_program_contacts c
              left join public.person_core core on core.user_id = c.advisor_user_id
              where c.program_id = p.id), '{}'::text[]),
    coalesce((select array_agg(coalesce(nullif(btrim(core.display_name), ''), '') order by om.created_at)
              from public.advisor_org_members om
              left join public.person_core core on core.user_id = om.user_id
              where om.org_id = p.org_id and om.role = 'owner' and om.status = 'active'), '{}'::text[]),
    p.solo_confirmed_at is not null,
    p.includes_setup,
    p.access_ends_at,
    p.includes_team_report
  from public.team_programs p
  join public.advisor_orgs o on o.id = p.org_id
  where p.status <> 'ended'
    and auth.uid() is not null
    and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = auth.uid())
  order by p.created_at;
$$;
revoke all on function public.get_my_team_programs() from public, anon;
grant execute on function public.get_my_team_programs() to authenticated;

drop function if exists public.list_team_program_codes(uuid);
create function public.list_team_program_codes(p_org_id uuid)
returns table (
  code_id uuid, label text, code text, uses integer, max_uses integer, expires_at timestamptz,
  status text, accounts integer, program_ends_at timestamptz, includes_team_report boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.label, c.code, c.uses, c.max_uses, c.expires_at,
         case when c.status = 'active' and c.expires_at <= pg_catalog.now() then 'expired' else c.status end,
         (select count(*)::integer from public.team_program_code_arrivals a where a.code_id = c.id),
         c.program_ends_at, c.includes_team_report
  from public.team_program_codes c
  where c.org_id = p_org_id and public.org_has_right(p_org_id, 'teams')
  order by c.created_at desc;
$$;
revoke all on function public.list_team_program_codes(uuid) from public, anon;
grant execute on function public.list_team_program_codes(uuid) to authenticated;

drop function if exists public.list_team_program_invites(uuid);
create function public.list_team_program_invites(p_org_id uuid)
returns table (
  invite_id uuid, label text, status text, created_at timestamptz, expires_at timestamptz,
  program_ends_at timestamptz, includes_team_report boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.label, i.status, i.created_at, i.expires_at, i.program_ends_at, i.includes_team_report
  from public.team_program_invites i
  where i.org_id = p_org_id and public.org_has_right(p_org_id, 'teams')
  order by i.created_at desc;
$$;
revoke all on function public.list_team_program_invites(uuid) from public, anon;
grant execute on function public.list_team_program_invites(uuid) to authenticated;

commit;
