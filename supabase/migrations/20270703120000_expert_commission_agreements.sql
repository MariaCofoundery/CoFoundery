-- Etappe 2: Vereinbarung pro Fachperson (Nutzungsbedingungen-Entwurf Teil C, 22.12.2026).
--
-- Einzeln ausgehandelt werden nur zwei Dinge: der Provisionssatz und wie lange er gilt. Maria traegt beides im Admin
-- ein, die Fachperson sieht ihre Vereinbarung auf "Anbieten" und bestaetigt sie mit einem Klick.
--   * Der Satz liegt zwischen 0 und dem Satz aus den Bedingungen fuer Fachleute (15 %), nie darueber. Damit ist jede
--     Vereinbarung guenstiger fuer die Fachperson und gilt ab ihrem Beginn sofort; die Bestaetigung haelt fest, dass
--     sie sie gesehen hat.
--   * Buchungen nehmen den Satz vom Tag der Eintragung (berlin_today) und speichern ihn; spaetere Aenderungen wirken
--     nie zurueck.
--   * Vereinbarungen einer Person duerfen sich zeitlich nicht ueberschneiden. Aendern = beenden + neue eintragen; alte
--     bleiben als Verlauf stehen, damit sich jede Provision nachvollziehen laesst. Noch nicht begonnene lassen sich
--     zurueckziehen.
--   * Die Notiz ("Startbonus, erste 6 Monate") steht in einer eigenen Tabelle, nur fuer Admins, und gehoert nicht in
--     den Kontoexport (wie die Aufnahmenotizen).
--   * Auf die Reihenfolge der Vorschlaege hat der Satz keinen Einfluss (suggest_experts liest ihn nicht).

-- ---------------------------------------------------------------------------
-- 1. Hinweisart
-- ---------------------------------------------------------------------------

alter table public.in_app_notices drop constraint in_app_notices_kind_check;
alter table public.in_app_notices add constraint in_app_notices_kind_check check (kind = any (array[
  'contact_request', 'problem_interest', 'approach_interest', 'discovery_intro_request', 'discovery_intro_accepted',
  'read_my_mind_handoff', 'founder_in_the_wild_handoff', 'collaboration_conversation_marker', 'program_update_due',
  'program_invited', 'program_review_requested', 'program_removed', 'program_reward_unlocked', 'org_task_assigned',
  'org_task_comment', 'org_task_due', 'advisor_org_invited', 'advisor_person_invited', 'founder_invited',
  'program_task_assigned', 'program_task_comment', 'connect_thanks', 'program_extension_requested', 'program_ending',
  'program_step_due', 'program_step_nudge', 'program_views_requested', 'program_setup_hint',
  'program_setup_hint_reply', 'program_team_active', 'program_compare_ready', 'program_setup_confirmed',
  'program_step_overdue', 'venture_questions_extended', 'venture_payout_option_added', 'venture_time_option_added',
  'venture_hours_question_added', 'program_note_shared', 'expert_admission_decided', 'moderation_message',
  'report_handled', 'expert_package_reviewed', 'expert_request_new', 'expert_request_withdrawn',
  'expert_request_answered', 'expert_request_reminder', 'expert_request_expired', 'expert_auto_paused',
  'expert_booking_new', 'expert_booking_changed', 'expert_feedback_asked', 'expert_feedback_new',
  -- neu (Vereinbarung pro Fachperson)
  'expert_agreement_new'
]::text[]));

-- ---------------------------------------------------------------------------
-- 2. Tabellen
-- ---------------------------------------------------------------------------

create table public.expert_commission_agreements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  percent smallint not null,
  valid_from date not null,
  valid_until date,
  agreed_on date not null,
  confirmed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint expert_commission_agreements_percent check (percent between 0 and 15),
  constraint expert_commission_agreements_range check (valid_until is null or valid_until >= valid_from)
);
create index expert_commission_agreements_user on public.expert_commission_agreements (user_id, valid_from);

create table public.expert_agreement_notes (
  agreement_id uuid primary key references public.expert_commission_agreements (id) on delete cascade,
  note text not null,
  updated_at timestamptz not null default pg_catalog.now(),
  constraint expert_agreement_notes_note check (char_length(btrim(note)) between 1 and 500)
);

alter table public.expert_commission_agreements enable row level security;
alter table public.expert_agreement_notes enable row level security;
revoke all on public.expert_commission_agreements from public, anon, authenticated;
revoke all on public.expert_agreement_notes from public, anon, authenticated;
-- Die eigene Vereinbarung lesen (Kontoexport); geschrieben wird nur ueber die Funktionen unten.
grant select on public.expert_commission_agreements to authenticated;
create policy expert_commission_agreements_own_read on public.expert_commission_agreements
  for select to authenticated using (user_id = auth.uid());

comment on table public.expert_commission_agreements is
  'Einzeln ausgehandelter Provisionssatz und seine Dauer je Fachperson (Teil C). Hoechstens der Satz aus den Bedingungen fuer Fachleute.';
comment on table public.expert_agreement_notes is
  'Marias Notiz zu einer Vereinbarung. Nur Admins, nicht im Kontoexport.';

-- ---------------------------------------------------------------------------
-- 3. Satz an einem Tag
-- ---------------------------------------------------------------------------

create function public.expert_commission_percent_for(p_user uuid, p_day date)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select a.percent from public.expert_commission_agreements a
     where a.user_id = p_user and a.valid_from <= p_day and (a.valid_until is null or a.valid_until >= p_day)
     order by a.valid_from desc limit 1),
    public.current_expert_commission_percent());
$$;
revoke all on function public.expert_commission_percent_for(uuid, date) from public, anon, authenticated;

-- Buchungen nehmen ab jetzt den Satz vom Tag der Eintragung (Rumpf aus dem laufenden Stand, nur der Satz ist neu).
create or replace function public.record_expert_booking(p_request uuid, p_net_cents integer, p_session_date date)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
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
          p_net_cents, p_session_date, public.expert_commission_percent_for(v_user, public.berlin_today()))
  returning id into v_id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  values (v_request.requester_user_id, v_user, 'expert_booking_new', v_id, '/unterstuetzung/anfragen#anfrage-' || p_request);
  return v_id;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 4. Fachperson: lesen und bestaetigen
-- ---------------------------------------------------------------------------

create function public.expert_agreement_json(p_agreement public.expert_commission_agreements)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_agreement.id,
    'percent', p_agreement.percent,
    'valid_from', p_agreement.valid_from,
    'valid_until', p_agreement.valid_until,
    'agreed_on', p_agreement.agreed_on,
    'confirmed_at', p_agreement.confirmed_at,
    'state', case
      when p_agreement.valid_until is not null and p_agreement.valid_until < public.berlin_today() then 'past'
      when p_agreement.valid_from > public.berlin_today() then 'upcoming'
      else 'current' end);
$$;
revoke all on function public.expert_agreement_json(public.expert_commission_agreements) from public, anon, authenticated;

-- Laufende und kommende Vereinbarungen, ohne Notiz; dazu der Satz aus den Bedingungen und der heute geltende Satz.
create function public.get_my_expert_agreement()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when auth.uid() is null then null else jsonb_build_object(
    'base_percent', public.current_expert_commission_percent(),
    'today_percent', public.expert_commission_percent_for(auth.uid(), public.berlin_today()),
    'agreements', coalesce((
      select jsonb_agg(public.expert_agreement_json(a) order by a.valid_from)
      from public.expert_commission_agreements a
      where a.user_id = auth.uid() and (a.valid_until is null or a.valid_until >= public.berlin_today())
    ), '[]'::jsonb)) end;
$$;
revoke all on function public.get_my_expert_agreement() from public, anon;
grant execute on function public.get_my_expert_agreement() to authenticated;

create function public.confirm_expert_agreement(p_agreement uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  update public.expert_commission_agreements
  set confirmed_at = coalesce(confirmed_at, pg_catalog.now()), updated_at = pg_catalog.now()
  where id = p_agreement and user_id = auth.uid();
  if not found then
    raise exception 'expert_agreement_not_found' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.confirm_expert_agreement(uuid) from public, anon;
grant execute on function public.confirm_expert_agreement(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Admin: eintragen, beenden, zurueckziehen
-- ---------------------------------------------------------------------------

-- Alle Advisors ab Stufe 2 (Pakete vorbereiten geht ab Stufe 2) mit Satz von heute und allen Vereinbarungen samt Notiz.
create function public.admin_expert_agreements()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', t.user_id,
      'name', public.expert_person_name(t.user_id),
      'tier', public.advisor_current_tier(t.user_id),
      'today_percent', public.expert_commission_percent_for(t.user_id, public.berlin_today()),
      'agreements', coalesce((
        select jsonb_agg(public.expert_agreement_json(a) || jsonb_build_object('note', n.note) order by a.valid_from desc)
        from public.expert_commission_agreements a
        left join public.expert_agreement_notes n on n.agreement_id = a.id
        where a.user_id = t.user_id
      ), '[]'::jsonb)
    ) order by public.expert_person_name(t.user_id))
    from (select distinct user_id from public.advisor_tiers) t
    where public.advisor_current_tier(t.user_id) >= 2
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_expert_agreements() from public, anon;
grant execute on function public.admin_expert_agreements() to authenticated;

create function public.admin_save_expert_agreement(
  p_user uuid, p_percent smallint, p_valid_from date, p_valid_until date, p_agreed_on date, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_user is null or public.advisor_current_tier(p_user) < 2 then
    raise exception 'expert_agreement_person' using errcode = '22023';
  end if;
  if p_percent is null or p_percent < 0 or p_percent > public.current_expert_commission_percent()
     or p_valid_from is null or p_agreed_on is null
     or (p_valid_until is not null and p_valid_until < p_valid_from)
     or (p_valid_until is not null and p_valid_until < public.berlin_today())
     or p_agreed_on > public.berlin_today()
     or (v_note is not null and char_length(v_note) > 500) then
    raise exception 'expert_agreement_invalid' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.expert_commission_agreements a
    where a.user_id = p_user
      and a.valid_from <= coalesce(p_valid_until, 'infinity'::date)
      and coalesce(a.valid_until, 'infinity'::date) >= p_valid_from
  ) then
    raise exception 'expert_agreement_overlap' using errcode = '23P01';
  end if;

  insert into public.expert_commission_agreements (user_id, percent, valid_from, valid_until, agreed_on, created_by)
  values (p_user, p_percent, p_valid_from, p_valid_until, p_agreed_on, auth.uid())
  returning id into v_id;
  if v_note is not null then
    insert into public.expert_agreement_notes (agreement_id, note) values (v_id, v_note);
  end if;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  values (p_user, auth.uid(), 'expert_agreement_new', v_id, '/advisor/anbieten#vereinbarung')
  on conflict do nothing;
  return v_id;
end;
$$;
revoke all on function public.admin_save_expert_agreement(uuid, smallint, date, date, date, text) from public, anon;
grant execute on function public.admin_save_expert_agreement(uuid, smallint, date, date, date, text) to authenticated;

-- Beenden: letzter Tag, fruehestens heute (nie rueckwirkend). Eine Vereinbarung, die noch nicht begonnen hat, wird
-- stattdessen zurueckgezogen und verschwindet ganz (dann gab es fuer sie nie eine Buchung).
create function public.admin_end_expert_agreement(p_agreement uuid, p_last_day date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.expert_commission_agreements%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  select * into v_row from public.expert_commission_agreements where id = p_agreement for update;
  if v_row.id is null then
    raise exception 'expert_agreement_not_found' using errcode = '22023';
  end if;
  if v_row.valid_from > public.berlin_today() then
    delete from public.expert_commission_agreements where id = p_agreement;
    return jsonb_build_object('outcome', 'withdrawn', 'user_id', v_row.user_id);
  end if;
  if p_last_day is null or p_last_day < public.berlin_today() or p_last_day < v_row.valid_from
     or (v_row.valid_until is not null and p_last_day > v_row.valid_until) then
    raise exception 'expert_agreement_invalid' using errcode = '22023';
  end if;
  update public.expert_commission_agreements
  set valid_until = p_last_day, updated_at = pg_catalog.now()
  where id = p_agreement;
  return jsonb_build_object('outcome', 'ended', 'user_id', v_row.user_id);
end;
$$;
revoke all on function public.admin_end_expert_agreement(uuid, date) from public, anon;
grant execute on function public.admin_end_expert_agreement(uuid, date) to authenticated;
