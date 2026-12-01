-- Accelerator-Programm, Schritt 1b: Werte, Sicht aufs Vorhaben, Vorhaben-Vergleich und die Werkzeuge des Teams fuer das Programm
-- lesbar machen - nur, was auf der Liste steht, und nur, was das Team selbst schon gemeinsam sieht (Maria, 01.12.2026).
--
-- GRUNDSATZ: Der Accelerator sieht nie mehr als das Team. Wo das Team die Antworten der anderen erst nach der Abgabe aller sieht
-- (Finanzierungs-Abgleich, Check-in, Testprojekt), sieht das Programm sie auch erst dann. Entwuerfe nie. Rueckblicke des Check-ins
-- (nur fuer die Teilnehmenden) nie. Check-in-Antworten nur zusammengefasst (wie viele "gleich/teils/reden"), keine Einzelantworten.
-- Private Betragsfelder des Vorhabens nie (die Allowlist `team_visible_block_ids` gilt auch hier).
--
-- WAS DAS TUT
--   1. `program_team_sees(team, view)`: Programm des Teams aktiv, Bereich auf der Liste UND auf der Zustimmung JEDES Mitglieds.
--   2. Lesefunktionen je Bereich: Werte, eigene Sicht aufs Vorhaben, Finanzierungs-Check, Check-in, Testprojekt (je Paar).
--   3. Vorhaben-Vergleich: `get_assessment_team_comparison` laesst fuer die Beta zusaetzlich Programme mit `venture_compare` durch
--      (weiterhin erst, wenn alle mit dem Team geteilt haben).
--   4. Die Checkliste kennt den Stand dieser Werkzeuge (nur ja/nein bzw. ein Datum).

begin;

create or replace function public.program_team_sees(p_team_id uuid, p_view text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.team_programs pr
    where pr.team_id = p_team_id
      and p_view = any(pr.views)
      and public.can_manage_team_program(pr.id)
      and not exists (
        select 1 from public.founder_team_members m
        where m.team_id = pr.team_id
          and not exists (
            select 1 from public.team_program_consents c
            where c.program_id = pr.id and c.founder_user_id = m.user_id
              and p_view = any(coalesce(c.views, pr.views))
          )
      )
  );
$$;
revoke all on function public.program_team_sees(uuid, text) from public, anon;
grant execute on function public.program_team_sees(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Werte einer Person (eigene Reihenfolge, eigene Worte)
-- ---------------------------------------------------------------------------
create or replace function public.get_program_person_values(p_person_id uuid)
returns table (slot smallint, value_key text, label text, meaning text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.program_viewer_sees(p_person_id, 'values') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  return query
  select v.slot, v.value_key, v.label, v.meaning
  from public.person_values v
  where v.user_id = p_person_id
  order by v.slot;
end;
$$;
revoke all on function public.get_program_person_values(uuid) from public, anon;
grant execute on function public.get_program_person_values(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Eigene Sicht aufs Vorhaben: nur die abgegebene Fassung fuer DIESES Team, nur Bloecke, die auch das Team sehen darf
-- ---------------------------------------------------------------------------
create or replace function public.get_program_person_venture(p_person_id uuid, p_team_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_visible text[];
  v_run public.assessments%rowtype;
  v_answers jsonb;
begin
  if auth.uid() is null or p_person_id = auth.uid()
     or not exists (select 1 from public.founder_team_members m where m.team_id = p_team_id and m.user_id = p_person_id)
     or not public.program_team_sees(p_team_id, 'venture') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  select c.team_visible_block_ids into v_visible
  from public.assessment_share_instruments c where c.instrument_id = 'venture-alignment-v2-beta1';
  select * into v_run from public.assessments a
  where a.user_id = p_person_id and a.venture_id = p_team_id
    and a.instrument_id = 'venture-alignment-v2-beta1' and a.submitted_at is not null
  order by a.submitted_at desc, a.id
  limit 1;
  if v_run.id is null or v_visible is null then
    return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('item_key', r.block_id, 'value', r.value, 'missing_reason', r.missing_code) order by r.block_id), '[]')
  into v_answers
  from public.alignment_answers r
  where r.assessment_id = v_run.id and r.block_id = any(v_visible);
  return jsonb_build_object('person_id', p_person_id, 'submitted_at', v_run.submitted_at, 'answers', v_answers);
end;
$$;
revoke all on function public.get_program_person_venture(uuid, uuid) from public, anon;
grant execute on function public.get_program_person_venture(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Vorhaben-Vergleich: Programme mit `venture_compare` lesen den Vergleich der Beta (unveraendert erst, wenn alle geteilt haben)
-- ---------------------------------------------------------------------------
create or replace function public.get_assessment_team_comparison(p_team_id uuid, p_instrument_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare people jsonb := '[]'; m record; run uuid; answers jsonb; visible text[];
begin
 if auth.uid() is null or not (
  exists (select 1 from public.founder_team_members x where x.team_id = p_team_id and x.user_id = auth.uid())
  or (p_instrument_id = 'venture-alignment-v2-beta1' and public.program_team_sees(p_team_id, 'venture_compare'))
 ) then return null; end if;
 select c.team_visible_block_ids into visible from public.assessment_share_instruments c where c.instrument_id = p_instrument_id;
 if visible is null then return null; end if;
 if not public.assessment_team_ready(p_team_id, p_instrument_id) then return jsonb_build_object('status', 'not_ready'); end if;

 for m in select tm.user_id, coalesce(nullif(p.display_name, ''), 'Founder') as name
  from public.founder_team_members tm left join public.profiles p on p.user_id = tm.user_id
  where tm.team_id = p_team_id order by tm.created_at, tm.user_id loop
  run := public.assessment_shared_run(p_team_id, m.user_id, p_instrument_id);
  select coalesce(jsonb_agg(jsonb_build_object('item_key', r.block_id, 'value', r.value, 'missing_reason', r.missing_code) order by r.block_id), '[]')
   into answers from public.alignment_answers r where r.assessment_id = run and r.block_id = any (visible);
  people := people || jsonb_build_array(jsonb_build_object('person_id', m.user_id, 'name', m.name, 'is_viewer', m.user_id = auth.uid(), 'answers', answers));
 end loop;
 return jsonb_build_object('status', 'ready', 'instrument_id', p_instrument_id, 'team_id', p_team_id, 'people', people);
end $$;

-- ---------------------------------------------------------------------------
-- Finanzierungs-Check: Checkliste des Teams und abgeschlossene Erwartungsabgleiche (erst wenn alle abgegeben haben)
-- ---------------------------------------------------------------------------
create or replace function public.get_program_team_financing(p_team_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_items jsonb;
  v_alignments jsonb;
begin
  if not public.program_team_sees(p_team_id, 'financing') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('item_key', i.item_key, 'status', i.status, 'updated_at', i.updated_at) order by i.item_key), '[]')
  into v_items
  from public.team_financing_items i where i.team_id = p_team_id;

  select coalesce(jsonb_agg(x.doc order by x.started_at desc), '[]')
  into v_alignments
  from (
    select a.started_at, jsonb_build_object(
      'started_at', a.started_at,
      'closed_at', a.closed_at,
      'people', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'person_id', s.user_id,
          'name', coalesce(nullif(p.display_name, ''), 'Founder'),
          'answers', (select coalesce(jsonb_object_agg(ans.question_key, ans.answer), '{}'::jsonb)
                      from public.team_financing_alignment_answers ans
                      where ans.alignment_id = a.id and ans.user_id = s.user_id)
        ) order by s.submitted_at), '[]')
        from public.team_financing_alignment_submissions s
        left join public.profiles p on p.user_id = s.user_id
        where s.alignment_id = a.id
      )
    ) as doc
    from public.team_financing_alignments a
    where a.team_id = p_team_id and public.team_financing_alignment_complete(a.id)
    order by a.started_at desc
    limit 3
  ) x;

  return jsonb_build_object('items', v_items, 'alignments', v_alignments);
end;
$$;
revoke all on function public.get_program_team_financing(uuid) from public, anon;
grant execute on function public.get_program_team_financing(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Check-in: nur abgeschlossene Runden, je Thema zusammengefasst (keine Einzelantworten, kein Rueckblick)
-- ---------------------------------------------------------------------------
create or replace function public.get_program_team_check_ins(p_team_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_rounds jsonb;
  v_interval smallint;
  v_open boolean;
begin
  if not public.program_team_sees(p_team_id, 'checkin') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  select s.interval_days into v_interval from public.team_check_in_settings s where s.team_id = p_team_id;
  select exists (select 1 from public.team_check_ins c where c.team_id = p_team_id and c.status = 'open'
                 and not public.team_check_in_complete(c.id)) into v_open;

  select coalesce(jsonb_agg(x.doc order by x.started_at desc), '[]')
  into v_rounds
  from (
    select c.started_at, jsonb_build_object(
      'started_at', c.started_at,
      'closed_at', c.closed_at,
      'topics', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'item_key', t.item_key,
          'custom_text', t.custom_text,
          'same', (select count(*) from public.team_check_in_answers a where a.topic_id = t.id and a.answer = 'same'),
          'partly', (select count(*) from public.team_check_in_answers a where a.topic_id = t.id and a.answer = 'partly'),
          'talk', (select count(*) from public.team_check_in_answers a where a.topic_id = t.id and a.answer = 'talk')
        ) order by t.position), '[]')
        from public.team_check_in_topics t
        where t.check_in_id = c.id and t.included
      )
    ) as doc
    from public.team_check_ins c
    where c.team_id = p_team_id and c.status <> 'skipped' and public.team_check_in_complete(c.id)
    order by c.started_at desc
    limit 5
  ) x;

  return jsonb_build_object('interval_days', coalesce(v_interval, 90), 'open_round', v_open, 'rounds', v_rounds);
end;
$$;
revoke all on function public.get_program_team_check_ins(uuid) from public, anon;
grant execute on function public.get_program_team_check_ins(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Testprojekt: je Paar im Team; nur vereinbarte (laufend/abgeschlossen), Antworten erst, wenn beide die Phase abgegeben haben
-- ---------------------------------------------------------------------------
create or replace function public.get_program_team_test_projects(p_team_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_projects jsonb;
begin
  if not public.program_team_sees(p_team_id, 'testproject') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'project_id', tp.id,
    'pair', jsonb_build_array(coalesce(nullif(pa.display_name, ''), 'Founder'), coalesce(nullif(pb.display_name, ''), 'Founder')),
    'title', tp.title, 'task', tp.task, 'weeks', tp.weeks, 'roles', tp.roles,
    'status', tp.status, 'started_at', tp.started_at, 'ends_at', tp.ends_at, 'closed_at', tp.closed_at,
    'phases', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'phase', ph.phase,
        'people', (select coalesce(jsonb_agg(jsonb_build_object(
                     'name', coalesce(nullif(pp.display_name, ''), 'Founder'),
                     'outcome', resp.outcome, 'answers', resp.answers) order by resp.submitted_at), '[]')
                   from public.relationship_test_project_responses resp
                   left join public.profiles pp on pp.user_id = resp.user_id
                   where resp.project_id = tp.id and resp.phase = ph.phase)
      ) order by ph.phase desc), '[]')
      from (values ('interim'), ('closing')) ph(phase)
      where public.test_project_phase_complete(tp.id, ph.phase)
    )
  ) order by tp.started_at desc nulls last), '[]')
  into v_projects
  from public.relationship_test_projects tp
  join public.relationships r on r.id = tp.relationship_id
  left join public.profiles pa on pa.user_id = r.user_a_id
  left join public.profiles pb on pb.user_id = r.user_b_id
  where tp.status in ('active', 'closed')
    and exists (select 1 from public.founder_team_members m where m.team_id = p_team_id and m.user_id = r.user_a_id)
    and exists (select 1 from public.founder_team_members m where m.team_id = p_team_id and m.user_id = r.user_b_id);
  return jsonb_build_object('projects', v_projects);
end;
$$;
revoke all on function public.get_program_team_test_projects(uuid) from public, anon;
grant execute on function public.get_program_team_test_projects(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Checkliste: zusaetzlich der Stand der Werkzeuge (nur ja/nein bzw. ein Datum, keine Inhalte)
-- ---------------------------------------------------------------------------
create or replace function public.get_program_team_checklist(p_program_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.team_programs%rowtype;
  v_members jsonb;
  v_team jsonb := '{}'::jsonb;
begin
  if not public.is_team_program_staff(p_program_id) then
    raise exception 'team_program_not_staff' using errcode = '42501';
  end if;
  select * into p from public.team_programs where id = p_program_id;

  if not public.can_manage_team_program(p_program_id) then
    select coalesce(jsonb_agg(jsonb_build_object(
      'person_id', case when c.founder_user_id is not null then m.user_id end,
      'name', case when c.founder_user_id is not null then coalesce(nullif(btrim(core.display_name), ''), '') end,
      'consented', c.founder_user_id is not null
    ) order by (c.founder_user_id is null), m.created_at), '[]'::jsonb)
    into v_members
    from public.founder_team_members m
    left join public.team_program_consents c on c.program_id = p.id and c.founder_user_id = m.user_id
    left join public.person_core core on core.user_id = m.user_id
    where m.team_id = p.team_id;
    return jsonb_build_object('active', false, 'views', to_jsonb(p.views), 'members', v_members, 'team', '{}'::jsonb);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'person_id', m.user_id,
    'name', coalesce(nullif(btrim(core.display_name), ''), ''),
    'consented', true,
    'steps', jsonb_strip_nulls(jsonb_build_object(
      'work', case when 'work' = any(p.views) then public.workstyle_current_core_assessment(m.user_id) is not null end,
      'capability', case when 'capability' = any(p.views) then exists (select 1 from public.person_capability_entries e where e.user_id = m.user_id) end,
      'strengths', case when 'strengths' = any(p.views) then exists (select 1 from public.person_strengths s where s.user_id = m.user_id) end,
      'direction', case when 'direction' = any(p.views) then exists (select 1 from public.direction_statements d where d.user_id = m.user_id) end,
      'values', case when 'values' = any(p.views) then exists (select 1 from public.person_values v where v.user_id = m.user_id) end,
      'background', case when 'background' = any(p.views) then (
        nullif(btrim(coalesce(core.location_region, '')), '') is not null
        or cardinality(coalesce(core.industries, '{}')) > 0
        or cardinality(coalesce(core.expertise, '{}')) > 0) end,
      'venture', case when 'venture' = any(p.views) then exists (
        select 1 from public.assessments a
        where a.user_id = m.user_id and a.venture_id = p.team_id
          and a.instrument_id = 'venture-alignment-v2-beta1' and a.submitted_at is not null) end
    ))
  ) order by m.created_at), '[]'::jsonb)
  into v_members
  from public.founder_team_members m
  left join public.person_core core on core.user_id = m.user_id
  where m.team_id = p.team_id;

  if 'team_compare' = any(p.views) then
    v_team := v_team || jsonb_build_object('team_compare',
      coalesce((public.get_workstyle_product_team(p.team_id) ->> 'status') = 'ready', false));
  end if;
  if 'venture_compare' = any(p.views) then
    v_team := v_team || jsonb_build_object('venture_compare', public.assessment_team_ready(p.team_id, 'venture-alignment-v2-beta1'));
  end if;
  if 'setup' = any(p.views) then
    v_team := v_team || jsonb_build_object('setup', exists (select 1 from public.founder_team_setup_items i where i.team_id = p.team_id));
  end if;
  if 'financing' = any(p.views) then
    v_team := v_team || jsonb_build_object('financing', exists (
      select 1 from public.team_financing_alignments a where a.team_id = p.team_id and public.team_financing_alignment_complete(a.id)));
  end if;
  if 'checkin' = any(p.views) then
    v_team := v_team || jsonb_build_object('checkin_last', (
      select max(coalesce(c.closed_at, c.started_at)) from public.team_check_ins c
      where c.team_id = p.team_id and c.status <> 'skipped' and public.team_check_in_complete(c.id)));
  end if;
  if 'testproject' = any(p.views) then
    v_team := v_team || jsonb_build_object('testproject', exists (
      select 1 from public.relationship_test_projects tp join public.relationships r on r.id = tp.relationship_id
      where tp.status in ('active', 'closed')
        and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = r.user_a_id)
        and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = r.user_b_id)));
  end if;

  return jsonb_build_object('active', true, 'views', to_jsonb(p.views), 'members', v_members, 'team', v_team);
end;
$$;
revoke all on function public.get_program_team_checklist(uuid) from public, anon;
grant execute on function public.get_program_team_checklist(uuid) to authenticated;

commit;
