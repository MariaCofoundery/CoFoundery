-- ---------------------------------------------------------------------------
-- Founder Setup im Team-Arbeitsplatz: Stand je Thema und Hinweise der Begleitung (02.12.2026, Etappe 2)
-- ---------------------------------------------------------------------------
-- Konzept (abgenommen): https://claude.ai/artifact/KbtFdMsfXgKiEvvTMCskP6
--
-- STAND JE THEMA: offen / in Arbeit / zur Bestaetigung / vereinbart - nie Inhalte von Entwuerfen, Notizen oder Gespraechen. Das ist
-- mehr, als das Programm bisher sah. Deshalb: neue Textfassung der Zustimmung ('program-views-2026-12-03', die Liste nennt den Stand),
-- und die Begleitung sieht den Stand erst, wenn ALLE aktuellen Mitglieder dieser Fassung zugestimmt haben. Laufende Teams werden auf
-- ihrer Programmseite gefragt (reconsent_team_program).
--
-- HINWEISE: Die Begleitung (Leitung und zugeordnete Coaches, genau die, die das Team lesen duerfen) kann je Thema einen Hinweis geben.
-- Das Team sieht ihn am Thema, kann antworten und ihn als erledigt markieren. Hinweise zeigen der Begleitung nichts Neues, sie brauchen
-- deshalb keine neue Zustimmung, nur ein aktives Programm mit Founder Setup auf der Liste.
-- ---------------------------------------------------------------------------
begin;

-- 1. Neue Textfassung fuer neue Zustimmungen.
create or replace function public.set_program_consent_text_version()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.text_version is null and cardinality(coalesce(new.views, '{}')) > 0 then
    new.text_version := 'program-views-2026-12-03';
  end if;
  return new;
end;
$$;

-- Haben alle aktuellen Mitglieder mindestens dieser Fassung zugestimmt? (Fassungen sind datiert, also vergleichbar.)
create function public.program_consent_at_least(p_program_id uuid, p_version text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_programs p where p.id = p_program_id)
    and not exists (
      select 1 from public.team_programs p
      join public.founder_team_members m on m.team_id = p.team_id
      left join public.team_program_consents c on c.program_id = p.id and c.founder_user_id = m.user_id
      where p.id = p_program_id and (c.founder_user_id is null or coalesce(c.text_version, '') < p_version));
$$;
revoke all on function public.program_consent_at_least(uuid, text) from public, anon, authenticated;

-- Der neuen Fassung zustimmen (laufende Teams). Bereiche aendern sich dadurch nicht.
create function public.reconsent_team_program(p_program_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.team_programs%rowtype;
begin
  select * into p from public.team_programs where id = p_program_id and status <> 'ended';
  if not found or auth.uid() is null
     or not exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = auth.uid()) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;
  update public.team_program_consents set text_version = 'program-views-2026-12-03'
  where program_id = p.id and founder_user_id = auth.uid();
  if not found then raise exception 'team_program_consent_missing' using errcode = '22023'; end if;
  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  values (auth.uid(), 'program_code', p.id, 'granted', jsonb_build_object('scope', 'reconsent', 'views', to_jsonb(p.views)), auth.uid(), 'program-views-2026-12-03');
end $$;
revoke all on function public.reconsent_team_program(uuid) from public, anon;
grant execute on function public.reconsent_team_program(uuid) to authenticated;

-- 2. Hinweise und Antworten.
create table public.program_setup_hints (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.team_programs(id) on delete cascade,
  item_key text not null check (item_key = any (array['roles_responsibilities','decision_rights','time_commitment','communication','conflict_deadlock','equity','vesting','compensation','contributions_expenses','personal_financial_risk','legal_entity','founder_agreements','intellectual_property','outside_activities','accounts_access','prolonged_absence','changing_commitment','founder_exit','succession','post_exit_competition','investor_dilution','company_sale','vision_goals']::text[])),
  author_user_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);
create index program_setup_hints_program_idx on public.program_setup_hints (program_id, item_key, created_at);
alter table public.program_setup_hints enable row level security;
revoke all on public.program_setup_hints from public, anon, authenticated;

create table public.program_setup_hint_replies (
  id uuid primary key default gen_random_uuid(),
  hint_id uuid not null references public.program_setup_hints(id) on delete cascade,
  author_user_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index program_setup_hint_replies_hint_idx on public.program_setup_hint_replies (hint_id, created_at);
alter table public.program_setup_hint_replies enable row level security;
revoke all on public.program_setup_hint_replies from public, anon, authenticated;

alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[
  'contact_request', 'problem_interest', 'approach_interest', 'discovery_intro_request', 'discovery_intro_accepted',
  'read_my_mind_handoff', 'founder_in_the_wild_handoff', 'collaboration_conversation_marker', 'program_update_due',
  'program_invited', 'program_review_requested', 'program_removed', 'program_reward_unlocked', 'org_task_assigned',
  'org_task_comment', 'org_task_due', 'advisor_org_invited', 'advisor_person_invited', 'founder_invited',
  'program_task_assigned', 'program_task_comment', 'connect_thanks', 'program_extension_requested', 'program_ending',
  'program_step_due', 'program_step_nudge', 'program_views_requested', 'program_setup_hint', 'program_setup_hint_reply'
]::text[]));

-- Darf die Begleitung zum Founder Setup dieses Programms etwas sagen? (aktiv, Zustimmung aller, Founder Setup auf der Liste)
create function public.program_setup_staff(p_program_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_manage_team_program(p_program_id)
    and exists (select 1 from public.team_programs p where p.id = p_program_id and 'setup' = any (p.views));
$$;
revoke all on function public.program_setup_staff(uuid) from public, anon, authenticated;

create function public.program_display_name(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(c.display_name), ''), nullif(btrim(pr.display_name), ''), '')
  from (select p_user as u) x
  left join public.person_core c on c.user_id = x.u
  left join public.profiles pr on pr.user_id = x.u;
$$;
revoke all on function public.program_display_name(uuid) from public, anon, authenticated;

create function public.add_program_setup_hint(p_program_id uuid, p_item_key text, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_team uuid;
begin
  if auth.uid() is null or not public.program_setup_staff(p_program_id) then
    raise exception 'team_program_not_staff' using errcode = '42501';
  end if;
  select team_id into v_team from public.team_programs where id = p_program_id;
  insert into public.program_setup_hints (program_id, item_key, author_user_id, body)
  values (p_program_id, p_item_key, auth.uid(), btrim(p_body)) returning id into v_id;
  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, auth.uid(), 'program_setup_hint', v_id, '/teams/' || v_team || '/setup/' || p_item_key
  from public.founder_team_members m where m.team_id = v_team
  on conflict do nothing;
  return v_id;
end $$;
revoke all on function public.add_program_setup_hint(uuid, text, text) from public, anon;
grant execute on function public.add_program_setup_hint(uuid, text, text) to authenticated;

-- Wer darf an einem Hinweis mitreden? Aktuelle Teammitglieder oder die Begleitung des Programms.
create function public.program_setup_hint_party(p_hint_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.program_setup_hints h join public.team_programs p on p.id = h.program_id
                 join public.founder_team_members m on m.team_id = p.team_id and m.user_id = auth.uid()
                 where h.id = p_hint_id and p.status <> 'ended') then 'team'
    when exists (select 1 from public.program_setup_hints h where h.id = p_hint_id and public.program_setup_staff(h.program_id)) then 'staff'
    else null end;
$$;
revoke all on function public.program_setup_hint_party(uuid) from public, anon, authenticated;

create function public.reply_program_setup_hint(p_hint_id uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_party text := public.program_setup_hint_party(p_hint_id); v_id uuid; h public.program_setup_hints%rowtype; v_team uuid;
begin
  if auth.uid() is null or v_party is null then raise exception 'program_setup_hint_forbidden' using errcode = '42501'; end if;
  select * into h from public.program_setup_hints where id = p_hint_id;
  select team_id into v_team from public.team_programs where id = h.program_id;
  insert into public.program_setup_hint_replies (hint_id, author_user_id, body) values (p_hint_id, auth.uid(), btrim(p_body)) returning id into v_id;
  if v_party = 'team' then
    -- Antwort des Teams: an die Person, die den Hinweis gegeben hat (wenn sie das Team noch begleitet).
    if h.author_user_id is not null then
      insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
      values (h.author_user_id, auth.uid(), 'program_setup_hint_reply', v_id, '/advisor/teams/' || h.program_id || '/setup')
      on conflict do nothing;
    end if;
  else
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    select m.user_id, auth.uid(), 'program_setup_hint_reply', v_id, '/teams/' || v_team || '/setup/' || h.item_key
    from public.founder_team_members m where m.team_id = v_team
    on conflict do nothing;
  end if;
  return v_id;
end $$;
revoke all on function public.reply_program_setup_hint(uuid, text) from public, anon;
grant execute on function public.reply_program_setup_hint(uuid, text) to authenticated;

create function public.set_program_setup_hint_resolved(p_hint_id uuid, p_resolved boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.program_setup_hint_party(p_hint_id) is null then
    raise exception 'program_setup_hint_forbidden' using errcode = '42501';
  end if;
  update public.program_setup_hints
  set resolved_at = case when p_resolved then pg_catalog.now() end, resolved_by = case when p_resolved then auth.uid() end
  where id = p_hint_id;
end $$;
revoke all on function public.set_program_setup_hint_resolved(uuid, boolean) from public, anon;
grant execute on function public.set_program_setup_hint_resolved(uuid, boolean) to authenticated;

-- Hinweise als JSON (fuer beide Seiten gleich gebaut). Nennt nur Namen von Begleitung und Team, nie Inhalte des Setups.
create function public.program_setup_hints_json(p_program_ids uuid[], p_item_key text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'hint_id', h.id, 'program_id', h.program_id, 'item_key', h.item_key, 'body', h.body, 'created_at', h.created_at,
    'author', public.program_display_name(h.author_user_id), 'org_name', o.name,
    'resolved', h.resolved_at is not null, 'resolved_at', h.resolved_at,
    'replies', coalesce((select jsonb_agg(jsonb_build_object('reply_id', r.id, 'body', r.body, 'created_at', r.created_at,
                                 'author', public.program_display_name(r.author_user_id),
                                 'from_team', exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = r.author_user_id))
                               order by r.created_at)
                        from public.program_setup_hint_replies r where r.hint_id = h.id), '[]'::jsonb)
  ) order by h.item_key, h.created_at), '[]'::jsonb)
  from public.program_setup_hints h
  join public.team_programs p on p.id = h.program_id
  join public.advisor_orgs o on o.id = p.org_id
  where h.program_id = any (p_program_ids) and (p_item_key is null or h.item_key = p_item_key);
$$;
revoke all on function public.program_setup_hints_json(uuid[], text) from public, anon, authenticated;

-- 3. Fuer die Begleitung: Stand je Thema (nur mit aktueller Zustimmung aller), Vereinbartes und Hinweise.
create function public.get_program_setup_board(p_program_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.team_programs%rowtype; v_status_ok boolean; v_items jsonb;
begin
  if not public.program_setup_staff(p_program_id) then
    raise exception 'team_program_not_staff' using errcode = '42501';
  end if;
  select * into p from public.team_programs where id = p_program_id;
  v_status_ok := public.program_consent_at_least(p_program_id, 'program-views-2026-12-03');
  select coalesce(jsonb_agg(jsonb_build_object(
    'item_key', k,
    'status', case when not v_status_ok then null
      when i.pending_revision_id is not null then 'pending'
      when cs.item_key is not null then 'confirmed'
      when i.work_status = 'discussing' or nullif(btrim(coalesce(i.working_note, '')), '') is not null
           or exists (select 1 from public.founder_team_setup_discussion_entries d where d.team_id = p.team_id and d.item_key = k) then 'discussing'
      else 'open' end,
    'confirmed', case when cs.item_key is null then null else jsonb_build_object('resolution_status', cs.resolution_status, 'note', cs.note,
      'documentation_reference', cs.documentation_reference, 'confirmed_at', cs.confirmed_at) end
  )), '[]'::jsonb)
  into v_items
  from unnest(array['roles_responsibilities','decision_rights','time_commitment','communication','conflict_deadlock','equity','vesting','compensation','contributions_expenses','personal_financial_risk','legal_entity','founder_agreements','intellectual_property','outside_activities','accounts_access','prolonged_absence','changing_commitment','founder_exit','succession','post_exit_competition','investor_dilution','company_sale','vision_goals']::text[]) k
  left join public.founder_team_setup_items i on i.team_id = p.team_id and i.item_key = k
  left join public.get_program_confirmed_setup(p_program_id) cs on cs.item_key = k;
  return jsonb_build_object('status_allowed', v_status_ok, 'items', v_items, 'hints', public.program_setup_hints_json(array[p_program_id]));
end $$;
revoke all on function public.get_program_setup_board(uuid) from public, anon;
grant execute on function public.get_program_setup_board(uuid) to authenticated;

-- 4. Fuer das Team: Hinweise der Programme dieses Teams (laufende Programme), optional nur fuer ein Thema.
create function public.get_team_setup_hints(p_team_id uuid, p_item_key text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.founder_team_members m where m.team_id = p_team_id and m.user_id = auth.uid()) then
    return '[]'::jsonb;
  end if;
  return public.program_setup_hints_json(
    array(select p.id from public.team_programs p where p.team_id = p_team_id and p.status <> 'ended'), p_item_key);
end $$;
revoke all on function public.get_team_setup_hints(uuid, text) from public, anon;
grant execute on function public.get_team_setup_hints(uuid, text) to authenticated;


-- Fuer die Programmseite des Teams: wo steht die eigene Zustimmung noch auf einer aelteren Fassung (nur Programme mit Founder Setup)?
create function public.get_my_program_reconsent() returns table (program_id uuid, org_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, o.name
  from public.team_programs p
  join public.advisor_orgs o on o.id = p.org_id and o.status = 'active'
  join public.team_program_consents c on c.program_id = p.id and c.founder_user_id = auth.uid()
  where p.status <> 'ended' and 'setup' = any (p.views)
    and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = auth.uid())
    and coalesce(c.text_version, '') < 'program-views-2026-12-03'
  order by p.created_at;
$$;
revoke all on function public.get_my_program_reconsent() from public, anon;
grant execute on function public.get_my_program_reconsent() to authenticated;

-- 5. Datenauskunft: eigene Hinweise und Antworten.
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
      from public.program_step_reminders r where r.user_id = uid), '[]'::jsonb),
    -- Neu (20270608120000): Hinweise und Antworten zum Founder Setup, die die Person selbst geschrieben hat.
    'program_setup_hints', coalesce((
      select jsonb_agg(to_jsonb(h) order by h.created_at)
      from public.program_setup_hints h where h.author_user_id = uid), '[]'::jsonb),
    'program_setup_hint_replies', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.created_at)
      from public.program_setup_hint_replies r where r.author_user_id = uid), '[]'::jsonb)
  );
end $$;

notify pgrst, 'reload schema';
commit;
