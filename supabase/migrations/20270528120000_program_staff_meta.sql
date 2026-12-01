-- Accelerator-Programm, Schritt 4: Stammdaten eines Programms fuer die Teamseite des Accelerators (Programmende, Team, Liste).
-- Nur fuer Programmleitung und zugeordnete Bezugspersonen (`is_team_program_staff`); keine Inhalte der Teilnehmenden.

begin;

create or replace function public.get_program_staff_meta(p_program_id uuid)
returns table (program_id uuid, team_id uuid, team_name text, org_name text, access_ends_at timestamptz, views text[], is_active boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.team_id, t.name, o.name, p.access_ends_at, p.views, public.can_manage_team_program(p.id)
  from public.team_programs p
  join public.founder_teams t on t.id = p.team_id
  join public.advisor_orgs o on o.id = p.org_id
  where p.id = p_program_id and p.status <> 'ended' and public.is_team_program_staff(p.id);
$$;
revoke all on function public.get_program_staff_meta(uuid) from public, anon;
grant execute on function public.get_program_staff_meta(uuid) to authenticated;

commit;
