-- Accelerator-Programm, Schritt 5: "Fuer euer Programm noch zu tun" - der eigene Stand der angemeldeten Person (Maria, 01.12.2026).
--
-- Nur die EIGENEN Daten der aufrufenden Person und nur die Schritte, die das Programm gewaehlt hat. Gibt nur ja/nein je Schritt zurueck,
-- keine Inhalte. Teilen mit dem Team und der Stand der Team-Werkzeuge kommen aus den ohnehin fuer Mitglieder lesbaren Funktionen.

begin;

create or replace function public.get_my_program_todo()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_out jsonb := '[]'::jsonb;
  p record;
  v_core public.person_core%rowtype;
  v_steps jsonb;
  v_team jsonb;
  v_readiness jsonb;
  v_venture jsonb;
begin
  if v_me is null then
    return v_out;
  end if;
  select * into v_core from public.person_core where user_id = v_me;

  for p in
    select pr.id, pr.team_id, pr.views, pr.access_ends_at, o.name as org_name, t.name as team_name,
           exists (select 1 from public.team_program_consents c where c.program_id = pr.id and c.founder_user_id = v_me) as i_approved,
           public.team_program_is_active(pr.id) as is_active
    from public.team_programs pr
    join public.advisor_orgs o on o.id = pr.org_id
    join public.founder_teams t on t.id = pr.team_id
    where pr.status <> 'ended'
      and exists (select 1 from public.founder_team_members m where m.team_id = pr.team_id and m.user_id = v_me)
    order by pr.created_at
  loop
    v_steps := jsonb_build_object(
      'work', case when 'work' = any(p.views) then public.workstyle_current_core_assessment(v_me) is not null end,
      'capability', case when 'capability' = any(p.views) then exists (select 1 from public.person_capability_entries e where e.user_id = v_me) end,
      'strengths', case when 'strengths' = any(p.views) then exists (select 1 from public.person_strengths s where s.user_id = v_me) end,
      'direction', case when 'direction' = any(p.views) then exists (select 1 from public.direction_statements d where d.user_id = v_me) end,
      'values', case when 'values' = any(p.views) then exists (select 1 from public.person_values v where v.user_id = v_me) end,
      'background', case when 'background' = any(p.views) then (
        nullif(btrim(coalesce(v_core.location_region, '')), '') is not null
        or cardinality(coalesce(v_core.industries, '{}')) > 0
        or cardinality(coalesce(v_core.expertise, '{}')) > 0) end
    );
    v_readiness := public.get_workstyle_team_share_readiness(p.team_id);
    v_venture := public.get_assessment_team_readiness(p.team_id, 'venture-alignment-v2-beta1');
    -- Die zwei Teilen-Schritte gibt es nur, wenn das Programm den jeweiligen Vergleich sehen will.
    if 'work' = any(p.views) and 'team_compare' = any(p.views) then
      v_steps := v_steps || jsonb_build_object('work_share', coalesce((v_readiness ->> 'viewer_team_share')::boolean, false));
    end if;
    if 'venture' = any(p.views) then
      v_steps := v_steps || jsonb_build_object('venture', coalesce(v_venture #>> '{own,state}' = 'completed', false));
    end if;
    if 'venture' = any(p.views) and 'venture_compare' = any(p.views) then
      v_steps := v_steps || jsonb_build_object('venture_share', coalesce((v_venture #>> '{own,shared}')::boolean, false));
    end if;
    -- jsonb_strip_nulls: Schritte, die das Programm nicht gewaehlt hat, fehlen ganz.
    v_steps := jsonb_strip_nulls(v_steps);

    v_team := '{}'::jsonb;
    if 'team_compare' = any(p.views) then
      v_team := v_team || jsonb_build_object('team_compare', coalesce((public.get_workstyle_product_team(p.team_id) ->> 'status') = 'ready', false));
    end if;
    if 'venture_compare' = any(p.views) then
      v_team := v_team || jsonb_build_object('venture_compare', coalesce(v_venture ->> 'status' = 'ready', false));
    end if;
    if 'setup' = any(p.views) then
      v_team := v_team || jsonb_build_object('setup', exists (select 1 from public.founder_team_setup_items i where i.team_id = p.team_id));
    end if;

    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'program_id', p.id, 'team_id', p.team_id, 'team_name', p.team_name, 'org_name', p.org_name,
      'access_ends_at', p.access_ends_at, 'views', to_jsonb(p.views),
      'i_approved', p.i_approved, 'is_active', p.is_active,
      'steps', v_steps, 'team', v_team
    ));
  end loop;
  return v_out;
end;
$$;
revoke all on function public.get_my_program_todo() from public, anon;
grant execute on function public.get_my_program_todo() to authenticated;

commit;
