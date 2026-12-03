-- ---------------------------------------------------------------------------
-- Eingeladene je Code und Link, und "nur Founder" fuer Beitritte ueber Code/Link (03.12.2026, Entscheidung Maria)
-- ---------------------------------------------------------------------------
-- 1. Welche Teams ueber welchen Code kamen: team_programs.entry_code_id (Teamlinks kennen ihr Team schon ueber
--    team_program_invites.team_id). Nur fuer neue Beitritte; aeltere Programme bleiben ohne Zuordnung.
--
-- 2. An wen eine Einladung per Mail ging (Variante B): program_invite_recipients. Die Adressen gibt die Organisation selbst ein,
--    um ihre Einladung zu verschicken; sichtbar nur fuer die Organisation (Recht "teams") an genau diesem Code/Link, einzeln
--    loeschbar. Loeschregel: sobald der Code/Link nicht mehr gilt (abgelaufen, gesperrt, verbraucht) und die Mail mindestens 30 Tage
--    alt ist, spaetestens mit dem Programmende (taeglicher Lauf purge_program_invite_recipients). Die Mail selbst sagt der eingeladenen Person, dass die
--    Organisation die Adresse gespeichert hat und wann sie geloescht wird.
--
-- 3. "Nur Founder": Wer einem Programm ueber Code oder Link zustimmt und zu diesem Zeitpunkt weder Advisor ist noch zu einer
--    Organisation gehoert, wird markiert (founder_only_accounts). Fuer markierte Konten entfernt die Datenbank die Rolle "advisor"
--    aus dem Profil und verweigert das Anlegen einer Organisation - ueber jeden Weg, nicht nur in der Oberflaeche. Die Sperre
--    faellt weg, sobald eine Organisation die Person ausdruecklich aufnimmt (Mitglied oder Gast). Gilt nur fuer neue Zustimmungen;
--    bestehende Konten werden nicht nachtraeglich markiert. Gewoehnliche Anmeldungen ohne Code bleiben frei.
-- ---------------------------------------------------------------------------
begin;

-- 1. -------------------------------------------------------------------------
alter table public.team_programs add column entry_code_id uuid references public.team_program_codes(id) on delete set null;
comment on column public.team_programs.entry_code_id is 'Der Programmcode, ueber den das Team beigetreten ist (seit 03.12.2026); null bei Teamlink, Einladung oder aelteren Programmen.';

CREATE OR REPLACE FUNCTION public.start_team_program_by_code(p_code text, p_team_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report, includes_setup, views, flow_id, entry_code_id)
  values (v_code.org_id, p_team_id, v_user, v_code.program_ends_at, 'team_compare' = any(v_code.views), 'setup' = any(v_code.views), v_code.views, v_code.flow_id, v_code.id)
  returning id into v_program;
  insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
  values (v_program, v_user, v_code.views, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''));
  update public.team_program_codes set uses = uses + 1 where id = v_code.id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, v_user, 'program_invited', v_program, '/programm'
  from public.founder_team_members m
  where m.team_id = p_team_id and m.user_id <> v_user
  on conflict do nothing;

  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$function$;

-- 2. -------------------------------------------------------------------------
create table public.program_invite_recipients (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.advisor_orgs(id) on delete cascade,
  code_id uuid references public.team_program_codes(id) on delete cascade,
  invite_id uuid references public.team_program_invites(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 200 and email = lower(email)),
  delivered boolean not null,
  sent_by_user_id uuid references auth.users(id) on delete set null,
  sent_at timestamptz not null default pg_catalog.now(),
  constraint program_invite_recipients_one_entry check ((code_id is null) <> (invite_id is null))
);
create index program_invite_recipients_code on public.program_invite_recipients (code_id);
create index program_invite_recipients_invite on public.program_invite_recipients (invite_id);
create index program_invite_recipients_org on public.program_invite_recipients (org_id);
alter table public.program_invite_recipients enable row level security;
revoke all on public.program_invite_recipients from public, anon, authenticated;

-- Die Organisation zu einem Code/Link (intern).
create function public.program_entry_org(p_kind text, p_entry_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select case p_kind
    when 'code' then (select c.org_id from public.team_program_codes c where c.id = p_entry_id)
    when 'invite' then (select i.org_id from public.team_program_invites i where i.id = p_entry_id)
  end;
$$;
revoke all on function public.program_entry_org(text, uuid) from public, anon, authenticated;

-- Nach dem Versand eintragen: nur wer bei dieser Organisation Teams aufnehmen darf, hoechstens 20 je Aufruf.
create function public.record_program_invite_recipients(p_kind text, p_entry_id uuid, p_emails text[], p_delivered boolean[])
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_count integer;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '42501'; end if;
  if p_kind not in ('code', 'invite') then raise exception 'program_entry_kind' using errcode = '22023'; end if;
  v_org := public.program_entry_org(p_kind, p_entry_id);
  if v_org is null or not public.org_has_right(v_org, 'teams') then raise exception 'org_forbidden' using errcode = '42501'; end if;
  if coalesce(array_length(p_emails, 1), 0) = 0 or array_length(p_emails, 1) > 20 or array_length(p_emails, 1) <> coalesce(array_length(p_delivered, 1), -1) then
    raise exception 'program_invite_recipients_list' using errcode = '22023';
  end if;
  insert into public.program_invite_recipients (org_id, code_id, invite_id, email, delivered, sent_by_user_id)
  select v_org, case when p_kind = 'code' then p_entry_id end, case when p_kind = 'invite' then p_entry_id end,
         lower(btrim(e.email)), coalesce(p_delivered[e.n], false), auth.uid()
  from unnest(p_emails) with ordinality as e(email, n);
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.record_program_invite_recipients(text, uuid, text[], boolean[]) from public, anon;
grant execute on function public.record_program_invite_recipients(text, uuid, text[], boolean[]) to authenticated;

create function public.list_program_invite_recipients(p_org_id uuid)
returns table (recipient_id uuid, kind text, entry_id uuid, email text, delivered boolean, sent_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, case when r.code_id is not null then 'code' else 'invite' end, coalesce(r.code_id, r.invite_id), r.email, r.delivered, r.sent_at
  from public.program_invite_recipients r
  where r.org_id = p_org_id and public.org_has_right(p_org_id, 'teams')
  order by r.sent_at desc;
$$;
revoke all on function public.list_program_invite_recipients(uuid) from public, anon;
grant execute on function public.list_program_invite_recipients(uuid) to authenticated;

create function public.delete_program_invite_recipient(p_recipient_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select org_id into v_org from public.program_invite_recipients where id = p_recipient_id;
  if v_org is null or not public.org_has_right(v_org, 'teams') then raise exception 'org_forbidden' using errcode = '42501'; end if;
  delete from public.program_invite_recipients where id = p_recipient_id;
end $$;
revoke all on function public.delete_program_invite_recipient(uuid) from public, anon;
grant execute on function public.delete_program_invite_recipient(uuid) to authenticated;

-- Welche Teams ueber welchen Code/Link kamen (Name und Zahl der Mitglieder - beides sieht die Organisation ohnehin in ihrer Teamliste).
create function public.list_program_entry_teams(p_org_id uuid)
returns table (kind text, entry_id uuid, team_name text, member_count integer, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select 'code', p.entry_code_id, t.name, (select count(*)::integer from public.founder_team_members m where m.team_id = t.id), p.created_at
  from public.team_programs p join public.founder_teams t on t.id = p.team_id
  where p.org_id = p_org_id and p.entry_code_id is not null and public.org_has_right(p_org_id, 'teams')
  union all
  select 'invite', i.id, t.name, (select count(*)::integer from public.founder_team_members m where m.team_id = t.id), coalesce(i.used_at, i.created_at)
  from public.team_program_invites i join public.founder_teams t on t.id = i.team_id
  where i.org_id = p_org_id and public.org_has_right(p_org_id, 'teams');
$$;
revoke all on function public.list_program_entry_teams(uuid) from public, anon;
grant execute on function public.list_program_entry_teams(uuid) to authenticated;

-- Loeschregel (taeglich, Dienstschluessel): Code/Link gilt nicht mehr und Mail mindestens 30 Tage alt, spaetestens mit dem Programmende.
create function public.purge_program_invite_recipients() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  delete from public.program_invite_recipients r
  where exists (select 1 from public.team_program_codes c where c.id = r.code_id
                and (c.program_ends_at < pg_catalog.now()
                     or (r.sent_at < pg_catalog.now() - interval '30 days'
                         and (c.status <> 'active' or c.uses >= c.max_uses or c.expires_at < pg_catalog.now()))))
     or exists (select 1 from public.team_program_invites i where i.id = r.invite_id
                and (i.program_ends_at < pg_catalog.now()
                     or (r.sent_at < pg_catalog.now() - interval '30 days'
                         and (i.status <> 'open' or i.expires_at < pg_catalog.now()))));
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.purge_program_invite_recipients() from public, anon, authenticated;
grant execute on function public.purge_program_invite_recipients() to service_role;

-- 3. -------------------------------------------------------------------------
create table public.founder_only_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null check (reason in ('program_code', 'program_link')),
  program_id uuid references public.team_programs(id) on delete set null,
  created_at timestamptz not null default pg_catalog.now()
);
alter table public.founder_only_accounts enable row level security;
revoke all on public.founder_only_accounts from public, anon, authenticated;
grant select on public.founder_only_accounts to authenticated;
-- Jede Person sieht nur, ob ihr eigenes Konto gesperrt ist (fuer die Oberflaeche).
create policy founder_only_accounts_select_own on public.founder_only_accounts for select to authenticated using (user_id = auth.uid());

create function public.is_founder_only(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.founder_only_accounts f where f.user_id = p_user);
$$;
revoke all on function public.is_founder_only(uuid) from public, anon, authenticated;

-- Markieren bei der Zustimmung zu einem Programm - nur, wer noch nicht Advisor ist und zu keiner Organisation gehoert.
create function public.mark_founder_only_on_program_consent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_code uuid;
begin
  if exists (select 1 from public.profiles p where p.user_id = new.founder_user_id and 'advisor' = any (p.roles))
     or exists (select 1 from public.advisor_org_members m where m.user_id = new.founder_user_id and m.status = 'active')
     or exists (select 1 from public.advisor_org_guests g where g.user_id = new.founder_user_id and g.status = 'active') then
    return new;
  end if;
  select entry_code_id into v_code from public.team_programs where id = new.program_id;
  insert into public.founder_only_accounts (user_id, reason, program_id)
  values (new.founder_user_id, case when v_code is not null then 'program_code' else 'program_link' end, new.program_id)
  on conflict (user_id) do nothing;
  return new;
end $$;
revoke all on function public.mark_founder_only_on_program_consent() from public, anon, authenticated;
create trigger mark_founder_only_on_program_consent after insert on public.team_program_consents
  for each row execute function public.mark_founder_only_on_program_consent();

-- Durchsetzen: keine Advisor-Rolle fuer markierte Konten, egal ueber welchen Weg das Profil geschrieben wird.
create function public.guard_founder_only_roles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.roles is not null and 'advisor' = any (new.roles) and public.is_founder_only(new.user_id) then
    new.roles := pg_catalog.array_remove(new.roles, 'advisor');
  end if;
  return new;
end $$;
revoke all on function public.guard_founder_only_roles() from public, anon, authenticated;
create trigger guard_founder_only_roles before insert or update of roles on public.profiles
  for each row execute function public.guard_founder_only_roles();

-- Keine eigene Organisation fuer markierte Konten.
create or replace function public.create_advisor_org(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  -- Konten aus einem Programmbeitritt (Code/Link) bleiben Founder (03.12.2026).
  if public.is_founder_only(v_user) then
    raise exception 'founder_only_account' using errcode = '42501';
  end if;

  insert into public.advisor_orgs (name, created_by_user_id, features, features_setup_done)
  values (btrim(p_name), v_user, array['plan', 'materials', 'learning']::text[], false)
  returning id into v_id;

  -- Wer sie anlegt, fuehrt sie. Eine Organisation ohne Verantwortliche waere
  -- eine Zeile, die niemand verwalten kann.
  insert into public.advisor_org_members (org_id, user_id, role)
  values (v_id, v_user, 'owner');

  return v_id;
end;
$$;
revoke all on function public.create_advisor_org(text) from public, anon;
grant execute on function public.create_advisor_org(text) to authenticated;

-- Aufheben: eine Organisation nimmt die Person ausdruecklich auf (Mitglied oder Gast).
create function public.lift_founder_only_on_org_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' then
    delete from public.founder_only_accounts where user_id = new.user_id;
  end if;
  return new;
end $$;
revoke all on function public.lift_founder_only_on_org_membership() from public, anon, authenticated;
create trigger lift_founder_only_on_org_member after insert or update of status on public.advisor_org_members
  for each row execute function public.lift_founder_only_on_org_membership();
create trigger lift_founder_only_on_org_guest after insert or update of status on public.advisor_org_guests
  for each row execute function public.lift_founder_only_on_org_membership();

notify pgrst, 'reload schema';
commit;
