begin;

-- ---------------------------------------------------------------------------
-- Venture Alignment v2 (Beta 2) - die neue Fassung der Vorhaben-Fragen (07.12.2026)
-- ---------------------------------------------------------------------------
--
-- Konzept: https://claude.ai/artifact/HrMfKGxjL894MscA119H28 (Probelauf HIT Campus, Tims Rückmeldung).
-- Neu: Ausgangslage (A01 seit wann dabei, A02 berufliche Haupttätigkeit), Stunden als feste Stufen (C07 jetzt,
-- C08 als Haupttätigkeit, C09 von den anderen erwartet), Haupttätigkeit nach Lage (C10, C11), Erwartungen an die
-- anderen (C05 ab wann hauptberuflich, C06 mehr Zeit als die anderen). Alle übrigen Fragen sind wörtlich aus Beta 1
-- und lassen sich per Klick übernehmen (nie still).
--
-- ADDITIV FÜR DIE DATEN: Beta 1 bleibt unverändert gespeichert, mit ihrer eigenen Zeile in
-- `assessment_share_instruments`. Vergleichbar ist weiter nur die exakt gleiche Instrument-ID.
--
-- EINE STELLE ZUM WECHSELN: `current_venture_instrument()` sagt, welche Fassung die Begleitung im Programm liest
-- (Vergleich, Personenansicht, Checkliste, eigene Aufgaben, erledigte Schritte). Die fünf Funktionen unten sind
-- ihre neueste Fassung, nur die feste Kennung `venture-alignment-v2-beta1` ist durch diese Funktion ersetzt.
-- Im Code: `VENTURE_ALIGNMENT_BETA_INSTRUMENT_ID` (instruments.ts).
--
-- PFLICHT UND ANSCHLUSS: Pflicht sind die 22 Fragen, die alle bekommen. C08, C10 und C11 gelten nur je nach
-- Ausgangslage (A02); sie sind erlaubt und team-sichtbar, aber nicht Pflicht - das prüft die Anwendung mit derselben
-- Regel wie die Oberfläche. M01p und M02p bleiben privat und erreichen nie den Team- oder Programm-Lesepfad.
-- ---------------------------------------------------------------------------

insert into public.instruments (id, label, status, introduced_at)
values ('venture-alignment-v2-beta2', 'Venture Alignment v2 (Beta 2)', 'draft', null)
on conflict (id) do nothing;

insert into public.assessment_share_instruments
 (instrument_id, share_family, comparison_family, generic_guard, required_block_ids, allowed_block_ids, team_visible_block_ids)
values
 ('venture-alignment-v2-beta2', 'venture_core', 'venture_alignment_v2', true,
  array['Z01','Z02','Z03','F01','F02','O01','A01','A02','C07','C09','C05','C06','C04','M01','M02','M03','T01','T02','E01','E02','E03','N01'],
  array['Z01','Z02','Z03','F01','F02','O01','A01','A02','C07','C08','C10','C11','C09','C05','C06','C04','M01','M02','M03','T01','T02','E01','E02','E03','N01','M01p','M02p'],
  array['Z01','Z02','Z03','F01','F02','O01','A01','A02','C07','C08','C10','C11','C09','C05','C06','C04','M01','M02','M03','T01','T02','E01','E02','E03','N01']);

create or replace function public.current_venture_instrument() returns text
language sql immutable set search_path = '' as $$
 select 'venture-alignment-v2-beta2'::text
$$;
revoke all on function public.current_venture_instrument() from public, anon, authenticated;
comment on function public.current_venture_instrument() is
 'Die aktuelle Fassung der Vorhaben-Fragen (seit 07.12.2026 Beta 2). Die eine Stelle, an der die Programm-Lesepfade die Fassung wechseln. Im Code: VENTURE_ALIGNMENT_BETA_INSTRUMENT_ID.';

-- get_assessment_team_comparison: neueste Fassung aus 20270526120000_program_views_tools.sql, nur die feste Kennung ersetzt (1x).
create or replace function public.get_assessment_team_comparison(p_team_id uuid, p_instrument_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare people jsonb := '[]'; m record; run uuid; answers jsonb; visible text[];
begin
 if auth.uid() is null or not (
  exists (select 1 from public.founder_team_members x where x.team_id = p_team_id and x.user_id = auth.uid())
  or (p_instrument_id = public.current_venture_instrument() and public.program_team_sees(p_team_id, 'venture_compare'))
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

-- get_my_program_todo: neueste Fassung aus 20270530120000_program_views_hardening.sql, nur die feste Kennung ersetzt (1x).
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
    join public.advisor_orgs o on o.id = pr.org_id and o.status = 'active'
    join public.founder_teams t on t.id = pr.team_id
    where pr.status <> 'ended' and pr.access_ends_at > pg_catalog.now()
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
    v_venture := public.get_assessment_team_readiness(p.team_id, public.current_venture_instrument());
    if 'work' = any(p.views) and 'team_compare' = any(p.views) then
      v_steps := v_steps || jsonb_build_object('work_share', coalesce((v_readiness ->> 'viewer_team_share')::boolean, false));
    end if;
    if 'venture' = any(p.views) then
      v_steps := v_steps || jsonb_build_object('venture', coalesce(v_venture #>> '{own,state}' = 'completed', false));
      -- Das Programm sieht nur die mit dem Team geteilte Fassung: das Teilen gehoert deshalb immer dazu.
      v_steps := v_steps || jsonb_build_object('venture_share', coalesce((v_venture #>> '{own,shared}')::boolean, false));
    end if;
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

-- get_program_person_venture: neueste Fassung aus 20270530120000_program_views_hardening.sql, nur die feste Kennung ersetzt (2x).
create or replace function public.get_program_person_venture(p_person_id uuid, p_team_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_visible text[];
  v_run uuid;
  v_submitted timestamptz;
  v_answers jsonb;
begin
  if auth.uid() is null or p_person_id = auth.uid()
     or not exists (select 1 from public.founder_team_members m where m.team_id = p_team_id and m.user_id = p_person_id)
     or not public.program_team_sees(p_team_id, 'venture') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  select c.team_visible_block_ids into v_visible
  from public.assessment_share_instruments c where c.instrument_id = public.current_venture_instrument();
  v_run := public.assessment_shared_run(p_team_id, p_person_id, public.current_venture_instrument());
  if v_run is null or v_visible is null then
    return null;
  end if;
  select a.submitted_at into v_submitted from public.assessments a where a.id = v_run;
  select coalesce(jsonb_agg(jsonb_build_object('item_key', r.block_id, 'value', r.value, 'missing_reason', r.missing_code) order by r.block_id), '[]')
  into v_answers
  from public.alignment_answers r
  where r.assessment_id = v_run and r.block_id = any(v_visible);
  return jsonb_build_object('person_id', p_person_id, 'submitted_at', v_submitted, 'answers', v_answers);
end;
$$;

-- get_program_team_checklist: neueste Fassung aus 20270530120000_program_views_hardening.sql, nur die feste Kennung ersetzt (2x).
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
  v_count integer;
  v_reason text;
begin
  if not public.is_team_program_staff(p_program_id) then
    raise exception 'team_program_not_staff' using errcode = '42501';
  end if;
  select * into p from public.team_programs where id = p_program_id;

  if not public.can_manage_team_program(p_program_id) then
    select count(*) into v_count from public.founder_team_members m where m.team_id = p.team_id;
    v_reason := case
      when exists (select 1 from public.founder_team_members m where m.team_id = p.team_id
                   and not exists (select 1 from public.team_program_consents c where c.program_id = p.id and c.founder_user_id = m.user_id))
        then 'waiting_consent'
      when v_count < 2 and p.solo_confirmed_at is null then 'solo_unconfirmed'
      else 'closed'
    end;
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
    return jsonb_build_object('active', false, 'reason', v_reason, 'views', to_jsonb(p.views), 'members', v_members, 'team', '{}'::jsonb);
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
      'venture', case when 'venture' = any(p.views) then
        public.assessment_shared_run(p.team_id, m.user_id, public.current_venture_instrument()) is not null end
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
    v_team := v_team || jsonb_build_object('venture_compare', public.assessment_team_ready(p.team_id, public.current_venture_instrument()));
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
      select 1 from public.relationship_test_projects tp
      join public.relationships r on r.id = tp.relationship_id and r.founder_team_id = p.team_id
      where tp.status in ('active', 'closed')
        and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = r.user_a_id)
        and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = r.user_b_id)));
  end if;

  return jsonb_build_object('active', true, 'reason', null, 'views', to_jsonb(p.views), 'members', v_members, 'team', v_team);
end;
$$;

-- program_step_done: neueste Fassung aus 20270605120000_program_emotional.sql, nur die feste Kennung ersetzt (2x).
create or replace function public.program_step_done(p_program_id uuid, p_user uuid, p_view text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_team uuid; v_count integer;
begin
  select team_id into v_team from public.team_programs where id = p_program_id;
  if v_team is null then return false; end if;
  case p_view
    when 'work' then return public.workstyle_current_core_assessment(p_user) is not null;
    when 'capability' then return exists (select 1 from public.person_capability_entries e where e.user_id = p_user);
    when 'strengths' then return exists (select 1 from public.person_strengths s where s.user_id = p_user);
    when 'direction' then return exists (select 1 from public.direction_statements d where d.user_id = p_user);
    when 'values' then return exists (select 1 from public.person_values v where v.user_id = p_user);
    when 'background' then return exists (
      select 1 from public.person_core c where c.user_id = p_user and (
        nullif(btrim(coalesce(c.location_region, '')), '') is not null
        or cardinality(coalesce(c.industries, '{}')) > 0 or cardinality(coalesce(c.expertise, '{}')) > 0));
    when 'venture' then return public.assessment_shared_run(v_team, p_user, public.current_venture_instrument()) is not null;
    when 'team_compare' then
      select count(*) into v_count from public.founder_team_members m where m.team_id = v_team;
      return v_count between 2 and 4 and not exists (
        select 1 from public.founder_team_members m where m.team_id = v_team and (
          public.workstyle_current_core_assessment(m.user_id) is null
          or not exists (select 1 from public.team_shares s where s.team_id = v_team and s.owner_user_id = m.user_id and s.revoked_at is null)));
    when 'venture_compare' then return public.assessment_team_ready(v_team, public.current_venture_instrument());
    when 'setup' then return exists (select 1 from public.founder_team_setup_items i where i.team_id = v_team);
    when 'financing' then return exists (
      select 1 from public.team_financing_alignments a where a.team_id = v_team and public.team_financing_alignment_complete(a.id));
    when 'checkin' then return exists (
      select 1 from public.team_check_ins c where c.team_id = v_team and c.status <> 'skipped' and public.team_check_in_complete(c.id));
    when 'testproject' then return exists (
      select 1 from public.relationship_test_projects tp
      join public.relationships r on r.id = tp.relationship_id and r.founder_team_id = v_team
      where tp.status in ('active', 'closed'));
    -- Emotionale Kompetenzen (20270605120000): gemacht = ein abgeschlossener Durchgang. Liest nur Ja/Nein.
    when 'emotional' then return public.ec_latest_submitted_run(p_user) is not null;
    else return false;
  end case;
end $$;

commit;
