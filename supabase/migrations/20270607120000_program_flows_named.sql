-- ---------------------------------------------------------------------------
-- Benannte Programmablaeufe je Batch (02.12.2026, Entscheidung Maria)
-- ---------------------------------------------------------------------------
--
-- Bisher hatte eine Organisation EINEN Ablauf; aenderte man ihn, betraf das alle Teams, auch fruehere Batches. Jetzt gibt es mehrere
-- Ablaeufe mit Namen ("Standard", "Batch 2027/1" ...). Beim Erzeugen eines Codes oder Teamlinks waehlt man einen; bei offenen Codes und
-- noch nicht eingeloesten Links laesst er sich wechseln. Ein Team bleibt an dem Ablauf, ueber den es gekommen ist (team_programs.flow_id).
-- Aendert man einen Ablauf, betrifft das nur die Codes, Links und Teams dieses Ablaufs.
--
-- Bestehendes bleibt gleich: Die bisherigen Schritte werden der Ablauf "Standard" (is_default). Codes, Links und Teams ohne eigenen
-- Ablauf (flow_id null) gehoeren zum Standard - genau wie bisher.
-- Zustimmung bleibt die Grenze (wie 20270604120000): herausnehmen wirkt sofort, hinzunehmen erst nach Zustimmung aller.
-- ---------------------------------------------------------------------------
begin;

create table public.program_flows (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.advisor_orgs(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index program_flows_one_default on public.program_flows (org_id) where is_default;
create unique index program_flows_name_unique on public.program_flows (org_id, lower(btrim(name)));
comment on table public.program_flows is 'Benannte Programmablaeufe einer Organisation (z. B. je Batch). Genau einer ist der Standard.';
alter table public.program_flows enable row level security;
revoke all on public.program_flows from public, anon, authenticated;
grant select on public.program_flows to authenticated;
create policy program_flows_select_org on public.program_flows for select to authenticated using (public.is_advisor_org_member(org_id));

-- Bisherige Schritte werden der Ablauf "Standard".
insert into public.program_flows (org_id, name, is_default)
select distinct s.org_id, 'Standard', true from public.program_flow_steps s;
alter table public.program_flow_steps add column flow_id uuid references public.program_flows(id) on delete cascade;
update public.program_flow_steps s set flow_id = f.id from public.program_flows f where f.org_id = s.org_id and f.is_default;
alter table public.program_flow_steps alter column flow_id set not null;
alter table public.program_flow_steps drop constraint program_flow_steps_pkey;
alter table public.program_flow_steps add primary key (flow_id, view_key);

alter table public.team_program_codes add column flow_id uuid references public.program_flows(id) on delete set null;
alter table public.team_program_invites add column flow_id uuid references public.program_flows(id) on delete set null;
alter table public.team_programs add column flow_id uuid references public.program_flows(id) on delete set null;

-- ---------------------------------------------------------------------------
-- Helfer (intern)
-- ---------------------------------------------------------------------------
create function public.program_default_flow(p_org_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select f.id from public.program_flows f where f.org_id = p_org_id and f.is_default;
$$;
revoke all on function public.program_default_flow(uuid) from public, anon, authenticated;

-- Der Ablauf eines Programms: der eigene, sonst der Standard der Organisation.
create function public.program_flow_of(p_program_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(tp.flow_id, public.program_default_flow(tp.org_id)) from public.team_programs tp where tp.id = p_program_id;
$$;
revoke all on function public.program_flow_of(uuid) from public, anon, authenticated;

create function public.program_flow_views_of_flow(p_flow_id uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(k order by array_position(public.program_view_keys(), k)), '{}')
  from (select s.view_key as k from public.program_flow_steps s where s.flow_id = p_flow_id) x;
$$;
revoke all on function public.program_flow_views_of_flow(uuid) from public, anon, authenticated;

-- Kompatibel: "der Ablauf der Organisation" ist ihr Standard.
create or replace function public.program_flow_views(p_org_id uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select public.program_flow_views_of_flow(public.program_default_flow(p_org_id));
$$;

-- ---------------------------------------------------------------------------
-- Lesen
-- ---------------------------------------------------------------------------
create function public.get_program_flows(p_org_id uuid)
returns table (flow_id uuid, name text, is_default boolean, steps integer, teams integer, entries integer)
language sql stable security definer set search_path = '' as $$
  select f.id, f.name, f.is_default,
         (select count(*)::integer from public.program_flow_steps s where s.flow_id = f.id),
         (select count(*)::integer from public.team_programs tp where tp.org_id = f.org_id and tp.status <> 'ended'
            and coalesce(tp.flow_id, public.program_default_flow(tp.org_id)) = f.id),
         (select count(*)::integer from public.team_program_codes c where c.org_id = f.org_id and c.status = 'active' and c.expires_at > pg_catalog.now()
            and coalesce(c.flow_id, public.program_default_flow(c.org_id)) = f.id)
         + (select count(*)::integer from public.team_program_invites i where i.org_id = f.org_id and i.status = 'open' and i.expires_at > pg_catalog.now()
            and coalesce(i.flow_id, public.program_default_flow(i.org_id)) = f.id)
  from public.program_flows f
  where f.org_id = p_org_id and public.is_advisor_org_member(p_org_id)
  order by f.is_default desc, f.created_at;
$$;
revoke all on function public.get_program_flows(uuid) from public, anon;
grant execute on function public.get_program_flows(uuid) to authenticated;

create function public.get_program_flow_steps(p_flow_id uuid)
returns table (view_key text, step_order integer, required boolean, due_on date)
language sql stable security definer set search_path = '' as $$
  select s.view_key, s.step_order, s.required, s.due_on
  from public.program_flow_steps s join public.program_flows f on f.id = s.flow_id
  where s.flow_id = p_flow_id and public.is_advisor_org_member(f.org_id)
  order by s.step_order;
$$;
revoke all on function public.get_program_flow_steps(uuid) from public, anon;
grant execute on function public.get_program_flow_steps(uuid) to authenticated;

-- Kompatibel: der Standard-Ablauf.
create or replace function public.get_program_flow(p_org_id uuid)
returns table (view_key text, step_order integer, required boolean, due_on date)
language sql stable security definer set search_path = '' as $$
  select s.view_key, s.step_order, s.required, s.due_on
  from public.program_flow_steps s
  where s.flow_id = public.program_default_flow(p_org_id) and public.is_advisor_org_member(p_org_id)
  order by s.step_order;
$$;

-- ---------------------------------------------------------------------------
-- Anlegen, speichern, zuordnen, loeschen
-- ---------------------------------------------------------------------------
-- Neuer Ablauf als Kopie (eines anderen oder des Standards). Der erste Ablauf einer Organisation wird ihr Standard.
create function public.create_program_flow(p_org_id uuid, p_name text, p_copy_from uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_source uuid;
begin
  if auth.uid() is null or not public.org_has_right(p_org_id, 'teams') then
    raise exception 'advisor_org_owner_required' using errcode = '42501';
  end if;
  if p_copy_from is not null and not exists (select 1 from public.program_flows f where f.id = p_copy_from and f.org_id = p_org_id) then
    raise exception 'program_flow_not_found' using errcode = '22023';
  end if;
  v_source := coalesce(p_copy_from, public.program_default_flow(p_org_id));
  insert into public.program_flows (org_id, name, is_default)
  values (p_org_id, btrim(coalesce(p_name, '')), public.program_default_flow(p_org_id) is null)
  returning id into v_id;
  insert into public.program_flow_steps (org_id, flow_id, view_key, step_order, required, due_on, updated_by)
  select p_org_id, v_id, s.view_key, s.step_order, s.required, s.due_on, auth.uid()
  from public.program_flow_steps s where s.flow_id = v_source;
  return v_id;
end $$;
revoke all on function public.create_program_flow(uuid, text, uuid) from public, anon;
grant execute on function public.create_program_flow(uuid, text, uuid) to authenticated;

-- Schritte (und Name) eines Ablaufs speichern. Wirkt auf offene Codes und Links DIESES Ablaufs und auf seine laufenden Teams.
create function public.save_program_flow_steps(p_flow_id uuid, p_name text, p_steps jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  f public.program_flows%rowtype;
  v_views text[];
  v_count integer;
  p record;
begin
  select * into f from public.program_flows where id = p_flow_id;
  if not found or auth.uid() is null or not public.org_has_right(f.org_id, 'teams') then
    raise exception 'advisor_org_owner_required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_steps) <> 'array' or jsonb_array_length(p_steps) = 0 then
    raise exception 'program_views_empty' using errcode = '22023';
  end if;
  select coalesce(array_agg(e ->> 'view'), '{}'), count(distinct e ->> 'view') into v_views, v_count from jsonb_array_elements(p_steps) e;
  if v_count <> cardinality(v_views) then raise exception 'program_flow_duplicate' using errcode = '22023'; end if;
  if not v_views <@ public.program_view_keys() then raise exception 'program_view_unknown' using errcode = '22023'; end if;
  if 'team_compare' = any (v_views) and not 'work' = any (v_views) then
    raise exception 'program_flow_team_compare_needs_work' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_steps) e
             where nullif(e ->> 'due_on', '') is not null and coalesce((e ->> 'required')::boolean, true) = false) then
    raise exception 'program_flow_due_only_required' using errcode = '22023';
  end if;
  if nullif(btrim(coalesce(p_name, '')), '') is not null then
    update public.program_flows set name = btrim(p_name), updated_at = pg_catalog.now() where id = f.id;
  end if;

  delete from public.program_flow_steps where flow_id = f.id;
  insert into public.program_flow_steps (org_id, flow_id, view_key, step_order, required, due_on, updated_by)
  select f.org_id, f.id, e ->> 'view', i::integer, coalesce((e ->> 'required')::boolean, true), nullif(e ->> 'due_on', '')::date, auth.uid()
  from jsonb_array_elements(p_steps) with ordinality as x(e, i);

  v_views := public.program_flow_views_of_flow(f.id);
  update public.team_program_codes c set views = v_views, includes_team_report = 'team_compare' = any (v_views)
  where c.org_id = f.org_id and c.status = 'active' and c.expires_at > pg_catalog.now()
    and coalesce(c.flow_id, public.program_default_flow(c.org_id)) = f.id;
  update public.team_program_invites i set views = v_views, includes_team_report = 'team_compare' = any (v_views)
  where i.org_id = f.org_id and i.status = 'open' and i.expires_at > pg_catalog.now()
    and coalesce(i.flow_id, public.program_default_flow(i.org_id)) = f.id;

  for p in select * from public.team_programs tp where tp.org_id = f.org_id and tp.status <> 'ended' and public.program_flow_of(tp.id) = f.id loop
    if not p.views <@ v_views then
      perform public.program_set_views(p.id, array(select k from unnest(p.views) k where k = any (v_views)));
    end if;
    if exists (select 1 from unnest(v_views) k where not (k = any (p.views))) then
      insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
      select m.user_id, null, 'program_views_requested', p.id, '/programm'
      from public.founder_team_members m where m.team_id = p.team_id
      on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
    end if;
  end loop;
  return jsonb_build_object('views', to_jsonb(v_views));
end $$;
revoke all on function public.save_program_flow_steps(uuid, text, jsonb) from public, anon;
grant execute on function public.save_program_flow_steps(uuid, text, jsonb) to authenticated;

-- Kompatibel: "den Ablauf speichern" = den Standard speichern (legt ihn an, wenn es noch keinen gibt).
create or replace function public.save_program_flow(p_org_id uuid, p_steps jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_flow uuid;
begin
  if auth.uid() is null or not public.org_has_right(p_org_id, 'teams') then
    raise exception 'advisor_org_owner_required' using errcode = '42501';
  end if;
  v_flow := public.program_default_flow(p_org_id);
  if v_flow is null then
    insert into public.program_flows (org_id, name, is_default) values (p_org_id, 'Standard', true) returning id into v_flow;
  end if;
  return public.save_program_flow_steps(v_flow, null, p_steps);
end $$;

-- Einem offenen Code oder einem noch nicht eingeloesten Link einen Ablauf zuordnen: er bietet ab dann dessen Bereiche an.
create function public.assign_program_flow(p_kind text, p_entry_id uuid, p_flow_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_views text[];
begin
  select org_id into v_org from public.program_flows where id = p_flow_id;
  if v_org is null or auth.uid() is null or not public.org_has_right(v_org, 'teams') then
    raise exception 'advisor_org_owner_required' using errcode = '42501';
  end if;
  v_views := public.program_flow_views_of_flow(p_flow_id);
  if cardinality(v_views) = 0 then raise exception 'program_views_empty' using errcode = '22023'; end if;
  if p_kind = 'code' then
    update public.team_program_codes set flow_id = p_flow_id, views = v_views, includes_team_report = 'team_compare' = any (v_views)
    where id = p_entry_id and org_id = v_org and status = 'active';
  elsif p_kind = 'invite' then
    update public.team_program_invites set flow_id = p_flow_id, views = v_views, includes_team_report = 'team_compare' = any (v_views)
    where id = p_entry_id and org_id = v_org and status = 'open' and team_id is null;
  else
    raise exception 'program_flow_kind_unknown' using errcode = '22023';
  end if;
  if not found then raise exception 'program_flow_entry_not_open' using errcode = '22023'; end if;
end $$;
revoke all on function public.assign_program_flow(text, uuid, uuid) from public, anon;
grant execute on function public.assign_program_flow(text, uuid, uuid) to authenticated;

-- Loeschen nur, wenn ihn nichts mehr nutzt und er nicht der Standard ist.
create function public.delete_program_flow(p_flow_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare f public.program_flows%rowtype;
begin
  select * into f from public.program_flows where id = p_flow_id;
  if not found or auth.uid() is null or not public.org_has_right(f.org_id, 'teams') then
    raise exception 'advisor_org_owner_required' using errcode = '42501';
  end if;
  if f.is_default then raise exception 'program_flow_is_default' using errcode = '22023'; end if;
  if exists (select 1 from public.team_programs where flow_id = f.id and status <> 'ended')
     or exists (select 1 from public.team_program_codes where flow_id = f.id and status = 'active' and expires_at > pg_catalog.now())
     or exists (select 1 from public.team_program_invites where flow_id = f.id and status = 'open' and expires_at > pg_catalog.now()) then
    raise exception 'program_flow_in_use' using errcode = '22023';
  end if;
  delete from public.program_flows where id = f.id;
end $$;
revoke all on function public.delete_program_flow(uuid) from public, anon;
grant execute on function public.delete_program_flow(uuid) to authenticated;

-- Listen fuer die Organisation: welcher Ablauf an welchem Code bzw. Link haengt.
drop function public.list_team_program_codes(uuid);
create function public.list_team_program_codes(p_org_id uuid)
returns table (
  code_id uuid, label text, code text, uses integer, max_uses integer, expires_at timestamptz,
  status text, accounts integer, program_ends_at timestamptz, includes_team_report boolean, views text[], flow_id uuid
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.label, c.code, c.uses, c.max_uses, c.expires_at,
         case when c.status = 'active' and c.expires_at <= pg_catalog.now() then 'expired' else c.status end,
         (select count(*)::integer from public.team_program_code_arrivals a where a.code_id = c.id),
         c.program_ends_at, c.includes_team_report, c.views, coalesce(c.flow_id, public.program_default_flow(c.org_id))
  from public.team_program_codes c
  where c.org_id = p_org_id and public.org_has_right(p_org_id, 'teams')
  order by c.created_at desc;
$$;
revoke all on function public.list_team_program_codes(uuid) from public, anon;
grant execute on function public.list_team_program_codes(uuid) to authenticated;

drop function public.list_team_program_invites(uuid);
create function public.list_team_program_invites(p_org_id uuid)
returns table (
  invite_id uuid, label text, status text, created_at timestamptz, expires_at timestamptz,
  program_ends_at timestamptz, includes_team_report boolean, team_formed boolean, member_count integer, flow_id uuid
)
language sql stable security definer set search_path = '' as $$
  select i.id, i.label, i.status, i.created_at, i.expires_at, i.program_ends_at, i.includes_team_report,
         i.team_id is not null,
         coalesce((select count(*)::integer from public.founder_team_members m where m.team_id = i.team_id), 0),
         coalesce(i.flow_id, public.program_default_flow(i.org_id))
  from public.team_program_invites i
  where i.org_id = p_org_id and public.org_has_right(p_org_id, 'teams')
  order by i.created_at desc;
$$;
revoke all on function public.list_team_program_invites(uuid) from public, anon;
grant execute on function public.list_team_program_invites(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Bestehende Funktionen: Ablauf je Programm statt je Organisation; Beitritt merkt sich den Ablauf (sonst wortgleich)
-- ---------------------------------------------------------------------------
create or replace function public.get_my_program_flow()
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
      and exists (select 1 from public.program_flow_steps s where s.flow_id = public.program_flow_of(pr.id))
    order by pr.created_at
  loop
    select coalesce(jsonb_agg(jsonb_build_object(
      'view', s.view_key, 'required', s.required, 'due_on', s.due_on,
      'done', public.program_step_done(p.id, v_me, s.view_key)
    ) order by s.step_order), '[]'::jsonb)
    into v_steps
    from public.program_flow_steps s
    where s.flow_id = public.program_flow_of(p.id) and s.view_key = any (p.views);

    -- Neu hinzugenommene Bereiche: brauchen die eigene Zustimmung (oder warten noch auf andere).
    select coalesce(jsonb_agg(jsonb_build_object(
      'view', s.view_key,
      'mine', exists (select 1 from public.team_program_view_consents c
                      where c.program_id = p.id and c.founder_user_id = v_me and c.view_key = s.view_key)
    ) order by s.step_order), '[]'::jsonb)
    into v_pending
    from public.program_flow_steps s
    where s.flow_id = public.program_flow_of(p.id) and not (s.view_key = any (p.views));

    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'program_id', p.id, 'team_id', p.team_id, 'team_name', p.team_name, 'org_name', p.org_name,
      'i_approved', p.i_approved, 'is_active', p.is_active, 'today', public.berlin_today(),
      'steps', v_steps, 'pending', v_pending
    ));
  end loop;
  return v_out;
end $$;

create or replace function public.get_program_flow_status(p_program_id uuid)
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
  where s.flow_id = public.program_flow_of(p.id) and s.view_key = any (p.views);
  select max(created_at) into v_last from public.program_step_nudges where program_id = p.id;
  return jsonb_build_object('active', true, 'steps', v_steps, 'last_nudge', v_last, 'today', public.berlin_today());
end $$;

create or replace function public.nudge_program_team(p_program_id uuid)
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
    where s.flow_id = public.program_flow_of(p.id) and s.required and s.view_key = any (p.views)
      and not public.program_step_done(p.id, m.user_id, s.view_key))
  on conflict do nothing;
  return query
  select n.recipient_user_id, public.wants_email_channel(n.recipient_user_id, 'program_update')
  from public.in_app_notices n
  where n.kind = 'program_step_nudge' and n.subject_id = v_nudge
    and public.wants_email_notification(n.recipient_user_id, 'program_update');
end $$;

create or replace function public.prepare_program_step_reminders(p_limit integer default 200)
returns table (recipient_user_id uuid, program_id uuid, wants_email boolean)
language plpgsql security definer set search_path = '' as $$
declare r record; v_id uuid; v_today date := public.berlin_today(); v_n integer := 0;
begin
  for r in
    select tp.id as pid, m.user_id, s.view_key, s.due_on,
           case when s.due_on = v_today then 'day' else 'week' end as stage
    from public.program_flow_steps s
    join public.team_programs tp on tp.org_id = s.org_id and s.flow_id = public.program_flow_of(tp.id) and tp.status <> 'ended' and tp.access_ends_at > pg_catalog.now()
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

create or replace function public.consent_team_program_views(p_program_id uuid, p_views text[], p_text_version text default null)
returns text[]
language plpgsql security definer set search_path = '' as $$
declare p public.team_programs%rowtype; v_flow text[];
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode = '42501'; end if;
  select * into p from public.team_programs where id = p_program_id and status <> 'ended';
  if not found or not exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = auth.uid()) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;
  v_flow := public.program_flow_views_of_flow(public.program_flow_of(p.id));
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

create or replace function public.program_apply_view_consents(p_program_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.team_programs%rowtype; v_flow text[]; v_add text[];
begin
  select * into p from public.team_programs where id = p_program_id;
  if not found or p.status = 'ended' then return; end if;
  v_flow := public.program_flow_views_of_flow(public.program_flow_of(p.id));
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

create or replace function public.start_team_program_by_code(p_code text, p_team_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_code public.team_program_codes%rowtype;
  v_program uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.team_program_code_may_try() then
    return null;
  end if;
  if not exists (
    select 1 from public.founder_team_members m
    join public.founder_teams t on t.id = m.team_id and t.archived_at is null
    where m.team_id = p_team_id and m.user_id = v_user
  ) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;

  select * into v_code from public.team_program_codes c
  where c.code = upper(btrim(coalesce(p_code, '')))
    and c.status = 'active' and c.expires_at > pg_catalog.now() and c.uses < c.max_uses
    and c.program_ends_at > pg_catalog.now()
    and exists (select 1 from public.advisor_orgs o where o.id = c.org_id and o.status = 'active')
  for update;
  if not found then
    insert into public.team_program_code_attempts (user_id) values (v_user);
    return null;
  end if;
  if exists (select 1 from public.team_programs p where p.org_id = v_code.org_id and p.team_id = p_team_id and p.status <> 'ended') then
    raise exception 'team_program_already_in' using errcode = '23505';
  end if;

  insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report, includes_setup, views, flow_id)
  values (v_code.org_id, p_team_id, v_user, v_code.program_ends_at, 'team_compare' = any(v_code.views), 'setup' = any(v_code.views), v_code.views, v_code.flow_id)
  returning id into v_program;
  insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
  values (v_program, v_user, v_code.views, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''));
  update public.team_program_codes set uses = uses + 1 where id = v_code.id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, v_user, 'program_invited', v_program, '/programm'
  from public.founder_team_members m
  where m.team_id = p_team_id and m.user_id <> v_user
  on conflict do nothing;

  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$$;

create or replace function public.start_team_program(p_token_hash text, p_team_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_invite public.team_program_invites%rowtype;
  v_program uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.founder_team_members m
    join public.founder_teams t on t.id = m.team_id and t.archived_at is null
    where m.team_id = p_team_id and m.user_id = v_user
  ) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;

  select * into v_invite from public.team_program_invites
  where token_hash = p_token_hash and status = 'open' and expires_at > pg_catalog.now()
  for update;
  if not found
     or not exists (select 1 from public.advisor_orgs o where o.id = v_invite.org_id and o.status = 'active') then
    raise exception 'team_program_invite_invalid' using errcode = '22023';
  end if;

  insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report, includes_setup, views, flow_id)
  values (v_invite.org_id, p_team_id, v_user, v_invite.program_ends_at, 'team_compare' = any(v_invite.views), 'setup' = any(v_invite.views), v_invite.views, v_invite.flow_id)
  returning id into v_program;

  insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
  values (v_program, v_user, v_invite.views, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''));
  update public.team_program_invites
  set status = 'used', used_at = pg_catalog.now(), used_by_user_id = v_user
  where id = v_invite.id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, v_user, 'program_invited', v_program, '/programm'
  from public.founder_team_members m
  where m.team_id = p_team_id and m.user_id <> v_user
  on conflict do nothing;

  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$$;

create or replace function public.join_team_program_invite(p_token_hash text, p_team_name text, p_share_text_version text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_invite public.team_program_invites%rowtype;
  v_team uuid;
  v_program uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if nullif(pg_catalog.btrim(coalesce(p_share_text_version, '')), '') is null then
    raise exception 'team_share_consent_required' using errcode = '22023';
  end if;
  select * into v_invite from public.team_program_invites
  where token_hash = p_token_hash and status = 'open' and expires_at > pg_catalog.now()
  for update;
  if not found
     or not exists (select 1 from public.advisor_orgs o where o.id = v_invite.org_id and o.status = 'active') then
    raise exception 'team_program_invite_invalid' using errcode = '22023';
  end if;

  select t.id into v_team from public.founder_teams t where t.id = v_invite.team_id and t.archived_at is null;

  if v_team is null then
    -- Erste Person: Team anlegen (Name aus dem Link, sonst der eingegebene), Programm starten wie beim Code, Team-Ja.
    perform public.program_ensure_founder_role(v_user);
    v_team := public.program_create_team(v_user, left(coalesce(nullif(btrim(v_invite.label), ''), p_team_name), 60));
    insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report, includes_setup, views, flow_id)
    values (v_invite.org_id, v_team, v_user, v_invite.program_ends_at, 'team_compare' = any(v_invite.views), 'setup' = any(v_invite.views), v_invite.views, v_invite.flow_id)
    returning id into v_program;
    insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
    values (v_program, v_user, v_invite.views, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''));
    update public.team_program_invites
    set team_id = v_team, used_at = coalesce(used_at, pg_catalog.now()), used_by_user_id = coalesce(used_by_user_id, v_user)
    where id = v_invite.id;
    perform public.consent_team_share_on_join(v_team, p_share_text_version);
    perform public.team_program_try_activate(v_program);
    return v_program;
  end if;

  -- Weitere Personen: genau diesem Team beitreten. Das Programm muss noch laufen.
  select p.id into v_program from public.team_programs p
  where p.org_id = v_invite.org_id and p.team_id = v_team and p.status <> 'ended'
  order by p.created_at desc limit 1;
  if v_program is null then
    raise exception 'team_program_invite_invalid' using errcode = '22023';
  end if;
  if not exists (select 1 from public.founder_team_members m where m.team_id = v_team and m.user_id = v_user) then
    if (select count(*) from public.founder_team_members m where m.team_id = v_team) >= 4 then
      raise exception 'team_program_team_full' using errcode = '23514';
    end if;
    perform public.program_ensure_founder_role(v_user);
    insert into public.founder_team_members (team_id, user_id) values (v_team, v_user);
    -- Nur beim tatsaechlichen Beitritt: das Team-Ja mit der gezeigten Textfassung.
    perform public.consent_team_share_on_join(v_team, p_share_text_version);
  end if;
  insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
  values (v_program, v_user, (select p.views from public.team_programs p where p.id = v_program),
          nullif(pg_catalog.current_setting('app.consent_text_version', true), ''))
  on conflict do nothing;
  update public.in_app_notices set read_at = coalesce(read_at, pg_catalog.now())
  where recipient_user_id = v_user and kind = 'program_invited' and subject_id = v_program;
  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$$;

notify pgrst, 'reload schema';
commit;
