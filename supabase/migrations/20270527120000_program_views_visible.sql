-- Accelerator-Programm, Schritt 2/3: Die Liste wird dort sichtbar, wo sie gebraucht wird (Maria, 01.12.2026).
--   * Beim Beitritt (Code, Einladung): `views` und das Programmende - die Person sieht VOR der Zustimmung genau, was das Programm
--     sehen will und bis wann. Der Aufruf mit Code gibt nichts preis, was der Code nicht ohnehin an den Besitzer vergibt.
--   * In "Mein Programm": die Liste des laufenden Programms (damit der Hinweis "Das sieht euer Programm" stimmt).
--   * In der Code-Liste der Organisation: die gewaehlte Liste je Code.
-- Reine Lese-Erweiterungen: zusaetzliche Rueckgabespalten am Ende, sonst unveraendert.

begin;

drop function if exists public.get_team_program_code_options(text);
create function public.get_team_program_code_options(p_code text)
returns table (org_name text, team_id uuid, team_name text, member_count integer, views text[], program_ends_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code public.team_program_codes%rowtype;
begin
  if auth.uid() is null or not public.team_program_code_may_try() then
    return;
  end if;
  select * into v_code from public.team_program_codes c
  where c.code = upper(btrim(coalesce(p_code, '')))
    and c.status = 'active' and c.expires_at > pg_catalog.now() and c.uses < c.max_uses
    and exists (select 1 from public.advisor_orgs o where o.id = c.org_id and o.status = 'active');
  if not found then
    insert into public.team_program_code_attempts (user_id) values (auth.uid());
    return;
  end if;
  return query
  select o.name, t.id, t.name, (select count(*)::integer from public.founder_team_members m2 where m2.team_id = t.id),
         v_code.views, v_code.program_ends_at
  from public.advisor_orgs o
  join public.founder_team_members m on m.user_id = auth.uid()
  join public.founder_teams t on t.id = m.team_id and t.archived_at is null
  where o.id = v_code.org_id
    and not exists (select 1 from public.team_programs p where p.org_id = o.id and p.team_id = t.id and p.status <> 'ended')
  order by t.created_at;
end;
$$;
revoke all on function public.get_team_program_code_options(text) from public, anon;
grant execute on function public.get_team_program_code_options(text) to authenticated;

drop function if exists public.get_team_program_invite_options(text);
create function public.get_team_program_invite_options(p_token_hash text)
returns table (org_name text, team_id uuid, team_name text, member_count integer, views text[], program_ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name, t.id, t.name, (select count(*)::integer from public.founder_team_members m2 where m2.team_id = t.id),
         i.views, i.program_ends_at
  from public.team_program_invites i
  join public.advisor_orgs o on o.id = i.org_id and o.status = 'active'
  join public.founder_team_members m on m.user_id = auth.uid()
  join public.founder_teams t on t.id = m.team_id and t.archived_at is null
  where i.token_hash = p_token_hash and i.status = 'open' and i.expires_at > pg_catalog.now()
    and auth.uid() is not null
  order by t.created_at;
$$;
revoke all on function public.get_team_program_invite_options(text) from public, anon;
grant execute on function public.get_team_program_invite_options(text) to authenticated;

drop function if exists public.list_team_program_codes(uuid);
create function public.list_team_program_codes(p_org_id uuid)
returns table (
  code_id uuid, label text, code text, uses integer, max_uses integer, expires_at timestamptz,
  status text, accounts integer, program_ends_at timestamptz, includes_team_report boolean, views text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.label, c.code, c.uses, c.max_uses, c.expires_at,
         case when c.status = 'active' and c.expires_at <= pg_catalog.now() then 'expired' else c.status end,
         (select count(*)::integer from public.team_program_code_arrivals a where a.code_id = c.id),
         c.program_ends_at, c.includes_team_report, c.views
  from public.team_program_codes c
  where c.org_id = p_org_id and public.org_has_right(p_org_id, 'teams')
  order by c.created_at desc;
$$;
revoke all on function public.list_team_program_codes(uuid) from public, anon;
grant execute on function public.list_team_program_codes(uuid) to authenticated;

drop function if exists public.get_my_team_programs();
create function public.get_my_team_programs()
returns table (
  program_id uuid, team_id uuid, org_name text, status text, is_active boolean, i_approved boolean,
  member_count integer, approved_count integer, contact_names text[], admin_names text[],
  solo_confirmed boolean, includes_setup boolean, access_ends_at timestamptz, includes_team_report boolean, views text[]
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
    p.includes_team_report,
    p.views
  from public.team_programs p
  join public.advisor_orgs o on o.id = p.org_id
  where p.status <> 'ended'
    and auth.uid() is not null
    and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = auth.uid())
  order by p.created_at;
$$;
revoke all on function public.get_my_team_programs() from public, anon;
grant execute on function public.get_my_team_programs() to authenticated;

commit;
