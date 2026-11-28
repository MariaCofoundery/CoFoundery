-- Freigaben, Schritt 3b (Fortsetzung): Die Programmansicht zeigt "Team-Review: aktiv", wenn der Teambericht zur Teilnahme gehoert.
--
-- Ein Programm mit `includes_team_report` liest den Teambericht ueber `can_read_workstyle_team` (20270516120000). Diese Funktion
-- meldet es der Programmansicht als aktiv, wie beim Founder Setup (`includes_setup`). Alles andere ist unveraendert zu der
-- bisherigen Fassung; der Rueckgabetyp bleibt gleich.

begin;

create or replace function public.get_program_access_for_me(p_org_id uuid)
 RETURNS TABLE(program_id uuid, team_review text, founder_setup text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select
    p.id,
    case
      when p.includes_team_report then 'active'
      when exists (
        select 1 from public.advisor_team_reviews r
        where r.team_id = p.team_id
          and r.status = 'active'
          and r.team_access_ended_at is null
          and (
            r.advisor_user_id = auth.uid()
            or (r.org_id = p.org_id and public.is_advisor_org_member(p.org_id))
          )
      ) then 'active'
      when exists (
        select 1 from public.advisor_team_reviews r
        where r.advisor_user_id = auth.uid() and r.status = 'requested'
          and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id)
          and not exists (
            select 1 from public.advisor_team_review_members x
            where x.review_id = r.id
              and not exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = x.subject_user_id)
          )
          and not exists (
            select 1 from public.founder_team_members m
            where m.team_id = p.team_id and m.user_id <> auth.uid()
              and not exists (select 1 from public.advisor_team_review_members x where x.review_id = r.id and x.subject_user_id = m.user_id)
          )
      ) then 'requested'
      else 'none'
    end,
    case
      when p.includes_setup then 'active'
      when exists (
        select 1 from public.founder_team_advisor_setup_grants g
        where g.team_id = p.team_id and g.advisor_user_id = auth.uid() and g.status = 'active'
          and not exists (
            select 1 from public.founder_team_members m
            where m.team_id = p.team_id
              and not exists (
                select 1 from public.founder_team_advisor_setup_consents c
                where c.grant_id = g.id and c.founder_user_id = m.user_id
              )
          )
      ) then 'active'
      when exists (
        select 1 from public.founder_team_advisor_setup_grants g
        where g.team_id = p.team_id and g.advisor_user_id = auth.uid() and g.status in ('pending', 'active')
      ) then 'requested'
      else 'none'
    end
  from public.team_programs p
  where p.org_id = p_org_id
    and p.status <> 'ended'
    and public.team_program_is_active(p.id)
    and public.is_advisor_org_member(p_org_id)
    and (
      public.is_advisor_org_lead_of(p_org_id)
      or exists (select 1 from public.team_program_contacts c where c.program_id = p.id and c.advisor_user_id = auth.uid())
    );
$function$;

commit;
