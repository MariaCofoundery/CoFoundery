-- ---------------------------------------------------------------------------
-- "Neu bei deinen Teams": Hinweise fuer die Programm-Begleitung (02.12.2026, Etappe 3)
-- ---------------------------------------------------------------------------
-- Konzept (abgenommen): https://claude.ai/artifact/KbtFdMsfXgKiEvvTMCskP6
--
-- Die Begleitung (Leitung der Organisation und die dem Team zugeordneten Coaches) bekommt einen Hinweis in der App, wenn
--   - ein Team aktiv wird (alle haben zugestimmt),
--   - der Teamvergleich bereit ist,
--   - im Founder Setup eine Vereinbarung von allen bestaetigt wurde,
--   - die Frist eines Pflichtschritts im Programmablauf vorbei ist und jemand ihn noch offen hat.
-- (Antworten auf Hinweise zum Founder Setup gibt es seit 20270608120000.)
--
-- Die Hinweise sind eine Zusammenfassung dessen, was die Begleitung ohnehin sehen darf: sie entstehen nur fuer Programme, die aktiv sind
-- (Zustimmung aller), und fuer Bereiche, die auf der Liste des Programms stehen. Sie nennen keine Inhalte. Glocke, Postfach und
-- Morgenuebersicht kommen vom bestehenden Hinweis-Mechanismus (in_app_notices); eine Mail dafuer gibt es nur in der Morgenuebersicht.
--
-- Jedes Ereignis wird je Programm hoechstens einmal gemeldet (program_news_stamps). Beim Einspielen wird der heutige Stand nur
-- abgestempelt, nicht gemeldet - niemand bekommt Altes auf einen Schlag.
-- ---------------------------------------------------------------------------
begin;

create table public.program_news_stamps (
  program_id uuid not null references public.team_programs(id) on delete cascade,
  kind text not null,
  ref text not null,
  created_at timestamptz not null default now(),
  primary key (program_id, kind, ref)
);
alter table public.program_news_stamps enable row level security;
revoke all on public.program_news_stamps from public, anon, authenticated;

alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[
  'contact_request', 'problem_interest', 'approach_interest', 'discovery_intro_request', 'discovery_intro_accepted',
  'read_my_mind_handoff', 'founder_in_the_wild_handoff', 'collaboration_conversation_marker', 'program_update_due',
  'program_invited', 'program_review_requested', 'program_removed', 'program_reward_unlocked', 'org_task_assigned',
  'org_task_comment', 'org_task_due', 'advisor_org_invited', 'advisor_person_invited', 'founder_invited',
  'program_task_assigned', 'program_task_comment', 'connect_thanks', 'program_extension_requested', 'program_ending',
  'program_step_due', 'program_step_nudge', 'program_views_requested', 'program_setup_hint', 'program_setup_hint_reply',
  'program_team_active', 'program_compare_ready', 'program_setup_confirmed', 'program_step_overdue'
]::text[]));

-- Wer zur Begleitung eines Programms gehoert: zugeordnete Coaches und die Leitung (Inhaber, Koordination) der aktiven Organisation.
create function public.program_staff_user_ids(p_program_id uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct x.u from (
    select c.advisor_user_id as u
    from public.team_program_contacts c
    join public.team_programs p on p.id = c.program_id
    join public.advisor_org_members m on m.org_id = p.org_id and m.user_id = c.advisor_user_id and m.status = 'active'
    where c.program_id = p_program_id
    union
    select m.user_id
    from public.team_programs p
    join public.advisor_org_members m on m.org_id = p.org_id and m.status = 'active' and m.role in ('owner', 'coordinator')
    where p.id = p_program_id
  ) x
  where exists (select 1 from public.team_programs p join public.advisor_orgs o on o.id = p.org_id and o.status = 'active' where p.id = p_program_id);
$$;
revoke all on function public.program_staff_user_ids(uuid) from public, anon, authenticated;

-- Ein Ereignis melden: hoechstens einmal je (Programm, Art, Bezug). Mit p_notify = false wird nur abgestempelt.
create function public.program_staff_news_emit(p_program_id uuid, p_kind text, p_ref text, p_path text, p_notify boolean default true) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  insert into public.program_news_stamps (program_id, kind, ref) values (p_program_id, p_kind, p_ref) on conflict do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 then return false; end if;
  if p_notify then
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    select u, null, p_kind, p_program_id, p_path from public.program_staff_user_ids(p_program_id) u
    on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now(), path = excluded.path;
  end if;
  return true;
end $$;
revoke all on function public.program_staff_news_emit(uuid, text, text, text, boolean) from public, anon, authenticated;

-- Sofort: ein Team wird aktiv.
create function public.program_news_on_activation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' and old.status is distinct from 'active' and public.team_program_is_active(new.id) then
    perform public.program_staff_news_emit(new.id, 'program_team_active', 'active', '/advisor/teams/' || new.id);
  end if;
  return new;
end $$;
revoke all on function public.program_news_on_activation() from public, anon, authenticated;
create trigger program_news_on_activation after update of status on public.team_programs
  for each row execute function public.program_news_on_activation();

-- Sofort: eine Vereinbarung im Founder Setup ist von allen bestaetigt (nur fuer Programme mit Founder Setup auf der Liste).
create function public.program_news_on_setup_confirmed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p record; v_team uuid;
begin
  if old.confirmed_at is null and new.confirmed_at is not null then
    select team_id into v_team from public.founder_team_setup_items where id = new.setup_item_id;
    for p in select tp.id from public.team_programs tp
             where tp.team_id = v_team and tp.status <> 'ended' and 'setup' = any (tp.views) and public.team_program_is_active(tp.id) loop
      perform public.program_staff_news_emit(p.id, 'program_setup_confirmed', new.id::text, '/advisor/teams/' || p.id || '/setup');
    end loop;
  end if;
  return new;
end $$;
revoke all on function public.program_news_on_setup_confirmed() from public, anon, authenticated;
create trigger program_news_on_setup_confirmed after update of confirmed_at on public.founder_team_setup_revisions
  for each row execute function public.program_news_on_setup_confirmed();

-- Taeglich (Dienstschluessel): was sich nicht sofort ausloesen laesst - Teamvergleich bereit, Frist vorbei - und was verpasst wurde.
create function public.prepare_program_staff_news(p_notify boolean default true) returns integer
language plpgsql security definer set search_path = '' as $$
declare p record; s record; v_member uuid; v_count integer := 0; v_today date := public.berlin_today();
begin
  for p in
    select tp.* from public.team_programs tp
    join public.advisor_orgs o on o.id = tp.org_id and o.status = 'active'
    where tp.status = 'active' and tp.access_ends_at > pg_catalog.now() and public.team_program_is_active(tp.id)
  loop
    select m.user_id into v_member from public.founder_team_members m where m.team_id = p.team_id order by m.created_at limit 1;
    -- Verpasstes Aktivwerden (nur frische, damit beim Start nichts Altes kommt; beim Abstempeln alle).
    if not p_notify or coalesce(p.activated_at, p.created_at) > pg_catalog.now() - interval '7 days' then
      if public.program_staff_news_emit(p.id, 'program_team_active', 'active', '/advisor/teams/' || p.id, p_notify) then v_count := v_count + 1; end if;
    end if;
    if 'team_compare' = any (p.views) and v_member is not null and public.program_step_done(p.id, v_member, 'team_compare') then
      if public.program_staff_news_emit(p.id, 'program_compare_ready', 'ready', '/advisor/teams/' || p.id || '/teamvergleich', p_notify) then v_count := v_count + 1; end if;
    end if;
    for s in
      select fs.view_key, fs.due_on from public.program_flow_steps fs
      where fs.flow_id = public.program_flow_of(p.id) and fs.required and fs.due_on is not null and fs.due_on < v_today and fs.view_key = any (p.views)
    loop
      if exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and not public.program_step_done(p.id, m.user_id, s.view_key)) then
        if public.program_staff_news_emit(p.id, 'program_step_overdue', s.view_key || ':' || s.due_on, '/advisor/teams/' || p.id, p_notify) then v_count := v_count + 1; end if;
      end if;
    end loop;
  end loop;
  return v_count;
end $$;
revoke all on function public.prepare_program_staff_news(boolean) from public, anon, authenticated;
grant execute on function public.prepare_program_staff_news(boolean) to service_role;
-- Dieselbe ausdrueckliche Freigabe fuer den Lauf der Fristen-Erinnerungen (20270604120000), damit er sicher mit dem Dienstschluessel laeuft.
grant execute on function public.prepare_program_step_reminders(integer) to service_role;

-- Der heutige Stand wird nur abgestempelt, nicht gemeldet.
select public.prepare_program_staff_news(false);

notify pgrst, 'reload schema';
commit;
