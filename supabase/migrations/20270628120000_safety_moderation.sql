-- Melden, Moderation und Sperren (Etappe 2, Schritt 2; Bauplan vom 20.12.2026, Abschnitte 2b).
--
-- WAS ES GIBT
--   * Meldungen aus mehreren Bereichen in einer Liste (safety_reports): an Profilen, an Nachrichten im Netzwerk und an
--     Nachrichten im Teamraum-Chat. Die alten Connect-Meldungen (network_reports) bleiben, wo sie sind; die Moderation
--     zeigt beide zusammen.
--   * Fuenf feste Stufen (moderation_actions): 1 freundlicher Hinweis, 2 Inhalt ausblenden, 3 Verwarnung, 4 zeitweise
--     Sperre oder Herabstufung, 5 Ausschluss. 1 und 2 duerfen Moderation und Admins, 3 bis 5 nur Admins.
--     Sperre und Ausschluss brauchen eine zweite Person (vier Augen). Vor 3 bis 5 gibt es eine Anhoerung von fuenf
--     Werktagen, ausser bei akuten Faellen (Drohung, Uebergriff, sexualisierte Belaestigung).
--   * Einmal Einspruch gegen Sperre oder Ausschluss (moderation_appeals); entscheidet eine Person, die vorher nicht
--     beteiligt war.
--   * Kontoweite Sperre (account_restrictions). is_network_member fragt sie mit ab: Wer gesperrt ist, ist im Netzwerk
--     nicht sichtbar und kann dort nichts schreiben. Neue Nachrichten (Netzwerk, Teamraum) und Kontaktanfragen weisen
--     gesperrte Konten zusaetzlich direkt ab. Melden geht immer.
--   * Moderation als schmale Rolle (platform_moderators): sieht Meldungen und eine Kurzansicht der Beteiligten, loest
--     Stufe 1 und 2 aus und kann als zweite Person eine Sperre bestaetigen. Sonst nichts vom Admin-Bereich.
--   * Vorbeugen: Neue Konten schicken in den ersten sieben Tagen hoechstens fuenf Kontaktanfragen am Tag.
--
-- WAS ES BEWUSST NICHT GIBT
--   * Die gemeldete Person erfaehrt nie, wer gemeldet hat. Keine Funktion gibt ihr die Meldung heraus.
--   * Keine automatische Massnahme durch eine Meldung allein. Ein akuter Grund setzt die Meldung nach oben, mehr nicht.
--   * Keine Liste von Moderator:innen fuer Mitglieder.
--
-- DATENSCHUTZ
--   * Protokoll (Meldungen, Massnahmen, Anhoerungen, Einsprueche) drei Jahre nach Abschluss, dann loescht der
--     Datenschutz-Lauf es (purge_closed_moderation_records). Loescht jemand das Konto, bleiben die Eintraege ohne Bezug
--     zur Person (Fremdschluessel auf null), damit Wiederholungen bei anderen nachvollziehbar bleiben.
--   * Die betroffene Person sieht ihre Massnahmen mit der Nachricht an sie, ihre Anhoerung und ihren Einspruch.
--     Den internen Grund und die Meldung sieht sie nicht.

begin;

-- ---------------------------------------------------------------------------
-- 1. Helfer
-- ---------------------------------------------------------------------------

-- Fuenf Werktage ab heute (Berlin), Montag bis Freitag. Feiertage zaehlen mit - lieber einen Tag mehr als einen weniger
-- waere fair, aber die Frist ist eine Mindestfrist, und die Moderation darf immer laenger warten.
create function public.berlin_workdays_after(p_from date, p_days integer)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_day date := p_from;
  v_left integer := greatest(p_days, 0);
begin
  while v_left > 0 loop
    v_day := v_day + 1;
    if extract(isodow from v_day) < 6 then
      v_left := v_left - 1;
    end if;
  end loop;
  return v_day;
end;
$$;
revoke all on function public.berlin_workdays_after(date, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Moderation als Rolle
-- ---------------------------------------------------------------------------

create table public.platform_moderators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Die Vertraulichkeitszusage: Maria laesst sie unterschreiben; hier steht, wann sie es bestaetigt hat.
  confidentiality_confirmed_at timestamptz not null,
  created_at timestamptz not null default pg_catalog.now(),
  created_by uuid references auth.users (id) on delete set null
);
alter table public.platform_moderators enable row level security;
revoke all on public.platform_moderators from public, anon, authenticated;

create function public.is_platform_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.platform_moderators where user_id = auth.uid()); $$;
revoke all on function public.is_platform_moderator() from public, anon;
grant execute on function public.is_platform_moderator() to authenticated;

-- Moderation ODER Admin: wer Meldungen sehen und Stufe 1/2 ausloesen darf.
create function public.can_moderate()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select public.is_platform_admin() or public.is_platform_moderator(); $$;
revoke all on function public.can_moderate() from public, anon;
grant execute on function public.can_moderate() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Tabellen
-- ---------------------------------------------------------------------------

create table public.safety_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_user_id uuid references auth.users (id) on delete set null,
  reported_user_id uuid references auth.users (id) on delete set null,
  target_kind text not null,
  target_id uuid not null,
  category text not null,
  comment text,
  status text not null default 'open',
  outcome text,
  created_at timestamptz not null default pg_catalog.now(),
  closed_at timestamptz,
  closed_by uuid references auth.users (id) on delete set null,
  constraint safety_reports_target_kind check (target_kind in ('profile', 'network_message', 'org_chat_message')),
  -- Am Kodex orientiert. "threat" (Drohung, Uebergriff, sexualisierte Belaestigung) ist der akute Grund.
  constraint safety_reports_category check (category in ('demeaning', 'harassment', 'threat', 'misleading', 'spam', 'other')),
  constraint safety_reports_comment check (comment is null or char_length(comment) between 1 and 1000),
  constraint safety_reports_status check (status in ('open', 'closed')),
  constraint safety_reports_outcome check (outcome is null or outcome in ('no_action', 'action')),
  constraint safety_reports_closed check ((status = 'closed') = (closed_at is not null)),
  constraint safety_reports_not_self check (reporter_user_id is null or reporter_user_id is distinct from reported_user_id)
);
create index safety_reports_open_idx on public.safety_reports (status, created_at desc);
create index safety_reports_reported_idx on public.safety_reports (reported_user_id);
create index safety_reports_reporter_idx on public.safety_reports (reporter_user_id);
-- Dieselbe Person meldet dasselbe nur einmal, solange es offen ist (erneutes Melden aendert die offene Meldung).
create unique index safety_reports_one_open on public.safety_reports (reporter_user_id, target_kind, target_id) where status = 'open';

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  report_id uuid references public.safety_reports (id) on delete set null,
  legacy_report_id uuid references public.network_reports (id) on delete set null,
  level smallint not null,
  kind text not null,
  target_kind text,
  target_id uuid,
  reason text not null,
  message text,
  acute boolean not null default false,
  status text not null,
  hearing_until date,
  ends_at timestamptz,
  demote_to smallint,
  created_at timestamptz not null default pg_catalog.now(),
  created_by uuid references auth.users (id) on delete set null,
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  lifted_at timestamptz,
  lifted_by uuid references auth.users (id) on delete set null,
  lift_reason text,
  constraint moderation_actions_level check (level between 1 and 5),
  constraint moderation_actions_kind check (
    (level = 1 and kind = 'notice') or (level = 2 and kind = 'hide') or (level = 3 and kind = 'warning')
    or (level = 4 and kind in ('suspension', 'demotion')) or (level = 5 and kind = 'exclusion')
  ),
  constraint moderation_actions_status check (status in ('proposed', 'active', 'rejected', 'lifted')),
  constraint moderation_actions_reason check (char_length(btrim(reason)) between 10 and 1000),
  constraint moderation_actions_message check (message is null or char_length(btrim(message)) between 20 and 1200),
  -- Wer etwas tun soll oder darf, bekommt es gesagt: Hinweis, Verwarnung, Sperre, Herabstufung und Ausschluss immer mit Nachricht.
  constraint moderation_actions_message_required check (kind = 'hide' or message is not null),
  constraint moderation_actions_target check ((kind = 'hide') = (target_kind is not null and target_id is not null)),
  constraint moderation_actions_hide_target check (target_kind is null or target_kind in ('network_message', 'org_chat_message')),
  constraint moderation_actions_ends check ((kind = 'suspension') = (ends_at is not null)),
  constraint moderation_actions_demote check ((kind = 'demotion') = (demote_to is not null) and (demote_to is null or demote_to between 1 and 2)),
  constraint moderation_actions_lift check ((status = 'lifted') = (lifted_at is not null))
);
create index moderation_actions_user_idx on public.moderation_actions (user_id, created_at desc);
create index moderation_actions_status_idx on public.moderation_actions (status, created_at desc);
create index moderation_actions_target_idx on public.moderation_actions (target_kind, target_id) where kind = 'hide';

-- Die Anhoerung: einmal die eigene Sicht, bevor Stufe 3 bis 5 wirksam wird.
create table public.moderation_statements (
  action_id uuid primary key references public.moderation_actions (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  statement text not null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint moderation_statements_text check (char_length(btrim(statement)) between 1 and 2000)
);

-- Der Einspruch: einmal gegen Sperre oder Ausschluss.
create table public.moderation_appeals (
  action_id uuid primary key references public.moderation_actions (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  appeal text not null,
  created_at timestamptz not null default pg_catalog.now(),
  outcome text,
  decision_message text,
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  constraint moderation_appeals_text check (char_length(btrim(appeal)) between 1 and 2000),
  constraint moderation_appeals_outcome check (outcome is null or outcome in ('upheld', 'lifted')),
  constraint moderation_appeals_decided check ((outcome is null) = (decided_at is null)),
  constraint moderation_appeals_message check (decision_message is null or char_length(btrim(decision_message)) between 20 and 1200)
);

-- Die geltende Sperre. Hoechstens eine je Konto; die spaetere Massnahme ersetzt die fruehere.
create table public.account_restrictions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  kind text not null,
  until timestamptz,
  action_id uuid not null references public.moderation_actions (id) on delete cascade,
  since timestamptz not null default pg_catalog.now(),
  constraint account_restrictions_kind check (kind in ('suspended', 'excluded')),
  constraint account_restrictions_until check ((kind = 'suspended') = (until is not null))
);

alter table public.safety_reports enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.moderation_statements enable row level security;
alter table public.moderation_appeals enable row level security;
alter table public.account_restrictions enable row level security;
revoke all on public.safety_reports, public.moderation_actions, public.moderation_statements, public.moderation_appeals,
  public.account_restrictions from public, anon, authenticated;
-- Nur fuer den Kontoexport und die eigene Sicht: die eigenen Meldungen, die Massnahmen GEGEN einen selbst, die eigene
-- Anhoerung und der eigene Einspruch. Der interne Grund steht in moderation_actions.reason - deshalb gibt es auf diese
-- Tabelle KEIN direktes Lesen; die eigene Sicht laeuft ueber get_my_moderation.
grant select on public.safety_reports to authenticated;
create policy safety_reports_own on public.safety_reports for select to authenticated using (reporter_user_id = auth.uid());
grant select on public.moderation_statements to authenticated;
create policy moderation_statements_own on public.moderation_statements for select to authenticated using (user_id = auth.uid());
grant select on public.moderation_appeals to authenticated;
create policy moderation_appeals_own on public.moderation_appeals for select to authenticated using (user_id = auth.uid());

comment on table public.safety_reports is
  'Meldungen (Etappe 2). Die gemeldete Person sieht sie nie; Lesen nur fuer die meldende Person und ueber Moderationsfunktionen.';
comment on table public.moderation_actions is
  'Massnahmen Stufe 1-5 mit Protokoll. Kein direktes Lesen: reason ist intern. Eigene Sicht ueber get_my_moderation.';

-- ---------------------------------------------------------------------------
-- 4. Sperre pruefen und im Netzwerk durchsetzen
-- ---------------------------------------------------------------------------

-- Gilt die Sperre gerade? Eine abgelaufene zeitweise Sperre gilt nicht mehr, auch wenn die Zeile noch steht.
create function public.is_account_restricted(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and exists (
    select 1 from public.account_restrictions r
    where r.user_id = p_user and (r.until is null or r.until > pg_catalog.now())
  );
$$;
revoke all on function public.is_account_restricted(uuid) from public, anon;
grant execute on function public.is_account_restricted(uuid) to authenticated, service_role;

-- Die zentrale Netzwerk-Pruefung (43 Stellen fragen sie, fuer die eigene Person UND fuer andere): Wer gesperrt ist,
-- gilt fuer die Dauer der Sperre nicht als Mitglied. Damit ist das Profil unsichtbar, und Schreiben scheitert.
create or replace function public.is_network_member(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null
    and exists (
      select 1 from public.network_memberships membership
      where membership.user_id = p_user_id and membership.status = 'active'
    )
    and not public.is_account_restricted(p_user_id);
$$;

-- Schreibwege: gesperrte Konten schreiben keine Nachricht und keine Kontaktanfrage. Melden ist davon ausgenommen.
create function public.reject_restricted_writer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_writer uuid;
begin
  -- Je Tabelle ein eigener Zweig: Ein Ausdruck ueber alle Spalten wuerde Felder lesen, die es in der Zeile nicht gibt.
  if tg_table_name = 'advisor_org_chat_messages' then
    v_writer := new.author_user_id;
  else
    v_writer := new.sender_user_id;
  end if;
  if public.is_account_restricted(v_writer) then
    raise exception 'account_restricted' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.reject_restricted_writer() from public, anon, authenticated;

create trigger network_messages_reject_restricted before insert on public.network_messages
  for each row execute function public.reject_restricted_writer();
create trigger org_chat_messages_reject_restricted before insert on public.advisor_org_chat_messages
  for each row execute function public.reject_restricted_writer();
create trigger network_contact_requests_reject_restricted before insert on public.network_contact_requests
  for each row execute function public.reject_restricted_writer();

-- Vorbeugen: Neue Konten (erste sieben Tage) schicken hoechstens fuenf Kontaktanfragen je Berliner Tag.
create function public.limit_new_account_contact_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_created timestamptz;
  v_today date := (pg_catalog.now() at time zone 'Europe/Berlin')::date;
begin
  select created_at into v_created from auth.users where id = new.sender_user_id;
  if v_created is not null and v_created > pg_catalog.now() - interval '7 days' then
    if (
      select count(*) from public.network_contact_requests r
      where r.sender_user_id = new.sender_user_id
        and (r.created_at at time zone 'Europe/Berlin')::date = v_today
    ) >= 5 then
      raise exception 'contact_request_daily_limit' using errcode = '54000';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.limit_new_account_contact_requests() from public, anon, authenticated;
create trigger network_contact_requests_new_account_limit before insert on public.network_contact_requests
  for each row execute function public.limit_new_account_contact_requests();

-- ---------------------------------------------------------------------------
-- 5. Inhalt ausblenden (Stufe 2)
-- ---------------------------------------------------------------------------

create function public.is_content_hidden(p_kind text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.moderation_actions a
    where a.kind = 'hide' and a.status = 'active' and a.target_kind = p_kind and a.target_id = p_id
  );
$$;
revoke all on function public.is_content_hidden(text, uuid) from public, anon;
grant execute on function public.is_content_hidden(text, uuid) to authenticated;

-- Teamraum-Chat: Ausgeblendete Nachrichten sieht nur noch, wer sie geschrieben hat (zusaetzliche, einschraenkende Regel).
create policy advisor_org_chat_messages_not_hidden on public.advisor_org_chat_messages
  as restrictive for select to authenticated
  using (author_user_id = auth.uid() or not public.is_content_hidden('org_chat_message', id));

create or replace function public.search_org_chat_messages(p_org_id uuid, p_query text)
returns table (message_id uuid, chat_id uuid, author_user_id uuid, body text, created_at timestamptz, attachment_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.chat_id, m.author_user_id, left(m.body, 300), m.created_at, m.attachment_name
  from public.advisor_org_chat_messages m
  where m.org_id = p_org_id
    and m.retracted_at is null
    and (m.author_user_id = auth.uid() or not public.is_content_hidden('org_chat_message', m.id))
    and char_length(btrim(coalesce(p_query, ''))) >= 2
    and (
      m.body ilike '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or m.attachment_name ilike '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
    and public.can_read_org_chat(m.chat_id)
  order by m.created_at desc
  limit 50;
$$;

-- Postfach ja oder nein (Fassung 20261030120000, aus dem laufenden Stand per pg_get_functiondef uebernommen): dazu die
-- Kontosperre. Diese Pruefung bewacht Lesen, Schreiben und Gelesen-Markieren der Netzwerk-Nachrichten.
create or replace function public.can_use_network_messaging(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id is not null
    and not public.is_account_restricted(p_user_id)
    and (
      exists (select 1 from public.network_memberships where user_id = p_user_id and status in ('active', 'inactive'))
      or exists (select 1 from public.discovery_intro_requests where status = 'accepted' and p_user_id in (requester_user_id, recipient_user_id))
    );
$$;

-- Netzwerk-Nachrichten: dieselbe Liste wie in 20261030120000 (Waechter je Ursprung, aus dem laufenden Stand), dazu
-- "hidden". Fuer andere steht dann kein Text darin.
drop function public.list_network_messages(uuid);
create function public.list_network_messages(p_conversation_id uuid)
returns table (
  id uuid,
  conversation_id uuid,
  sender_user_id uuid,
  body text,
  created_at timestamptz,
  hidden boolean
)
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_user_id uuid := auth.uid();
begin
  -- Postfach ja oder nein. Welche Unterhaltung, entscheidet
  -- can_use_network_conversation je Ursprung.
  if not public.can_use_network_messaging(v_user_id) then
    raise exception 'network_membership_required' using errcode = '42501';
  end if;
  if not public.can_use_network_conversation(p_conversation_id, v_user_id) then
    raise exception 'network_conversation_access_denied' using errcode = '42501';
  end if;

  return query
  select message.id, message.conversation_id, message.sender_user_id,
    case when h.hidden and message.sender_user_id is distinct from v_user_id then ''::text else message.body end,
    message.created_at,
    h.hidden
  from public.network_messages message
  cross join lateral (select public.is_content_hidden('network_message', message.id) as hidden) h
  where message.conversation_id = p_conversation_id
  order by message.created_at asc;
end;
$$;
revoke all on function public.list_network_messages(uuid) from public, anon;
grant execute on function public.list_network_messages(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Melden
-- ---------------------------------------------------------------------------

-- Eine Meldung abgeben. Die Datenbank leitet die gemeldete Person aus dem Inhalt ab und prueft, dass die meldende Person
-- ihn sehen durfte. Auch gesperrte Konten duerfen melden. Hoechstens 20 Meldungen am Tag (gegen Missbrauch).
create function public.report_content(p_target_kind text, p_target_id uuid, p_category text, p_comment text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_reported uuid;
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_id uuid;
  v_chat uuid;
  v_conversation uuid;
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
$$;
revoke all on function public.report_content(text, uuid, text, text) from public, anon;
grant execute on function public.report_content(text, uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Die eigene Sicht
-- ---------------------------------------------------------------------------

-- Was die Moderation mir sagt: Massnahmen gegen mich (ohne internen Grund, ohne Meldung), offene Anhoerung, Einspruch.
-- Ausgeblendete Inhalte (Stufe 2) stehen mit drin, damit niemand raetselt, warum eine Nachricht weg ist.
create function public.get_my_moderation()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'restriction', (
      select jsonb_build_object('kind', r.kind, 'until', r.until, 'since', r.since, 'action_id', r.action_id)
      from public.account_restrictions r
      where r.user_id = auth.uid() and (r.until is null or r.until > pg_catalog.now())
    ),
    'actions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'level', a.level, 'kind', a.kind, 'status', a.status, 'message', a.message,
        'hearing_until', a.hearing_until, 'ends_at', a.ends_at, 'created_at', a.created_at, 'decided_at', a.decided_at,
        'lifted_at', a.lifted_at, 'target_kind', a.target_kind,
        'statement', (select s.statement from public.moderation_statements s where s.action_id = a.id),
        'appeal', (select jsonb_build_object('created_at', ap.created_at, 'outcome', ap.outcome, 'decision_message', ap.decision_message)
                   from public.moderation_appeals ap where ap.action_id = a.id),
        'can_state', a.status = 'proposed' and a.hearing_until is not null and a.hearing_until >= (pg_catalog.now() at time zone 'Europe/Berlin')::date
                     and not exists (select 1 from public.moderation_statements s where s.action_id = a.id),
        'can_appeal', a.status = 'active' and a.kind in ('suspension', 'exclusion')
                      and not exists (select 1 from public.moderation_appeals ap where ap.action_id = a.id)
      ) order by a.created_at desc)
      from public.moderation_actions a
      -- Ein Vorschlag ohne Anhoerung (akut, wartet nur auf die zweite Person) ist noch keine Nachricht an die Person.
      where a.user_id = auth.uid() and a.status <> 'rejected'
        and not (a.status = 'proposed' and a.hearing_until is null)
    ), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'status', r.status, 'created_at', r.created_at, 'closed_at', r.closed_at) order by r.created_at desc)
      from public.safety_reports r where r.reporter_user_id = auth.uid()
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.get_my_moderation() from public, anon;
grant execute on function public.get_my_moderation() to authenticated;

-- Der Seitenaufbau fragt einmal je Anfrage: gesperrt? Kodex in der geltenden Fassung bestaetigt?
create function public.get_my_access_gate()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'restricted', public.is_account_restricted(auth.uid()),
    'kodex_ok', exists (
      select 1 from public.consent_events ce
      where ce.user_id = auth.uid() and ce.kind = 'community_code' and ce.action = 'granted'
        and ce.text_version = public.current_community_code_version()
    )
  );
$$;
revoke all on function public.get_my_access_gate() from public, anon;
grant execute on function public.get_my_access_gate() to authenticated;

-- Anhoerung: einmal die eigene Sicht schildern, solange die Frist laeuft.
create function public.submit_moderation_statement(p_action uuid, p_statement text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action public.moderation_actions%rowtype;
begin
  select * into v_action from public.moderation_actions where id = p_action;
  if not found or v_action.user_id is distinct from auth.uid() then
    raise exception 'moderation_action_missing' using errcode = 'P0002';
  end if;
  if v_action.status <> 'proposed' or v_action.hearing_until is null
     or v_action.hearing_until < (pg_catalog.now() at time zone 'Europe/Berlin')::date then
    raise exception 'moderation_hearing_closed' using errcode = '55000';
  end if;
  insert into public.moderation_statements (action_id, user_id, statement)
  values (p_action, auth.uid(), btrim(p_statement));
exception when unique_violation then
  raise exception 'moderation_statement_exists' using errcode = '55000';
end;
$$;
revoke all on function public.submit_moderation_statement(uuid, text) from public, anon;
grant execute on function public.submit_moderation_statement(uuid, text) to authenticated;

-- Einspruch: einmal gegen eine wirksame Sperre oder einen Ausschluss.
create function public.submit_moderation_appeal(p_action uuid, p_appeal text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action public.moderation_actions%rowtype;
begin
  select * into v_action from public.moderation_actions where id = p_action;
  if not found or v_action.user_id is distinct from auth.uid() then
    raise exception 'moderation_action_missing' using errcode = 'P0002';
  end if;
  if v_action.status <> 'active' or v_action.kind not in ('suspension', 'exclusion') then
    raise exception 'moderation_appeal_not_possible' using errcode = '55000';
  end if;
  insert into public.moderation_appeals (action_id, user_id, appeal) values (p_action, auth.uid(), btrim(p_appeal));
exception when unique_violation then
  raise exception 'moderation_appeal_exists' using errcode = '55000';
end;
$$;
revoke all on function public.submit_moderation_appeal(uuid, text) from public, anon;
grant execute on function public.submit_moderation_appeal(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Moderation: lesen
-- ---------------------------------------------------------------------------

-- Kurzansicht einer Person fuer die Moderation: Name, Rolle, Stufe, seit wann dabei, fruehere Meldungen und Massnahmen.
-- Keine Inhalte aus Profil, Teams oder Align.
create function public.moderation_person_brief(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_user is null then null else jsonb_build_object(
    'user_id', p_user,
    'name', coalesce((select nullif(btrim(c.display_name), '') from public.person_core c where c.user_id = p_user),
                     (select nullif(btrim(p.display_name), '') from public.profiles p where p.user_id = p_user), ''),
    'roles', coalesce((select to_jsonb(p.roles) from public.profiles p where p.user_id = p_user), '[]'::jsonb),
    'tier', public.advisor_current_tier(p_user),
    'member_since', (select u.created_at from auth.users u where u.id = p_user),
    'reports_against', (select count(*) from public.safety_reports r where r.reported_user_id = p_user)
                       + (select count(*) from public.network_reports r where r.reported_user_id = p_user),
    'actions', (select count(*) from public.moderation_actions a where a.user_id = p_user and a.status in ('active', 'lifted')),
    'restricted', public.is_account_restricted(p_user)
  ) end;
$$;
revoke all on function public.moderation_person_brief(uuid) from public, anon, authenticated;

-- Die Meldeliste: neue und alte Meldungen zusammen. Akute zuerst, dann offene nach Alter, dann geschlossene.
create function public.moderation_reports(p_status text default 'open')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.moderation_reports(text) from public, anon;
grant execute on function public.moderation_reports(text) to authenticated;

-- Massnahmen, die auf etwas warten (Anhoerung, zweite Person) oder wirksam sind, und offene Einsprueche.
create function public.moderation_actions_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_moderate() then
    raise exception 'not_moderator' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'level', a.level, 'kind', a.kind, 'status', a.status, 'reason', a.reason, 'message', a.message,
      'acute', a.acute, 'hearing_until', a.hearing_until, 'ends_at', a.ends_at, 'demote_to', a.demote_to,
      'created_at', a.created_at, 'decided_at', a.decided_at,
      'created_by_me', a.created_by = auth.uid(),
      'created_by_name', coalesce((select nullif(btrim(c.display_name), '') from public.person_core c where c.user_id = a.created_by), ''),
      'confirmed_by_name', coalesce((select nullif(btrim(c.display_name), '') from public.person_core c where c.user_id = a.confirmed_by), ''),
      'statement', (select s.statement from public.moderation_statements s where s.action_id = a.id),
      'appeal', (select jsonb_build_object('appeal', ap.appeal, 'created_at', ap.created_at, 'outcome', ap.outcome,
                                           'decision_message', ap.decision_message)
                 from public.moderation_appeals ap where ap.action_id = a.id),
      'person', public.moderation_person_brief(a.user_id)
    ) order by a.created_at desc)
    from public.moderation_actions a
    where a.status in ('proposed', 'active')
       or exists (select 1 from public.moderation_appeals ap where ap.action_id = a.id and ap.outcome is null)
       or a.created_at > pg_catalog.now() - interval '90 days'
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.moderation_actions_overview() from public, anon;
grant execute on function public.moderation_actions_overview() to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Moderation: handeln
-- ---------------------------------------------------------------------------

-- Eine Meldung schliessen: ohne Massnahme oder weil gehandelt wurde. Die meldende Person bekommt einen Hinweis, ohne Details.
create function public.moderation_close_report(p_source text, p_report uuid, p_outcome text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reporter uuid;
begin
  if not public.can_moderate() then
    raise exception 'not_moderator' using errcode = '42501';
  end if;
  if p_outcome not in ('no_action', 'action') then
    raise exception 'moderation_outcome_invalid' using errcode = '22023';
  end if;
  if p_source = 'safety' then
    update public.safety_reports
    set status = 'closed', outcome = p_outcome, closed_at = pg_catalog.now(), closed_by = auth.uid()
    where id = p_report and status = 'open'
    returning reporter_user_id into v_reporter;
  elsif p_source = 'legacy' then
    update public.network_reports
    set status = 'closed', moderated_at = pg_catalog.now(), moderated_by = auth.uid()
    where id = p_report and status <> 'closed'
    returning reporter_user_id into v_reporter;
  else
    raise exception 'moderation_source_invalid' using errcode = '22023';
  end if;
  if v_reporter is not null then
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (v_reporter, null, 'report_handled', p_report, '/moderation')
    on conflict do nothing;
  end if;
end;
$$;
revoke all on function public.moderation_close_report(text, uuid, text) from public, anon;
grant execute on function public.moderation_close_report(text, uuid, text) to authenticated;

-- Eine Massnahme wirksam machen (intern; Pruefung der Rechte vorher).
create function public.moderation_apply_internal(p_action uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action public.moderation_actions%rowtype;
begin
  update public.moderation_actions set status = 'active', decided_at = pg_catalog.now()
  where id = p_action and status = 'proposed'
  returning * into v_action;
  if not found then
    raise exception 'moderation_action_not_open' using errcode = '55000';
  end if;
  if v_action.user_id is null then
    return;
  end if;
  if v_action.kind in ('suspension', 'exclusion') then
    insert into public.account_restrictions (user_id, kind, until, action_id, since)
    values (v_action.user_id, case v_action.kind when 'suspension' then 'suspended' else 'excluded' end,
            v_action.ends_at, v_action.id, pg_catalog.now())
    on conflict (user_id) do update set kind = excluded.kind, until = excluded.until, action_id = excluded.action_id, since = excluded.since;
  elsif v_action.kind = 'demotion' then
    if public.advisor_current_tier(v_action.user_id) > v_action.demote_to then
      perform public.advisor_set_tier_internal(v_action.user_id, v_action.demote_to, 'Moderation: Herabstufung', null, p_actor);
    end if;
  end if;
  -- Ausgeblendete Inhalte (Stufe 2) bekommen keinen eigenen Hinweis: Die Person sieht sie auf ihrer Moderationsseite.
  if v_action.kind <> 'hide' then
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (v_action.user_id, null, 'moderation_message', v_action.id, '/moderation')
    on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
  end if;
end;
$$;
revoke all on function public.moderation_apply_internal(uuid, uuid) from public, anon, authenticated;

-- Eine Massnahme anlegen. Stufe 1 und 2 wirken sofort. Stufe 3 bis 5 werden vorgeschlagen: mit Anhoerung (fuenf Werktage),
-- ausser akut. Sperre und Ausschluss brauchen danach eine zweite Person (moderation_confirm_action).
-- Gibt die Massnahme und die betroffene Person zurueck.
create function public.moderation_create_action(
  p_user uuid,
  p_level smallint,
  p_kind text,
  p_reason text,
  p_message text default null,
  p_report uuid default null,
  p_legacy_report uuid default null,
  p_target_kind text default null,
  p_target_id uuid default null,
  p_ends_at timestamptz default null,
  p_demote_to smallint default null,
  p_acute boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.moderation_create_action(uuid, smallint, text, text, text, uuid, uuid, text, uuid, timestamptz, smallint, boolean)
  from public, anon;
grant execute on function public.moderation_create_action(uuid, smallint, text, text, text, uuid, uuid, text, uuid, timestamptz, smallint, boolean)
  to authenticated;

-- Einen Vorschlag wirksam machen. Erst nach der Anhoerung (Frist vorbei oder die Person hat geantwortet), ausser akut.
-- Verwarnung und Herabstufung: ein Admin. Sperre und Ausschluss: eine ZWEITE Person (Admin oder Moderation), nicht wer
-- vorgeschlagen hat.
create function public.moderation_confirm_action(p_action uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action public.moderation_actions%rowtype;
  v_actor uuid := auth.uid();
begin
  if not public.can_moderate() then
    raise exception 'not_moderator' using errcode = '42501';
  end if;
  select * into v_action from public.moderation_actions where id = p_action for update;
  if not found or v_action.status <> 'proposed' then
    raise exception 'moderation_action_not_open' using errcode = '55000';
  end if;
  if v_action.kind in ('suspension', 'exclusion') then
    if v_action.created_by = v_actor then
      raise exception 'moderation_second_person_required' using errcode = '42501';
    end if;
  elsif not public.is_platform_admin() then
    raise exception 'moderation_level_admin_only' using errcode = '42501';
  end if;
  if not v_action.acute and v_action.hearing_until is not null
     and v_action.hearing_until >= (pg_catalog.now() at time zone 'Europe/Berlin')::date
     and not exists (select 1 from public.moderation_statements s where s.action_id = p_action) then
    raise exception 'moderation_hearing_running' using errcode = '55000';
  end if;
  if v_action.user_id = v_actor then
    raise exception 'moderation_user_invalid' using errcode = '22023';
  end if;
  update public.moderation_actions set confirmed_by = v_actor, confirmed_at = pg_catalog.now() where id = p_action;
  perform public.moderation_apply_internal(p_action, v_actor);
  return jsonb_build_object('id', p_action, 'user_id', v_action.user_id, 'kind', v_action.kind);
end;
$$;
revoke all on function public.moderation_confirm_action(uuid) from public, anon;
grant execute on function public.moderation_confirm_action(uuid) to authenticated;

-- Einen Vorschlag verwerfen (nach der Anhoerung zum Beispiel). Admins; bei Sperre/Ausschluss auch die zweite Person.
create function public.moderation_reject_action(p_action uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action public.moderation_actions%rowtype;
begin
  if not public.can_moderate() then
    raise exception 'not_moderator' using errcode = '42501';
  end if;
  select * into v_action from public.moderation_actions where id = p_action for update;
  if not found or v_action.status <> 'proposed' then
    raise exception 'moderation_action_not_open' using errcode = '55000';
  end if;
  if not public.is_platform_admin() and v_action.kind not in ('suspension', 'exclusion') then
    raise exception 'moderation_level_admin_only' using errcode = '42501';
  end if;
  update public.moderation_actions set status = 'rejected', decided_at = pg_catalog.now() where id = p_action;
end;
$$;
revoke all on function public.moderation_reject_action(uuid) from public, anon;
grant execute on function public.moderation_reject_action(uuid) to authenticated;

-- Eine wirksame Massnahme aufheben (frueher entsperren, Inhalt wieder zeigen). Stufe 1/2 auch die Moderation, sonst Admin.
create function public.moderation_lift_action(p_action uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action public.moderation_actions%rowtype;
begin
  if not public.can_moderate() then
    raise exception 'not_moderator' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then
    raise exception 'moderation_reason_required' using errcode = '22023';
  end if;
  select * into v_action from public.moderation_actions where id = p_action for update;
  if not found or v_action.status <> 'active' then
    raise exception 'moderation_action_not_active' using errcode = '55000';
  end if;
  if v_action.level >= 3 and not public.is_platform_admin() then
    raise exception 'moderation_level_admin_only' using errcode = '42501';
  end if;
  update public.moderation_actions
  set status = 'lifted', lifted_at = pg_catalog.now(), lifted_by = auth.uid(), lift_reason = btrim(p_reason)
  where id = p_action;
  delete from public.account_restrictions where action_id = p_action;
end;
$$;
revoke all on function public.moderation_lift_action(uuid, text) from public, anon;
grant execute on function public.moderation_lift_action(uuid, text) to authenticated;

-- Ueber einen Einspruch entscheiden. Nur wer an der Massnahme nicht beteiligt war (weder vorgeschlagen noch bestaetigt).
create function public.moderation_decide_appeal(p_action uuid, p_outcome text, p_message text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action public.moderation_actions%rowtype;
  v_actor uuid := auth.uid();
begin
  if not public.can_moderate() then
    raise exception 'not_moderator' using errcode = '42501';
  end if;
  if p_outcome not in ('upheld', 'lifted') then
    raise exception 'moderation_outcome_invalid' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_message, ''))) < 20 then
    raise exception 'moderation_message_required' using errcode = '22023';
  end if;
  select * into v_action from public.moderation_actions where id = p_action for update;
  if not found or not exists (select 1 from public.moderation_appeals ap where ap.action_id = p_action and ap.outcome is null) then
    raise exception 'moderation_appeal_missing' using errcode = 'P0002';
  end if;
  if v_actor in (v_action.created_by, v_action.confirmed_by) or v_actor = v_action.user_id then
    raise exception 'moderation_appeal_involved' using errcode = '42501';
  end if;
  update public.moderation_appeals
  set outcome = p_outcome, decision_message = btrim(p_message), decided_at = pg_catalog.now(), decided_by = v_actor
  where action_id = p_action;
  if p_outcome = 'lifted' and v_action.status = 'active' then
    update public.moderation_actions
    set status = 'lifted', lifted_at = pg_catalog.now(), lifted_by = v_actor, lift_reason = 'Einspruch'
    where id = p_action;
    delete from public.account_restrictions where action_id = p_action;
  end if;
  if v_action.user_id is not null then
    insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
    values (v_action.user_id, null, 'moderation_message', p_action, '/moderation')
    on conflict (recipient_user_id, kind, subject_id) do update set read_at = null, created_at = pg_catalog.now();
  end if;
  return jsonb_build_object('user_id', v_action.user_id, 'outcome', p_outcome);
end;
$$;
revoke all on function public.moderation_decide_appeal(uuid, text, text) from public, anon;
grant execute on function public.moderation_decide_appeal(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 10. Admin: Moderator:innen benennen und entziehen
-- ---------------------------------------------------------------------------

create function public.admin_set_moderator(p_user uuid, p_on boolean, p_confidentiality_confirmed boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  if p_on then
    if not coalesce(p_confidentiality_confirmed, false) then
      raise exception 'moderator_confidentiality_required' using errcode = '22023';
    end if;
    insert into public.platform_moderators (user_id, confidentiality_confirmed_at, created_by)
    values (p_user, pg_catalog.now(), auth.uid())
    on conflict (user_id) do nothing;
  else
    delete from public.platform_moderators where user_id = p_user;
  end if;
end;
$$;
revoke all on function public.admin_set_moderator(uuid, boolean, boolean) from public, anon;
grant execute on function public.admin_set_moderator(uuid, boolean, boolean) to authenticated;

create function public.admin_moderators()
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
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', m.user_id, 'since', m.created_at,
      'name', coalesce((select nullif(btrim(c.display_name), '') from public.person_core c where c.user_id = m.user_id), ''),
      'email', (select u.email::text from auth.users u where u.id = m.user_id)
    ) order by lower(coalesce((select c.display_name from public.person_core c where c.user_id = m.user_id), '')))
    from public.platform_moderators m
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_moderators() from public, anon;
grant execute on function public.admin_moderators() to authenticated;

-- Moderator:in per E-Mail finden (nur Admins; genau ein Treffer oder keiner, keine Suche nach Teilstuecken).
create function public.admin_find_user_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_platform_admin() then (
    select u.id from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1
  ) end;
$$;
revoke all on function public.admin_find_user_by_email(text) from public, anon;
grant execute on function public.admin_find_user_by_email(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 11. Benachrichtigungsarten, Aufbewahrung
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
  'program_note_shared', 'expert_admission_decided', 'moderation_message', 'report_handled'
]::text[]));

-- Drei Jahre nach Abschluss ist das Protokoll weg: geschlossene Meldungen, aufgehobene/verworfene Massnahmen (mit
-- Anhoerung und Einspruch), abgelaufene zeitweise Sperren drei Jahre nach ihrem Ende. Wirksame Ausschluesse bleiben.
create function public.purge_closed_moderation_records()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reports integer;
  v_actions integer;
begin
  delete from public.moderation_actions a
  where (a.status in ('lifted', 'rejected') and coalesce(a.lifted_at, a.decided_at, a.created_at) < pg_catalog.now() - interval '3 years')
     or (a.status = 'active' and a.kind in ('notice', 'hide', 'warning', 'demotion')
         and coalesce(a.decided_at, a.created_at) < pg_catalog.now() - interval '3 years')
     or (a.status = 'active' and a.kind = 'suspension' and a.ends_at < pg_catalog.now() - interval '3 years');
  get diagnostics v_actions = row_count;
  delete from public.safety_reports r
  where r.status = 'closed' and r.closed_at < pg_catalog.now() - interval '3 years';
  get diagnostics v_reports = row_count;
  -- Abgelaufene Sperren raeumen (sie gelten ohnehin nicht mehr).
  delete from public.account_restrictions where until is not null and until < pg_catalog.now();
  return jsonb_build_object('deletedModerationActions', v_actions, 'deletedSafetyReports', v_reports);
end;
$$;
revoke all on function public.purge_closed_moderation_records() from public, anon, authenticated;
grant execute on function public.purge_closed_moderation_records() to service_role;

commit;
