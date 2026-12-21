-- Etappe 2, Schritt 4: Tuer "Fachleute" - Vorschlaege, Anfragen, Buchungen, Rueckmeldungen, Erinnerung und Auto-Pause.
--
-- Bauplan Etappe 2 (Claude Doc "Bauplan Etappe 2 · Fachleute und Sicherheit"), Abschnitte "Tuer Fachleute",
-- "Erreichbarkeit der Fachleute" und "Abrechnung von Hand". Die Kern-Regeln:
--
--   * Vorschlaege: nur wer zum Themenfeld passt und gerade sichtbar ist. Zuerst, wer am laengsten nicht vorgeschlagen wurde
--     (advisor_public_profiles.last_suggested_at). Keine Klicks, kein gekaufter Platz, keine Zahlen.
--   * Anfrage: Paket oder Sprechstunde, hoechstens 800 Zeichen, allein oder als Team, optional bis wann. Die Fachperson
--     sieht Name, Teamname und den Text - sonst nichts. Eine Anfrage gibt KEINEN Zugriff auf Align.
--   * Antwort: annehmen (oeffnet ein Gespraech in den vorhandenen Nachrichten, als vierte Herkunft neben Kontaktanfrage,
--     Problem-Interesse und Discovery-Vorstellung) oder mit einem Satz absagen.
--   * Erreichbarkeit: nach zwei Werktagen ohne Reaktion eine Erinnerung, nach fuenf Werktagen laeuft die Anfrage ab und
--     das Profil pausiert automatisch. Das Team bekommt eine ehrliche Nachricht. Antwortzeiten erscheinen nirgends als Wert.
--   * Buchung: traegt die Fachperson ein (Paket, Nettobetrag, Termin). Das Team sagt "stimmt so" oder "stimmt nicht".
--     Bezahlt/storniert/erstattet setzt die Fachperson. Es fliesst kein Geld durchs Tool.
--   * Rueckmeldung: einmal je bezahlter Buchung, hoechstens 300 Zeichen, mit Namen oder ohne. Keine Sterne, keine Note,
--     kein Durchschnitt. Die Fachperson kann sie nicht loeschen, nur melden (neues Meldeziel 'package_feedback').
--   * Provision: der Admin-Bereich zeigt je bezahlter, nicht erstatteter Buchung die faellige Provision; Maria haelt
--     "gestellt" und "bezahlt" fest.
--
-- Funktionskoerper, die hier neu definiert werden, stammen aus dem laufenden Stand (pg_get_functiondef), nicht aus alten
-- Migrationen (Lehre vom 21.12.2026).

begin;

-- ---------------------------------------------------------------------------
-- 1. Hinweisarten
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
  'program_note_shared', 'expert_admission_decided', 'moderation_message', 'report_handled', 'expert_package_reviewed',
  -- neu (Schritt 4)
  'expert_request_new', 'expert_request_withdrawn', 'expert_request_answered', 'expert_request_reminder',
  'expert_request_expired', 'expert_auto_paused', 'expert_booking_new', 'expert_booking_changed',
  'expert_feedback_asked', 'expert_feedback_new'
]::text[]));

-- ---------------------------------------------------------------------------
-- 2. Helfer
-- ---------------------------------------------------------------------------

-- Vorlaeufige Provision in Prozent (Bedingungen fuer Fachleute, Fassung bedingungen-2026-12-21). Wird je Buchung
-- festgehalten, damit eine spaetere Aenderung alte Buchungen nicht umschreibt.
create function public.current_expert_commission_percent()
returns smallint
language sql
immutable
set search_path = ''
as $$ select 15::smallint $$;
grant execute on function public.current_expert_commission_percent() to authenticated;

-- Der Name einer Person, wie ihn die Profilseite zeigt.
create function public.expert_person_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select nullif(btrim(c.display_name), '') from public.person_core c where c.user_id = p_user),
                  (select nullif(btrim(p.display_name), '') from public.profiles p where p.user_id = p_user), '');
$$;
revoke all on function public.expert_person_name(uuid) from public, anon, authenticated;

-- Darf diese Person die Fachperson gerade sehen und anfragen? Alle Gruende aus expert_profile_hidden_reasons gelten.
-- Einzige Ausnahme: Admins sehen hinter das geschlossene Tor (fuer den Probelauf vor dem Sichtbarschalten).
create function public.expert_visible_to(p_expert uuid, p_viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_viewer is not null
    and not public.is_account_restricted(p_viewer)
    and (
      cardinality(public.expert_profile_hidden_reasons(p_expert)) = 0
      or (public.expert_profile_hidden_reasons(p_expert) = array['gate']::text[] and public.is_platform_admin())
    );
$$;
revoke all on function public.expert_visible_to(uuid, uuid) from public, anon, authenticated;

-- Heute in Berlin: public.berlin_today() gibt es schon (20270604120000_program_flow).

-- ---------------------------------------------------------------------------
-- 3. Tabellen
-- ---------------------------------------------------------------------------

create table public.expert_requests (
  id uuid primary key default gen_random_uuid(),
  requester_user_id uuid references auth.users(id) on delete set null,
  expert_user_id uuid references auth.users(id) on delete set null,
  team_id uuid references public.founder_teams(id) on delete set null,
  kind text not null,
  package_id uuid references public.expert_packages(id) on delete set null,
  package_version_id uuid references public.expert_package_versions(id) on delete set null,
  package_title_snapshot text,
  topic text,
  message text,
  wanted_by date,
  status text not null default 'open',
  decline_reason text,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  reminded_at timestamptz,
  closed_at timestamptz,
  constraint expert_requests_kind check (kind in ('package', 'office_hours')),
  constraint expert_requests_status check (status in ('open', 'accepted', 'declined', 'withdrawn', 'expired')),
  constraint expert_requests_package check (kind = 'office_hours' or package_title_snapshot is not null),
  constraint expert_requests_topic check (topic is null or topic = any (public.expert_topic_keys())),
  -- Nach einer Kontoloeschung bleibt die Zeile ohne Namen und ohne Text stehen (Provisionsnachweis), siehe Trigger unten.
  constraint expert_requests_message check (
    (message is null and requester_user_id is null) or (message is not null and char_length(btrim(message)) between 20 and 800)
  ),
  constraint expert_requests_decline check (
    status <> 'declined' or expert_user_id is null or char_length(btrim(coalesce(decline_reason, ''))) between 10 and 300
  ),
  constraint expert_requests_not_self check (requester_user_id is distinct from expert_user_id or requester_user_id is null)
);
create unique index expert_requests_one_open on public.expert_requests (requester_user_id, expert_user_id) where status = 'open';
create index expert_requests_expert_idx on public.expert_requests (expert_user_id, created_at desc);
create index expert_requests_requester_idx on public.expert_requests (requester_user_id, created_at desc);
create index expert_requests_open_idx on public.expert_requests (created_at) where status = 'open';
alter table public.expert_requests enable row level security;
create policy expert_requests_own on public.expert_requests for select to authenticated
  using (requester_user_id = auth.uid() or expert_user_id = auth.uid());

create table public.expert_bookings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.expert_requests(id) on delete restrict,
  expert_user_id uuid references auth.users(id) on delete set null,
  requester_user_id uuid references auth.users(id) on delete set null,
  package_id uuid references public.expert_packages(id) on delete set null,
  package_title_snapshot text not null,
  net_cents integer not null,
  session_date date not null,
  status text not null default 'booked',
  change_reason text,
  team_confirmation text,
  team_confirmed_at timestamptz,
  commission_percent smallint not null,
  commission_state text not null default 'none',
  commission_invoiced_at timestamptz,
  commission_paid_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expert_bookings_net check (net_cents between 100 and 1000000),
  constraint expert_bookings_status check (status in ('booked', 'paid', 'cancelled', 'refunded')),
  constraint expert_bookings_confirmation check (team_confirmation is null or team_confirmation in ('ok', 'disputed')),
  constraint expert_bookings_commission check (commission_state in ('none', 'invoiced', 'paid')),
  constraint expert_bookings_commission_percent check (commission_percent between 0 and 50),
  constraint expert_bookings_reason check (change_reason is null or char_length(btrim(change_reason)) between 5 and 300)
);
create index expert_bookings_expert_idx on public.expert_bookings (expert_user_id, created_at desc);
create index expert_bookings_requester_idx on public.expert_bookings (requester_user_id, created_at desc);
alter table public.expert_bookings enable row level security;
create policy expert_bookings_own on public.expert_bookings for select to authenticated
  using (requester_user_id = auth.uid() or expert_user_id = auth.uid());

create table public.package_feedback (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.expert_bookings(id) on delete cascade,
  package_id uuid references public.expert_packages(id) on delete cascade,
  expert_user_id uuid references auth.users(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  show_name boolean not null default false,
  created_at timestamptz not null default now(),
  constraint package_feedback_body check (char_length(btrim(body)) between 10 and 300)
);
create index package_feedback_package_idx on public.package_feedback (package_id, created_at desc);
alter table public.package_feedback enable row level security;
create policy package_feedback_own on public.package_feedback for select to authenticated
  using (author_user_id = auth.uid());

-- Nach einer Kontoloeschung: Text und Team weg, Nachweis bleibt.
create function public.expert_requests_scrub()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.requester_user_id is null and old.requester_user_id is not null then
    new.message := null;
    new.team_id := null;
  end if;
  if new.expert_user_id is null and old.expert_user_id is not null then
    new.decline_reason := null;
  end if;
  return new;
end;
$$;
create trigger expert_requests_scrub before update of requester_user_id, expert_user_id on public.expert_requests
  for each row execute function public.expert_requests_scrub();

-- ---------------------------------------------------------------------------
-- 4. Gespraech als vierte Herkunft in den vorhandenen Nachrichten
-- ---------------------------------------------------------------------------

alter table public.network_conversations
  add column expert_request_id uuid unique references public.expert_requests(id) on delete cascade;
alter table public.network_conversations drop constraint network_conversations_single_origin_check;
alter table public.network_conversations add constraint network_conversations_single_origin_check check (
  num_nonnulls(contact_request_id, problem_interest_id, discovery_intro_request_id, expert_request_id) <= 1
);
drop trigger network_conversations_contract on public.network_conversations;
create trigger network_conversations_contract
  before insert or update of contact_request_id, problem_interest_id, discovery_intro_request_id, expert_request_id,
    participant_a_user_id, participant_b_user_id
  on public.network_conversations
  for each row execute function public.enforce_network_conversation_contract();

create or replace function public.enforce_network_conversation_contract()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_request public.network_contact_requests%rowtype;
  v_interest public.network_problem_interests%rowtype;
  v_counterpart uuid;
  v_intro public.discovery_intro_requests%rowtype;
  v_expert public.expert_requests%rowtype;
  v_origins integer;
begin
  v_origins :=
    (new.contact_request_id is not null)::int
    + (new.problem_interest_id is not null)::int
    + (new.discovery_intro_request_id is not null)::int
    + (new.expert_request_id is not null)::int;

  -- BEIM ANLEGEN GENAU EINER. Ohne Herkunft laesst sich keine Unterhaltung
  -- eroeffnen - die Bedingung kann das nicht pruefen, der Trigger schon.
  if tg_op = 'INSERT' and v_origins <> 1 then
    raise exception 'network_conversation_requires_origin' using errcode = '23514';
  end if;

  -- Die zwei Schutzklauseln vom 24.09.2026: Eine Unterhaltung ohne Ursprung
  -- oder ohne beide Teilnehmenden entsteht ausschliesslich durch eine
  -- Kontoloeschung. Es gibt dann nichts mehr abzugleichen - und den Verlauf
  -- der verbliebenen Seite darf das nicht kosten.
  if v_origins = 0 then
    return new;
  end if;
  if new.participant_a_user_id is null or new.participant_b_user_id is null then
    return new;
  end if;

  if new.contact_request_id is not null then
    select * into v_request
    from public.network_contact_requests request
    where request.id = new.contact_request_id;

    if not found or v_request.status <> 'accepted' then
      raise exception 'network_conversation_requires_accepted_request' using errcode = '23514';
    end if;
    if new.participant_a_user_id <> v_request.sender_user_id
      or new.participant_b_user_id <> v_request.recipient_user_id then
      raise exception 'network_conversation_participants_invalid' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.discovery_intro_request_id is not null then
    select * into v_intro
    from public.discovery_intro_requests intro
    where intro.id = new.discovery_intro_request_id;

    if not found or v_intro.status <> 'accepted' then
      raise exception 'network_conversation_requires_accepted_intro' using errcode = '23514';
    end if;
    if new.participant_a_user_id <> v_intro.requester_user_id
      or new.participant_b_user_id <> v_intro.recipient_user_id then
      raise exception 'network_conversation_participants_invalid' using errcode = '23514';
    end if;
    return new;
  end if;

  -- Anfrage an eine Fachperson (Etappe 2, Schritt 4): nur angenommen, und genau Anfragende (a) und Fachperson (b).
  if new.expert_request_id is not null then
    select * into v_expert
    from public.expert_requests e
    where e.id = new.expert_request_id;

    if not found or v_expert.status <> 'accepted' then
      raise exception 'network_conversation_requires_accepted_expert_request' using errcode = '23514';
    end if;
    if new.participant_a_user_id <> v_expert.requester_user_id
      or new.participant_b_user_id <> v_expert.expert_user_id then
      raise exception 'network_conversation_participants_invalid' using errcode = '23514';
    end if;
    return new;
  end if;

  select * into v_interest
  from public.network_problem_interests interest
  where interest.id = new.problem_interest_id;
  if not found then
    raise exception 'network_conversation_requires_interest' using errcode = '23514';
  end if;

  -- Die Gegenseite kommt aus der gemeinsamen Quelle. Vorher stand hier der
  -- Autor des Problems - und damit scheiterte jedes Interesse an einem ANSATZ,
  -- denn dort ist die Gegenseite der Autor des Ansatzes.
  v_counterpart := public.network_problem_interest_counterpart(new.problem_interest_id);
  if v_counterpart is null then
    raise exception 'network_conversation_requires_interest' using errcode = '23514';
  end if;

  if new.participant_a_user_id <> v_interest.user_id
    or new.participant_b_user_id <> v_counterpart then
    raise exception 'network_conversation_participants_invalid' using errcode = '23514';
  end if;

  return new;
end;
$function$;

create or replace function public.can_use_network_messaging(p_user_id uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
  select p_user_id is not null
    and not public.is_account_restricted(p_user_id)
    and (
      exists (select 1 from public.network_memberships where user_id = p_user_id and status in ('active', 'inactive'))
      or exists (select 1 from public.discovery_intro_requests where status = 'accepted' and p_user_id in (requester_user_id, recipient_user_id))
      -- Angenommene Anfrage an eine Fachperson (Schritt 4): beide Seiten haben ein Postfach, auch ohne Netzwerk.
      or exists (select 1 from public.expert_requests where status = 'accepted' and p_user_id in (requester_user_id, expert_user_id))
    );
$function$;

create or replace function public.can_use_network_conversation(p_conversation_id uuid, p_user_id uuid default auth.uid())
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
 select exists(select 1 from public.network_conversations c left join public.network_contact_requests r on r.id=c.contact_request_id left join public.discovery_intro_requests i on i.id=c.discovery_intro_request_id
 left join public.expert_requests e on e.id=c.expert_request_id
 where c.id=p_conversation_id and p_user_id in(c.participant_a_user_id,c.participant_b_user_id) and (
 (c.discovery_intro_request_id is not null and i.status='accepted')
 or (c.expert_request_id is not null and e.status='accepted')
 or (exists(select 1 from public.network_memberships where user_id=p_user_id and status in ('active','inactive')) and (
 (c.contact_request_id is not null and r.status='accepted') or c.problem_interest_id is not null or num_nonnulls(c.contact_request_id,c.problem_interest_id,c.discovery_intro_request_id,c.expert_request_id)=0))
 or c.participant_a_user_id is null or c.participant_b_user_id is null));
$function$;

create or replace function public.can_send_network_conversation(p_conversation uuid)
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
 select exists(select 1 from public.network_conversations c where c.id=p_conversation
 and auth.uid() in(c.participant_a_user_id,c.participant_b_user_id)
 and c.participant_a_user_id is not null and c.participant_b_user_id is not null
 and public.can_use_network_conversation(c.id,auth.uid())
 and not public.is_network_interaction_blocked(c.participant_a_user_id,c.participant_b_user_id)
 and (c.discovery_intro_request_id is not null or c.expert_request_id is not null or
 ((c.contact_request_id is not null or c.problem_interest_id is not null)
 and public.is_network_member(c.participant_a_user_id) and public.is_network_member(c.participant_b_user_id))));
$function$;

create or replace function public.enforce_network_message_contract()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_conversation public.network_conversations%rowtype;
  v_request_status text;
  v_intro_status text;
  v_expert_status text;
begin
  -- Wiederhergestellt vom 24.09.2026: Das Trennen der Verknuepfung ist selbst
  -- ein Update auf sender_user_id und laeuft damit durch diesen Vertrag. Es
  -- gibt dann nichts zu pruefen - die Nachricht ist geschrieben, sie wird nur
  -- anonym.
  if new.sender_user_id is null then
    return new;
  end if;

  select * into v_conversation
  from public.network_conversations conversation
  where conversation.id = new.conversation_id;

  if not found or new.sender_user_id not in (
    v_conversation.participant_a_user_id,
    v_conversation.participant_b_user_id
  ) then
    raise exception 'network_message_sender_invalid' using errcode = '23514';
  end if;

  -- Ebenfalls wiederhergestellt: In eine verwaiste Unterhaltung schreibt
  -- niemand mehr, und der Grund dafuer wird beim Namen genannt.
  if v_conversation.participant_a_user_id is null
    or v_conversation.participant_b_user_id is null then
    raise exception 'network_conversation_counterpart_gone' using errcode = '42501';
  end if;

  if v_conversation.discovery_intro_request_id is null and v_conversation.expert_request_id is null and (
    not public.is_network_member(v_conversation.participant_a_user_id) or not public.is_network_member(v_conversation.participant_b_user_id)) then
    raise exception 'network_membership_required' using errcode='42501';
  end if;
  -- Aus einem Problem: Das Interesse ist die Zustimmung. Faellt es weg, faellt
  -- das Gespraech per Fremdschluessel ohnehin mit.
  if v_conversation.problem_interest_id is not null then
    return new;
  end if;

  if v_conversation.discovery_intro_request_id is not null then
    select intro.status into v_intro_status
    from public.discovery_intro_requests intro
    where intro.id = v_conversation.discovery_intro_request_id;
    if v_intro_status is distinct from 'accepted' then
      raise exception 'network_message_intro_not_accepted' using errcode = '23514';
    end if;
    return new;
  end if;

  if v_conversation.expert_request_id is not null then
    select e.status into v_expert_status
    from public.expert_requests e
    where e.id = v_conversation.expert_request_id;
    if v_expert_status is distinct from 'accepted' then
      raise exception 'network_message_expert_request_not_accepted' using errcode = '23514';
    end if;
    return new;
  end if;

  select request.status into v_request_status
  from public.network_contact_requests request
  where request.id = v_conversation.contact_request_id;
  if v_request_status is distinct from 'accepted' then
    raise exception 'network_message_request_not_accepted' using errcode = '23514';
  end if;

  return new;
end;
$function$;

create or replace function public.list_network_conversations()
 returns table(conversation_id uuid, contact_request_id uuid, listing_id uuid, counterpart_user_id uuid, counterpart_display_name text, listing_title text, origin text, created_at timestamp with time zone, last_message_at timestamp with time zone, unread_count bigint)
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  -- WIEDERHERGESTELLT: Alle Fassungen bis zum 24.09.2026 verlangten hier eine
  -- AKTIVE Mitgliedschaft. Am 08.10.2026 wurde daraus eine Pruefung auf
  -- Anmeldung - seither lasen gesperrte Mitglieder weiter mit.
  -- Postfach ja oder nein. Welche Unterhaltung, entscheidet
  -- can_use_network_conversation je Ursprung.
  if not public.can_use_network_messaging(v_user_id) then
    raise exception 'network_membership_required' using errcode = '42501';
  end if;

  return query
  select conversation.id,
    conversation.contact_request_id,
    request.listing_id,
    counterpart.user_id,
    -- DIE NAMENSQUELLE FOLGT DEM URSPRUNG, und das ist Absicht.
    --
    -- Vorher stand hier nur das Connect-Profil mit der Momentaufnahme aus der
    -- Anfrage als Rueckfall. Fuer ein Gespraech aus Find waere das immer null -
    -- ein Find-Nutzer hat kein Connect-Profil - und die Oberflaeche haette
    -- "Ehemaliges Mitglied" fuer einen lebenden Menschen angezeigt.
    --
    -- Umgekehrt waere ein pauschaler Rueckfall auf person_core eine stille
    -- Ausweitung: In einem Connect-Gespraech stuende dann der Klarname einer
    -- Person, die ihr Connect-Profil gerade zurueckgezogen hat. Deshalb je
    -- Ursprung die Quelle, die zu seiner Zustimmung passt.
    --
    -- Anfrage an eine Fachperson (Schritt 4): der Name, den die Profilseite der Fachperson zeigt, und den die
    -- Fachperson mit der Anfrage gesehen hat.
    case
      when conversation.discovery_intro_request_id is not null then
        nullif(btrim(coalesce(discovery_profile.display_name, '')), '')
      when conversation.expert_request_id is not null then
        nullif(public.expert_person_name(counterpart.user_id), '')
      else
        coalesce(
          counterpart_profile.display_name,
          case when counterpart.user_id is null then null
            when request.sender_user_id = counterpart.user_id
              then request.sender_display_name_snapshot
            else request.recipient_display_name_snapshot end
        )
    end,
    coalesce(request.listing_title_snapshot, problem.title, expert_request.package_title_snapshot),
    case
      when conversation.contact_request_id is not null then 'connect_contact'
      when conversation.problem_interest_id is not null then 'connect_problem'
      when conversation.discovery_intro_request_id is not null then 'discovery_intro'
      when conversation.expert_request_id is not null then 'expert_request'
      else 'history'
    end,
    conversation.created_at,
    conversation.last_message_at,
    (
      select count(*)
      from public.network_messages message
      where message.conversation_id = conversation.id
        and message.sender_user_id is distinct from v_user_id
        and message.read_at is null
    )
  from public.network_conversations conversation
  cross join lateral (
    select case
      when conversation.participant_a_user_id is not distinct from v_user_id
        then conversation.participant_b_user_id
      else conversation.participant_a_user_id
    end as user_id
  ) counterpart
  left join public.network_profiles counterpart_profile
    on counterpart_profile.user_id = counterpart.user_id
  left join public.founder_discovery_profiles discovery_profile
    on discovery_profile.user_id = counterpart.user_id
  left join public.network_contact_requests request
    on request.id = conversation.contact_request_id
  left join public.network_problem_interests interest
    on interest.id = conversation.problem_interest_id
  left join public.network_problems problem
    on problem.id = interest.problem_id
  left join public.expert_requests expert_request
    on expert_request.id = conversation.expert_request_id
  where public.can_use_network_conversation(conversation.id, v_user_id)
  order by conversation.last_message_at desc nulls last, conversation.created_at desc;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 5. Finden: Uebersicht und Vorschlaege
-- ---------------------------------------------------------------------------

-- Alle sichtbaren Fachleute. Die Oberflaeche gruppiert nach Themenfeld und sortiert alphabetisch. Keine Zahlen.
create function public.get_expert_directory()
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
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', p.user_id,
      'name', public.expert_person_name(p.user_id),
      'photo', exists (select 1 from public.person_core c where c.user_id = p.user_id and c.photo_visible_to_members),
      'tier', public.advisor_current_tier(p.user_id),
      'topics', to_jsonb(p.topics),
      'helps_with', p.helps_with,
      'office_hours', p.office_hours,
      'has_packages', public.advisor_current_tier(p.user_id) >= 3 and exists (
        select 1 from public.expert_packages k
        join public.expert_package_versions v on v.package_id = k.id and v.state = 'approved'
        where k.user_id = p.user_id and not k.offline)
    ) order by public.expert_person_name(p.user_id))
    from public.advisor_public_profiles p
    where p.user_id <> v_viewer and public.expert_visible_to(p.user_id, v_viewer)
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.get_expert_directory() from public, anon;
grant execute on function public.get_expert_directory() to authenticated;

-- Kommt diese Fachperson fuer diese Person als Vorschlag in Frage?
create function public.expert_suggestion_candidate(p_expert uuid, p_viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_expert <> p_viewer
    and public.expert_visible_to(p_expert, p_viewer)
    and not exists (
      select 1 from public.expert_requests r
      where r.requester_user_id = p_viewer and r.expert_user_id = p_expert
        and (r.status = 'open' or (r.status in ('declined', 'expired') and r.closed_at > pg_catalog.now() - interval '90 days'))
    );
$$;
revoke all on function public.expert_suggestion_candidate(uuid, uuid) from public, anon, authenticated;

-- Hoechstens zwei Vorschlaege zu einem Themenfeld: eine Person mit kostenloser Sprechstunde und ein Paket. Der dritte
-- Vorschlag (Gesuch im Netzwerk) kommt aus der Oberflaeche. Schreibt last_suggested_at - deshalb kein get_.
-- Nicht vorgeschlagen wird, wer bei dieser Person gerade eine offene Anfrage hat oder in den letzten 90 Tagen
-- abgesagt hat bzw. nicht geantwortet hat.
create function public.suggest_experts(p_topic text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_viewer uuid := auth.uid();
  v_office uuid;
  v_package_user uuid;
  v_package uuid;
begin
  if v_viewer is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if p_topic is null or not (p_topic = any (public.expert_topic_keys())) then
    raise exception 'expert_topic_invalid' using errcode = '22023';
  end if;
  if public.is_account_restricted(v_viewer) then
    raise exception 'account_restricted' using errcode = '42501';
  end if;

  -- Paket: Fachperson ab Stufe 3, freigegeben, nicht offline, Themenfeld am Paket (oder am Profil, wenn das Paket keins hat).
  select k.user_id, k.id into v_package_user, v_package
  from public.advisor_public_profiles p
  join public.expert_packages k on k.user_id = p.user_id and not k.offline
  join public.expert_package_versions v on v.package_id = k.id and v.state = 'approved'
  where public.expert_suggestion_candidate(p.user_id, v_viewer)
    and public.advisor_current_tier(p.user_id) >= 3
    and (p_topic = any (v.topics) or (cardinality(v.topics) = 0 and p_topic = any (p.topics)))
  order by p.last_suggested_at asc nulls first, pg_catalog.random()
  limit 1;

  -- Sprechstunde: am liebsten eine andere Person als beim Paket.
  select p.user_id into v_office
  from public.advisor_public_profiles p
  where p.office_hours and p_topic = any (p.topics)
    and public.expert_suggestion_candidate(p.user_id, v_viewer)
  order by (p.user_id = v_package_user) asc nulls first, p.last_suggested_at asc nulls first, pg_catalog.random()
  limit 1;

  update public.advisor_public_profiles
  set last_suggested_at = pg_catalog.now()
  where user_id in (v_office, v_package_user);

  return jsonb_build_object(
    'topic', p_topic,
    'office', case when v_office is not null then jsonb_build_object('user_id', v_office) end,
    'package', case when v_package is not null then jsonb_build_object('user_id', v_package_user, 'package_id', v_package) end
  );
end;
$$;
revoke all on function public.suggest_experts(text) from public, anon;
grant execute on function public.suggest_experts(text) to authenticated;

-- Die drei neuesten Rueckmeldungen je sichtbarem Paket. Ohne Durchschnitt, ohne Note.
create function public.get_expert_feedback(p_user uuid)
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
  if not (v_viewer = p_user or public.is_platform_admin() or public.expert_visible_to(p_user, v_viewer)) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', f.id, 'package_id', f.package_id, 'body', f.body, 'created_at', f.created_at,
      'author_name', case when f.show_name then nullif(public.expert_person_name(f.author_user_id), '') end
    ) order by f.package_id, f.created_at desc)
    from (
      select f.*, row_number() over (partition by f.package_id order by f.created_at desc) as n
      from public.package_feedback f
      where f.expert_user_id = p_user and not public.is_content_hidden('package_feedback', f.id)
    ) f
    where f.n <= 3
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.get_expert_feedback(uuid) from public, anon;
grant execute on function public.get_expert_feedback(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Anfragen
-- ---------------------------------------------------------------------------

create function public.expert_request_json(r public.expert_requests, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', r.id,
    'role', case when r.requester_user_id = p_viewer then 'sent' else 'received' end,
    'requester', case when r.requester_user_id is not null
      then jsonb_build_object('user_id', r.requester_user_id, 'name', public.expert_person_name(r.requester_user_id)) end,
    'expert', case when r.expert_user_id is not null
      then jsonb_build_object('user_id', r.expert_user_id, 'name', public.expert_person_name(r.expert_user_id)) end,
    'team_name', (select t.name from public.founder_teams t where t.id = r.team_id),
    'kind', r.kind,
    'package_id', r.package_id,
    'package_title', r.package_title_snapshot,
    'package_price_cents', (select v.price_net_cents from public.expert_package_versions v where v.id = r.package_version_id),
    'topic', r.topic,
    'message', r.message,
    'wanted_by', r.wanted_by,
    'status', r.status,
    'decline_reason', r.decline_reason,
    'created_at', r.created_at,
    'answered_at', r.answered_at,
    'closed_at', r.closed_at,
    'conversation_id', (select c.id from public.network_conversations c where c.expert_request_id = r.id),
    'booking', (
      select jsonb_build_object(
        'id', b.id, 'net_cents', b.net_cents, 'session_date', b.session_date, 'status', b.status,
        'change_reason', b.change_reason, 'team_confirmation', b.team_confirmation, 'paid_at', b.paid_at,
        'commission_percent', case when r.expert_user_id = p_viewer then b.commission_percent end,
        'feedback', (
          select jsonb_build_object('id', f.id, 'body', f.body, 'show_name', f.show_name, 'created_at', f.created_at,
                                    'hidden', public.is_content_hidden('package_feedback', f.id))
          from public.package_feedback f where f.booking_id = b.id
        )
      )
      from public.expert_bookings b where b.request_id = r.id
    )
  );
$$;
revoke all on function public.expert_request_json(public.expert_requests, uuid) from public, anon, authenticated;

-- Meine Anfragen: gesendete und empfangene, neueste zuerst.
create function public.get_my_expert_requests()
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
  return jsonb_build_object(
    'sent', coalesce((
      select jsonb_agg(public.expert_request_json(r, v_viewer) order by r.created_at desc)
      from public.expert_requests r where r.requester_user_id = v_viewer
    ), '[]'::jsonb),
    'received', coalesce((
      select jsonb_agg(public.expert_request_json(r, v_viewer) order by (r.status = 'open') desc, r.created_at desc)
      from public.expert_requests r where r.expert_user_id = v_viewer
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_my_expert_requests() from public, anon;
grant execute on function public.get_my_expert_requests() to authenticated;

create function public.send_expert_request(
  p_expert uuid, p_kind text, p_package uuid, p_team uuid, p_message text, p_wanted_by date, p_topic text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_message text := btrim(coalesce(p_message, ''));
  v_version public.expert_package_versions%rowtype;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_user) then
    raise exception 'account_restricted' using errcode = '42501';
  end if;
  if p_expert is null or p_expert = v_user or not public.expert_visible_to(p_expert, v_user) then
    raise exception 'expert_unavailable' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('package', 'office_hours')
     or char_length(v_message) not between 20 and 800
     or (p_wanted_by is not null and (p_wanted_by < public.berlin_today() or p_wanted_by > public.berlin_today() + 365))
     or (p_topic is not null and not (p_topic = any (public.expert_topic_keys()))) then
    raise exception 'expert_request_invalid' using errcode = '22023';
  end if;
  if p_team is not null and not exists (
    select 1 from public.founder_team_members m join public.founder_teams t on t.id = m.team_id
    where m.team_id = p_team and m.user_id = v_user and t.archived_at is null
  ) then
    raise exception 'expert_request_invalid' using errcode = '22023';
  end if;

  if p_kind = 'package' then
    select v.* into v_version
    from public.expert_packages k
    join public.expert_package_versions v on v.package_id = k.id and v.state = 'approved'
    where k.id = p_package and k.user_id = p_expert and not k.offline;
    if v_version.id is null or public.advisor_current_tier(p_expert) < 3 then
      raise exception 'expert_unavailable' using errcode = '42501';
    end if;
  elsif not exists (select 1 from public.advisor_public_profiles p where p.user_id = p_expert and p.office_hours) then
    raise exception 'expert_unavailable' using errcode = '42501';
  end if;

  if exists (select 1 from public.expert_requests r where r.requester_user_id = v_user and r.expert_user_id = p_expert and r.status = 'open') then
    raise exception 'expert_request_duplicate' using errcode = '23505';
  end if;
  if (select count(*) from public.expert_requests r where r.requester_user_id = v_user and r.status = 'open') >= 5
     or (select count(*) from public.expert_requests r where r.requester_user_id = v_user and r.created_at > pg_catalog.now() - interval '1 day') >= 10 then
    raise exception 'expert_request_limit' using errcode = '54000';
  end if;

  insert into public.expert_requests (requester_user_id, expert_user_id, team_id, kind, package_id, package_version_id,
                                      package_title_snapshot, topic, message, wanted_by)
  values (v_user, p_expert, p_team, p_kind,
          case when p_kind = 'package' then p_package end, v_version.id, v_version.title,
          p_topic, v_message, p_wanted_by)
  returning id into v_id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  values (p_expert, v_user, 'expert_request_new', v_id, '/advisor/anbieten/anfragen');
  return v_id;
end;
$$;
revoke all on function public.send_expert_request(uuid, text, uuid, uuid, text, date, text) from public, anon;
grant execute on function public.send_expert_request(uuid, text, uuid, uuid, text, date, text) to authenticated;

-- Das Team braucht die Hilfe nicht mehr: ein Klick, solange die Anfrage offen ist.
create function public.withdraw_expert_request(p_request uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_expert uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  update public.expert_requests
  set status = 'withdrawn', closed_at = pg_catalog.now()
  where id = p_request and requester_user_id = v_user and status = 'open'
  returning expert_user_id into v_expert;
  if not found then
    raise exception 'expert_request_not_open' using errcode = '22023';
  end if;
  if v_expert is not null then
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (v_expert, null, 'expert_request_withdrawn', p_request, '/advisor/anbieten/anfragen')
    on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
  end if;
  return v_expert;
end;
$$;
revoke all on function public.withdraw_expert_request(uuid) from public, anon;
grant execute on function public.withdraw_expert_request(uuid) to authenticated;

-- Annehmen oeffnet das Gespraech, absagen braucht einen Satz. Gibt {status, conversation_id, requester} zurueck.
create function public.answer_expert_request(p_request uuid, p_accept boolean, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_request public.expert_requests%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_conversation uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_user) then
    raise exception 'account_restricted' using errcode = '42501';
  end if;
  select * into v_request from public.expert_requests where id = p_request and expert_user_id = v_user for update;
  if v_request.id is null or v_request.status <> 'open' then
    raise exception 'expert_request_not_open' using errcode = '22023';
  end if;
  if v_request.requester_user_id is null then
    raise exception 'expert_request_not_open' using errcode = '22023';
  end if;

  if p_accept then
    update public.expert_requests set status = 'accepted', answered_at = pg_catalog.now() where id = p_request;
    insert into public.network_conversations (expert_request_id, participant_a_user_id, participant_b_user_id)
    values (p_request, v_request.requester_user_id, v_user)
    returning id into v_conversation;
  else
    if char_length(coalesce(v_reason, '')) not between 10 and 300 then
      raise exception 'expert_decline_reason_required' using errcode = '22023';
    end if;
    update public.expert_requests
    set status = 'declined', decline_reason = v_reason, answered_at = pg_catalog.now(), closed_at = pg_catalog.now()
    where id = p_request;
  end if;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  values (v_request.requester_user_id, v_user, 'expert_request_answered', p_request, '/unterstuetzung/anfragen#anfrage-' || p_request)
  on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();

  return jsonb_build_object('status', case when p_accept then 'accepted' else 'declined' end,
                            'conversation_id', v_conversation, 'requester', v_request.requester_user_id);
end;
$$;
revoke all on function public.answer_expert_request(uuid, boolean, text) from public, anon;
grant execute on function public.answer_expert_request(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Buchungen und Rueckmeldungen
-- ---------------------------------------------------------------------------

-- Die Fachperson traegt eine Buchung ein (nur aus einer angenommenen Paket-Anfrage, einmal je Anfrage).
create function public.record_expert_booking(p_request uuid, p_net_cents integer, p_session_date date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_request public.expert_requests%rowtype;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_user) then
    raise exception 'account_restricted' using errcode = '42501';
  end if;
  select * into v_request from public.expert_requests where id = p_request and expert_user_id = v_user;
  if v_request.id is null or v_request.status <> 'accepted' or v_request.kind <> 'package' or v_request.requester_user_id is null then
    raise exception 'expert_booking_not_possible' using errcode = '22023';
  end if;
  if exists (select 1 from public.expert_bookings where request_id = p_request) then
    raise exception 'expert_booking_exists' using errcode = '23505';
  end if;
  if p_net_cents is null or p_net_cents not between 100 and 1000000 or p_session_date is null
     or p_session_date < public.berlin_today() - 60 or p_session_date > public.berlin_today() + 365 then
    raise exception 'expert_booking_invalid' using errcode = '22023';
  end if;

  insert into public.expert_bookings (request_id, expert_user_id, requester_user_id, package_id, package_title_snapshot,
                                      net_cents, session_date, commission_percent)
  values (p_request, v_user, v_request.requester_user_id, v_request.package_id, v_request.package_title_snapshot,
          p_net_cents, p_session_date, public.current_expert_commission_percent())
  returning id into v_id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  values (v_request.requester_user_id, v_user, 'expert_booking_new', v_id, '/unterstuetzung/anfragen#anfrage-' || p_request);
  return v_id;
end;
$$;
revoke all on function public.record_expert_booking(uuid, integer, date) from public, anon;
grant execute on function public.record_expert_booking(uuid, integer, date) to authenticated;

-- Die Fachperson aendert den Stand: bezahlt, abgesagt (mit Grund), verschoben (mit Grund und neuem Datum), erstattet.
-- Gibt die Person zurueck, die einen Hinweis bekommen hat (oder null).
create function public.update_expert_booking(p_booking uuid, p_action text, p_reason text default null, p_date date default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_booking public.expert_bookings%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_kind text;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  select * into v_booking from public.expert_bookings where id = p_booking and expert_user_id = v_user for update;
  if v_booking.id is null then
    raise exception 'expert_booking_not_found' using errcode = '42501';
  end if;

  if p_action = 'paid' and v_booking.status = 'booked' then
    update public.expert_bookings set status = 'paid', paid_at = pg_catalog.now(), updated_at = pg_catalog.now() where id = p_booking;
    v_kind := 'expert_feedback_asked';
  elsif p_action = 'cancel' and v_booking.status = 'booked' then
    if char_length(coalesce(v_reason, '')) not between 5 and 300 then
      raise exception 'expert_booking_reason_required' using errcode = '22023';
    end if;
    update public.expert_bookings set status = 'cancelled', change_reason = v_reason, updated_at = pg_catalog.now() where id = p_booking;
    v_kind := 'expert_booking_changed';
  elsif p_action = 'move' and v_booking.status = 'booked' then
    if char_length(coalesce(v_reason, '')) not between 5 and 300 then
      raise exception 'expert_booking_reason_required' using errcode = '22023';
    end if;
    if p_date is null or p_date < public.berlin_today() or p_date > public.berlin_today() + 365 then
      raise exception 'expert_booking_invalid' using errcode = '22023';
    end if;
    update public.expert_bookings set session_date = p_date, change_reason = v_reason, updated_at = pg_catalog.now() where id = p_booking;
    v_kind := 'expert_booking_changed';
  elsif p_action = 'refunded' and v_booking.status = 'paid' then
    update public.expert_bookings set status = 'refunded', change_reason = v_reason, updated_at = pg_catalog.now() where id = p_booking;
    v_kind := 'expert_booking_changed';
  else
    raise exception 'expert_booking_step_invalid' using errcode = '22023';
  end if;

  if v_booking.requester_user_id is not null then
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (v_booking.requester_user_id, v_user, v_kind, p_booking, '/unterstuetzung/anfragen#anfrage-' || v_booking.request_id)
    on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
  end if;
  return v_booking.requester_user_id;
end;
$$;
revoke all on function public.update_expert_booking(uuid, text, text, date) from public, anon;
grant execute on function public.update_expert_booking(uuid, text, text, date) to authenticated;

-- Das Team: "stimmt so" / "stimmt nicht" oder absagen (mit Grund, solange gebucht).
create function public.team_expert_booking(p_booking uuid, p_action text, p_reason text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_booking public.expert_bookings%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  select * into v_booking from public.expert_bookings where id = p_booking and requester_user_id = v_user for update;
  if v_booking.id is null then
    raise exception 'expert_booking_not_found' using errcode = '42501';
  end if;

  if p_action in ('ok', 'disputed') and v_booking.status in ('booked', 'paid') then
    update public.expert_bookings set team_confirmation = p_action, team_confirmed_at = pg_catalog.now(), updated_at = pg_catalog.now()
    where id = p_booking;
    return null;
  elsif p_action = 'cancel' and v_booking.status = 'booked' then
    if char_length(coalesce(v_reason, '')) not between 5 and 300 then
      raise exception 'expert_booking_reason_required' using errcode = '22023';
    end if;
    update public.expert_bookings set status = 'cancelled', change_reason = v_reason, updated_at = pg_catalog.now() where id = p_booking;
    if v_booking.expert_user_id is not null then
      insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
      values (v_booking.expert_user_id, v_user, 'expert_booking_changed', p_booking, '/advisor/anbieten/anfragen#anfrage-' || v_booking.request_id)
      on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
    end if;
    return v_booking.expert_user_id;
  end if;
  raise exception 'expert_booking_step_invalid' using errcode = '22023';
end;
$$;
revoke all on function public.team_expert_booking(uuid, text, text) from public, anon;
grant execute on function public.team_expert_booking(uuid, text, text) to authenticated;

-- Eine Rueckmeldung je bezahlter Buchung, vom anfragenden Mitglied.
create function public.give_package_feedback(p_booking uuid, p_body text, p_show_name boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_booking public.expert_bookings%rowtype;
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if public.is_account_restricted(v_user) then
    raise exception 'account_restricted' using errcode = '42501';
  end if;
  select * into v_booking from public.expert_bookings where id = p_booking and requester_user_id = v_user;
  if v_booking.id is null or v_booking.status <> 'paid' then
    raise exception 'expert_feedback_not_possible' using errcode = '22023';
  end if;
  if char_length(v_body) not between 10 and 300 then
    raise exception 'expert_feedback_invalid' using errcode = '22023';
  end if;
  if exists (select 1 from public.package_feedback where booking_id = p_booking) then
    raise exception 'expert_feedback_exists' using errcode = '23505';
  end if;
  insert into public.package_feedback (booking_id, package_id, expert_user_id, author_user_id, body, show_name)
  values (p_booking, v_booking.package_id, v_booking.expert_user_id, v_user, v_body, coalesce(p_show_name, false))
  returning id into v_id;
  if v_booking.expert_user_id is not null then
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (v_booking.expert_user_id, null, 'expert_feedback_new', v_id, '/advisor/anbieten/anfragen#anfrage-' || v_booking.request_id);
  end if;
  return v_id;
end;
$$;
revoke all on function public.give_package_feedback(uuid, text, boolean) from public, anon;
grant execute on function public.give_package_feedback(uuid, text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Erinnerung und Auto-Pause (taeglicher Lauf, nur service_role)
-- ---------------------------------------------------------------------------

-- Nach 2 Werktagen ohne Antwort: Erinnerung an die Fachperson. Nach 5 Werktagen: Anfrage laeuft ab, das Profil pausiert
-- automatisch, das Team bekommt eine ehrliche Nachricht. Gibt fuer die Pflicht-Mails nur {user_id, kind} zurueck.
create function public.run_expert_request_maintenance()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := public.berlin_today();
  v_out jsonb := '[]'::jsonb;
  r record;
begin
  -- Ablauf zuerst, damit eine Anfrage nicht am selben Tag erinnert und abgelaufen wird.
  for r in
    update public.expert_requests e
    set status = 'expired', closed_at = pg_catalog.now()
    where e.status = 'open'
      and public.berlin_workdays_after((e.created_at at time zone 'Europe/Berlin')::date, 5) <= v_today
    returning e.id, e.requester_user_id, e.expert_user_id
  loop
    if r.requester_user_id is not null then
      insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
      values (r.requester_user_id, null, 'expert_request_expired', r.id, '/unterstuetzung/anfragen#anfrage-' || r.id)
      on conflict (recipient_user_id, kind, subject_id) do nothing;
      v_out := v_out || jsonb_build_object('user_id', r.requester_user_id, 'kind', 'expert_request_expired');
    end if;
    if r.expert_user_id is not null then
      update public.advisor_public_profiles
      set paused_at = pg_catalog.now(), pause_until = null, pause_kind = 'auto', updated_at = pg_catalog.now()
      where user_id = r.expert_user_id and not public.expert_is_paused(r.expert_user_id);
      if found then
        insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
        values (r.expert_user_id, null, 'expert_auto_paused', r.id, '/advisor/anbieten#erreichbarkeit')
        on conflict (recipient_user_id, kind, subject_id) do nothing;
        v_out := v_out || jsonb_build_object('user_id', r.expert_user_id, 'kind', 'expert_auto_paused');
      end if;
    end if;
  end loop;

  for r in
    update public.expert_requests e
    set reminded_at = pg_catalog.now()
    where e.status = 'open' and e.reminded_at is null and e.expert_user_id is not null
      and public.berlin_workdays_after((e.created_at at time zone 'Europe/Berlin')::date, 2) <= v_today
    returning e.id, e.expert_user_id
  loop
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (r.expert_user_id, null, 'expert_request_reminder', r.id, '/advisor/anbieten/anfragen')
    on conflict (recipient_user_id, kind, subject_id) do nothing;
    v_out := v_out || jsonb_build_object('user_id', r.expert_user_id, 'kind', 'expert_request_reminder');
  end loop;

  return v_out;
end;
$$;
revoke all on function public.run_expert_request_maintenance() from public, anon, authenticated;
grant execute on function public.run_expert_request_maintenance() to service_role;

-- Aufbewahrung: Nicht angenommene Anfragen (abgesagt, zurueckgezogen, abgelaufen) 12 Monate nach Abschluss loeschen.
-- Angenommene bleiben, solange es das Konto gibt (Gespraech, Buchung, Provisionsnachweis).
create function public.purge_closed_expert_requests()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requests integer;
begin
  delete from public.expert_requests r
  where r.status in ('declined', 'withdrawn', 'expired') and r.closed_at < pg_catalog.now() - interval '12 months'
    and not exists (select 1 from public.expert_bookings b where b.request_id = r.id);
  get diagnostics v_requests = row_count;
  return jsonb_build_object('deletedExpertRequests', v_requests);
end;
$$;
revoke all on function public.purge_closed_expert_requests() from public, anon, authenticated;
grant execute on function public.purge_closed_expert_requests() to service_role;

-- ---------------------------------------------------------------------------
-- 9. Melden und Ausblenden von Rueckmeldungen
-- ---------------------------------------------------------------------------

alter table public.safety_reports drop constraint safety_reports_target_kind;
alter table public.safety_reports add constraint safety_reports_target_kind
  check (target_kind in ('profile', 'network_message', 'org_chat_message', 'package_feedback'));
alter table public.moderation_actions drop constraint moderation_actions_hide_target;
alter table public.moderation_actions add constraint moderation_actions_hide_target
  check (target_kind is null or target_kind in ('network_message', 'org_chat_message', 'package_feedback'));

create or replace function public.report_content(p_target_kind text, p_target_id uuid, p_category text, p_comment text default null::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_reported uuid;
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_id uuid;
  v_chat uuid;
  v_conversation uuid;
  v_expert uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if p_category is null or p_category not in ('demeaning', 'harassment', 'threat', 'misleading', 'spam', 'other')
     or char_length(coalesce(v_comment, '')) > 1000 then
    raise exception 'report_invalid' using errcode = '22023';
  end if;

  if p_target_kind = 'profile' then
    if not exists (select 1 from auth.users where id = p_target_id) then
      raise exception 'report_target_unavailable' using errcode = '42501';
    end if;
    v_reported := p_target_id;
  elsif p_target_kind = 'network_message' then
    select m.sender_user_id, m.conversation_id into v_reported, v_conversation
    from public.network_messages m where m.id = p_target_id;
    if v_conversation is null or not exists (
      select 1 from public.network_conversations c
      where c.id = v_conversation and v_user in (c.participant_a_user_id, c.participant_b_user_id)
    ) then
      raise exception 'report_target_unavailable' using errcode = '42501';
    end if;
  elsif p_target_kind = 'org_chat_message' then
    select m.author_user_id, m.chat_id into v_reported, v_chat
    from public.advisor_org_chat_messages m where m.id = p_target_id;
    if v_chat is null or not public.can_read_org_chat(v_chat) then
      raise exception 'report_target_unavailable' using errcode = '42501';
    end if;
  elsif p_target_kind = 'package_feedback' then
    -- Rueckmeldung an einem Paket (Schritt 4): melden kann, wer sie sehen kann - die Fachperson selbst oder ein
    -- Mitglied, dem das Profil gerade angezeigt wird.
    select f.author_user_id, f.expert_user_id into v_reported, v_expert
    from public.package_feedback f where f.id = p_target_id;
    if v_expert is null or not (v_user = v_expert or public.expert_visible_to(v_expert, v_user)) then
      raise exception 'report_target_unavailable' using errcode = '42501';
    end if;
  else
    raise exception 'report_invalid' using errcode = '22023';
  end if;

  if v_reported is null or v_reported = v_user then
    raise exception 'report_target_unavailable' using errcode = '42501';
  end if;
  if (
    select count(*) from public.safety_reports r
    where r.reporter_user_id = v_user and r.created_at > pg_catalog.now() - interval '1 day'
  ) >= 20 then
    raise exception 'report_daily_limit' using errcode = '54000';
  end if;

  insert into public.safety_reports (reporter_user_id, reported_user_id, target_kind, target_id, category, comment)
  values (v_user, v_reported, p_target_kind, p_target_id, p_category, v_comment)
  on conflict (reporter_user_id, target_kind, target_id) where status = 'open'
  do update set category = excluded.category, comment = excluded.comment
  returning id into v_id;
  return v_id;
end;
$function$;

create or replace function public.moderation_reports(p_status text default 'open'::text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
begin
  if not public.can_moderate() then
    raise exception 'not_moderator' using errcode = '42501';
  end if;
  if p_status not in ('open', 'closed') then
    raise exception 'moderation_view_invalid' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(row_data order by
             (row_data->>'acute')::boolean desc,
             case when p_status = 'open' then (row_data->>'created_at')::timestamptz end asc,
             case when p_status = 'closed' then (row_data->>'closed_at')::timestamptz end desc nulls last)
    from (
      select jsonb_build_object(
        'source', 'safety', 'id', r.id, 'target_kind', r.target_kind, 'target_id', r.target_id,
        'category', r.category, 'comment', r.comment, 'status', r.status, 'outcome', r.outcome,
        'acute', r.category = 'threat', 'created_at', r.created_at, 'closed_at', r.closed_at,
        'content', case r.target_kind
          when 'network_message' then (select left(m.body, 1200) from public.network_messages m where m.id = r.target_id)
          when 'org_chat_message' then (select left(m.body, 1200) from public.advisor_org_chat_messages m where m.id = r.target_id)
          when 'package_feedback' then (select left(f.body, 1200) from public.package_feedback f where f.id = r.target_id)
        end,
        'content_hidden', public.is_content_hidden(r.target_kind, r.target_id),
        'reporter', public.moderation_person_brief(r.reporter_user_id),
        'reported', public.moderation_person_brief(r.reported_user_id)
      ) as row_data
      from public.safety_reports r
      where r.status = p_status
      union all
      select jsonb_build_object(
        'source', 'legacy', 'id', n.id, 'target_kind', 'conversation', 'target_id', coalesce(n.conversation_id, n.contact_request_id),
        'category', n.category, 'comment', n.comment, 'status', case when n.status = 'closed' then 'closed' else 'open' end,
        'outcome', null, 'acute', false, 'created_at', n.created_at, 'closed_at', n.moderated_at,
        'content', null, 'content_hidden', false,
        'reporter', public.moderation_person_brief(n.reporter_user_id),
        'reported', public.moderation_person_brief(n.reported_user_id)
      )
      from public.network_reports n
      where (p_status = 'open' and n.status in ('open', 'reviewed')) or (p_status = 'closed' and n.status = 'closed')
      limit 300
    ) rows
  ), '[]'::jsonb);
end;
$function$;

create or replace function public.moderation_create_action(p_user uuid, p_level smallint, p_kind text, p_reason text, p_message text default null::text, p_report uuid default null::uuid, p_legacy_report uuid default null::uuid, p_target_kind text default null::text, p_target_id uuid default null::uuid, p_ends_at timestamp with time zone default null::timestamp with time zone, p_demote_to smallint default null::smallint, p_acute boolean default false)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_id uuid;
  v_hearing date;
  v_status text;
  v_user uuid := p_user;
begin
  if not public.can_moderate() then
    raise exception 'not_moderator' using errcode = '42501';
  end if;
  if p_level >= 3 and not public.is_platform_admin() then
    raise exception 'moderation_level_admin_only' using errcode = '42501';
  end if;
  -- Ausblenden: Die Person ist, wer den Inhalt geschrieben hat - nicht, wen die Moderation angibt.
  if p_kind = 'hide' then
    if p_target_kind = 'network_message' then
      select sender_user_id into v_user from public.network_messages where id = p_target_id;
    elsif p_target_kind = 'org_chat_message' then
      select author_user_id into v_user from public.advisor_org_chat_messages where id = p_target_id;
    elsif p_target_kind = 'package_feedback' then
      select author_user_id into v_user from public.package_feedback where id = p_target_id;
    end if;
    if v_user is null then
      raise exception 'moderation_target_missing' using errcode = 'P0002';
    end if;
  end if;
  if v_user is null or v_user = v_actor then
    raise exception 'moderation_user_invalid' using errcode = '22023';
  end if;
  if p_kind = 'suspension' and (p_ends_at is null or p_ends_at <= pg_catalog.now() or p_ends_at > pg_catalog.now() + interval '1 year') then
    raise exception 'moderation_ends_invalid' using errcode = '22023';
  end if;
  -- Herabstufen setzt nur die Advisor-Stufe zurueck (Pakete offline kommen mit Schritt 3).
  if p_kind = 'demotion' and (p_demote_to is null or p_demote_to >= public.advisor_current_tier(v_user)) then
    raise exception 'moderation_demote_invalid' using errcode = '22023';
  end if;

  v_status := case when p_level <= 2 then 'active' else 'proposed' end;
  v_hearing := case when p_level >= 3 and not coalesce(p_acute, false)
                    then public.berlin_workdays_after((pg_catalog.now() at time zone 'Europe/Berlin')::date, 5) end;

  insert into public.moderation_actions (user_id, report_id, legacy_report_id, level, kind, target_kind, target_id, reason, message,
                                         acute, status, hearing_until, ends_at, demote_to, created_by)
  values (v_user, p_report, p_legacy_report, p_level, p_kind,
          case when p_kind = 'hide' then p_target_kind end, case when p_kind = 'hide' then p_target_id end,
          btrim(p_reason), nullif(btrim(coalesce(p_message, '')), ''), coalesce(p_acute, false) and p_level >= 3,
          'proposed', v_hearing,
          case when p_kind = 'suspension' then p_ends_at end, case when p_kind = 'demotion' then p_demote_to end, v_actor)
  returning id into v_id;

  if v_status = 'active' then
    perform public.moderation_apply_internal(v_id, v_actor);
  elsif v_hearing is not null then
    -- Zur Anhoerung einladen: Die Person sieht den Vorschlag mit der Nachricht und kann fuenf Werktage antworten.
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (v_user, null, 'moderation_message', v_id, '/moderation')
    on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
  end if;
  return jsonb_build_object('id', v_id, 'user_id', v_user, 'status', v_status, 'hearing', v_hearing is not null);
end;
$function$;

-- ---------------------------------------------------------------------------
-- 10. Admin: Buchungen, Provision, Was wartet
-- ---------------------------------------------------------------------------

-- Alles fuer die Seite "Buchungen und Provision": Buchungen, Anfragen ueber der Frist (drei Werktage, wie in der Zusage),
-- automatisch pausierte Profile. Keine Antwortzeiten als Wert.
create function public.admin_expert_activity()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := public.berlin_today();
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'request_id', b.request_id,
        'expert', case when b.expert_user_id is not null then jsonb_build_object('user_id', b.expert_user_id, 'name', public.expert_person_name(b.expert_user_id)) end,
        'requester', case when b.requester_user_id is not null then jsonb_build_object('user_id', b.requester_user_id, 'name', public.expert_person_name(b.requester_user_id)) end,
        'package_title', b.package_title_snapshot, 'net_cents', b.net_cents, 'session_date', b.session_date,
        'status', b.status, 'team_confirmation', b.team_confirmation, 'change_reason', b.change_reason,
        'commission_percent', b.commission_percent,
        'commission_cents', case when b.status = 'paid' then round(b.net_cents * b.commission_percent / 100.0)::integer else 0 end,
        'commission_state', b.commission_state, 'commission_invoiced_at', b.commission_invoiced_at,
        'commission_paid_at', b.commission_paid_at, 'paid_at', b.paid_at, 'created_at', b.created_at
      ) order by b.created_at desc)
      from public.expert_bookings b
    ), '[]'::jsonb),
    'overdue_requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'created_at', r.created_at,
        'expert', case when r.expert_user_id is not null then jsonb_build_object('user_id', r.expert_user_id, 'name', public.expert_person_name(r.expert_user_id)) end,
        'reminded', r.reminded_at is not null
      ) order by r.created_at)
      from public.expert_requests r
      where r.status = 'open' and public.berlin_workdays_after((r.created_at at time zone 'Europe/Berlin')::date, 3) <= v_today
    ), '[]'::jsonb),
    'auto_paused', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', p.user_id, 'name', public.expert_person_name(p.user_id), 'paused_at', p.paused_at)
                       order by p.paused_at desc)
      from public.advisor_public_profiles p
      where p.pause_kind = 'auto' and public.expert_is_paused(p.user_id)
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_expert_activity() from public, anon;
grant execute on function public.admin_expert_activity() to authenticated;

-- Maria haelt fest, ob die Provision gestellt oder bezahlt ist (die Rechnung selbst entsteht ausserhalb des Tools).
create function public.admin_set_booking_commission(p_booking uuid, p_state text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_state is null or p_state not in ('none', 'invoiced', 'paid') then
    raise exception 'commission_state_invalid' using errcode = '22023';
  end if;
  update public.expert_bookings
  set commission_state = p_state,
      commission_invoiced_at = case when p_state = 'none' then null else coalesce(commission_invoiced_at, pg_catalog.now()) end,
      commission_paid_at = case when p_state = 'paid' then coalesce(commission_paid_at, pg_catalog.now()) else null end,
      updated_at = pg_catalog.now()
  where id = p_booking and (status = 'paid' or p_state = 'none');
  if not found then
    raise exception 'commission_not_possible' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.admin_set_booking_commission(uuid, text) from public, anon;
grant execute on function public.admin_set_booking_commission(uuid, text) to authenticated;

create or replace function public.admin_attention_breakdown()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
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
    'accounts', (select count(*) from public.person_core where created_at > v_acc)
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- 11. Tuer offen? Menuepunkt "Unterstuetzung" und Frage auf der Startseite
-- ---------------------------------------------------------------------------

-- Bis zum Tor sehen Gruendende nichts von der Tuer (Bauplan "Reihenfolge und Tor"). Admins sehen sie fuer den Probelauf.
create function public.get_experts_door_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (public.experts_visible() or public.is_platform_admin());
$$;
revoke all on function public.get_experts_door_open() from public, anon;
grant execute on function public.get_experts_door_open() to authenticated;

-- Seitenleiste: der neue Bereich "Unterstuetzung" (support) laesst sich ausblenden und sortieren wie die anderen.
create or replace function public.save_founder_nav_prefs(p_hidden text[], p_order text[])
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_keys constant text[] := array['home', 'align', 'find', 'connect', 'events', 'support'];
  v_hidden text[] := coalesce(p_hidden, '{}');
  v_order text[] := coalesce(p_order, '{}');
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  -- Nur bekannte Bereiche; "Start" nie ausgeblendet; jeder Bereich hoechstens einmal.
  if not (v_hidden <@ v_keys) or not (v_order <@ v_keys) or 'home' = any (v_hidden)
     or cardinality(v_hidden) <> (select count(distinct x) from unnest(v_hidden) as x)
     or cardinality(v_order) <> (select count(distinct x) from unnest(v_order) as x) then
    raise exception 'nav_prefs_invalid' using errcode = '22023';
  end if;
  insert into public.founder_nav_prefs (user_id, hidden, item_order, updated_at)
  values (auth.uid(), v_hidden, v_order, pg_catalog.now())
  on conflict (user_id) do update set hidden = excluded.hidden, item_order = excluded.item_order, updated_at = excluded.updated_at;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 12. Pakete tragen ihre Paket-ID mit (fuer "Dieses Paket anfragen")
-- ---------------------------------------------------------------------------

create or replace function public.expert_package_version_json(v public.expert_package_versions)
 returns jsonb
 language sql
 stable
 set search_path to ''
as $function$
  select case when v.id is null then null else jsonb_build_object(
    'id', v.id, 'package_id', v.package_id, 'version_no', v.version_no, 'state', v.state, 'title', v.title, 'outcome', v.outcome,
    'audience', v.audience, 'process', v.process, 'duration', v.duration, 'price_net_cents', v.price_net_cents,
    'vat_mode', v.vat_mode, 'limits', v.limits, 'topics', to_jsonb(v.topics), 'review_note', v.review_note,
    'submitted_at', v.submitted_at, 'reviewed_at', v.reviewed_at, 'updated_at', v.updated_at
  ) end;
$function$;

commit;
