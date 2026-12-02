-- ---------------------------------------------------------------------------
-- Emotionale Kompetenzen im Programm (02.12.2026, Entscheidung Maria) + Korrektur am Programmablauf
-- ---------------------------------------------------------------------------
--
-- Entscheidung: Emotionale Kompetenzen koennen als OPTIONALER Schritt in den Programmablauf. Der Accelerator sieht die Ergebnisse, die
-- Zustimmung beim Beitritt nennt das ausdruecklich, und alle Seiten sagen deutlich "Beta / Testphase". Zweck bleibt: darueber sprechen,
-- im Programm begleiten - nie Auswahl, Aufnahme oder Geld (steht im Zweckhinweis der Programmsicht).
--
-- GRENZE (Zusagen an die Nutzerinnen und Nutzer, schon gegeben): Block 8 (Belastung und Erholung, ec_strain_answers) und VER ("Was du
-- zu Vertrauen beitraegst") gehen NIE an ein Programm - der Einwilligungstext zu Block 8 sagt "geht in keine Freigabe an dein Team oder
-- an ein Programm", die Teamfreigabe sagt "bleiben immer bei dir". Auch die Kontrollfragen (QC) nicht. Das Programm sieht genau die
-- sechs Bereiche, die auch im Team teilbar sind: WAHR, REG, KON, FB, REF, UNS - aus dem juengsten abgeschlossenen Durchgang.
--
-- KORREKTUR (Programmablauf, 20270604120000): Stimmten alle einem spaeter hinzugenommenen Bereich zu, kam er zwar in team_programs.views,
-- aber program_viewer_sees prueft zusaetzlich die Zustimmungsliste jeder Person (team_program_consents.views). Der Bereich blieb deshalb
-- trotz Zustimmung zu. Jetzt wird er auch dort ergaenzt - fuer alle aktuellen Mitglieder, die ihm (nachweislich) zugestimmt haben.
-- ---------------------------------------------------------------------------
begin;

-- 1. Neuer Bereich 'emotional' (die Liste wird nur laenger; bestehende Zeilen bleiben gueltig).
create or replace function public.program_view_keys()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['work','capability','strengths','direction','values','background','venture',
               'team_compare','venture_compare','setup','financing','testproject','checkin','emotional']::text[];
$$;

-- Im Ablauf nur optional ("wer moechte").
alter table public.program_flow_steps add constraint program_flow_steps_emotional_optional
  check (view_key <> 'emotional' or not required);

-- 2. Schritt "gemacht?" kennt den neuen Bereich.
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
    when 'venture' then return public.assessment_shared_run(v_team, p_user, 'venture-alignment-v2-beta1') is not null;
    when 'team_compare' then
      select count(*) into v_count from public.founder_team_members m where m.team_id = v_team;
      return v_count between 2 and 4 and not exists (
        select 1 from public.founder_team_members m where m.team_id = v_team and (
          public.workstyle_current_core_assessment(m.user_id) is null
          or not exists (select 1 from public.team_shares s where s.team_id = v_team and s.owner_user_id = m.user_id and s.revoked_at is null)));
    when 'venture_compare' then return public.assessment_team_ready(v_team, 'venture-alignment-v2-beta1');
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

-- 3. Korrektur: Zustimmung zu einem spaeter hinzugenommenen Bereich steht auch in der Zustimmungsliste der Person.
create or replace function public.program_apply_view_consents(p_program_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.team_programs%rowtype; v_flow text[]; v_add text[];
begin
  select * into p from public.team_programs where id = p_program_id;
  if not found or p.status = 'ended' then return; end if;
  v_flow := public.program_flow_views(p.org_id);
  select coalesce(array_agg(k), '{}') into v_add
  from unnest(v_flow) k
  where not (k = any (p.views))
    and not exists (
      select 1 from public.founder_team_members m where m.team_id = p.team_id
        and not exists (select 1 from public.team_program_view_consents c
                        where c.program_id = p.id and c.founder_user_id = m.user_id and c.view_key = k));
  if cardinality(v_add) > 0 then
    perform public.program_set_views(p.id, p.views || v_add);
    update public.team_program_consents c
    set views = (select coalesce(array_agg(x order by array_position(public.program_view_keys(), x)), '{}')
                 from (select distinct unnest(coalesce(c.views, p.views) || v_add) x) y)
    where c.program_id = p.id
      and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = c.founder_user_id);
  end if;
end $$;
revoke all on function public.program_apply_view_consents(uuid) from public, anon, authenticated;

-- 4. Lesen fuer das Programm: nur mit Zustimmung (program_viewer_sees), nur die sechs teilbaren Bereiche, nie Block 8, VER, QC.
create function public.get_program_person_emotional(p_person_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_run uuid; v_at timestamptz;
begin
  if not public.program_viewer_sees(p_person_id, 'emotional') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  v_run := public.ec_latest_submitted_run(p_person_id);
  if v_run is null then return jsonb_build_object('submitted_at', null, 'answers', '[]'::jsonb); end if;
  select submitted_at into v_at from public.ec_runs where id = v_run;
  return jsonb_build_object('submitted_at', v_at, 'answers', coalesce((
    select jsonb_agg(jsonb_build_object('item_key', a.item_key, 'item_version', a.item_version, 'scale_value', a.scale_value,
      'most_option', a.most_option, 'least_option', a.least_option, 'did_not_occur', a.did_not_occur) order by a.item_key)
    from public.ec_answers a
    join public.ec_item_versions i on i.instrument_id = 'founder-emotional-competence-v1' and i.item_key = a.item_key and i.item_version = a.item_version
    where a.run_id = v_run and i.definition ->> 'area' in ('WAHR','REG','KON','FB','REF','UNS')), '[]'::jsonb));
end $$;
revoke all on function public.get_program_person_emotional(uuid) from public, anon;
grant execute on function public.get_program_person_emotional(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
