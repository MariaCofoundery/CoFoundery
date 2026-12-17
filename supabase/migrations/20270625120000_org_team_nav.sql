-- Teams in der Begleiter-Leiste (17.12.2026, Entwurf "Begleiter-Leiste", freigegeben von Maria).
--
-- Die Leiste zeigt unter "Teams" jedes Team einzeln, zuerst "Meine Teams" (wo man Ansprechperson ist), darunter "Weitere Teams".
-- Ein Team klappt zu seinen Reitern auf - genau denen, die auch der Kopf der Teamseite zeigt. Dafuer braucht die Leiste je Team
-- die freigegebenen Ansichten (views) und ob das Team schon ganz dabei ist (can_manage_team_program, wie get_program_staff_meta).
--
-- Reine Lesefunktion, dieselbe Sichtbarkeit wie die Teamliste (get_org_team_programs): Inhaberin/Lead sieht alle Teams des
-- Programms, sonst nur die, bei denen man Ansprechperson ist. Abgeschlossene Programme und Alumni stehen nicht in der Leiste.
-- Sie zeigt nur Namen und Reiter - keine Inhalte; jede Seite prueft ihren Zugang weiter selbst.

begin;

create function public.get_org_team_nav(p_org_id uuid)
returns table (program_id uuid, team_name text, is_contact boolean, can_manage boolean, views text[])
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    t.name,
    exists (select 1 from public.team_program_contacts c where c.program_id = p.id and c.advisor_user_id = auth.uid()),
    public.can_manage_team_program(p.id),
    coalesce(p.views, '{}'::text[])
  from public.team_programs p
  join public.founder_teams t on t.id = p.team_id
  where p.org_id = p_org_id
    and p.status <> 'ended'
    and not p.is_alumni
    and public.is_advisor_org_member(p_org_id)
    and (
      public.is_advisor_org_owner_of(p_org_id)
      or exists (select 1 from public.team_program_contacts c where c.program_id = p.id and c.advisor_user_id = auth.uid())
    )
  order by t.name nulls last, p.created_at;
$$;
revoke all on function public.get_org_team_nav(uuid) from public, anon;
grant execute on function public.get_org_team_nav(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
