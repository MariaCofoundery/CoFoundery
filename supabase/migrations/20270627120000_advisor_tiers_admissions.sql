-- Advisor-Stufen und Aufnahme (Etappe 2, Schritt 1; Bauplan vom 20.12.2026, mit Maria abgestimmt am 20. und 21.12.2026).
--
-- WAS ES GIBT
--   * Drei Stufen fuer Menschen mit Advisor-Rolle: 1 angemeldet (keine Zeile), 2 aufgenommen, 3 Fachperson. Stufe 2 und 3
--     setzt nur ein Plattform-Admin. Jede Aenderung steht mit Datum, Grund und Person im Verlauf.
--   * Die Aufnahme: Ein Advisor fragt mit einem kurzen Steckbrief das Gespraech mit Maria an. Maria haelt eine Notiz fest
--     und entscheidet: aufnehmen (2), direkt Fachperson (3), spaeter oder absagen. "Passt noch nicht" erlaubt eine neue
--     Anfrage nach sechs Monaten, "Haltung" keine automatische. Eine Absage hat immer ein paar Saetze Begruendung.
--   * Die Zusage der Fachleute zur Erreichbarkeit (21.12.2026): eigene Zustimmungsart expert_pledge, getrennt vom Kodex.
--     Erst ab Stufe 2 moeglich.
--
-- WAS ES BEWUSST NICHT GIBT
--   * Keine Liste von Advisors fuer Mitglieder, keine Sichtbarkeit nach aussen. Sichtbar werden Advisors erst mit Schritt 3/4
--     und dem Schalter im Admin (Tor). Die Stufe ist hier nur fuer die Person selbst und fuer Admins lesbar.
--   * Keine Note: "aufgenommen" heisst, Maria hat gesprochen und die Person teilt den Kodex.
--
-- DATENSCHUTZ
--   * Die Notiz zum Gespraech steht in einer eigenen Tabelle, die nur Admins ueber Funktionen lesen. Zwoelf Monate nach der
--     Entscheidung wird sie geloescht (purge_expired_admission_notes, taeglich ueber den Datenschutz-Lauf).
--   * Die eigene Anfrage, die eigene Stufe und der eigene Verlauf sind fuer die Person lesbar (Kontoexport).
--   * Die Mail zur Entscheidung sagt nur, dass entschieden wurde, nicht was. Die Begruendung steht im Tool.

begin;

-- ---------------------------------------------------------------------------
-- 1. Feste Werte: Themenfelder, aktuelle Fassungen
-- ---------------------------------------------------------------------------

-- Die zehn Themenfelder aus dem Bauplan. Dieselbe Liste steht in web/src/features/experts/topics.ts (ein Test vergleicht).
create function public.expert_topic_keys()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['strategy', 'finance', 'legal', 'sales', 'product', 'data_ai', 'team', 'leadership', 'brand', 'founding']::text[];
$$;

-- Die geltende Kodex-Fassung. Die App schickt sie bei der Bestaetigung mit (KODEX_TEXT_VERSION); fuer die Aufnahme muss die
-- Datenbank selbst wissen, welche gilt. Ein Test haelt beide gleich. Neue Kodex-Fassung = neue Migration.
create function public.current_community_code_version()
returns text
language sql
immutable
set search_path = ''
as $$ select 'kodex-2026-12-21'::text; $$;

-- Die geltende Fassung der Zusage der Fachleute (EXPERT_PLEDGE_VERSION in der App).
create function public.current_expert_pledge_version()
returns text
language sql
immutable
set search_path = ''
as $$ select 'zusage-2026-12-21'::text; $$;

revoke all on function public.expert_topic_keys() from public, anon;
grant execute on function public.expert_topic_keys() to authenticated;
revoke all on function public.current_community_code_version() from public, anon;
grant execute on function public.current_community_code_version() to authenticated;
revoke all on function public.current_expert_pledge_version() from public, anon;
grant execute on function public.current_expert_pledge_version() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Tabellen
-- ---------------------------------------------------------------------------

create table public.advisor_admissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'open',
  -- Steckbrief
  topics text[] not null,
  experience text not null,
  how_i_work text not null,
  link text,
  -- Entscheidung
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  decline_reason text,
  -- Was die Person zur Entscheidung liest (bei einer Absage Pflicht).
  message text,
  -- Ab wann eine neue Anfrage geht ("passt noch nicht"). Bei "Haltung" leer: keine automatische neue Anfrage.
  retry_after date,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint advisor_admissions_status check (status in ('open', 'later', 'admitted', 'direct_expert', 'declined', 'withdrawn')),
  constraint advisor_admissions_topics check (
    cardinality(topics) between 1 and 3 and topics <@ public.expert_topic_keys()
  ),
  constraint advisor_admissions_experience check (char_length(experience) between 20 and 1200),
  constraint advisor_admissions_how check (char_length(how_i_work) between 20 and 1200),
  constraint advisor_admissions_link check (link is null or (char_length(link) <= 300 and link ~* '^https?://[^\s]+$')),
  constraint advisor_admissions_message check (message is null or char_length(message) <= 1200),
  constraint advisor_admissions_decided check (
    (status in ('admitted', 'direct_expert', 'declined')) = (decided_at is not null)
  ),
  constraint advisor_admissions_decline check (
    (status = 'declined') = (decline_reason is not null)
    and (decline_reason is null or decline_reason in ('not_yet', 'stance'))
    and (status <> 'declined' or char_length(coalesce(message, '')) >= 40)
    and (retry_after is null or decline_reason = 'not_yet')
  )
);
-- Hoechstens eine offene Anfrage je Person.
create unique index advisor_admissions_one_open on public.advisor_admissions (user_id) where status in ('open', 'later');
create index advisor_admissions_user_idx on public.advisor_admissions (user_id, created_at desc);
create index advisor_admissions_status_idx on public.advisor_admissions (status, created_at);

-- Die Notiz zum Gespraech: nur Admins, nach zwoelf Monaten weg.
create table public.advisor_admission_notes (
  admission_id uuid primary key references public.advisor_admissions (id) on delete cascade,
  note text not null,
  updated_at timestamptz not null default pg_catalog.now(),
  updated_by uuid references auth.users (id) on delete set null,
  constraint advisor_admission_notes_note check (char_length(note) between 1 and 2000)
);

-- Die aktuelle Stufe. Keine Zeile = Stufe 1 (wenn die Person die Advisor-Rolle hat).
create table public.advisor_tiers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tier smallint not null,
  since timestamptz not null default pg_catalog.now(),
  set_by uuid references auth.users (id) on delete set null,
  constraint advisor_tiers_tier check (tier in (2, 3))
);

-- Der Verlauf: jede Aenderung mit Grund.
create table public.advisor_tier_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  from_tier smallint not null,
  to_tier smallint not null,
  reason text not null,
  admission_id uuid references public.advisor_admissions (id) on delete set null,
  set_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint advisor_tier_events_tiers check (from_tier between 1 and 3 and to_tier between 1 and 3 and from_tier <> to_tier),
  constraint advisor_tier_events_reason check (char_length(reason) between 3 and 600)
);
create index advisor_tier_events_user_idx on public.advisor_tier_events (user_id, created_at desc);

alter table public.advisor_admissions enable row level security;
alter table public.advisor_admission_notes enable row level security;
alter table public.advisor_tiers enable row level security;
alter table public.advisor_tier_events enable row level security;
revoke all on public.advisor_admissions from public, anon, authenticated;
revoke all on public.advisor_admission_notes from public, anon, authenticated;
revoke all on public.advisor_tiers from public, anon, authenticated;
revoke all on public.advisor_tier_events from public, anon, authenticated;

-- Nur die eigenen Zeilen, fuer den Kontoexport. Die Notizen gar nicht.
grant select on public.advisor_admissions to authenticated;
create policy advisor_admissions_own_read on public.advisor_admissions
  for select to authenticated using (user_id = auth.uid());
grant select on public.advisor_tiers to authenticated;
create policy advisor_tiers_own_read on public.advisor_tiers
  for select to authenticated using (user_id = auth.uid());
grant select on public.advisor_tier_events to authenticated;
create policy advisor_tier_events_own_read on public.advisor_tier_events
  for select to authenticated using (user_id = auth.uid());

comment on table public.advisor_admissions is
  'Anfragen auf das Aufnahmegespraech mit Steckbrief und Entscheidung (Etappe 2). Lesen nur die eigenen Zeilen; Admins ueber Funktionen.';
comment on table public.advisor_admission_notes is
  'Notiz zum Aufnahmegespraech. Nur Admins ueber Funktionen; zwoelf Monate nach der Entscheidung geloescht.';
comment on table public.advisor_tiers is
  'Aktuelle Advisor-Stufe (2 aufgenommen, 3 Fachperson). Keine Zeile = Stufe 1. Setzen nur Admins.';
comment on table public.advisor_tier_events is
  'Verlauf der Advisor-Stufen mit Grund und Person. Lesen nur die eigenen Zeilen.';

-- Zustimmungsart fuer die Zusage der Fachleute (bisherige Liste vollstaendig uebernommen).
alter table public.consent_events drop constraint consent_events_kind;
alter table public.consent_events add constraint consent_events_kind check (kind in (
  'advisor_person', 'advisor_team_review', 'advisor_setup', 'team_invite', 'team_share', 'program_code', 'values_share',
  'ec_strain', 'community_code', 'expert_pledge'
));

-- Hinweis in der App zur Entscheidung (neueste Liste aus 20270622120000_program_notes_board.sql, eine Art ergaenzt).
alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[
  'contact_request', 'problem_interest', 'approach_interest', 'discovery_intro_request', 'discovery_intro_accepted',
  'read_my_mind_handoff', 'founder_in_the_wild_handoff', 'collaboration_conversation_marker', 'program_update_due',
  'program_invited', 'program_review_requested', 'program_removed', 'program_reward_unlocked', 'org_task_assigned',
  'org_task_comment', 'org_task_due', 'advisor_org_invited', 'advisor_person_invited', 'founder_invited',
  'program_task_assigned', 'program_task_comment', 'connect_thanks', 'program_extension_requested', 'program_ending',
  'program_step_due', 'program_step_nudge', 'program_views_requested', 'program_setup_hint', 'program_setup_hint_reply',
  'program_team_active', 'program_compare_ready', 'program_setup_confirmed', 'program_step_overdue',
  'venture_questions_extended', 'venture_payout_option_added', 'venture_time_option_added', 'venture_hours_question_added',
  'program_note_shared', 'expert_admission_decided'
]::text[]));

-- ---------------------------------------------------------------------------
-- 3. Interne Helfer (fuer niemanden aufrufbar)
-- ---------------------------------------------------------------------------

create function public.advisor_current_tier(p_user uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select tier from public.advisor_tiers where user_id = p_user), 1::smallint);
$$;

create function public.advisor_has_role(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.user_id = p_user and 'advisor' = any (p.roles));
$$;

-- Stufe setzen und im Verlauf festhalten. Gleiche Stufe: nichts.
create function public.advisor_set_tier_internal(p_user uuid, p_to smallint, p_reason text, p_admission uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from smallint := public.advisor_current_tier(p_user);
begin
  if p_to not in (1, 2, 3) then
    raise exception 'advisor_tier_invalid' using errcode = '22023';
  end if;
  if v_from = p_to then
    return;
  end if;
  if p_to = 1 then
    delete from public.advisor_tiers where user_id = p_user;
  else
    insert into public.advisor_tiers (user_id, tier, since, set_by)
    values (p_user, p_to, pg_catalog.now(), p_actor)
    on conflict (user_id) do update set tier = excluded.tier, since = excluded.since, set_by = excluded.set_by;
  end if;
  insert into public.advisor_tier_events (user_id, from_tier, to_tier, reason, admission_id, set_by)
  values (p_user, v_from, p_to, btrim(p_reason), p_admission, p_actor);
end;
$$;

-- Darf diese Person gerade das Aufnahmegespraech anfragen? null = ja, sonst der Grund.
create function public.advisor_admission_blocker(p_user uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_last public.advisor_admissions%rowtype;
begin
  if not public.advisor_has_role(p_user) then
    return 'not_advisor';
  end if;
  if public.is_founder_only(p_user) then
    return 'founder_only';
  end if;
  if public.advisor_current_tier(p_user) >= 2 then
    return 'already_admitted';
  end if;
  if not exists (
    select 1 from public.consent_events
    where user_id = p_user and kind = 'community_code' and action = 'granted'
      and text_version = public.current_community_code_version()
  ) then
    return 'kodex';
  end if;
  if exists (select 1 from public.advisor_admissions where user_id = p_user and status in ('open', 'later')) then
    return 'open';
  end if;
  select * into v_last from public.advisor_admissions
  where user_id = p_user and status = 'declined'
  order by decided_at desc limit 1;
  if found then
    if v_last.decline_reason = 'stance' then
      return 'closed';
    end if;
    if v_last.retry_after is not null and (pg_catalog.now() at time zone 'Europe/Berlin')::date < v_last.retry_after then
      return 'wait';
    end if;
  end if;
  return null;
end;
$$;

revoke all on function public.advisor_current_tier(uuid) from public, anon, authenticated;
revoke all on function public.advisor_has_role(uuid) from public, anon, authenticated;
revoke all on function public.advisor_set_tier_internal(uuid, smallint, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.advisor_admission_blocker(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Fuer die Person selbst
-- ---------------------------------------------------------------------------

-- Wo stehe ich? Stufe, letzte Anfrage, ob ich anfragen kann, ob ich die Zusage gegeben habe.
create function public.get_my_advisor_standing()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_last public.advisor_admissions%rowtype;
  v_tier smallint;
  v_since timestamptz;
begin
  if v_uid is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  select tier, since into v_tier, v_since from public.advisor_tiers where user_id = v_uid;
  select * into v_last from public.advisor_admissions
  where user_id = v_uid and status <> 'withdrawn'
  order by created_at desc limit 1;

  return jsonb_build_object(
    'is_advisor', public.advisor_has_role(v_uid),
    'tier', coalesce(v_tier, 1),
    'tier_since', v_since,
    'blocker', public.advisor_admission_blocker(v_uid),
    'kodex_ok', exists (
      select 1 from public.consent_events
      where user_id = v_uid and kind = 'community_code' and action = 'granted'
        and text_version = public.current_community_code_version()
    ),
    'pledge_ok', exists (
      select 1 from public.consent_events
      where user_id = v_uid and kind = 'expert_pledge' and action = 'granted'
        and text_version = public.current_expert_pledge_version()
    ),
    'admission', case when v_last.id is null then null else jsonb_build_object(
      'id', v_last.id,
      'status', v_last.status,
      'topics', to_jsonb(v_last.topics),
      'created_at', v_last.created_at,
      'decided_at', v_last.decided_at,
      'decline_reason', v_last.decline_reason,
      'message', v_last.message,
      'retry_after', v_last.retry_after
    ) end
  );
end;
$$;

create function public.request_advisor_admission(p_topics text[], p_experience text, p_how_i_work text, p_link text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_blocker text;
  v_topics text[];
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  v_blocker := public.advisor_admission_blocker(v_uid);
  if v_blocker is not null then
    raise exception 'admission_%', v_blocker using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct t order by t), '{}'::text[]) into v_topics
  from unnest(coalesce(p_topics, '{}'::text[])) t where t is not null;

  insert into public.advisor_admissions (user_id, topics, experience, how_i_work, link)
  values (v_uid, v_topics, btrim(coalesce(p_experience, '')), btrim(coalesce(p_how_i_work, '')), nullif(btrim(coalesce(p_link, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

create function public.withdraw_my_advisor_admission()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  update public.advisor_admissions set status = 'withdrawn', updated_at = pg_catalog.now()
  where user_id = auth.uid() and status in ('open', 'later');
end;
$$;

-- Die Zusage der Fachleute zur Erreichbarkeit: erst ab Stufe 2. Mehrfach bestaetigen legt nichts an.
create function public.accept_expert_pledge()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.advisor_current_tier(v_uid) < 2 then
    raise exception 'not_admitted' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.consent_events
    where user_id = v_uid and kind = 'expert_pledge' and action = 'granted' and text_version = public.current_expert_pledge_version()
  ) then
    return;
  end if;
  insert into public.consent_events (user_id, kind, action, actor_user_id, text_version)
  values (v_uid, 'expert_pledge', 'granted', v_uid, public.current_expert_pledge_version());
end;
$$;

revoke all on function public.get_my_advisor_standing() from public, anon;
grant execute on function public.get_my_advisor_standing() to authenticated;
revoke all on function public.request_advisor_admission(text[], text, text, text) from public, anon;
grant execute on function public.request_advisor_admission(text[], text, text, text) to authenticated;
revoke all on function public.withdraw_my_advisor_admission() from public, anon;
grant execute on function public.withdraw_my_advisor_admission() to authenticated;
revoke all on function public.accept_expert_pledge() from public, anon;
grant execute on function public.accept_expert_pledge() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Admin: Aufnahme und Stufen
-- ---------------------------------------------------------------------------

-- Anfragen mit Steckbrief, Herkunft, Notiz. 'open' = offen und spaeter, 'decided' = entschieden (neueste zuerst).
create function public.admin_advisor_admissions(p_view text default 'open')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_rows jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  if p_view not in ('open', 'decided') then
    raise exception 'admission_view_invalid' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(to_jsonb(t) order by
           case when p_view = 'open' then t.created_at end asc,
           case when p_view = 'decided' then t.decided_at end desc), '[]'::jsonb)
  into v_rows
  from (
    select a.id, a.user_id, a.status, a.topics, a.experience, a.how_i_work, a.link, a.created_at, a.decided_at,
           a.decline_reason, a.message, a.retry_after,
           coalesce(nullif(btrim(core.display_name), ''), nullif(btrim(profile.display_name), ''), '') as name,
           account.email::text as email,
           note.note,
           note.updated_at as note_updated_at,
           source.source,
           case when source.invite_link_id is not null then (
             select coalesce(nullif(btrim(c2.display_name), ''), nullif(btrim(p2.display_name), ''), '')
             from public.invite_links link
             left join public.person_core c2 on c2.user_id = link.user_id
             left join public.profiles p2 on p2.user_id = link.user_id
             where link.id = source.invite_link_id
           ) end as inviter_name,
           public.advisor_current_tier(a.user_id) as tier,
           (select count(*)::integer from public.advisor_admissions older
             where older.user_id = a.user_id and older.id <> a.id and older.status = 'declined') as earlier_declines
    from public.advisor_admissions a
    left join public.person_core core on core.user_id = a.user_id
    left join public.profiles profile on profile.user_id = a.user_id
    left join auth.users account on account.id = a.user_id
    left join public.advisor_admission_notes note on note.admission_id = a.id
    left join public.signup_sources source on source.user_id = a.user_id
    where (p_view = 'open' and a.status in ('open', 'later'))
       or (p_view = 'decided' and a.status in ('admitted', 'direct_expert', 'declined'))
    order by case when p_view = 'decided' then a.decided_at end desc nulls last, a.created_at
    limit 300
  ) t;
  return v_rows;
end;
$$;

-- Menschen auf Stufe 2 und 3, nach Namen (keine Rangliste).
create function public.admin_advisor_tiers()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(t) order by lower(t.name), t.user_id), '[]'::jsonb)
    from (
      select tier.user_id, tier.tier, tier.since,
             coalesce(nullif(btrim(core.display_name), ''), nullif(btrim(profile.display_name), ''), '') as name,
             exists (
               select 1 from public.consent_events ce
               where ce.user_id = tier.user_id and ce.kind = 'expert_pledge' and ce.action = 'granted'
                 and ce.text_version = public.current_expert_pledge_version()
             ) as pledge_ok
      from public.advisor_tiers tier
      left join public.person_core core on core.user_id = tier.user_id
      left join public.profiles profile on profile.user_id = tier.user_id
    ) t
  );
end;
$$;

create function public.admin_set_admission_note(p_admission uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  if not exists (select 1 from public.advisor_admissions where id = p_admission) then
    raise exception 'admission_missing' using errcode = 'P0002';
  end if;
  if v_note is null then
    delete from public.advisor_admission_notes where admission_id = p_admission;
  else
    insert into public.advisor_admission_notes (admission_id, note, updated_at, updated_by)
    values (p_admission, v_note, pg_catalog.now(), auth.uid())
    on conflict (admission_id) do update set note = excluded.note, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  end if;
end;
$$;

-- Entscheidung: later | admitted | direct_expert | declined. Gibt die Person und den neuen Status zurueck.
create function public.admin_decide_admission(
  p_admission uuid,
  p_decision text,
  p_message text default null,
  p_decline_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_row public.advisor_admissions%rowtype;
  v_message text := nullif(btrim(coalesce(p_message, '')), '');
  v_retry date;
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  if p_decision not in ('later', 'admitted', 'direct_expert', 'declined') then
    raise exception 'admission_decision_invalid' using errcode = '22023';
  end if;
  select * into v_row from public.advisor_admissions where id = p_admission for update;
  if not found then
    raise exception 'admission_missing' using errcode = 'P0002';
  end if;
  if v_row.status not in ('open', 'later') then
    raise exception 'admission_already_decided' using errcode = '55000';
  end if;
  -- Eine Person, die gerade keine Advisor-Rolle hat (oder als Programm-Konto markiert ist), wird nicht aufgenommen.
  if p_decision in ('admitted', 'direct_expert')
     and (not public.advisor_has_role(v_row.user_id) or public.is_founder_only(v_row.user_id)) then
    raise exception 'admission_not_advisor' using errcode = '42501';
  end if;

  if p_decision = 'later' then
    update public.advisor_admissions set status = 'later', updated_at = pg_catalog.now() where id = p_admission;
    return jsonb_build_object('user_id', v_row.user_id, 'status', 'later');
  end if;

  if p_decision = 'declined' then
    if p_decline_reason is null or p_decline_reason not in ('not_yet', 'stance') then
      raise exception 'admission_decline_reason_required' using errcode = '22023';
    end if;
    if char_length(coalesce(v_message, '')) < 40 then
      raise exception 'admission_message_required' using errcode = '22023';
    end if;
    if p_decline_reason = 'not_yet' then
      v_retry := ((pg_catalog.now() at time zone 'Europe/Berlin')::date + interval '6 months')::date;
    end if;
  end if;

  update public.advisor_admissions
  set status = p_decision,
      decided_at = pg_catalog.now(),
      decided_by = v_admin,
      decline_reason = case when p_decision = 'declined' then p_decline_reason end,
      message = v_message,
      retry_after = v_retry,
      updated_at = pg_catalog.now()
  where id = p_admission;

  if p_decision = 'admitted' then
    -- Wer schon Fachperson ist, wird durch eine Aufnahme nicht zurueckgestuft.
    if public.advisor_current_tier(v_row.user_id) < 2 then
      perform public.advisor_set_tier_internal(v_row.user_id, 2::smallint, 'Aufnahmegespraech', p_admission, v_admin);
    end if;
  elsif p_decision = 'direct_expert' then
    perform public.advisor_set_tier_internal(v_row.user_id, 3::smallint, 'Aufnahmegespraech, direkt Fachperson', p_admission, v_admin);
  end if;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  values (v_row.user_id, v_admin, 'expert_admission_decided', p_admission, '/advisor/anbieten')
  on conflict do nothing;

  return jsonb_build_object('user_id', v_row.user_id, 'status', p_decision);
end;
$$;

-- Stufe direkt setzen (Korrektur, Zurueckstufen, Freischaltung durch Maria). Immer mit Grund.
create function public.admin_set_advisor_tier(p_user uuid, p_tier smallint, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then
    raise exception 'advisor_tier_reason_required' using errcode = '22023';
  end if;
  if p_tier >= 2 and (not public.advisor_has_role(p_user) or public.is_founder_only(p_user)) then
    raise exception 'admission_not_advisor' using errcode = '42501';
  end if;
  perform public.advisor_set_tier_internal(p_user, p_tier, p_reason, null, auth.uid());
end;
$$;

-- Zwoelf Monate nach der Entscheidung (oder dem Zurueckziehen) ist die Notiz weg. Nur der Datenschutz-Lauf ruft das auf.
-- Antwort wie bei den anderen Loeschschritten: nur eine Zahl in einem Objekt (retentionCleanup.ts liest sie).
create function public.purge_expired_admission_notes()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.advisor_admission_notes note
  using public.advisor_admissions a
  where a.id = note.admission_id
    and a.status in ('admitted', 'direct_expert', 'declined', 'withdrawn')
    and coalesce(a.decided_at, a.updated_at) < pg_catalog.now() - interval '12 months';
  get diagnostics v_count = row_count;
  return jsonb_build_object('deletedAdmissionNotes', v_count);
end;
$$;

revoke all on function public.admin_advisor_admissions(text) from public, anon;
grant execute on function public.admin_advisor_admissions(text) to authenticated;
revoke all on function public.admin_advisor_tiers() from public, anon;
grant execute on function public.admin_advisor_tiers() to authenticated;
revoke all on function public.admin_set_admission_note(uuid, text) from public, anon;
grant execute on function public.admin_set_admission_note(uuid, text) to authenticated;
revoke all on function public.admin_decide_admission(uuid, text, text, text) from public, anon;
grant execute on function public.admin_decide_admission(uuid, text, text, text) to authenticated;
revoke all on function public.admin_set_advisor_tier(uuid, smallint, text) from public, anon;
grant execute on function public.admin_set_advisor_tier(uuid, smallint, text) to authenticated;
revoke all on function public.purge_expired_admission_notes() from public, anon, authenticated;
grant execute on function public.purge_expired_admission_notes() to service_role;

commit;
