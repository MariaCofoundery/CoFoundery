-- Freigaben, Schritt 3a (Fortsetzung): Das Programmende wird sichtbar.
--
-- Die Gruender sehen im Zustimmungsbildschirm bis wann das Programm Zugriff hat (`get_my_team_programs`), das Programm sieht
-- das Ende je Code (`list_team_program_codes`). Beide Funktionen bekommen EINE zusaetzliche Spalte am Ende; Zeilen, Filter und
-- Rechte bleiben wie in den bisherigen Fassungen (20270203120000 bzw. 20270410120000).

begin;

drop function if exists public.get_my_team_programs();

create function public.get_my_team_programs()
returns table (
  program_id uuid, team_id uuid, org_name text, status text, is_active boolean, i_approved boolean,
  member_count integer, approved_count integer, contact_names text[], admin_names text[],
  solo_confirmed boolean, includes_setup boolean, access_ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.team_id,
    o.name,
    p.status,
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
    p.access_ends_at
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
  status text, accounts integer, program_ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.label, c.code, c.uses, c.max_uses, c.expires_at,
         case when c.status = 'active' and c.expires_at <= pg_catalog.now() then 'expired' else c.status end,
         (select count(*)::integer from public.team_program_code_arrivals a where a.code_id = c.id),
         c.program_ends_at
  from public.team_program_codes c
  where c.org_id = p_org_id and public.org_has_right(p_org_id, 'teams')
  order by c.created_at desc;
$$;
revoke all on function public.list_team_program_codes(uuid) from public, anon;
grant execute on function public.list_team_program_codes(uuid) to authenticated;

commit;
