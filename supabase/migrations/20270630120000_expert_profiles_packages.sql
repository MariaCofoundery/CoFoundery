-- Etappe 2, Schritt 3: Profil und Pakete der Fachleute (Bauplan vom 20.12.2026, Abschnitte "2a Profil mit Paketen",
-- "2a Erreichbarkeit", "2a Abrechnung von Hand").
--
--   * advisor_public_profiles: ab Stufe 2 ein Profil (Themenfelder, "Womit ich helfe", Sprachen, kostenlose
--     Sprechstunde) und die Pause (selbst gesetzt mit optionalem Enddatum; automatisch kommt mit den Anfragen in Schritt 4).
--   * expert_packages + expert_package_versions: bis zu drei Pakete je Person, jede Aenderung ist eine neue Fassung und
--     geht in die Pruefung. Sichtbar ist nur die freigegebene Fassung; sie bleibt sichtbar, bis eine neue freigegeben ist.
--     Pakete vorbereiten und einreichen geht ab Stufe 2 (Weg zur Fachperson: "Arbeitsprobe und gepruefte Pakete"),
--     sichtbar werden sie erst ab Stufe 3.
--   * Bedingungen fuer Fachleute (Provision, Buchungen melden, Storno): eigene Zustimmungsart 'expert_terms' mit Fassung,
--     noetig, bevor ein Paket in die Pruefung geht.
--   * platform_switches: der Schalter "Fachleute sichtbar" (das Tor). Bis Maria ihn umlegt, sehen Profile und Pakete
--     nur die Person selbst und Plattform-Admins (Vorschau).
--
-- Nie sichtbar: bei Sperre oder Ausschluss, waehrend der Pause, ohne Zusage zur Erreichbarkeit, unter Stufe 2 (Profil)
-- bzw. unter Stufe 3 (Pakete). Keine Sterne, keine Zahlen ueber Menschen, keine Merkmale wie Geschlecht oder Herkunft.
-- Niemand liest fremde Zeilen direkt; alles laeuft ueber Funktionen.

-- ---------------------------------------------------------------------------
-- 1. Schalter und Fassungen
-- ---------------------------------------------------------------------------

create table public.platform_switches (
  key text primary key,
  enabled boolean not null default false,
  changed_at timestamptz not null default pg_catalog.now(),
  changed_by uuid references auth.users (id) on delete set null,
  constraint platform_switches_key check (key in ('experts_visible'))
);
alter table public.platform_switches enable row level security;
revoke all on public.platform_switches from public, anon, authenticated;
insert into public.platform_switches (key, enabled) values ('experts_visible', false);
comment on table public.platform_switches is
  'Plattform-Schalter (Etappe 2). experts_visible = das Tor: erst dann sehen Mitglieder Profile und Pakete der Fachleute.';

create function public.experts_visible()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select enabled from public.platform_switches where key = 'experts_visible'), false);
$$;
revoke all on function public.experts_visible() from public, anon, authenticated;

create function public.current_expert_terms_version()
returns text
language sql
immutable
set search_path = ''
as $$ select 'bedingungen-2026-12-21'::text; $$;

alter table public.consent_events drop constraint consent_events_kind;
alter table public.consent_events add constraint consent_events_kind check (kind in (
  'advisor_person', 'advisor_team_review', 'advisor_setup', 'team_invite', 'team_share', 'program_code', 'values_share',
  'ec_strain', 'community_code', 'expert_pledge', 'expert_terms'
));

-- Sprachen im Profil: eine feste Liste von Codes (Namen zeigt die App in der jeweiligen Sprache).
create function public.expert_language_keys()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['de', 'en', 'fr', 'es', 'it', 'pt', 'nl', 'pl', 'tr', 'ar', 'fa', 'ru', 'uk']::text[]; $$;

-- ---------------------------------------------------------------------------
-- 2. Profil
-- ---------------------------------------------------------------------------

create table public.advisor_public_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  topics text[] not null,
  helps_with text not null,
  languages text[] not null,
  office_hours boolean not null default false,
  office_minutes smallint,
  office_rhythm text,
  calendar_url text,
  paused_at timestamptz,
  pause_until date,
  pause_kind text,
  last_suggested_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint advisor_public_profiles_topics check (
    cardinality(topics) between 1 and 3 and topics <@ public.expert_topic_keys()
  ),
  constraint advisor_public_profiles_helps check (char_length(helps_with) between 40 and 600),
  constraint advisor_public_profiles_languages check (
    cardinality(languages) between 1 and 6 and languages <@ public.expert_language_keys()
  ),
  constraint advisor_public_profiles_office check (
    not office_hours
    or (office_minutes between 15 and 90 and office_rhythm in ('weekly', 'biweekly', 'monthly')
        and calendar_url ~ '^https://[^\s]{4,}$' and char_length(calendar_url) <= 300)
  ),
  constraint advisor_public_profiles_pause check (
    (paused_at is null and pause_until is null and pause_kind is null)
    or (paused_at is not null and pause_kind in ('self', 'auto'))
  )
);
alter table public.advisor_public_profiles enable row level security;
revoke all on public.advisor_public_profiles from public, anon, authenticated;
grant select on public.advisor_public_profiles to authenticated;
create policy advisor_public_profiles_own_read on public.advisor_public_profiles
  for select to authenticated using (user_id = auth.uid());
comment on table public.advisor_public_profiles is
  'Profil der Fachleute ab Stufe 2 (Etappe 2). Lesen nur die eigene Zeile; andere ueber get_expert_profile. '
  'last_suggested_at: nur das Datum des letzten Vorschlags (faire Reihenfolge, Schritt 4), keine Klicks.';

-- Pausiert = Pause gesetzt und das Enddatum (falls es eins gibt) ist noch nicht vorbei (Berliner Kalendertag).
create function public.expert_is_paused(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.advisor_public_profiles p
    where p.user_id = p_user and p.paused_at is not null
      and (p.pause_until is null or p.pause_until >= (pg_catalog.now() at time zone 'Europe/Berlin')::date)
  );
$$;
revoke all on function public.expert_is_paused(uuid) from public, anon, authenticated;

-- Warum ein Profil gerade nicht sichtbar ist (leer = sichtbar). Fuer die eigene Vorschau und den Admin; die Gruende
-- sagen nichts, was die Person nicht ohnehin ueber sich weiss.
create function public.expert_profile_hidden_reasons(p_user uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select array_remove(array[
    case when not exists (select 1 from public.advisor_public_profiles where user_id = p_user) then 'no_profile' end,
    case when public.advisor_current_tier(p_user) < 2 then 'tier' end,
    case when not exists (
      select 1 from public.consent_events c
      where c.user_id = p_user and c.kind = 'expert_pledge' and c.action = 'granted'
        and c.text_version = public.current_expert_pledge_version()
    ) then 'pledge' end,
    case when public.expert_is_paused(p_user) then 'paused' end,
    case when public.is_account_restricted(p_user) then 'restricted' end,
    case when not public.experts_visible() then 'gate' end
  ], null);
$$;
revoke all on function public.expert_profile_hidden_reasons(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Pakete mit Fassungen
-- ---------------------------------------------------------------------------

create table public.expert_packages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  offline boolean not null default false,
  created_at timestamptz not null default pg_catalog.now()
);
create index expert_packages_user_idx on public.expert_packages (user_id, created_at);

create table public.expert_package_versions (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.expert_packages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  version_no integer not null,
  state text not null default 'draft',
  title text,
  outcome text,
  audience text,
  process text,
  duration text,
  price_net_cents integer,
  vat_mode text,
  limits text,
  topics text[] not null default '{}',
  review_note text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint expert_package_versions_state check (state in ('draft', 'review', 'approved', 'returned', 'superseded')),
  constraint expert_package_versions_lengths check (
    (title is null or char_length(title) between 5 and 80)
    and (outcome is null or char_length(outcome) between 20 and 220)
    and (audience is null or char_length(audience) between 10 and 200)
    and (process is null or char_length(process) between 20 and 700)
    and (duration is null or char_length(duration) between 3 and 80)
    and (limits is null or char_length(limits) between 10 and 400)
    and (price_net_cents is null or price_net_cents between 100 and 1000000)
    and (vat_mode is null or vat_mode in ('plus_vat', 'small_business'))
    and cardinality(topics) <= 2 and topics <@ public.expert_topic_keys()
  ),
  -- Alles ausser einem Entwurf ist vollstaendig.
  constraint expert_package_versions_complete check (
    state = 'draft'
    or (title is not null and outcome is not null and audience is not null and process is not null and duration is not null
        and limits is not null and price_net_cents is not null and vat_mode is not null and cardinality(topics) >= 1)
  ),
  constraint expert_package_versions_note check (
    (state <> 'returned' or char_length(coalesce(review_note, '')) >= 10)
    and (review_note is null or char_length(review_note) <= 1000)
  ),
  constraint expert_package_versions_no unique (package_id, version_no)
);
-- Je Paket hoechstens eine offene Fassung (Entwurf, in Pruefung, zurueckgegeben) und hoechstens eine freigegebene.
create unique index expert_package_versions_one_open on public.expert_package_versions (package_id)
  where state in ('draft', 'review', 'returned');
create unique index expert_package_versions_one_live on public.expert_package_versions (package_id)
  where state = 'approved';
create index expert_package_versions_review_idx on public.expert_package_versions (state, submitted_at)
  where state = 'review';

alter table public.expert_packages enable row level security;
alter table public.expert_package_versions enable row level security;
revoke all on public.expert_packages from public, anon, authenticated;
revoke all on public.expert_package_versions from public, anon, authenticated;
grant select on public.expert_packages to authenticated;
grant select on public.expert_package_versions to authenticated;
create policy expert_packages_own_read on public.expert_packages
  for select to authenticated using (user_id = auth.uid());
create policy expert_package_versions_own_read on public.expert_package_versions
  for select to authenticated using (user_id = auth.uid());
comment on table public.expert_packages is
  'Pakete der Fachleute (hoechstens drei je Person). Lesen nur die eigenen; andere ueber get_expert_profile.';
comment on table public.expert_package_versions is
  'Fassungen eines Pakets: Entwurf -> in Pruefung -> freigegeben oder zurueckgegeben; die alte Freigabe wird abgeloest.';

-- ---------------------------------------------------------------------------
-- 4. Lesen
-- ---------------------------------------------------------------------------

create function public.expert_package_version_json(v public.expert_package_versions)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case when v.id is null then null else jsonb_build_object(
    'id', v.id, 'version_no', v.version_no, 'state', v.state, 'title', v.title, 'outcome', v.outcome,
    'audience', v.audience, 'process', v.process, 'duration', v.duration, 'price_net_cents', v.price_net_cents,
    'vat_mode', v.vat_mode, 'limits', v.limits, 'topics', to_jsonb(v.topics), 'review_note', v.review_note,
    'submitted_at', v.submitted_at, 'reviewed_at', v.reviewed_at, 'updated_at', v.updated_at
  ) end;
$$;
revoke all on function public.expert_package_version_json(public.expert_package_versions) from public, anon, authenticated;

-- Der eigene Stand: Profil, Pause, Pakete mit freigegebener und offener Fassung, und warum (noch) nicht sichtbar.
create function public.get_my_expert_profile()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.advisor_public_profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  select * into v_profile from public.advisor_public_profiles where user_id = v_uid;
  return jsonb_build_object(
    'tier', public.advisor_current_tier(v_uid),
    'terms_ok', exists (
      select 1 from public.consent_events c
      where c.user_id = v_uid and c.kind = 'expert_terms' and c.action = 'granted'
        and c.text_version = public.current_expert_terms_version()
    ),
    'hidden_reasons', to_jsonb(public.expert_profile_hidden_reasons(v_uid)),
    'paused', public.expert_is_paused(v_uid),
    'profile', case when v_profile.user_id is null then null else jsonb_build_object(
      'topics', to_jsonb(v_profile.topics), 'helps_with', v_profile.helps_with, 'languages', to_jsonb(v_profile.languages),
      'office_hours', v_profile.office_hours, 'office_minutes', v_profile.office_minutes,
      'office_rhythm', v_profile.office_rhythm, 'calendar_url', v_profile.calendar_url,
      'paused_at', v_profile.paused_at, 'pause_until', v_profile.pause_until, 'pause_kind', v_profile.pause_kind,
      'updated_at', v_profile.updated_at
    ) end,
    'packages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'offline', p.offline, 'created_at', p.created_at,
        'live', (select public.expert_package_version_json(v) from public.expert_package_versions v
                 where v.package_id = p.id and v.state = 'approved'),
        'open', (select public.expert_package_version_json(v) from public.expert_package_versions v
                 where v.package_id = p.id and v.state in ('draft', 'review', 'returned'))
      ) order by p.created_at)
      from public.expert_packages p where p.user_id = v_uid
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_my_expert_profile() from public, anon;
grant execute on function public.get_my_expert_profile() to authenticated;

-- Ein Profil ansehen. Mitglieder sehen es nur, wenn es sichtbar ist (Tor offen, Stufe 2, Zusage, keine Pause, keine
-- Sperre) - sonst null, ohne zu verraten, warum. Die Person selbst und Plattform-Admins sehen immer eine Vorschau mit
-- den Gruenden. Pakete nur ab Stufe 3, nur die freigegebene Fassung, nicht offline.
create function public.get_expert_profile(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_viewer uuid := auth.uid();
  v_profile public.advisor_public_profiles%rowtype;
  v_reasons text[];
  v_preview boolean;
  v_tier smallint;
begin
  if v_viewer is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_viewer) then
    return null;
  end if;
  select * into v_profile from public.advisor_public_profiles where user_id = p_user;
  if v_profile.user_id is null then
    return null;
  end if;
  v_preview := v_viewer = p_user or public.is_platform_admin();
  v_reasons := public.expert_profile_hidden_reasons(p_user);
  if cardinality(v_reasons) > 0 and not v_preview then
    return null;
  end if;
  v_tier := public.advisor_current_tier(p_user);
  return jsonb_build_object(
    'user_id', p_user,
    'name', coalesce((select nullif(btrim(c.display_name), '') from public.person_core c where c.user_id = p_user),
                     (select nullif(btrim(p.display_name), '') from public.profiles p where p.user_id = p_user), ''),
    'photo', exists (select 1 from public.person_core c where c.user_id = p_user and c.photo_visible_to_members),
    'tier', v_tier,
    'topics', to_jsonb(v_profile.topics),
    'helps_with', v_profile.helps_with,
    'languages', to_jsonb(v_profile.languages),
    'office_hours', case when v_profile.office_hours then jsonb_build_object(
      'minutes', v_profile.office_minutes, 'rhythm', v_profile.office_rhythm, 'calendar_url', v_profile.calendar_url
    ) end,
    'paused', public.expert_is_paused(p_user),
    'preview', v_preview,
    'hidden_reasons', case when v_preview then to_jsonb(v_reasons) else '[]'::jsonb end,
    'packages', case when v_tier < 3 then '[]'::jsonb else coalesce((
      select jsonb_agg(public.expert_package_version_json(v) - 'review_note' - 'submitted_at' - 'reviewed_at' - 'state'
                       order by p.created_at)
      from public.expert_packages p
      join public.expert_package_versions v on v.package_id = p.id and v.state = 'approved'
      where p.user_id = p_user and not p.offline
    ), '[]'::jsonb) end
  );
end;
$$;
revoke all on function public.get_expert_profile(uuid) from public, anon;
grant execute on function public.get_expert_profile(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Schreiben: Profil, Pause, Bedingungen
-- ---------------------------------------------------------------------------

create function public.expert_require_writer(p_min_tier smallint)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_uid) then
    raise exception 'account_restricted' using errcode = '42501';
  end if;
  if public.advisor_current_tier(v_uid) < p_min_tier then
    raise exception 'not_admitted' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;
revoke all on function public.expert_require_writer(smallint) from public, anon, authenticated;

create function public.save_my_expert_profile(
  p_topics text[],
  p_helps_with text,
  p_languages text[],
  p_office_hours boolean,
  p_office_minutes smallint default null,
  p_office_rhythm text default null,
  p_calendar_url text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.expert_require_writer(2::smallint);
  v_topics text[] := (select coalesce(array_agg(distinct t), '{}') from unnest(coalesce(p_topics, '{}')) t);
  v_languages text[] := (select coalesce(array_agg(distinct l), '{}') from unnest(coalesce(p_languages, '{}')) l);
begin
  insert into public.advisor_public_profiles as p
    (user_id, topics, helps_with, languages, office_hours, office_minutes, office_rhythm, calendar_url)
  values (v_uid, v_topics, btrim(coalesce(p_helps_with, '')), v_languages, coalesce(p_office_hours, false),
          case when p_office_hours then p_office_minutes end, case when p_office_hours then p_office_rhythm end,
          case when p_office_hours then nullif(btrim(coalesce(p_calendar_url, '')), '') end)
  on conflict (user_id) do update set
    topics = excluded.topics, helps_with = excluded.helps_with, languages = excluded.languages,
    office_hours = excluded.office_hours, office_minutes = excluded.office_minutes,
    office_rhythm = excluded.office_rhythm, calendar_url = excluded.calendar_url, updated_at = pg_catalog.now();
exception
  when check_violation then
    raise exception 'expert_profile_invalid' using errcode = '22023';
end;
$$;
revoke all on function public.save_my_expert_profile(text[], text, text[], boolean, smallint, text, text) from public, anon;
grant execute on function public.save_my_expert_profile(text[], text, text[], boolean, smallint, text, text) to authenticated;

-- Pause selbst setzen (optional bis zu einem Tag, hoechstens ein Jahr) oder beenden. Keine Massnahme, kein Protokoll.
create function public.set_my_expert_pause(p_paused boolean, p_until date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (pg_catalog.now() at time zone 'Europe/Berlin')::date;
begin
  if v_uid is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.advisor_public_profiles where user_id = v_uid) then
    raise exception 'expert_profile_missing' using errcode = 'P0002';
  end if;
  if p_paused and p_until is not null and (p_until < v_today or p_until > v_today + 366) then
    raise exception 'expert_pause_invalid' using errcode = '22023';
  end if;
  update public.advisor_public_profiles set
    paused_at = case when p_paused then pg_catalog.now() end,
    pause_until = case when p_paused then p_until end,
    pause_kind = case when p_paused then 'self' end,
    updated_at = pg_catalog.now()
  where user_id = v_uid;
end;
$$;
revoke all on function public.set_my_expert_pause(boolean, date) from public, anon;
grant execute on function public.set_my_expert_pause(boolean, date) to authenticated;

create function public.accept_expert_terms()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.expert_require_writer(2::smallint);
begin
  if exists (
    select 1 from public.consent_events
    where user_id = v_uid and kind = 'expert_terms' and action = 'granted' and text_version = public.current_expert_terms_version()
  ) then
    return;
  end if;
  insert into public.consent_events (user_id, kind, action, actor_user_id, text_version)
  values (v_uid, 'expert_terms', 'granted', v_uid, public.current_expert_terms_version());
end;
$$;
revoke all on function public.accept_expert_terms() from public, anon;
grant execute on function public.accept_expert_terms() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Schreiben: Pakete
-- ---------------------------------------------------------------------------

-- Entwurf speichern. Ohne Paket-ID entsteht ein neues Paket (hoechstens drei). Gibt es schon eine freigegebene Fassung,
-- entsteht daneben eine neue offene Fassung; die freigegebene bleibt sichtbar. Waehrend der Pruefung wird nicht
-- geaendert (erst zurueckziehen).
create function public.save_my_package_draft(
  p_package uuid,
  p_title text,
  p_outcome text,
  p_audience text,
  p_process text,
  p_duration text,
  p_price_net_cents integer,
  p_vat_mode text,
  p_limits text,
  p_topics text[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.expert_require_writer(2::smallint);
  v_package uuid := p_package;
  v_open public.expert_package_versions%rowtype;
  v_topics text[] := (select coalesce(array_agg(distinct t), '{}') from unnest(coalesce(p_topics, '{}')) t);
begin
  if v_package is null then
    if (select count(*) from public.expert_packages where user_id = v_uid) >= 3 then
      raise exception 'expert_package_limit' using errcode = '54000';
    end if;
    insert into public.expert_packages (user_id) values (v_uid) returning id into v_package;
  elsif not exists (select 1 from public.expert_packages where id = v_package and user_id = v_uid) then
    raise exception 'expert_package_missing' using errcode = 'P0002';
  end if;

  select * into v_open from public.expert_package_versions
  where package_id = v_package and state in ('draft', 'review', 'returned') for update;
  if v_open.state = 'review' then
    raise exception 'expert_package_in_review' using errcode = '55000';
  end if;

  if v_open.id is null then
    insert into public.expert_package_versions (package_id, user_id, version_no, state, title, outcome, audience, process,
                                                duration, price_net_cents, vat_mode, limits, topics)
    values (v_package, v_uid,
            coalesce((select max(version_no) from public.expert_package_versions where package_id = v_package), 0) + 1,
            'draft', nullif(btrim(coalesce(p_title, '')), ''), nullif(btrim(coalesce(p_outcome, '')), ''),
            nullif(btrim(coalesce(p_audience, '')), ''), nullif(btrim(coalesce(p_process, '')), ''),
            nullif(btrim(coalesce(p_duration, '')), ''), p_price_net_cents, p_vat_mode,
            nullif(btrim(coalesce(p_limits, '')), ''), v_topics);
  else
    -- Eine zurueckgegebene Fassung wird beim Bearbeiten wieder zum Entwurf; der Hinweis bleibt zum Nachlesen stehen.
    update public.expert_package_versions set
      state = 'draft', title = nullif(btrim(coalesce(p_title, '')), ''), outcome = nullif(btrim(coalesce(p_outcome, '')), ''),
      audience = nullif(btrim(coalesce(p_audience, '')), ''), process = nullif(btrim(coalesce(p_process, '')), ''),
      duration = nullif(btrim(coalesce(p_duration, '')), ''), price_net_cents = p_price_net_cents, vat_mode = p_vat_mode,
      limits = nullif(btrim(coalesce(p_limits, '')), ''), topics = v_topics, updated_at = pg_catalog.now()
    where id = v_open.id;
  end if;
  return v_package;
exception
  when check_violation then
    raise exception 'expert_package_invalid' using errcode = '22023';
end;
$$;
revoke all on function public.save_my_package_draft(uuid, text, text, text, text, text, integer, text, text, text[]) from public, anon;
grant execute on function public.save_my_package_draft(uuid, text, text, text, text, text, integer, text, text, text[]) to authenticated;

-- Zur Pruefung geben: nur vollstaendig und mit den Bedingungen fuer Fachleute in der geltenden Fassung.
create function public.submit_my_package(p_package uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.expert_require_writer(2::smallint);
  v_open public.expert_package_versions%rowtype;
begin
  if not exists (
    select 1 from public.consent_events
    where user_id = v_uid and kind = 'expert_terms' and action = 'granted' and text_version = public.current_expert_terms_version()
  ) then
    raise exception 'expert_terms_required' using errcode = '42501';
  end if;
  select v.* into v_open from public.expert_package_versions v
  join public.expert_packages p on p.id = v.package_id and p.user_id = v_uid
  where v.package_id = p_package and v.state = 'draft' for update of v;
  if v_open.id is null then
    raise exception 'expert_package_missing' using errcode = 'P0002';
  end if;
  update public.expert_package_versions set state = 'review', submitted_at = pg_catalog.now(), updated_at = pg_catalog.now()
  where id = v_open.id;
exception
  when check_violation then
    raise exception 'expert_package_incomplete' using errcode = '22023';
end;
$$;
revoke all on function public.submit_my_package(uuid) from public, anon;
grant execute on function public.submit_my_package(uuid) to authenticated;

-- Aus der Pruefung zurueckziehen (um noch etwas zu aendern).
create function public.withdraw_my_package(p_package uuid)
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
  update public.expert_package_versions v set state = 'draft', submitted_at = null, updated_at = pg_catalog.now()
  from public.expert_packages p
  where v.package_id = p.id and p.user_id = v_uid and p.id = p_package and v.state = 'review';
  if not found then
    raise exception 'expert_package_missing' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.withdraw_my_package(uuid) from public, anon;
grant execute on function public.withdraw_my_package(uuid) to authenticated;

-- Offline nehmen oder wieder zeigen. Zeigen geht ohne erneute Pruefung, weil die freigegebene Fassung unveraendert ist.
create function public.set_my_package_offline(p_package uuid, p_offline boolean)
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
  update public.expert_packages set offline = coalesce(p_offline, true) where id = p_package and user_id = v_uid;
  if not found then
    raise exception 'expert_package_missing' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.set_my_package_offline(uuid, boolean) from public, anon;
grant execute on function public.set_my_package_offline(uuid, boolean) to authenticated;

-- Ein Paket ganz loeschen (mit allen Fassungen). Buchungen kommen mit Schritt 4 und regeln das dann neu.
create function public.delete_my_package(p_package uuid)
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
  delete from public.expert_packages where id = p_package and user_id = v_uid;
  if not found then
    raise exception 'expert_package_missing' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.delete_my_package(uuid) from public, anon;
grant execute on function public.delete_my_package(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Admin: Pakete pruefen, Tor
-- ---------------------------------------------------------------------------

-- Pakete in Pruefung (aelteste zuerst) mit der bisher freigegebenen Fassung zum Vergleich.
create function public.admin_expert_packages(p_view text default 'review')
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
  if p_view not in ('review', 'live') then
    raise exception 'admin_view_invalid' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'package_id', p.id, 'user_id', p.user_id, 'offline', p.offline,
      'name', coalesce((select nullif(btrim(c.display_name), '') from public.person_core c where c.user_id = p.user_id), ''),
      'tier', public.advisor_current_tier(p.user_id),
      'version', public.expert_package_version_json(v),
      'live', case when v.state = 'approved' then null else
        (select public.expert_package_version_json(a) from public.expert_package_versions a
         where a.package_id = p.id and a.state = 'approved') end
    ) order by coalesce(v.submitted_at, v.reviewed_at))
    from public.expert_package_versions v
    join public.expert_packages p on p.id = v.package_id
    where (p_view = 'review' and v.state = 'review') or (p_view = 'live' and v.state = 'approved')
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_expert_packages(text) from public, anon;
grant execute on function public.admin_expert_packages(text) to authenticated;

-- Freigeben (die alte Freigabe wird abgeloest) oder mit Hinweis zurueckgeben. Die Person bekommt einen Hinweis.
create function public.admin_review_package(p_version uuid, p_decision text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_version public.expert_package_versions%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  if p_decision not in ('approve', 'return') then
    raise exception 'admin_decision_invalid' using errcode = '22023';
  end if;
  if p_decision = 'return' and char_length(coalesce(v_note, '')) < 10 then
    raise exception 'expert_review_note_required' using errcode = '22023';
  end if;
  select * into v_version from public.expert_package_versions where id = p_version for update;
  if v_version.id is null or v_version.state <> 'review' then
    raise exception 'expert_package_not_in_review' using errcode = '55000';
  end if;
  if v_version.user_id = v_admin then
    raise exception 'expert_review_own' using errcode = '42501';
  end if;
  if p_decision = 'approve' then
    update public.expert_package_versions set state = 'superseded', updated_at = pg_catalog.now()
    where package_id = v_version.package_id and state = 'approved';
  end if;
  update public.expert_package_versions set
    state = case when p_decision = 'approve' then 'approved' else 'returned' end,
    review_note = v_note, reviewed_at = pg_catalog.now(), reviewed_by = v_admin, updated_at = pg_catalog.now()
  where id = p_version;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  values (v_version.user_id, null, 'expert_package_reviewed', v_version.id, '/advisor/anbieten#pakete')
  on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
end;
$$;
revoke all on function public.admin_review_package(uuid, text, text) from public, anon;
grant execute on function public.admin_review_package(uuid, text, text) to authenticated;

create function public.admin_platform_switches()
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
  return coalesce((select jsonb_object_agg(key, jsonb_build_object('enabled', enabled, 'changed_at', changed_at))
                   from public.platform_switches), '{}'::jsonb);
end;
$$;
revoke all on function public.admin_platform_switches() from public, anon;
grant execute on function public.admin_platform_switches() to authenticated;

create function public.admin_set_platform_switch(p_key text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  update public.platform_switches set enabled = coalesce(p_enabled, false), changed_at = pg_catalog.now(), changed_by = auth.uid()
  where key = p_key;
  if not found then
    raise exception 'admin_switch_invalid' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.admin_set_platform_switch(text, boolean) from public, anon;
grant execute on function public.admin_set_platform_switch(text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Hinweis, Admin-Herz
-- ---------------------------------------------------------------------------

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
  'program_note_shared', 'expert_admission_decided', 'moderation_message', 'report_handled', 'expert_package_reviewed'
]::text[]));

-- Pakete in Pruefung zaehlen am Admin-Herz mit (laufende Fassung aus 20270629120000, eine Zeile ergaenzt).
CREATE OR REPLACE FUNCTION public.admin_attention_breakdown()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_news timestamptz; v_acc timestamptz;
begin
  if not public.is_platform_admin() then return '{}'::jsonb; end if;
  select coalesce((select n.seen_at from public.admin_newsletter_seen n where n.admin_user_id = auth.uid()), pg_catalog.now() - interval '7 days') into v_news;
  select coalesce((select a.seen_at from public.admin_area_seen a where a.admin_user_id = auth.uid() and a.area = 'accounts'), pg_catalog.now() - interval '7 days') into v_acc;
  return jsonb_build_object(
    'feedback', (select count(*) from public.product_feedback f where not exists (
                   select 1 from public.admin_feedback_reads r where r.feedback_id = f.id and r.admin_user_id = auth.uid())),
    'reports', public.moderation_waiting_count(),
    'admissions', (select count(*) from public.advisor_admissions where status = 'open'),
    'packages', (select count(*) from public.expert_package_versions where state = 'review'),
    'radar', (select count(*) from public.radar_signals where review_status = 'new'),
    'recommendations', (select count(*) from public.network_recommendations where status = 'review'),
    'events', (select count(*) from public.ecosystem_events where status = 'pending'),
    'newsletter', (select count(*) from public.newsletter_subscriptions where status = 'confirmed' and confirmed_at > v_news)
                + (select count(*) from public.newsletter_public_subscribers where status = 'confirmed' and confirmed_at > v_news),
    'highlights', (select count(*) from public.connect_highlight_placements where starts_at <= pg_catalog.now() and ends_at > pg_catalog.now() and ends_at <= pg_catalog.now() + interval '3 days'),
    'cron', (select count(*) from public.cron_heartbeats where last_ok is false),
    'accounts', (select count(*) from public.person_core where created_at > v_acc)
  );
end;
$function$;
