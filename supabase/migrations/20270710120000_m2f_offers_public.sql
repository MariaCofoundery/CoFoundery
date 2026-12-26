-- Die Psychologie des Gruendens: die Workshops von Made2Found oeffentlich (26.12.2026, mit Maria).
--
-- - Eigener Schalter offers_public: die oeffentliche Seite /psychologie-des-gruendens ist erst da, wenn Maria sie
--   oeffnet - unabhaengig von der Tuer in der App (offers_visible).
-- - Einstiege: je Themenwelt markiert das Team zwei bis drei Workshops (featured), die die Seite zuerst zeigt.
-- - Formate mit Ab-Preisen (Impuls, Workshop, Begleitung), im Admin gepflegt.
-- - Anfragen ohne Konto: Name, E-Mail, wofuer, Nachricht. Nur das Team liest sie. Keine Weitergabe, kein Newsletter;
--   nach zwoelf Monaten werden sie geloescht (bei jeder neuen Anfrage mit aufgeraeumt).
-- Oeffentlich lesbar ist nur, was ein veroeffentlichter Workshop ohnehin zeigt - keine interne Notiz, keine
-- Leitungen (Fachleute-Profile sind nur fuer Mitglieder), keine Anfragen.

-- ---------------------------------------------------------------------------------------------------------------------
-- Schalter
-- ---------------------------------------------------------------------------------------------------------------------
alter table public.platform_switches drop constraint platform_switches_key;
alter table public.platform_switches add constraint platform_switches_key
  check (key = any (array['experts_visible', 'offers_visible', 'offers_public']::text[]));
insert into public.platform_switches (key, enabled) values ('offers_public', false) on conflict (key) do nothing;

create or replace function public.offers_public()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce((select enabled from public.platform_switches where key = 'offers_public'), false) $$;
revoke all on function public.offers_public() from public;
grant execute on function public.offers_public() to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- Einstiege und Formate
-- ---------------------------------------------------------------------------------------------------------------------
alter table public.m2f_offers add column featured boolean not null default false;

create table public.m2f_offer_formats (
  key text primary key check (key = any (array['impuls', 'workshop', 'begleitung']::text[])),
  title text not null check (char_length(title) between 2 and 40),
  duration_note text not null check (char_length(duration_note) between 2 and 80),
  details text[] not null default '{}' check (cardinality(details) <= 4),
  price_from_cents integer check (price_from_cents is null or price_from_cents between 0 and 10000000),
  highlighted boolean not null default false,
  sort smallint not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.m2f_offer_formats enable row level security;
revoke all on public.m2f_offer_formats from anon, authenticated;

insert into public.m2f_offer_formats (key, title, duration_note, details, highlighted, sort) values
  ('impuls', 'Impuls', '90 Minuten, online', array['ein Thema, ein Team', 'gut zum Reinkommen'], false, 1),
  ('workshop', 'Workshop', 'ein halber Tag, online oder vor Ort', array['Übungen mit eurem echten Fall', 'schriftliche Absprachen zum Mitnehmen'], true, 2),
  ('begleitung', 'Begleitung', 'drei Termine über sechs bis acht Wochen', array['dazwischen Aufgaben im Alltag', 'für Teams mitten in einer Veränderung'], false, 3);

create or replace function public.m2f_formats_json()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'key', f.key, 'title', f.title, 'duration_note', f.duration_note, 'details', to_jsonb(f.details),
    'price_from_cents', f.price_from_cents, 'highlighted', f.highlighted) order by f.sort), '[]'::jsonb)
  from public.m2f_offer_formats f
$$;
revoke all on function public.m2f_formats_json() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- Oeffentlich lesen (ohne Anmeldung)
-- ---------------------------------------------------------------------------------------------------------------------
create or replace function public.public_m2f_catalog()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.offers_public() then
    return jsonb_build_object('open', false);
  end if;
  return jsonb_build_object(
    'open', true,
    'formats', public.m2f_formats_json(),
    'offers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'slug', o.slug, 'number', o.number, 'area', o.area, 'title', o.title, 'focus', o.focus,
        'featured', o.featured, 'updated_at', o.updated_at)
        order by array_position(public.m2f_offer_area_keys(), o.area) nulls last, o.number nulls last, o.title)
      from public.m2f_offers o where o.status = 'published' and o.kind = 'workshop'
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.public_m2f_catalog() from public;
grant execute on function public.public_m2f_catalog() to anon, authenticated;

create or replace function public.public_m2f_offer(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  o public.m2f_offers;
begin
  if not public.offers_public() then
    return null;
  end if;
  select * into o from public.m2f_offers where slug = p_slug and status = 'published' and kind = 'workshop';
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'id', o.id, 'slug', o.slug, 'number', o.number, 'area', o.area, 'title', o.title, 'focus', o.focus,
    'summary', o.summary, 'body', o.body, 'audience', to_jsonb(o.audience), 'formats', to_jsonb(o.formats),
    'duration', o.duration, 'price_note', o.price_note, 'updated_at', o.updated_at,
    'format_list', public.m2f_formats_json(),
    'related', coalesce((
      select jsonb_agg(jsonb_build_object('slug', r.slug, 'number', r.number, 'title', r.title) order by r.featured desc, r.number)
      from (select * from public.m2f_offers x
            where x.area = o.area and x.id <> o.id and x.status = 'published' and x.kind = 'workshop'
            order by x.featured desc, x.number limit 3) r
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.public_m2f_offer(text) from public;
grant execute on function public.public_m2f_offer(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- Anfragen ohne Konto
-- ---------------------------------------------------------------------------------------------------------------------
create table public.m2f_public_requests (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid references public.m2f_offers (id) on delete set null,
  offer_title_snapshot text,
  name text not null check (char_length(name) between 2 and 80),
  email text not null check (char_length(email) between 5 and 200 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  for_kind text not null check (for_kind = any (array['team', 'program', 'self']::text[])),
  organization text check (organization is null or char_length(organization) <= 120),
  message text not null check (char_length(message) between 20 and 1500),
  privacy_accepted_at timestamptz not null,
  status text not null default 'open' check (status = any (array['open', 'in_contact', 'closed', 'declined']::text[])),
  note text check (note is null or char_length(note) <= 2000),
  handled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index m2f_public_requests_created on public.m2f_public_requests (created_at);
create index m2f_public_requests_email on public.m2f_public_requests (lower(email), created_at);
alter table public.m2f_public_requests enable row level security;
revoke all on public.m2f_public_requests from anon, authenticated;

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
    'offer_request_answered',
    'offer_public_request_new'
]::text[]));

create or replace function public.submit_m2f_public_request(
  p_offer uuid, p_name text, p_email text, p_for text, p_organization text, p_message text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_org text := nullif(btrim(coalesce(p_organization, '')), '');
  v_message text := btrim(coalesce(p_message, ''));
  v_title text;
  v_id uuid;
begin
  if not public.offers_public() then
    raise exception 'offers_closed' using errcode = '42501';
  end if;
  if char_length(v_name) not between 2 and 80
     or char_length(v_email) not between 5 and 200
     or v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     or p_for is null or p_for <> all (array['team', 'program', 'self'])
     or char_length(v_message) not between 20 and 1500
     or (v_org is not null and char_length(v_org) > 120) then
    raise exception 'offer_public_invalid' using errcode = '22023';
  end if;
  if p_offer is not null then
    select title into v_title from public.m2f_offers where id = p_offer and status = 'published';
    if not found then
      raise exception 'offer_public_invalid' using errcode = '22023';
    end if;
  end if;

  -- Aufraeumen: Anfragen ohne Konto bleiben hoechstens zwoelf Monate.
  delete from public.m2f_public_requests where created_at < pg_catalog.now() - interval '12 months';

  -- Grenzen gegen Spam: drei Anfragen je Adresse und Tag, dreissig insgesamt je Stunde.
  if (select count(*) from public.m2f_public_requests
      where lower(email) = v_email and created_at > pg_catalog.now() - interval '1 day') >= 3 then
    raise exception 'offer_public_limit' using errcode = '22023';
  end if;
  if (select count(*) from public.m2f_public_requests where created_at > pg_catalog.now() - interval '1 hour') >= 30 then
    raise exception 'offer_public_busy' using errcode = '22023';
  end if;

  insert into public.m2f_public_requests (offer_id, offer_title_snapshot, name, email, for_kind, organization, message, privacy_accepted_at)
  values (p_offer, v_title, v_name, v_email, p_for, v_org, v_message, pg_catalog.now())
  returning id into v_id;

  -- Das Team erfaehrt es in der App, ohne Inhalt.
  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select a.user_id, null, 'offer_public_request_new', v_id, '/admin/angebote/anfragen#ohne-konto'
  from public.platform_admins a;
end;
$$;
revoke all on function public.submit_m2f_public_request(uuid, text, text, text, text, text) from public;
grant execute on function public.submit_m2f_public_request(uuid, text, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------------------------------------------------
create or replace function public.admin_m2f_formats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.m2f_require_admin();
  return public.m2f_formats_json();
end;
$$;
revoke all on function public.admin_m2f_formats() from public, anon;
grant execute on function public.admin_m2f_formats() to authenticated;

create or replace function public.admin_save_m2f_format(
  p_key text, p_title text, p_duration text, p_details text[], p_price_cents integer, p_highlighted boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.m2f_require_admin();
  v_details text[] := coalesce((select array_agg(btrim(d)) from unnest(coalesce(p_details, '{}')) d where btrim(d) <> ''), '{}');
begin
  if char_length(btrim(coalesce(p_title, ''))) not between 2 and 40
     or char_length(btrim(coalesce(p_duration, ''))) not between 2 and 80
     or cardinality(v_details) > 4
     or exists (select 1 from unnest(v_details) d where char_length(d) > 80)
     or (p_price_cents is not null and p_price_cents not between 0 and 10000000) then
    raise exception 'offer_invalid' using errcode = '22023';
  end if;
  update public.m2f_offer_formats
  set title = btrim(p_title), duration_note = btrim(p_duration), details = v_details, price_from_cents = p_price_cents,
      highlighted = coalesce(p_highlighted, false), updated_at = pg_catalog.now(), updated_by = v_admin
  where key = p_key;
  if not found then
    raise exception 'offer_invalid' using errcode = '22023';
  end if;
  -- Hoechstens ein Format traegt den Vorschlag.
  if coalesce(p_highlighted, false) then
    update public.m2f_offer_formats set highlighted = false where key <> p_key;
  end if;
end;
$$;
revoke all on function public.admin_save_m2f_format(text, text, text, text[], integer, boolean) from public, anon;
grant execute on function public.admin_save_m2f_format(text, text, text, text[], integer, boolean) to authenticated;

create or replace function public.admin_set_m2f_offer_featured(p_offer uuid, p_featured boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.m2f_require_admin();
begin
  update public.m2f_offers set featured = coalesce(p_featured, false), updated_at = pg_catalog.now(), updated_by = v_admin
  where id = p_offer;
  if not found then
    raise exception 'offer_not_found' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.admin_set_m2f_offer_featured(uuid, boolean) from public, anon;
grant execute on function public.admin_set_m2f_offer_featured(uuid, boolean) to authenticated;

create or replace function public.admin_m2f_public_requests(p_view text)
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
      'id', r.id, 'offer_title', coalesce(o.title, r.offer_title_snapshot), 'offer_slug', o.slug,
      'name', r.name, 'email', r.email, 'for_kind', r.for_kind, 'organization', r.organization,
      'message', r.message, 'status', r.status, 'note', r.note, 'created_at', r.created_at, 'updated_at', r.updated_at)
      order by r.created_at desc)
    from public.m2f_public_requests r
    left join public.m2f_offers o on o.id = r.offer_id
    where case when coalesce(p_view, 'open') = 'open' then r.status in ('open', 'in_contact') else r.status in ('closed', 'declined') end
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_m2f_public_requests(text) from public, anon;
grant execute on function public.admin_m2f_public_requests(text) to authenticated;

create or replace function public.admin_set_m2f_public_request(p_request uuid, p_status text, p_note text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.m2f_require_admin();
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if p_status is null or p_status <> all (array['open', 'in_contact', 'closed', 'declined'])
     or (v_note is not null and char_length(v_note) > 2000) then
    raise exception 'offer_invalid' using errcode = '22023';
  end if;
  update public.m2f_public_requests set status = p_status, note = v_note, handled_by = v_admin, updated_at = pg_catalog.now()
  where id = p_request;
  if not found then
    raise exception 'offer_not_found' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.admin_set_m2f_public_request(uuid, text, text) from public, anon;
grant execute on function public.admin_set_m2f_public_request(uuid, text, text) to authenticated;

-- Admin-Liste und Bearbeiten zeigen, ob ein Workshop Einstieg auf der oeffentlichen Seite ist (sonst wie 20270709120000).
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
      'internal_note', o.internal_note, 'updated_at', o.updated_at, 'featured', o.featured,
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
    'updated_at', v_offer.updated_at, 'featured', v_offer.featured
  );
end;
$$;
revoke all on function public.admin_get_m2f_offer(uuid) from public, anon;
grant execute on function public.admin_get_m2f_offer(uuid) to authenticated;

-- Aufmerksamkeit im Admin-Menue: offene Anfragen ohne Konto zaehlen bei "offers" mit.
create or replace function public.admin_attention_breakdown()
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
    -- Seit 20270710120000 zaehlen auch offene Anfragen von der oeffentlichen Seite (ohne Konto) mit.
    'offers', (select count(*) from public.m2f_offer_requests where status = 'open')
            + (select count(*) from public.m2f_public_requests where status = 'open')
  );
end;
$function$;

