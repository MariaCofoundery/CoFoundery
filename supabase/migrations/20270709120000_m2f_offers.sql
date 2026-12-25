-- Angebote von Made2Found (Etappe C, 25.12.2026 mit Maria).
--
-- Die zweite Saeule neben den Fachleuten: Was Made2Found selbst anbietet. Zuerst Workshops ("The Human Side of
-- Founding", 40 Themen in fuenf Bereichen), spaeter Event-Formate, ein Zirkel und Kurse. Darum EINE Liste mit einer Art
-- (kind). Maria pflegt sie im Admin; ohne Grenze bei der Anzahl. Getrennt von den Fachleuten: Dort geht es um Provision,
-- hier um eigenes Angebot. Wer ein Angebot leitet, steht dabei (m2f_offer_leads) - zum Beispiel Maria.
--
-- Mitglieder sehen veroeffentlichte Angebote erst, wenn das eigene Tor offen ist (platform_switches 'offers_visible');
-- Admins sehen alles vorher. Eine Anfrage ist keine Buchung: Name, E-Mail, auf Wunsch Team oder Programm und ein Text
-- gehen an das Team von Made2Found, das sich meldet. Keine Kasse, keine Preise als Zahl (price_note ist Text, die
-- Preise sind noch Hypothesen).
--
-- NIE an Mitglieder: internal_note am Angebot, die Notiz zu einer Anfrage (eigene Tabelle, nicht im Export).
-- Mitteilungen in der App ohne Inhalt; Mails gibt es hier bewusst nicht.
--
-- Die 40 Themen kommen als ENTWUERFE mit (Marias Titel und Uebungstexte unveraendert). Interna aus dem PDF (frueherer
-- Titel, Markus Begerow, Grenze zur Therapie) stehen nur in internal_note.

-- ---------------------------------------------------------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------------------------------------------------------

create or replace function public.m2f_offer_area_keys()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['cofounder', 'team', 'identity', 'visibility', 'decision']::text[] $$;

create table public.m2f_offers (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'workshop' check (kind in ('workshop', 'event_format', 'circle', 'course')),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 80),
  number smallint check (number between 1 and 999),
  area text check (area is null or area = any (public.m2f_offer_area_keys())),
  title text not null check (char_length(btrim(title)) between 3 and 140),
  focus text check (char_length(focus) <= 160),
  summary text not null check (char_length(btrim(summary)) between 10 and 600),
  body text check (char_length(body) <= 4000),
  audience text[] not null default array['founders', 'teams']::text[]
    check (cardinality(audience) >= 1 and audience <@ array['founders', 'teams', 'programs']::text[]),
  formats text[] not null default array['online', 'onsite']::text[]
    check (cardinality(formats) >= 1 and formats <@ array['online', 'onsite']::text[]),
  duration text check (char_length(duration) <= 80),
  price_note text check (char_length(price_note) <= 200),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  internal_note text check (char_length(internal_note) <= 2000),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  check (status <> 'published' or published_at is not null)
);

create table public.m2f_offer_leads (
  offer_id uuid not null references public.m2f_offers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  position smallint not null default 0,
  created_at timestamptz not null default pg_catalog.now(),
  primary key (offer_id, user_id)
);
create index m2f_offer_leads_user_idx on public.m2f_offer_leads (user_id);

create table public.m2f_offer_requests (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.m2f_offers(id) on delete restrict,
  offer_title_snapshot text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  for_kind text not null check (for_kind in ('self', 'team', 'program')),
  team_id uuid references public.founder_teams(id) on delete set null,
  org_id uuid references public.advisor_orgs(id) on delete set null,
  message text not null check (char_length(message) between 20 and 1500),
  preferred_format text not null default 'either' check (preferred_format in ('online', 'onsite', 'either')),
  group_size smallint check (group_size between 1 and 500),
  status text not null default 'open' check (status in ('open', 'in_contact', 'agreed', 'declined', 'withdrawn', 'closed')),
  reply text check (char_length(reply) <= 1500),
  answered_at timestamptz,
  answered_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);
create index m2f_offer_requests_user_idx on public.m2f_offer_requests (user_id, created_at desc);
create index m2f_offer_requests_open_idx on public.m2f_offer_requests (status, created_at) where status in ('open', 'in_contact');

-- Arbeitsnotiz des Teams zu einer Anfrage. Nie an die anfragende Person, nicht im Export.
create table public.m2f_offer_request_notes (
  request_id uuid primary key references public.m2f_offer_requests(id) on delete cascade,
  note text not null check (char_length(note) <= 2000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default pg_catalog.now()
);

alter table public.m2f_offers enable row level security;
alter table public.m2f_offer_leads enable row level security;
alter table public.m2f_offer_requests enable row level security;
alter table public.m2f_offer_request_notes enable row level security;

-- Nur das Eigene lesen (fuer den Datenexport mit dem eigenen Konto). Geschrieben wird nur ueber die Funktionen unten.
create policy m2f_offer_requests_own_read on public.m2f_offer_requests for select to authenticated using (user_id = auth.uid());
create policy m2f_offer_leads_own_read on public.m2f_offer_leads for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.m2f_offers, public.m2f_offer_leads, public.m2f_offer_requests, public.m2f_offer_request_notes
  from anon, authenticated;
revoke select on public.m2f_offers, public.m2f_offer_request_notes from anon, authenticated;
revoke select on public.m2f_offer_requests, public.m2f_offer_leads from anon;

-- ---------------------------------------------------------------------------------------------------------------------
-- Tor und Mitteilungen
-- ---------------------------------------------------------------------------------------------------------------------

alter table public.platform_switches drop constraint platform_switches_key;
alter table public.platform_switches add constraint platform_switches_key check (key in ('experts_visible', 'offers_visible'));
insert into public.platform_switches (key, enabled) values ('offers_visible', false) on conflict (key) do nothing;

create or replace function public.offers_visible()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce((select enabled from public.platform_switches where key = 'offers_visible'), false) $$;
revoke all on function public.offers_visible() from public, anon, authenticated;

create or replace function public.get_offers_door_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select auth.uid() is not null and (public.offers_visible() or public.is_platform_admin()) $$;
revoke all on function public.get_offers_door_open() from public, anon;
grant execute on function public.get_offers_door_open() to authenticated;

alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[
    'contact_request',
    'problem_interest',
    'approach_interest',
    'discovery_intro_request',
    'discovery_intro_accepted',
    'read_my_mind_handoff',
    'founder_in_the_wild_handoff',
    'collaboration_conversation_marker',
    'program_update_due',
    'program_invited',
    'program_review_requested',
    'program_removed',
    'program_reward_unlocked',
    'org_task_assigned',
    'org_task_comment',
    'org_task_due',
    'advisor_org_invited',
    'advisor_person_invited',
    'founder_invited',
    'program_task_assigned',
    'program_task_comment',
    'connect_thanks',
    'program_extension_requested',
    'program_ending',
    'program_step_due',
    'program_step_nudge',
    'program_views_requested',
    'program_setup_hint',
    'program_setup_hint_reply',
    'program_team_active',
    'program_compare_ready',
    'program_setup_confirmed',
    'program_step_overdue',
    'venture_questions_extended',
    'venture_payout_option_added',
    'venture_time_option_added',
    'venture_hours_question_added',
    'program_note_shared',
    'expert_admission_decided',
    'moderation_message',
    'report_handled',
    'expert_package_reviewed',
    'expert_request_new',
    'expert_request_withdrawn',
    'expert_request_answered',
    'expert_request_reminder',
    'expert_request_expired',
    'expert_auto_paused',
    'expert_booking_new',
    'expert_booking_changed',
    'expert_feedback_asked',
    'expert_feedback_new',
    'expert_agreement_new',
    'offer_request_new',
    'offer_request_answered'
  ]::text[]));

-- ---------------------------------------------------------------------------------------------------------------------
-- Lesen fuer Mitglieder
-- ---------------------------------------------------------------------------------------------------------------------

-- Name und Foto-Freigabe einer Leitung, wie bei den Fachleuten (person_core, sonst profiles).
create or replace function public.m2f_offer_leads_json(p_offer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', l.user_id,
    'name', public.expert_person_name(l.user_id),
    'photo', exists (select 1 from public.person_core c where c.user_id = l.user_id and c.photo_visible_to_members),
    'expert', public.expert_visible_to(l.user_id, auth.uid())
  ) order by l.position, public.expert_person_name(l.user_id)), '[]'::jsonb)
  from public.m2f_offer_leads l where l.offer_id = p_offer
$$;
revoke all on function public.m2f_offer_leads_json(uuid) from public, anon, authenticated;

create or replace function public.m2f_offer_public_json(o public.m2f_offers)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id, 'kind', o.kind, 'slug', o.slug, 'number', o.number, 'area', o.area, 'title', o.title,
    'focus', o.focus, 'summary', o.summary, 'audience', to_jsonb(o.audience), 'formats', to_jsonb(o.formats),
    'duration', o.duration, 'price_note', o.price_note, 'status', o.status,
    'leads', public.m2f_offer_leads_json(o.id)
  )
$$;
revoke all on function public.m2f_offer_public_json(public.m2f_offers) from public, anon, authenticated;

create or replace function public.get_m2f_offers()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_viewer uuid := auth.uid();
begin
  if v_viewer is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_viewer) or not public.get_offers_door_open() then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(public.m2f_offer_public_json(o)
                     order by array_position(public.m2f_offer_area_keys(), o.area) nulls last, o.number nulls last, o.title)
    from public.m2f_offers o where o.status = 'published'
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.get_m2f_offers() from public, anon;
grant execute on function public.get_m2f_offers() to authenticated;

-- Ein Angebot. Entwuerfe und Archiviertes nur fuer Admins (Vorschau). Dazu die eigene laufende Anfrage, falls es eine gibt.
create or replace function public.get_m2f_offer(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_viewer uuid := auth.uid();
  v_offer public.m2f_offers%rowtype;
  v_admin boolean := public.is_platform_admin();
begin
  if v_viewer is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_viewer) or not public.get_offers_door_open() then
    return null;
  end if;
  select * into v_offer from public.m2f_offers where slug = p_slug;
  if v_offer.id is null or (v_offer.status <> 'published' and not v_admin) then
    return null;
  end if;
  return public.m2f_offer_public_json(v_offer) || jsonb_build_object(
    'body', v_offer.body,
    'preview', v_offer.status <> 'published',
    'my_open_request', (select r.id from public.m2f_offer_requests r
                        where r.offer_id = v_offer.id and r.user_id = v_viewer and r.status in ('open', 'in_contact')
                        order by r.created_at desc limit 1)
  );
end;
$$;
revoke all on function public.get_m2f_offer(text) from public, anon;
grant execute on function public.get_m2f_offer(text) to authenticated;

-- Fuer das Fachleute-Profil: "Leitet Workshops von Made2Found". Nur Veroeffentlichtes, nur bei offenem Tor.
create or replace function public.get_m2f_offers_led_by(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(auth.uid()) or not public.get_offers_door_open() then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('slug', o.slug, 'title', o.title, 'kind', o.kind) order by o.number nulls last, o.title)
    from public.m2f_offers o join public.m2f_offer_leads l on l.offer_id = o.id
    where l.user_id = p_user and o.status = 'published'
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.get_m2f_offers_led_by(uuid) from public, anon;
grant execute on function public.get_m2f_offers_led_by(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- Anfragen
-- ---------------------------------------------------------------------------------------------------------------------

create or replace function public.send_m2f_offer_request(
  p_offer uuid,
  p_for text,
  p_team uuid,
  p_org uuid,
  p_message text,
  p_format text,
  p_group_size smallint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_message text := btrim(coalesce(p_message, ''));
  v_offer public.m2f_offers%rowtype;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_user) then
    raise exception 'account_restricted' using errcode = '42501';
  end if;
  -- Nutzungsbedingungen (20270706120000): wie bei den Fachleuten vor der ersten Anfrage.
  if not public.has_accepted_terms(v_user) then
    raise exception 'terms_required' using errcode = '42501';
  end if;
  select * into v_offer from public.m2f_offers where id = p_offer;
  if v_offer.id is null or v_offer.status <> 'published' or not public.get_offers_door_open() then
    raise exception 'offer_unavailable' using errcode = '42501';
  end if;
  if p_for is null or p_for not in ('self', 'team', 'program')
     or char_length(v_message) not between 20 and 1500
     or coalesce(p_format, 'either') not in ('online', 'onsite', 'either')
     or (p_group_size is not null and p_group_size not between 1 and 500)
     or (p_for = 'team') <> (p_team is not null)
     or (p_for = 'program') <> (p_org is not null) then
    raise exception 'offer_request_invalid' using errcode = '22023';
  end if;
  if p_team is not null and not exists (
    select 1 from public.founder_team_members m join public.founder_teams t on t.id = m.team_id
    where m.team_id = p_team and m.user_id = v_user and t.archived_at is null
  ) then
    raise exception 'offer_request_invalid' using errcode = '22023';
  end if;
  if p_org is not null and not exists (
    select 1 from public.advisor_org_members m join public.advisor_orgs o on o.id = m.org_id
    where m.org_id = p_org and m.user_id = v_user and m.status = 'active' and m.role in ('owner', 'coordinator')
  ) then
    raise exception 'offer_request_invalid' using errcode = '22023';
  end if;
  if exists (select 1 from public.m2f_offer_requests r
             where r.user_id = v_user and r.offer_id = p_offer and r.status in ('open', 'in_contact')) then
    raise exception 'offer_request_duplicate' using errcode = '23505';
  end if;
  if (select count(*) from public.m2f_offer_requests r where r.user_id = v_user and r.status in ('open', 'in_contact')) >= 5
     or (select count(*) from public.m2f_offer_requests r where r.user_id = v_user and r.created_at > pg_catalog.now() - interval '1 day') >= 10 then
    raise exception 'offer_request_limit' using errcode = '54000';
  end if;

  insert into public.m2f_offer_requests (offer_id, offer_title_snapshot, user_id, for_kind, team_id, org_id, message,
                                         preferred_format, group_size)
  values (p_offer, v_offer.title, v_user, p_for, p_team, p_org, v_message, coalesce(p_format, 'either'), p_group_size)
  returning id into v_id;

  -- Das Team von Made2Found erfaehrt es in der App, ohne Inhalt.
  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select a.user_id, v_user, 'offer_request_new', v_id, '/admin/angebote/anfragen'
  from public.platform_admins a where a.user_id <> v_user;
  return v_id;
end;
$$;
revoke all on function public.send_m2f_offer_request(uuid, text, uuid, uuid, text, text, smallint) from public, anon;
grant execute on function public.send_m2f_offer_request(uuid, text, uuid, uuid, text, text, smallint) to authenticated;

create or replace function public.withdraw_m2f_offer_request(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  update public.m2f_offer_requests set status = 'withdrawn', updated_at = pg_catalog.now()
  where id = p_request and user_id = auth.uid() and status in ('open', 'in_contact');
  if not found then
    raise exception 'offer_request_invalid' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.withdraw_m2f_offer_request(uuid) from public, anon;
grant execute on function public.withdraw_m2f_offer_request(uuid) to authenticated;

-- Die eigenen Anfragen. Bleibt auch bei geschlossenem Tor lesbar: Wer angefragt hat, findet seine Anfragen immer.
create or replace function public.get_my_m2f_offer_requests()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'offer_slug', o.slug, 'offer_published', o.status = 'published', 'title', r.offer_title_snapshot,
      'for_kind', r.for_kind,
      'team_name', (select t.name from public.founder_teams t where t.id = r.team_id),
      'org_name', (select g.name from public.advisor_orgs g where g.id = r.org_id),
      'message', r.message, 'preferred_format', r.preferred_format, 'group_size', r.group_size,
      'status', r.status, 'reply', r.reply, 'answered_at', r.answered_at, 'created_at', r.created_at
    ) order by r.created_at desc)
    from public.m2f_offer_requests r join public.m2f_offers o on o.id = r.offer_id
    where r.user_id = auth.uid()
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.get_my_m2f_offer_requests() from public, anon;
grant execute on function public.get_my_m2f_offer_requests() to authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------------------------------------------------

create or replace function public.m2f_require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;
revoke all on function public.m2f_require_admin() from public, anon, authenticated;

create or replace function public.admin_m2f_offers()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.m2f_require_admin();
  return coalesce((
    select jsonb_agg(public.m2f_offer_public_json(o) || jsonb_build_object(
      'internal_note', o.internal_note, 'updated_at', o.updated_at,
      'open_requests', (select count(*) from public.m2f_offer_requests r where r.offer_id = o.id and r.status in ('open', 'in_contact'))
    ) order by array_position(public.m2f_offer_area_keys(), o.area) nulls last, o.number nulls last, o.title)
    from public.m2f_offers o
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_m2f_offers() from public, anon;
grant execute on function public.admin_m2f_offers() to authenticated;

create or replace function public.admin_get_m2f_offer(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_offer public.m2f_offers%rowtype;
begin
  perform public.m2f_require_admin();
  select * into v_offer from public.m2f_offers where id = p_id;
  if v_offer.id is null then
    return null;
  end if;
  return public.m2f_offer_public_json(v_offer) || jsonb_build_object(
    'body', v_offer.body, 'internal_note', v_offer.internal_note, 'published_at', v_offer.published_at,
    'updated_at', v_offer.updated_at
  );
end;
$$;
revoke all on function public.admin_get_m2f_offer(uuid) from public, anon;
grant execute on function public.admin_get_m2f_offer(uuid) to authenticated;

-- Anlegen oder aendern. Der Zustand (Entwurf, veroeffentlicht, archiviert) hat einen eigenen Schritt.
create or replace function public.admin_save_m2f_offer(
  p_id uuid,
  p_kind text,
  p_slug text,
  p_number smallint,
  p_area text,
  p_title text,
  p_focus text,
  p_summary text,
  p_body text,
  p_audience text[],
  p_formats text[],
  p_duration text,
  p_price_note text,
  p_internal_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.m2f_require_admin();
  v_id uuid;
  v_audience text[] := (select coalesce(array_agg(distinct a), '{}') from unnest(coalesce(p_audience, '{}')) a);
  v_formats text[] := (select coalesce(array_agg(distinct f), '{}') from unnest(coalesce(p_formats, '{}')) f);
begin
  if p_id is null then
    insert into public.m2f_offers (kind, slug, number, area, title, focus, summary, body, audience, formats, duration,
                                   price_note, internal_note, created_by, updated_by)
    values (coalesce(p_kind, 'workshop'), lower(btrim(coalesce(p_slug, ''))), p_number, nullif(p_area, ''),
            btrim(coalesce(p_title, '')), nullif(btrim(coalesce(p_focus, '')), ''), btrim(coalesce(p_summary, '')),
            nullif(btrim(coalesce(p_body, '')), ''), v_audience, v_formats, nullif(btrim(coalesce(p_duration, '')), ''),
            nullif(btrim(coalesce(p_price_note, '')), ''), nullif(btrim(coalesce(p_internal_note, '')), ''), v_admin, v_admin)
    returning id into v_id;
  else
    update public.m2f_offers set
      kind = coalesce(p_kind, 'workshop'), slug = lower(btrim(coalesce(p_slug, ''))), number = p_number,
      area = nullif(p_area, ''), title = btrim(coalesce(p_title, '')), focus = nullif(btrim(coalesce(p_focus, '')), ''),
      summary = btrim(coalesce(p_summary, '')), body = nullif(btrim(coalesce(p_body, '')), ''),
      audience = v_audience, formats = v_formats, duration = nullif(btrim(coalesce(p_duration, '')), ''),
      price_note = nullif(btrim(coalesce(p_price_note, '')), ''),
      internal_note = nullif(btrim(coalesce(p_internal_note, '')), ''),
      updated_by = v_admin, updated_at = pg_catalog.now()
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'offer_invalid' using errcode = '22023';
    end if;
  end if;
  return v_id;
exception
  when check_violation or not_null_violation then
    raise exception 'offer_invalid' using errcode = '22023';
  when unique_violation then
    raise exception 'offer_slug_taken' using errcode = '23505';
end;
$$;
revoke all on function public.admin_save_m2f_offer(uuid, text, text, smallint, text, text, text, text, text, text[], text[], text, text, text) from public, anon;
grant execute on function public.admin_save_m2f_offer(uuid, text, text, smallint, text, text, text, text, text, text[], text[], text, text, text) to authenticated;

create or replace function public.admin_set_m2f_offer_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.m2f_require_admin();
begin
  if p_status is null or p_status not in ('draft', 'published', 'archived') then
    raise exception 'offer_invalid' using errcode = '22023';
  end if;
  update public.m2f_offers set
    status = p_status,
    published_at = case when p_status = 'published' then coalesce(published_at, pg_catalog.now()) else published_at end,
    updated_by = v_admin, updated_at = pg_catalog.now()
  where id = p_id;
  if not found then
    raise exception 'offer_invalid' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.admin_set_m2f_offer_status(uuid, text) from public, anon;
grant execute on function public.admin_set_m2f_offer_status(uuid, text) to authenticated;

-- Wer leiten kann: das Team von Made2Found und aufgenommene Advisor (ab Stufe 2). Kein freies Eintragen beliebiger Konten.
create or replace function public.m2f_can_lead(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins a where a.user_id = p_user)
      or public.advisor_current_tier(p_user) >= 2
$$;
revoke all on function public.m2f_can_lead(uuid) from public, anon, authenticated;

create or replace function public.admin_m2f_lead_candidates()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.m2f_require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object('user_id', u.id, 'name', public.expert_person_name(u.id)) order by public.expert_person_name(u.id))
    from auth.users u
    where u.id in (select a.user_id from public.platform_admins a union select t.user_id from public.advisor_tiers t)
      and public.m2f_can_lead(u.id)
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_m2f_lead_candidates() from public, anon;
grant execute on function public.admin_m2f_lead_candidates() to authenticated;

create or replace function public.admin_set_m2f_offer_leads(p_id uuid, p_users uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_users uuid[] := coalesce(p_users, '{}');
begin
  perform public.m2f_require_admin();
  if not exists (select 1 from public.m2f_offers where id = p_id)
     or cardinality(v_users) > 6
     or exists (select 1 from unnest(v_users) u where not public.m2f_can_lead(u)) then
    raise exception 'offer_lead_invalid' using errcode = '22023';
  end if;
  delete from public.m2f_offer_leads where offer_id = p_id and not (user_id = any (v_users));
  insert into public.m2f_offer_leads (offer_id, user_id, position)
  select p_id, u, (ord - 1)::smallint from unnest(v_users) with ordinality as x(u, ord)
  on conflict (offer_id, user_id) do update set position = excluded.position;
end;
$$;
revoke all on function public.admin_set_m2f_offer_leads(uuid, uuid[]) from public, anon;
grant execute on function public.admin_set_m2f_offer_leads(uuid, uuid[]) to authenticated;

-- Anfragen fuer das Team: offen und im Gespraech zuerst, aelteste zuerst. Mit E-Mail, damit sich jemand melden kann.
create or replace function public.admin_m2f_offer_requests(p_view text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.m2f_require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'offer_id', r.offer_id, 'offer_slug', o.slug, 'title', r.offer_title_snapshot,
      'user_id', r.user_id, 'name', public.expert_person_name(r.user_id),
      'email', (select u.email from auth.users u where u.id = r.user_id),
      'for_kind', r.for_kind,
      'team_name', (select t.name from public.founder_teams t where t.id = r.team_id),
      'org_name', (select g.name from public.advisor_orgs g where g.id = r.org_id),
      'message', r.message, 'preferred_format', r.preferred_format, 'group_size', r.group_size,
      'status', r.status, 'reply', r.reply, 'answered_at', r.answered_at, 'created_at', r.created_at,
      'note', (select n.note from public.m2f_offer_request_notes n where n.request_id = r.id)
    ) order by (r.status in ('open', 'in_contact')) desc, r.created_at)
    from public.m2f_offer_requests r join public.m2f_offers o on o.id = r.offer_id
    where coalesce(p_view, 'open') = 'all' or r.status in ('open', 'in_contact')
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_m2f_offer_requests(text) from public, anon;
grant execute on function public.admin_m2f_offer_requests(text) to authenticated;

-- Antworten: Zustand setzen und auf Wunsch eine Nachricht an die Person (die sieht sie unter "Meine Anfragen").
create or replace function public.admin_answer_m2f_offer_request(p_id uuid, p_status text, p_reply text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.m2f_require_admin();
  v_user uuid;
  v_reply text := nullif(btrim(coalesce(p_reply, '')), '');
begin
  if p_status is null or p_status not in ('open', 'in_contact', 'agreed', 'declined', 'closed')
     or char_length(coalesce(v_reply, '')) > 1500 then
    raise exception 'offer_request_invalid' using errcode = '22023';
  end if;
  update public.m2f_offer_requests set
    status = p_status, reply = coalesce(v_reply, reply), answered_at = pg_catalog.now(), answered_by = v_admin,
    updated_at = pg_catalog.now()
  where id = p_id and status <> 'withdrawn'
  returning user_id into v_user;
  if v_user is null then
    raise exception 'offer_request_invalid' using errcode = '22023';
  end if;
  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  values (v_user, v_admin, 'offer_request_answered', p_id, '/unterstuetzung/anfragen#angebote');
end;
$$;
revoke all on function public.admin_answer_m2f_offer_request(uuid, text, text) from public, anon;
grant execute on function public.admin_answer_m2f_offer_request(uuid, text, text) to authenticated;

create or replace function public.admin_set_m2f_offer_request_note(p_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.m2f_require_admin();
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (select 1 from public.m2f_offer_requests where id = p_id) or char_length(coalesce(v_note, '')) > 2000 then
    raise exception 'offer_request_invalid' using errcode = '22023';
  end if;
  if v_note is null then
    delete from public.m2f_offer_request_notes where request_id = p_id;
  else
    insert into public.m2f_offer_request_notes (request_id, note, updated_by) values (p_id, v_note, v_admin)
    on conflict (request_id) do update set note = excluded.note, updated_by = excluded.updated_by, updated_at = pg_catalog.now();
  end if;
end;
$$;
revoke all on function public.admin_set_m2f_offer_request_note(uuid, text) from public, anon;
grant execute on function public.admin_set_m2f_offer_request_note(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- Zahl am Admin-Menue: offene Anfragen an Angebote (aus dem laufenden Stand uebernommen, nur 'offers' ergaenzt)
-- ---------------------------------------------------------------------------------------------------------------------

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
    -- Schritt 4: Anfragen ueber der Frist (drei Werktage), Buchungen mit "stimmt nicht" und bezahlte ohne gestellte Provision.
    'bookings', (select count(*) from public.expert_requests r where r.status = 'open'
                   and public.berlin_workdays_after((r.created_at at time zone 'Europe/Berlin')::date, 3) <= public.berlin_today())
              + (select count(*) from public.expert_bookings b
                   where (b.team_confirmation = 'disputed' and b.status in ('booked', 'paid'))
                      or (b.status = 'paid' and b.commission_state = 'none')),
    'radar', (select count(*) from public.radar_signals where review_status = 'new'),
    'recommendations', (select count(*) from public.network_recommendations where status = 'review'),
    'events', (select count(*) from public.ecosystem_events where status = 'pending'),
    'newsletter', (select count(*) from public.newsletter_subscriptions where status = 'confirmed' and confirmed_at > v_news)
                + (select count(*) from public.newsletter_public_subscribers where status = 'confirmed' and confirmed_at > v_news),
    'highlights', (select count(*) from public.connect_highlight_placements where starts_at <= pg_catalog.now() and ends_at > pg_catalog.now() and ends_at <= pg_catalog.now() + interval '3 days'),
    'cron', (select count(*) from public.cron_heartbeats where last_ok is false),
    'accounts', (select count(*) from public.person_core where created_at > v_acc),
    'offers', (select count(*) from public.m2f_offer_requests where status = 'open')
  );
end;
$function$;

-- ---------------------------------------------------------------------------------------------------------------------
-- Die 40 Themen aus "The Human Side of Founding" als Entwuerfe
-- ---------------------------------------------------------------------------------------------------------------------

insert into public.m2f_offers (number, slug, area, title, focus, summary, audience, internal_note)
values
  (1, 'wuerdest-du-mit-dir-selbst-gruenden', 'cofounder', 'Würdest du mit dir selbst gründen?', 'Selbstbild und Erwartungen', 'Schreib eine Suchanzeige und bewirb dich selbst. Halte in deinem Founder Manual fest, was du brauchst und was du einbringst.', '{founders,teams,programs}', null),
  (2, 'ist-es-ein-match-oder-nur-projektion', 'cofounder', 'Ist es ein Match oder nur Projektion?', 'Erster Eindruck', 'Übersetzt „Wir ticken gleich“ in zwei überprüfbare Vermutungen und verabredet einen gemeinsamen Test für sieben Tage.', '{founders,teams,programs}', null),
  (3, 'wir-muessen-reden-am-besten-vor-der-gruendung', 'cofounder', 'Wir müssen reden. Am besten vor der Gründung.', 'Unausgesprochene Erwartungen', 'Vervollständigt getrennt „Ich bin davon ausgegangen, dass du …“ und wählt den Satz, der euch am meisten überrascht.', '{founders,teams,programs}', null),
  (4, 'alle-wollen-erfolg-aber-meinen-wir-dasselbe', 'cofounder', 'Alle wollen Erfolg. Aber meinen wir dasselbe?', 'Werte und Lebensentwürfe', 'Beschreibt einen ganz normalen Dienstag in drei Jahren. Wann fängt er an, wer bestimmt den Tag und wann ist Feierabend?', '{founders,teams,programs}', null),
  (5, 'wir-gruenden-nicht-alle-aus-demselben-grund', 'cofounder', 'Wir gründen nicht alle aus demselben Grund', 'Motive und Zielkonflikte', 'Verteilt je zehn Punkte auf Einfluss, Sicherheit, Freiheit und Wirkung. Welche Entscheidung würdet ihr deshalb unterschiedlich treffen?', '{founders,teams,programs}', null),
  (6, 'freundschaft-ist-kein-organigramm', 'cofounder', 'Freundschaft ist kein Organigramm', 'Rollenkonflikte', 'Sprich dieselbe verpasste Frist einmal als Freund:in und einmal als Geschäftspartner:in an. Verabredet ein Signal für den Rollenwechsel.', '{founders,teams,programs}', null),
  (7, 'die-person-die-im-caf-gefehlt-hat', 'cofounder', 'Die Person, die im Café gefehlt hat', 'Ähnlichkeit und Auswahl', 'Vergleicht zwei fiktive Profile erst ohne Fotos und Hobbys, dann mit persönlichen Details. Welche Information hat eure Wahl verändert?', '{founders,teams,programs}', null),
  (8, 'ich-dachte-du-machst-das-gern', 'cofounder', 'Ich dachte, du machst das gern', 'Stille Rollenverteilung', 'Tauscht für eine Woche eine Aufgabe, die immer bei derselben Person landet. Entscheidet danach bewusst, wer sie übernimmt.', '{founders,teams,programs}', null),
  (9, 'wer-entscheidet-hier-eigentlich', 'team', 'Wer entscheidet hier eigentlich?', 'Macht und Mitsprache', 'Wer darf einen Auftrag zusagen, wer stoppen? Vergleicht eure Antworten.', '{teams,programs}', 'Früherer Titel „Wer hat hier eigentlich das Sagen?“'),
  (10, 'streit-aber-richtig', 'team', 'Streit, aber richtig', 'Konflikt und Wiederannäherung', 'Stoppt eine Szene beim ersten unterstellten Motiv. Probiert einen Satz, mit dem ihr zum konkreten Ereignis zurückfindet.', '{teams,programs}', null),
  (11, 'trennen-ohne-alles-anzuzuenden', 'team', 'Trennen, ohne alles anzuzünden', 'Verlust und Loyalität', 'An einem fiktiven Ausstieg sortiert ihr, was zuerst besprochen werden muss und wofür ihr unabhängige Beratung braucht.', '{teams,programs}', null),
  (12, 'von-co-foundern-zu-chefs', 'team', 'Von Co-Foundern zu Chefs', 'Führung und Autonomie', 'Spielt eine Delegation zweimal. Die empfangende Person beschreibt danach, was sie ohne Rückfrage entscheiden darf.', '{teams,programs}', null),
  (13, 'wer-bekommt-eigentlich-das-danke', 'team', 'Wer bekommt eigentlich das Danke?', 'Unsichtbare Arbeit und Anerkennung', 'Rekonstruiert einen Erfolg rückwärts. Wer hat vorbereitet, vermittelt oder etwas verhindert? Formuliert eine konkrete Würdigung.', '{teams,programs}', null),
  (14, 'alle-nicken-eine-person-schreibt-mir-danach', 'team', 'Alle nicken. Eine Person schreibt mir danach.', 'Schweigen in Gruppen', 'Stimmt erst verdeckt, dann im Gespräch über eine Idee ab. Findet einen Weg, wie Bedenken vor der Entscheidung zu Wort kommen.', '{teams,programs}', null),
  (15, '50-50-und-trotzdem-fuehlt-es-sich-unfair-an', 'team', '50/50 und trotzdem fühlt es sich unfair an', 'Gerechtigkeit', 'Bewertet denselben Beitrag nach Zeit, Risiko und Verantwortung. Woran würdet ihr erkennen, dass die Arbeitslast fair verteilt ist?', '{teams,programs}', null),
  (16, 'wenn-die-idee-ploetzlich-jemand-anderem-gehoert', 'team', 'Wenn die Idee plötzlich jemand anderem gehört', 'Zuschreibung', 'Eine Idee wird erst beim zweiten Vortrag gehört. Übt als dritte Person, den Ursprung sichtbar zu machen, ohne das Gespräch abzuwürgen.', '{teams,programs}', null),
  (17, 'dein-nervensystem-gruendet-mit', 'identity', 'Dein Nervensystem gründet mit.', 'Körperwahrnehmung', 'Verlangsamt eine Entscheidung. Wer möchte, beobachtet die eigene Anspannung und probiert einen Satz, der Zeit zum Nachdenken schafft.', '{founders,programs}', 'Körperwahrnehmung: Grenze zur Therapie klar halten (Kodex, Satz 4). Hypnose nur im Einzelsetting, nicht im Workshop.'),
  (18, 'the-founder-within', 'identity', 'The Founder Within', 'Identität und Selbstwert', 'Stell dir vor, du kannst dich bei einer Begegnung weder mit deinem Job noch mit deinem Unternehmen vorstellen. Was erzählst du über dich?', '{founders,programs}', 'Founder Identity: Coaching, keine Therapie. Persönliches kann im Einzelcoaching weitergehen.'),
  (19, 'wenn-das-nein-haengen-bleibt', 'identity', 'Wenn das Nein hängen bleibt', 'Umgang mit Ablehnung', 'Unterstreiche, was in einer Absage tatsächlich steht. Was hast du ergänzt? Entscheide, ob du nachfragst, nachbesserst oder abschließt.', '{founders,programs}', null),
  (20, 'was-wenn-wir-scheitern', 'identity', 'Was, wenn wir scheitern?', 'Scham und soziale Erwartungen', 'Verfasse eine fiktive Nachricht über das Projektende an zwei unterschiedliche Menschen. Wo beginnst du, dich zu rechtfertigen?', '{founders,programs}', null),
  (21, 'alle-wollen-was-ich-entscheide-trotzdem', 'identity', 'Alle wollen was, ich entscheide trotzdem', 'Überlastung', 'Sortiere einen simulierten Posteingang nach Verantwortung. Formuliere eine Absage und markiere, welche Aufgabe bewusst warten kann.', '{founders,programs}', null),
  (22, 'gebraucht-werden-fuehlt-sich-verdammt-gut-an', 'identity', 'Gebraucht werden fühlt sich verdammt gut an', 'Kontrolle und Zugehörigkeit', 'Wähle eine Aufgabe, die angeblich nur du kannst. Was müsste jemand wissen, um sie gut genug zu übernehmen?', '{founders,programs}', null),
  (23, 'der-launch-ist-vorbei-warum-bin-ich-so-leer', 'identity', 'Der Launch ist vorbei. Warum bin ich so leer?', 'Erwartungen und Erholung', 'Zeichne die Woche nach dem großen Termin. Welchen Wunsch hast du an den Erfolg geknüpft und was brauchst du jetzt konkret?', '{founders,programs}', null),
  (24, 'wessen-stimme-pitcht-da-eigentlich-mit', 'identity', 'Wessen Stimme pitcht da eigentlich mit?', 'Innere Ansprüche', 'Nimm einen Satz wie „Du darfst dir keine Unsicherheit erlauben“. Formuliere daraus eine hilfreiche Vorbereitung für eine kritische Rückfrage.', '{founders,programs}', null),
  (25, 'der-anruf-den-du-seit-drei-wochen-aufschiebst', 'visibility', 'Der Anruf, den du seit drei Wochen aufschiebst', 'Vermeidung', 'Zwei Durchgänge mit einer skeptischen Person. Wann versteht sie, warum du anrufst? Schreib deinen Einstieg und eine echte Frage auf.', '{founders,teams,programs}', null),
  (26, 'kund-innen-sagen-nett-ja-und-kaufen-trotzdem-nicht', 'visibility', 'Kund:innen sagen nett Ja und kaufen trotzdem nicht', 'Bestätigungsfehler', 'Ersetze „Würdest du das nutzen?“ durch eine Frage nach der letzten konkreten Situation. Vergleicht, wie viel ihr jetzt über das Verhalten wisst.', '{founders,teams,programs}', null),
  (27, 'preisgespraech-ohne-entschuldigung', 'visibility', 'Preisgespräch ohne Entschuldigung', 'Verhandlung', 'Nenne deinen Preis und lass die Pause stehen. Reagiere auf eine Budgetgrenze mit einer kleineren Leistung. Was bleibt unverhandelbar?', '{founders,teams,programs}', null),
  (28, 'der-pitch-der-sich-nach-dir-anhoert', 'visibility', 'Der Pitch, der sich nach dir anhört', 'Authentizität', 'Teste drei Einstiege. Die Zuhörenden erzählen danach in einem Satz, was sie verstanden haben und wo sie neugierig wurden.', '{founders,teams,programs}', null),
  (29, 'mikro-an-ausrede-aus', 'visibility', 'Mikro an, Ausrede aus', 'Umgang mit Öffentlichkeit', 'Übe im Interview eine faire, unangenehme Frage. Antworte einmal kurz und einmal ausführlich. Welche Aussage bleibt hängen?', '{founders,teams,programs}', null),
  (30, 'wie-viel-rabatt-kostet-dich-die-angst-vor-einem-nein', 'visibility', 'Wie viel Rabatt kostet dich die Angst vor einem Nein?', 'Vorweggenommene Ablehnung', 'Vergleiche zwei Angebotsmails. Markiere jedes Zugeständnis, um das noch niemand gebeten hat. Schreibe die Mail neu.', '{founders,teams,programs}', null),
  (31, 'die-anderen-sind-schon-viel-weiter', 'visibility', 'Die anderen sind schon viel weiter', 'Sozialer Vergleich', 'Lege eine fremde Erfolgsmeldung neben deinen internen Wochenbericht. Was müsstest du wissen, um beides fair vergleichen zu können?', '{founders,teams,programs}', null),
  (32, 'muss-ich-meine-geschichte-erzaehlen-damit-ihr-kauft', 'visibility', 'Muss ich meine Geschichte erzählen, damit ihr kauft?', 'Grenzen der Sichtbarkeit', 'Erzähle dieselbe Gründungsgeschichte mit und ohne privates Detail. Entscheide, welche Fassung du auch morgen noch teilen möchtest.', '{founders,teams,programs}', null),
  (33, 'tag-43-das-geld-reicht-nicht', 'decision', 'Tag 43 – Das Geld reicht nicht', null, 'Ein Auftrag fällt weg. Trefft eine Entscheidung unter Zeitdruck. Welche Information könnte sie ändern? Bewertet den Prozess unabhängig vom Ergebnis.', '{teams,programs}', null),
  (34, 'zahlen-die-weh-tun-duerfen', 'decision', 'Zahlen, die weh tun dürfen', 'Optimismus', 'Prüft die Annahmen eines fiktiven Businessplans. Bestimmt, woran ihr schon vor dem nächsten Quartal merken würdet, dass die Rechnung nicht aufgeht.', '{teams,programs}', null),
  (35, 'ki-die-wir-morgen-wieder-abschalten-koennen', 'decision', 'KI, die wir morgen wieder abschalten können', 'Vertrauen in Automatisierung', 'Vergleicht zwei Wege, Anfragen zu sortieren. Wer kontrolliert Fehlentscheidungen?', '{teams,programs}', 'Mit Markus Begerow vorgesehen. Seinen Namen erst nach seinem Okay öffentlich nennen.'),
  (36, 'die-zahlen-sehen-super-aus-und-jetzt', 'decision', 'Die Zahlen sehen super aus. Und jetzt?', 'Selektive Wahrnehmung', 'Anmeldungen steigen, Nutzung sinkt. Welche Kennzahl zählt für eure nächste Entscheidung?', '{teams,programs}', 'Mit Markus Begerow vorgesehen. Seinen Namen erst nach seinem Okay öffentlich nennen.'),
  (37, 'jetzt-haben-wir-schon-so-viel-reingesteckt', 'decision', 'Jetzt haben wir schon so viel reingesteckt', 'Versunkene Kosten', 'Entscheidet erst ohne Kenntnis der bisherigen Ausgaben über den nächsten Monat. Dann deckt die Summe auf. Was ändert sich an eurer Begründung?', '{teams,programs}', null),
  (38, 'die-lauteste-person-hat-zuerst-eine-zahl-gesagt', 'decision', 'Die lauteste Person hat zuerst eine Zahl gesagt', 'Ankereffekt', 'Zwei Gruppen schätzen denselben Aufwand nach unterschiedlichen ersten Vorschlägen. Wiederholt die Planung mit unabhängigen Schätzungen.', '{teams,programs}', null),
  (39, 'wuerden-wir-das-auch-ohne-investor-in-im-raum-tun', 'decision', 'Würden wir das auch ohne Investor:in im Raum tun?', 'Status und Autorität', 'Legt denselben Vorschlag einmal der Praktikantin und einmal einem Investor in den Mund. Welche Rückfragen stellt ihr jeweils?', '{teams,programs}', null),
  (40, 'die-entscheidung-war-gut-das-ergebnis-war-mies', 'decision', 'Die Entscheidung war gut. Das Ergebnis war mies.', 'Rückschaufehler', 'Zwei Gruppen bewerten dieselbe Entscheidung mit anderem Ausgang. Welche Fakten waren bei der Entscheidung bekannt?', '{teams,programs}', null)
on conflict (slug) do nothing;
