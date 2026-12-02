-- ---------------------------------------------------------------------------
-- Programmablauf: Pflicht, optional, Reihenfolge, Fristen (02.12.2026)
-- ---------------------------------------------------------------------------
--
-- Konzept (von Maria abgenommen): https://claude.ai/artifact/MqiGSfGCJWk6V2QEFfb4GH
--   - EINMAL fuers ganze Programm (je Organisation), nicht je Code. Ohne Ablauf bleibt alles wie bisher (Ankreuzen je Code/Link).
--   - Schritte = Programmbereiche (program_view_keys). Pflicht oder optional, Reihenfolge ist eine EMPFEHLUNG (nichts wird gesperrt).
--   - Frist je Pflichtschritt freiwillig. Folgen: nur Erinnerungen (7 Tage vorher und am Tag; App, Mitteilung, Mail nur mit Opt-in
--     'program_update_email'), nichts wird gesperrt oder geloescht. Der Accelerator sieht "Frist vorbei" und kann einmal je Woche
--     und Team erinnern.
--
-- ZUSTIMMUNG BLEIBT DIE GRENZE:
--   - Was im Ablauf steht (Pflicht und optional), ist die Liste fuer NEUE Teams: offene Codes und Links bekommen sie beim Speichern.
--   - Laufende Programme: herausnehmen wirkt sofort (das Programm sieht weniger). Neu hinzugenommene Bereiche wirken erst, wenn ALLE
--     aktuellen Mitglieder einzeln zugestimmt haben (team_program_view_consents). Bis dahin sieht das Programm sie nicht.
--   - Reihenfolge, Pflicht/optional und Fristen sind Fuehrung, keine Sichtbarkeit: sie gelten sofort fuer alle.
--   - Kein Prozent, kein "x von y", keine Rangfolge; der Accelerator sieht je Team nur erledigt/offen/Frist vorbei.
-- ---------------------------------------------------------------------------
begin;

-- ---------------------------------------------------------------------------
-- 1. Tabellen
-- ---------------------------------------------------------------------------
create table public.program_flow_steps (
  org_id uuid not null references public.advisor_orgs(id) on delete cascade,
  view_key text not null,
  step_order integer not null check (step_order between 1 and 50),
  required boolean not null default true,
  due_on date,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  primary key (org_id, view_key),
  constraint program_flow_steps_view_known check (view_key = any (public.program_view_keys())),
  constraint program_flow_steps_due_only_required check (due_on is null or required)
);
comment on table public.program_flow_steps is
  'Programmablauf einer Organisation: Bereich, Reihenfolge, Pflicht/optional, freiwillige Frist. Schreiben nur ueber save_program_flow.';
alter table public.program_flow_steps enable row level security;
revoke all on public.program_flow_steps from public, anon, authenticated;
grant select on public.program_flow_steps to authenticated;
create policy program_flow_steps_select_org on public.program_flow_steps for select to authenticated
  using (public.is_advisor_org_member(org_id));

-- Zustimmung einer Person zu einem spaeter hinzugenommenen Bereich (je laufendem Programm).
create table public.team_program_view_consents (
  program_id uuid not null references public.team_programs(id) on delete cascade,
  founder_user_id uuid not null references auth.users(id) on delete cascade,
  view_key text not null check (view_key = any (public.program_view_keys())),
  text_version text check (text_version is null or char_length(text_version) <= 80),
  created_at timestamptz not null default now(),
  primary key (program_id, founder_user_id, view_key)
);
alter table public.team_program_view_consents enable row level security;
revoke all on public.team_program_view_consents from public, anon, authenticated;

-- Stempel fuer Fristen-Erinnerungen (je Person, Schritt, Frist und Stufe hoechstens einmal).
create table public.program_step_reminders (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.team_programs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  view_key text not null,
  due_on date not null,
  stage text not null check (stage in ('week', 'day')),
  created_at timestamptz not null default now(),
  constraint program_step_reminders_unique unique (program_id, user_id, view_key, due_on, stage)
);
alter table public.program_step_reminders enable row level security;
revoke all on public.program_step_reminders from public, anon, authenticated;

-- "Erinnern" durch den Accelerator: hoechstens einmal in sieben Tagen je Programm.
create table public.program_step_nudges (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.team_programs(id) on delete cascade,
  sent_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index program_step_nudges_program_idx on public.program_step_nudges (program_id, created_at desc);
alter table public.program_step_nudges enable row level security;
revoke all on public.program_step_nudges from public, anon, authenticated;

-- Neue Hinweisarten (bestehende Liste unveraendert, drei dazu).
alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[
  'contact_request', 'problem_interest', 'approach_interest', 'discovery_intro_request', 'discovery_intro_accepted',
  'read_my_mind_handoff', 'founder_in_the_wild_handoff', 'collaboration_conversation_marker', 'program_update_due',
  'program_invited', 'program_review_requested', 'program_removed', 'program_reward_unlocked', 'org_task_assigned',
  'org_task_comment', 'org_task_due', 'advisor_org_invited', 'advisor_person_invited', 'founder_invited',
  'program_task_assigned', 'program_task_comment', 'connect_thanks', 'program_extension_requested', 'program_ending',
  'program_step_due', 'program_step_nudge', 'program_views_requested'
]::text[]));

-- ---------------------------------------------------------------------------
-- 2. Helfer (intern)
-- ---------------------------------------------------------------------------
-- Bereiche des Ablaufs einer Organisation, in fester Schluesselreihenfolge (wie ueberall in views).
create function public.program_flow_views(p_org_id uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(k order by array_position(public.program_view_keys(), k)), '{}')
  from (select s.view_key as k from public.program_flow_steps s where s.org_id = p_org_id) x;
$$;
revoke all on function public.program_flow_views(uuid) from public, anon, authenticated;

-- Ist ein Schritt fuer diese Person in diesem Programm erledigt? Personenschritte je Person, Teamschritte fuers Team.
-- Haengt NICHT an auth.uid() (laeuft auch im taeglichen Lauf). Liest nur Ja/Nein, nie Inhalte.
create function public.program_step_done(p_program_id uuid, p_user uuid, p_view text) returns boolean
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
    else return false;
  end case;
end $$;
revoke all on function public.program_step_done(uuid, uuid, text) from public, anon, authenticated;

-- Heute in Berlin (Fristen sind Kalendertage).
create function public.berlin_today() returns date
language sql stable set search_path = '' as $$ select (pg_catalog.now() at time zone 'Europe/Berlin')::date $$;
revoke all on function public.berlin_today() from public, anon;
grant execute on function public.berlin_today() to authenticated;

-- Bereiche eines laufenden Programms anpassen (Sichtbarkeit + die beiden alten Schalter).
create function public.program_set_views(p_program_id uuid, p_views text[]) returns void
language sql security definer set search_path = '' as $$
  update public.team_programs
  set views = (select coalesce(array_agg(k order by array_position(public.program_view_keys(), k)), '{}') from (select distinct unnest(p_views) k) x),
      includes_team_report = 'team_compare' = any (p_views),
      includes_setup = 'setup' = any (p_views)
  where id = p_program_id;
$$;
revoke all on function public.program_set_views(uuid, text[]) from public, anon, authenticated;

-- Bereiche, denen alle aktuellen Mitglieder zugestimmt haben, kommen ins Programm.
create function public.program_apply_view_consents(p_program_id uuid) returns void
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
  end if;
end $$;
revoke all on function public.program_apply_view_consents(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Accelerator: Ablauf lesen und speichern
-- ---------------------------------------------------------------------------
create function public.get_program_flow(p_org_id uuid)
returns table (view_key text, step_order integer, required boolean, due_on date)
language sql stable security definer set search_path = '' as $$
  select s.view_key, s.step_order, s.required, s.due_on
  from public.program_flow_steps s
  where s.org_id = p_org_id and public.is_advisor_org_member(p_org_id)
  order by s.step_order;
$$;
revoke all on function public.get_program_flow(uuid) from public, anon;
grant execute on function public.get_program_flow(uuid) to authenticated;

-- p_steps: [{"view":"work","required":true,"due_on":"2027-01-15"}, ...] in der gewuenschten Reihenfolge.
create function public.save_program_flow(p_org_id uuid, p_steps jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_views text[];
  v_count integer;
  p record;
begin
  if auth.uid() is null or not public.org_has_right(p_org_id, 'teams') then
    raise exception 'advisor_org_owner_required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_steps) <> 'array' or jsonb_array_length(p_steps) = 0 then
    raise exception 'program_views_empty' using errcode = '22023';
  end if;
  select coalesce(array_agg(e ->> 'view'), '{}'), count(distinct e ->> 'view') into v_views, v_count
  from jsonb_array_elements(p_steps) e;
  if v_count <> cardinality(v_views) then
    raise exception 'program_flow_duplicate' using errcode = '22023';
  end if;
  if not v_views <@ public.program_view_keys() then
    raise exception 'program_view_unknown' using errcode = '22023';
  end if;
  -- Der Teamvergleich zeigt die Antworten je Person: ohne Arbeitsweise bliebe er fuer das Programm immer zu.
  if 'team_compare' = any (v_views) and not 'work' = any (v_views) then
    raise exception 'program_flow_team_compare_needs_work' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_steps) e
             where nullif(e ->> 'due_on', '') is not null and coalesce((e ->> 'required')::boolean, true) = false) then
    raise exception 'program_flow_due_only_required' using errcode = '22023';
  end if;

  delete from public.program_flow_steps where org_id = p_org_id;
  insert into public.program_flow_steps (org_id, view_key, step_order, required, due_on, updated_by)
  select p_org_id, e ->> 'view', i::integer, coalesce((e ->> 'required')::boolean, true),
         nullif(e ->> 'due_on', '')::date, auth.uid()
  from jsonb_array_elements(p_steps) with ordinality as x(e, i);

  v_views := public.program_flow_views(p_org_id);

  -- Neue Teams: offene Codes und Links zeigen ab jetzt diesen Ablauf (und genau dem stimmt man beim Beitritt zu).
  update public.team_program_codes set views = v_views, includes_team_report = 'team_compare' = any (v_views)
  where org_id = p_org_id and status = 'active' and expires_at > pg_catalog.now();
  update public.team_program_invites set views = v_views, includes_team_report = 'team_compare' = any (v_views)
  where org_id = p_org_id and status = 'open' and expires_at > pg_catalog.now();

  for p in select * from public.team_programs tp where tp.org_id = p_org_id and tp.status <> 'ended' loop
    -- Herausnehmen wirkt sofort: das Programm sieht weniger.
    if not p.views <@ v_views then
      perform public.program_set_views(p.id, array(select k from unnest(p.views) k where k = any (v_views)));
    end if;
    -- Neu hinzugenommen: erst nach eigener Zustimmung aller; die Mitglieder bekommen einen Hinweis.
    if exists (select 1 from unnest(v_views) k where not (k = any (p.views))) then
      insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
      select m.user_id, null, 'program_views_requested', p.id, '/programm'
      from public.founder_team_members m where m.team_id = p.team_id
      on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
    end if;
  end loop;

  return jsonb_build_object('views', to_jsonb(v_views));
end $$;
revoke all on function public.save_program_flow(uuid, jsonb) from public, anon;
grant execute on function public.save_program_flow(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Founder: der eigene Weg je Programm
-- ---------------------------------------------------------------------------
create function public.get_my_program_flow()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  v_out jsonb := '[]'::jsonb;
  p record;
  v_steps jsonb;
  v_pending jsonb;
begin
  if v_me is null then return v_out; end if;
  for p in
    select pr.id, pr.team_id, pr.org_id, pr.views, o.name as org_name, t.name as team_name,
           exists (select 1 from public.team_program_consents c where c.program_id = pr.id and c.founder_user_id = v_me) as i_approved,
           public.team_program_is_active(pr.id) as is_active
    from public.team_programs pr
    join public.advisor_orgs o on o.id = pr.org_id and o.status = 'active'
    join public.founder_teams t on t.id = pr.team_id
    where pr.status <> 'ended' and pr.access_ends_at > pg_catalog.now()
      and exists (select 1 from public.founder_team_members m where m.team_id = pr.team_id and m.user_id = v_me)
      and exists (select 1 from public.program_flow_steps s where s.org_id = pr.org_id)
    order by pr.created_at
  loop
    select coalesce(jsonb_agg(jsonb_build_object(
      'view', s.view_key, 'required', s.required, 'due_on', s.due_on,
      'done', public.program_step_done(p.id, v_me, s.view_key)
    ) order by s.step_order), '[]'::jsonb)
    into v_steps
    from public.program_flow_steps s
    where s.org_id = p.org_id and s.view_key = any (p.views);

    -- Neu hinzugenommene Bereiche: brauchen die eigene Zustimmung (oder warten noch auf andere).
    select coalesce(jsonb_agg(jsonb_build_object(
      'view', s.view_key,
      'mine', exists (select 1 from public.team_program_view_consents c
                      where c.program_id = p.id and c.founder_user_id = v_me and c.view_key = s.view_key)
    ) order by s.step_order), '[]'::jsonb)
    into v_pending
    from public.program_flow_steps s
    where s.org_id = p.org_id and not (s.view_key = any (p.views));

    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'program_id', p.id, 'team_id', p.team_id, 'team_name', p.team_name, 'org_name', p.org_name,
      'i_approved', p.i_approved, 'is_active', p.is_active, 'today', public.berlin_today(),
      'steps', v_steps, 'pending', v_pending
    ));
  end loop;
  return v_out;
end $$;
revoke all on function public.get_my_program_flow() from public, anon;
grant execute on function public.get_my_program_flow() to authenticated;

-- Zustimmung zu neu hinzugenommenen Bereichen (nur solche, die im Ablauf stehen und noch nicht im Programm sind).
create function public.consent_team_program_views(p_program_id uuid, p_views text[], p_text_version text default null)
returns text[]
language plpgsql security definer set search_path = '' as $$
declare p public.team_programs%rowtype; v_flow text[];
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '42501'; end if;
  select * into p from public.team_programs where id = p_program_id and status <> 'ended';
  if not found or not exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = auth.uid()) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;
  v_flow := public.program_flow_views(p.org_id);
  if p_views is null or cardinality(p_views) = 0
     or exists (select 1 from unnest(p_views) k where not (k = any (v_flow)) or k = any (p.views)) then
    raise exception 'program_view_not_requested' using errcode = '22023';
  end if;
  insert into public.team_program_view_consents (program_id, founder_user_id, view_key, text_version)
  select p.id, auth.uid(), k, nullif(btrim(coalesce(p_text_version, '')), '') from unnest(p_views) k
  on conflict do nothing;
  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  values (auth.uid(), 'program_code', p.id, 'granted',
          jsonb_build_object('scope', 'views_extension', 'views', to_jsonb(p_views)), auth.uid(),
          nullif(btrim(coalesce(p_text_version, '')), ''));
  perform public.program_apply_view_consents(p.id);
  update public.in_app_notices set read_at = coalesce(read_at, pg_catalog.now())
  where recipient_user_id = auth.uid() and kind = 'program_views_requested' and subject_id = p.id;
  return (select views from public.team_programs where id = p.id);
end $$;
revoke all on function public.consent_team_program_views(uuid, text[], text) from public, anon;
grant execute on function public.consent_team_program_views(uuid, text[], text) to authenticated;

-- Wer spaeter ins Team kommt, stimmt der dann gueltigen Liste zu; offene Erweiterungen brauchen auch ihn. Wer geht, zaehlt nicht mehr:
-- dann kann eine Erweiterung, die nur noch auf diese Person wartete, wirksam werden.
create function public.apply_program_view_consents_on_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  delete from public.team_program_view_consents c using public.team_programs tp
  where c.program_id = tp.id and tp.team_id = old.team_id and c.founder_user_id = old.user_id;
  for p in select id from public.team_programs where team_id = old.team_id and status <> 'ended' loop
    perform public.program_apply_view_consents(p.id);
  end loop;
  return old;
end $$;
revoke all on function public.apply_program_view_consents_on_leave() from public, anon, authenticated;
create trigger apply_program_view_consents_on_leave after delete on public.founder_team_members
  for each row execute function public.apply_program_view_consents_on_leave();

-- ---------------------------------------------------------------------------
-- 5. Accelerator: Stand je Team (nur erledigt/offen/Frist vorbei, keine Inhalte) und "Erinnern"
-- ---------------------------------------------------------------------------
create function public.get_program_flow_status(p_program_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.team_programs%rowtype; v_steps jsonb; v_last timestamptz;
begin
  if not public.is_team_program_staff(p_program_id) then
    raise exception 'team_program_not_staff' using errcode = '42501';
  end if;
  select * into p from public.team_programs where id = p_program_id;
  -- Nur wenn das Programm offen ist (Zustimmung aller): sonst weiss die Organisation nichts ueber den Stand.
  if not public.can_manage_team_program(p_program_id) then
    return jsonb_build_object('active', false, 'steps', '[]'::jsonb, 'last_nudge', null);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'view', s.view_key, 'required', s.required, 'due_on', s.due_on,
    'open', (select count(*) from public.founder_team_members m
             where m.team_id = p.team_id and not public.program_step_done(p.id, m.user_id, s.view_key)),
    'members', (select count(*) from public.founder_team_members m where m.team_id = p.team_id)
  ) order by s.step_order), '[]'::jsonb)
  into v_steps
  from public.program_flow_steps s
  where s.org_id = p.org_id and s.view_key = any (p.views);
  select max(created_at) into v_last from public.program_step_nudges where program_id = p.id;
  return jsonb_build_object('active', true, 'steps', v_steps, 'last_nudge', v_last, 'today', public.berlin_today());
end $$;
revoke all on function public.get_program_flow_status(uuid) from public, anon;
grant execute on function public.get_program_flow_status(uuid) to authenticated;

-- Erinnern: an alle im Team mit offenem Pflichtschritt. Hoechstens einmal in sieben Tagen je Programm.
create function public.nudge_program_team(p_program_id uuid)
returns table (recipient_user_id uuid, wants_email boolean)
language plpgsql security definer set search_path = '' as $$
declare p public.team_programs%rowtype; v_nudge uuid;
begin
  if auth.uid() is null or not public.can_manage_team_program(p_program_id) then
    raise exception 'team_program_not_staff' using errcode = '42501';
  end if;
  select * into p from public.team_programs where id = p_program_id;
  if exists (select 1 from public.program_step_nudges n where n.program_id = p.id and n.created_at > pg_catalog.now() - interval '7 days') then
    raise exception 'program_nudge_too_soon' using errcode = '22023';
  end if;
  insert into public.program_step_nudges (program_id, sent_by) values (p.id, auth.uid()) returning id into v_nudge;
  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, auth.uid(), 'program_step_nudge', v_nudge, '/programm'
  from public.founder_team_members m
  where m.team_id = p.team_id and exists (
    select 1 from public.program_flow_steps s
    where s.org_id = p.org_id and s.required and s.view_key = any (p.views)
      and not public.program_step_done(p.id, m.user_id, s.view_key))
  on conflict do nothing;
  return query
  select n.recipient_user_id, public.wants_email_channel(n.recipient_user_id, 'program_update')
  from public.in_app_notices n
  where n.kind = 'program_step_nudge' and n.subject_id = v_nudge
    and public.wants_email_notification(n.recipient_user_id, 'program_update');
end $$;
revoke all on function public.nudge_program_team(uuid) from public, anon;
grant execute on function public.nudge_program_team(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Fristen-Erinnerung im taeglichen Lauf (Dienstschluessel): 7 Tage vorher und am Tag, nur offene Pflichtschritte,
--    nur in aktiven Programmen. Stempel vor dem Senden; ein Fehlschlag beim Senden wiederholt nichts.
-- ---------------------------------------------------------------------------
create function public.prepare_program_step_reminders(p_limit integer default 200)
returns table (recipient_user_id uuid, program_id uuid, wants_email boolean)
language plpgsql security definer set search_path = '' as $$
declare r record; v_id uuid; v_today date := public.berlin_today(); v_n integer := 0;
begin
  for r in
    select tp.id as pid, m.user_id, s.view_key, s.due_on,
           case when s.due_on = v_today then 'day' else 'week' end as stage
    from public.program_flow_steps s
    join public.team_programs tp on tp.org_id = s.org_id and tp.status <> 'ended' and tp.access_ends_at > pg_catalog.now()
      and s.view_key = any (tp.views)
    join public.advisor_orgs o on o.id = tp.org_id and o.status = 'active'
    join public.founder_team_members m on m.team_id = tp.team_id
    where s.required and s.due_on in (v_today, v_today + 7)
      and public.team_program_is_active(tp.id)
      and not public.program_step_done(tp.id, m.user_id, s.view_key)
  loop
    exit when v_n >= greatest(coalesce(p_limit, 200), 1);
    v_id := null;
    insert into public.program_step_reminders (program_id, user_id, view_key, due_on, stage)
    values (r.pid, r.user_id, r.view_key, r.due_on, r.stage)
    on conflict on constraint program_step_reminders_unique do nothing
    returning id into v_id;
    continue when v_id is null;
    v_n := v_n + 1;
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (r.user_id, null, 'program_step_due', v_id, '/programm')
    on conflict do nothing;
    if public.wants_email_notification(r.user_id, 'program_update') then
      recipient_user_id := r.user_id; program_id := r.pid;
      wants_email := public.wants_email_channel(r.user_id, 'program_update');
      return next;
    end if;
  end loop;
end $$;
revoke all on function public.prepare_program_step_reminders(integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Datenauskunft (Art. 15/20 DSGVO): die beiden neuen Tabellen mit Personenbezug gehoeren in den Export.
-- ---------------------------------------------------------------------------
create or replace function public.export_my_restricted_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  return jsonb_build_object(
    'network_messages', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.created_at, m.id)
      from public.network_messages m where m.sender_user_id = uid), '[]'::jsonb),
    'network_blocks', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.created_at)
      from public.network_blocks b where b.blocker_user_id = uid), '[]'::jsonb),
    'workstyle_pretest_sessions', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.started_at)
      from public.workstyle_pretest_sessions s
      where s.assessment_id in (select a.id from public.assessments a where a.user_id = uid)), '[]'::jsonb),
    'workstyle_research_responses', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.answered_at, r.item_key)
      from public.workstyle_research_responses r
      where r.assessment_id in (select a.id from public.assessments a where a.user_id = uid)), '[]'::jsonb),
    'team_program_consents', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.approved_at)
      from public.team_program_consents c where c.founder_user_id = uid), '[]'::jsonb),
    'team_program_updates', coalesce((
      select jsonb_agg(to_jsonb(u) order by u.submitted_at)
      from public.team_program_updates u where u.submitted_by_user_id = uid), '[]'::jsonb),
    'team_program_milestones', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.created_at)
      from public.team_program_milestones m where m.created_by_user_id = uid), '[]'::jsonb),
    'team_program_profiles', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.updated_at)
      from public.team_program_profiles p where p.updated_by_user_id = uid), '[]'::jsonb),
    'team_program_org_data', coalesce((
      select jsonb_agg(to_jsonb(d) order by d.updated_at)
      from public.team_program_org_data d where d.updated_by_user_id = uid), '[]'::jsonb),
    'team_check_in_reminders', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.due_on, r.team_id)
      from public.team_check_in_reminders r where r.user_id = uid), '[]'::jsonb),
    'team_program_event_rsvps', coalesce((
      select jsonb_agg(to_jsonb(v) order by v.set_at, v.event_id)
      from public.team_program_event_rsvps v where v.user_id = uid), '[]'::jsonb),
    -- Neu (20270531120000): Emotionale Kompetenzen, die eigenen Durchgaenge und Antworten, auch Block 8.
    'ec_runs', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.started_at, r.id)
      from public.ec_runs r where r.user_id = uid), '[]'::jsonb),
    'ec_answers', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.run_id, a.item_key)
      from public.ec_answers a where a.run_id in (select r.id from public.ec_runs r where r.user_id = uid)), '[]'::jsonb),
    'ec_strain_answers', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.run_id, s.item_key)
      from public.ec_strain_answers s where s.run_id in (select r.id from public.ec_runs r where r.user_id = uid)), '[]'::jsonb),
    -- Neu (20270604120000): Programmablauf, die eigenen Zustimmungen zu neuen Bereichen und die eigenen Erinnerungsstempel.
    'team_program_view_consents', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.created_at, c.view_key)
      from public.team_program_view_consents c where c.founder_user_id = uid), '[]'::jsonb),
    'program_step_reminders', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.created_at, r.view_key)
      from public.program_step_reminders r where r.user_id = uid), '[]'::jsonb)
  );
end $$;

notify pgrst, 'reload schema';
commit;
