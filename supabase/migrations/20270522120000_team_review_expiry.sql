-- Freigaben, Schritt 6: Der Zugang eines Advisors zu einer gemeinsamen Teamauswertung (Teamreview) hat jetzt eine Frist.
--
-- Wie bei der Personenfreigabe: 30 Tage ab Aktivierung, danach zeigt der Zugang nichts mehr, ohne dass jemand etwas widerrufen muss.
-- Verlaengern heisst: der Advisor fragt erneut an. Die neue Anfrage braucht wieder die Zustimmung ALLER Beteiligten - eine Verlaengerung
-- durch einen Einzelnen oder durch den Advisor selbst gibt es nicht, denn die Auswertung gehoert allen. Eine abgelaufene Anfrage wird
-- nie von selbst wieder aktiv.
--
-- Was sich aendert: `expires_at` (gesetzt bei der Aktivierung); `has_advisor_team_review_access` und `get_program_access_for_me` pruefen sie;
-- `get_advisor_team_review_state` meldet einen abgelaufenen Zugang als 'ended' (derselbe Text: neue Zustimmung aller noetig); die beiden Listen nennen das Ablaufdatum. Der Teambericht fuer Programme
-- (`includes_team_report`) ist ein eigener Weg mit dem Programmende und bleibt unberuehrt.
-- Bereits aktive Teamreviews bekommen eine Frist von 30 Tagen ab dieser Migration (Family & Friends, keine Altnutzer).

begin;

alter table public.advisor_team_reviews add column if not exists expires_at timestamptz;
update public.advisor_team_reviews set expires_at = pg_catalog.now() + interval '30 days' where status = 'active' and expires_at is null;

CREATE OR REPLACE FUNCTION public.decide_advisor_team_review(p_review_id uuid, p_approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_open integer;
  v_team uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;

  update public.advisor_team_review_members
  set decision = case when p_approve then 'approved' else 'declined' end,
      decided_at = pg_catalog.now()
  where review_id = p_review_id
    and subject_user_id = v_user
    and decision = 'pending';

  if not found then
    raise exception 'team_review_not_open_for_you' using errcode = '42501';
  end if;

  if not p_approve then
    -- EIN NEIN BEENDET DAS GANZE. Die Auswertung ist die Zusammenstellung;
    -- ohne eine Seite gibt es sie nicht.
    update public.advisor_team_reviews
    set status = 'declined', closed_at = pg_catalog.now(), updated_at = pg_catalog.now()
    where id = p_review_id and status = 'requested';
    return;
  end if;

  select count(*) into v_open
  from public.advisor_team_review_members
  where review_id = p_review_id and decision = 'pending';

  if v_open = 0 then
    -- Phase 12C.1B: Bei der Aktivierung an genau das Team binden, dessen
    -- aktueller Roster exakt der zustimmenden Gruppe entspricht. Gibt es kein
    -- (oder mehr als ein) solches Team, bleibt es ein reiner Gruppenreview
    -- ohne Teambericht.
    v_team := public.advisor_team_review_matching_team(p_review_id);
    update public.advisor_team_reviews
    set status = 'active', activated_at = pg_catalog.now(), updated_at = pg_catalog.now(),
        expires_at = pg_catalog.now() + interval '30 days',
        team_id = v_team,
        team_bound_at = case when v_team is not null then pg_catalog.now() end
    where id = p_review_id and status = 'requested';
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.has_advisor_team_review_access(p_review_id uuid, p_user_id uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.advisor_team_reviews review
    left join public.advisor_org_members member
      on member.org_id = review.org_id
     and member.user_id = p_user_id
     and member.status = 'active'
    left join public.advisor_orgs org on org.id = review.org_id
    where review.id = p_review_id
      and review.status = 'active'
      and (review.expires_at is null or review.expires_at > pg_catalog.now())
      and (
        review.advisor_user_id = p_user_id
        or (member.user_id is not null and org.status = 'active')
      )
      and (p_user_id is not distinct from auth.uid() or auth.uid() is null)
  );
$function$;

CREATE OR REPLACE FUNCTION public.get_program_access_for_me(p_org_id uuid)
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
          and (r.expires_at is null or r.expires_at > pg_catalog.now())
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

CREATE OR REPLACE FUNCTION public.get_advisor_team_review_state(p_review_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_review record;
  v_archived timestamptz;
begin
  if v_user is null or p_review_id is null then return jsonb_build_object('state', 'none'); end if;
  select review.id, review.status, review.org_id, review.team_id, review.team_access_ended_at, review.expires_at
  into v_review
  from public.advisor_team_reviews review
  where review.id = p_review_id
    and public.was_ever_advisor_for_team_review(review.id, v_user);
  if not found then return jsonb_build_object('state', 'none'); end if;

  if v_review.org_id is not null then
    if not exists (select 1 from public.advisor_org_members m
                   where m.org_id = v_review.org_id and m.user_id = v_user and m.status = 'active') then
      return jsonb_build_object('state', 'org_membership_ended');
    end if;
    if exists (select 1 from public.advisor_orgs o where o.id = v_review.org_id and o.status <> 'active') then
      return jsonb_build_object('state', 'org_suspended');
    end if;
  end if;

  if v_review.status = 'requested' then return jsonb_build_object('state', 'requested'); end if;
  if v_review.status <> 'active' then return jsonb_build_object('state', 'ended'); end if;
  if v_review.expires_at is not null and v_review.expires_at <= pg_catalog.now() then return jsonb_build_object('state', 'ended'); end if;
  if v_review.team_id is null then return jsonb_build_object('state', 'active_without_team'); end if;

  select archived_at into v_archived from public.founder_teams where id = v_review.team_id;
  if v_archived is not null then return jsonb_build_object('state', 'active_team_inactive'); end if;
  if v_review.team_access_ended_at is not null then return jsonb_build_object('state', 'active_team_changed'); end if;
  if public.can_read_workstyle_team(v_review.team_id) then
    return jsonb_build_object('state', 'active_with_team', 'team_id', v_review.team_id);
  end if;
  return jsonb_build_object('state', 'active_team_unavailable');
end $function$;

drop function if exists public.get_my_team_review_requests();
CREATE OR REPLACE FUNCTION public.get_my_team_review_requests()
 RETURNS TABLE(review_id uuid, status text, my_decision text, holder text, org_id uuid, org_name text, asked_by_name text, request_note text, other_names text[], created_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select review.id,
         review.status,
         mine.decision,
         case when review.org_id is not null then 'org' else 'person' end,
         review.org_id,
         org.name,
         asker.display_name,
         review.request_note,
         coalesce(
           (select array_agg(coalesce(other_core.display_name, '?') order by other_core.display_name)
            from public.advisor_team_review_members other
            left join public.person_core other_core on other_core.user_id = other.subject_user_id
            where other.review_id = review.id
              and other.subject_user_id <> auth.uid()),
           '{}'::text[]
         ),
         review.created_at,
         review.expires_at
  from public.advisor_team_review_members mine
  join public.advisor_team_reviews review on review.id = mine.review_id
  left join public.advisor_orgs org on org.id = review.org_id
  left join public.person_core asker on asker.user_id = review.requested_by_user_id
  where mine.subject_user_id = auth.uid()
    and review.status in ('requested', 'active')
  order by review.created_at;
$function$;
revoke all on function public.get_my_team_review_requests() from public, anon;
grant execute on function public.get_my_team_review_requests() to authenticated;

drop function if exists public.get_advisor_team_reviews();
CREATE OR REPLACE FUNCTION public.get_advisor_team_reviews()
 RETURNS TABLE(review_id uuid, status text, org_id uuid, request_note text, created_at timestamp with time zone, subject_user_ids uuid[], pending_count integer, expires_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select review.id,
         review.status,
         review.org_id,
         review.request_note,
         review.created_at,
         (select array_agg(m.subject_user_id order by m.subject_user_id)
          from public.advisor_team_review_members m where m.review_id = review.id),
         (select count(*)::int
          from public.advisor_team_review_members m
          where m.review_id = review.id and m.decision = 'pending'),
         review.expires_at
  from public.advisor_team_reviews review
  left join public.advisor_org_members member
    on member.org_id = review.org_id
   and member.user_id = auth.uid()
   and member.status = 'active'
  left join public.advisor_orgs org on org.id = review.org_id
  where review.status in ('requested', 'active')
    -- Phase 12C.1A: wie has_advisor_team_review_access - eine ausgesetzte
    -- Organisation sieht auch ihre Liste nicht mehr.
    and (review.advisor_user_id = auth.uid() or (member.user_id is not null and org.status = 'active'))
  order by review.created_at desc;
$function$;
revoke all on function public.get_advisor_team_reviews() from public, anon;
grant execute on function public.get_advisor_team_reviews() to authenticated;

commit;
