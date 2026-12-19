-- Einladen und Herkunft (Etappe 1, Bauplan vom 18.12.2026, mit Maria abgestimmt).
--
-- WAS ES GIBT
--   * Jede Person bekommt einen persoenlichen Einladungslink (made2found.de/e/<CODE>). Wer darueber kommt, braucht bei der
--     Anmeldung keinen Beta-Code (das prueft die App auf /start), und die Herkunft wird beim Anmelden festgehalten.
--   * Wer ohne Link kommt, beantwortet im Einstieg freiwillig "Wie bist du zu Made2Found gekommen?".
--   * Der Kodex wird beim Eintritt bestaetigt und im Zustimmungsprotokoll festgehalten (Art community_code).
--
-- DATENSCHUTZ (Datenschutzpruefung vom 18.12.2026, alle Punkte mit Maria entschieden)
--   * Niemand liest die Tabellen direkt ausser der eigenen Zeile (fuer den Kontoexport). Alles andere laeuft ueber die
--     Funktionen unten, die genau festlegen, wer welche Zahl sieht.
--   * Einladende sehen NUR Klicks und Anmeldungen, Anmeldungen erst ab drei. Nie Namen, nie ob Eingeladene aktiv wurden.
--   * Die Einladungsseite zeigt den ersten Teil des Anzeigenamens - nur, wenn die Person die Namensanzeige nicht abgeschaltet
--     hat (Standard an). Sonst "eine Person aus dem Netzwerk".
--   * Es gibt keine Liste von Mitgliedern oder Advisors: Das Tool zeigt neuen Menschen nie, wer schon dabei ist.
--   * Ungueltige, gesperrte und ruhende Codes antworten gleich ("unavailable"), damit sich nichts daraus ablesen laesst.
--   * Codes haben 8 Zeichen aus 31 (ohne 0/O, 1/I/L): rund 850 Milliarden Moeglichkeiten. Durchprobieren lohnt nicht.
--     (Bauplan sagte 6 Zeichen plus Drosselung. Eine Drosselung nach Absender geht in der Datenbank nicht sauber; die
--     laengeren Codes ersetzen sie.)
--   * Klicks werden je Link und Tag als reine Zahl gezaehlt, ohne Adresse, Geraet oder Zeitpunkt.
--
-- PROGRAMME: Solange jemand in einem laufenden Programm ist (Programm aktiv, Zugang nicht abgelaufen, Team nicht archiviert),
-- gibt es keinen Link; ein aelterer Link ruht und gilt als ungueltig. Nach dem Programmende geht er von selbst wieder.
-- Der Link fuer Mitgruender:innen (founder_team_invite_links) ist davon nicht beruehrt.

begin;

-- ---------------------------------------------------------------------------
-- 1. Tabellen
-- ---------------------------------------------------------------------------

create table public.invite_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  code text not null unique,
  -- Namensanzeige auf der Einladungsseite (Datenschutzpruefung Punkt 2): Standard an, die Person kann sie abschalten.
  show_name boolean not null default true,
  -- Von einem Plattform-Admin gesperrt (etwa bei Missbrauch).
  disabled_at timestamptz,
  disabled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint invite_links_code check (code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  -- Wer gesperrt hat, steht nur bei gesperrten Links; die Person darf spaeter ihr Konto loeschen (dann bleibt nur das Datum).
  constraint invite_links_disabled check (disabled_by is null or disabled_at is not null)
);

create table public.invite_link_clicks (
  link_id uuid not null references public.invite_links (id) on delete cascade,
  day date not null,
  clicks integer not null default 0 check (clicks >= 0),
  primary key (link_id, day)
);

create table public.signup_sources (
  user_id uuid primary key references auth.users (id) on delete cascade,
  source text not null,
  -- Nur bei source = 'invite' und nur, wenn ein gueltiger Code dazu gehoerte. Loescht die einladende Person ihr Konto,
  -- bleibt "invite" ohne Bezug zu ihr.
  invite_link_id uuid references public.invite_links (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint signup_sources_source check (source in (
    'invite', 'program', 'podcast', 'newsletter_blog', 'event', 'search', 'social', 'other', 'skipped'
  )),
  constraint signup_sources_link check (invite_link_id is null or source = 'invite')
);
create index signup_sources_link_idx on public.signup_sources (invite_link_id, created_at) where invite_link_id is not null;
create index signup_sources_created_idx on public.signup_sources (created_at);

alter table public.invite_links enable row level security;
alter table public.invite_link_clicks enable row level security;
alter table public.signup_sources enable row level security;
revoke all on public.invite_links from public, anon, authenticated;
revoke all on public.invite_link_clicks from public, anon, authenticated;
revoke all on public.signup_sources from public, anon, authenticated;

-- Nur die eigene Zeile, damit der Kontoexport (select *) mit dem normalen Client funktioniert. Fremde Zeilen sieht niemand.
grant select on public.invite_links to authenticated;
create policy invite_links_own_read on public.invite_links
  for select to authenticated using (user_id = auth.uid());
grant select on public.signup_sources to authenticated;
create policy signup_sources_own_read on public.signup_sources
  for select to authenticated using (user_id = auth.uid());

comment on table public.invite_links is
  'Persoenlicher Einladungslink je Person (Etappe 1). Lesen nur die eigene Zeile; alles andere ueber Funktionen.';
comment on table public.invite_link_clicks is
  'Klicks je Einladungslink und Tag (Berliner Datum), reine Zahl ohne Personenbezug.';
comment on table public.signup_sources is
  'Herkunft je Konto: ueber einen Einladungslink oder die freiwillige Frage im Einstieg. Einladende sehen nie Zeilen.';

-- ---------------------------------------------------------------------------
-- 2. Interne Helfer (fuer niemanden aufrufbar)
-- ---------------------------------------------------------------------------

-- Was Menschen tippen: Leerzeichen, Bindestriche, Kleinbuchstaben.
create function public.invite_link_normalize_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

create function public.invite_link_new_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(8);
  v_code text := '';
  i integer;
begin
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 31) + 1, 1);
  end loop;
  return v_code;
end;
$$;

-- Laufendes Programm: aktiv, Zugang nicht abgelaufen, Team nicht archiviert, Person ist Mitglied.
create function public.invite_link_owner_in_running_program(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_programs program
    join public.founder_teams team on team.id = program.team_id and team.archived_at is null
    join public.founder_team_members member on member.team_id = program.team_id and member.user_id = p_user_id
    where program.status = 'active'
      and program.access_ends_at > pg_catalog.now()
  );
$$;

-- Ein Link gilt, wenn er nicht gesperrt ist und die Person nicht in einem laufenden Programm.
create function public.invite_link_usable(p_link_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.invite_links link
    where link.id = p_link_id
      and link.disabled_at is null
      and not public.invite_link_owner_in_running_program(link.user_id)
  );
$$;

-- Der erste Teil des Anzeigenamens, hoechstens 40 Zeichen. Leer = kein Name.
create function public.invite_link_public_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(left(split_part(btrim(regexp_replace(coalesce(
    (select core.display_name from public.person_core core where core.user_id = p_user_id),
    (select profile.display_name from public.profiles profile where profile.user_id = p_user_id),
    ''
  ), '\s+', ' ', 'g')), ' ', 1), 40), '');
$$;

-- Anmeldungen ueber einen Link in den letzten 30 Tagen: hoechstens 20 (Missbrauchsgrenze, Bauplan Frage 1).
create function public.invite_link_recent_signups(p_link_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.signup_sources source
  where source.invite_link_id = p_link_id and source.created_at > pg_catalog.now() - interval '30 days';
$$;

-- Aktiv geworden: aktuelle Arbeitsweise abgeschlossen oder Mitglied eines Teams. Nur fuer Admins.
create function public.invite_link_person_active(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.workstyle_current_core_assessment(p_user_id) is not null
      or exists (select 1 from public.founder_team_members member where member.user_id = p_user_id);
$$;

-- Gemeinsame Einloese-Regel fuer Link und Frage. Gibt true, wenn die Herkunft "invite" mit diesem Link gespeichert wurde.
create function public.invite_link_try_claim(p_user_id uuid, p_code text, p_max_account_age interval)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := public.invite_link_normalize_code(p_code);
  v_link public.invite_links;
  v_created timestamptz;
begin
  if p_user_id is null or v_code !~ '^[A-HJKMNP-Z2-9]{8}$' then
    return false;
  end if;
  select created_at into v_created from auth.users where id = p_user_id;
  if v_created is null or v_created < pg_catalog.now() - p_max_account_age then
    return false;
  end if;
  if exists (select 1 from public.signup_sources where user_id = p_user_id) then
    return false;
  end if;
  select * into v_link from public.invite_links where code = v_code;
  if v_link.id is null
     or v_link.user_id = p_user_id
     or not public.invite_link_usable(v_link.id)
     or public.invite_link_recent_signups(v_link.id) >= 20 then
    return false;
  end if;
  insert into public.signup_sources (user_id, source, invite_link_id)
  values (p_user_id, 'invite', v_link.id)
  on conflict (user_id) do nothing;
  return found;
end;
$$;

revoke all on function public.invite_link_normalize_code(text) from public, anon, authenticated;
revoke all on function public.invite_link_new_code() from public, anon, authenticated;
revoke all on function public.invite_link_owner_in_running_program(uuid) from public, anon, authenticated;
revoke all on function public.invite_link_usable(uuid) from public, anon, authenticated;
revoke all on function public.invite_link_public_name(uuid) from public, anon, authenticated;
revoke all on function public.invite_link_recent_signups(uuid) from public, anon, authenticated;
revoke all on function public.invite_link_person_active(uuid) from public, anon, authenticated;
revoke all on function public.invite_link_try_claim(uuid, text, interval) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Ohne Konto: Einladungsseite und Pruefung auf /start
-- ---------------------------------------------------------------------------

-- Einladungsseite /e/<code>: Zustand und (falls erlaubt) Vorname. Zaehlt einen Klick, ausser auf den eigenen Link und
-- ausser mit p_count_click = false (die Startseite zeigt den Namen noch einmal, ohne erneut zu zaehlen).
-- Antworten: open (mit name oder ohne), unavailable (unbekannt, gesperrt oder ruhend - nicht unterscheidbar).
-- Name mit "open_" statt "get_": Die App speichert Funktionen mit Lesenamen waehrend eines Seitenaufbaus zwischen
-- (requestMemoFetch); diese hier schreibt einen Klick und darf nie zwischengespeichert werden.
create function public.open_invite_landing(p_code text, p_count_click boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := public.invite_link_normalize_code(p_code);
  v_link public.invite_links;
begin
  if v_code !~ '^[A-HJKMNP-Z2-9]{8}$' then
    return jsonb_build_object('state', 'unavailable');
  end if;
  select * into v_link from public.invite_links where code = v_code;
  if v_link.id is null or not public.invite_link_usable(v_link.id) then
    return jsonb_build_object('state', 'unavailable');
  end if;
  if coalesce(p_count_click, true) and auth.uid() is distinct from v_link.user_id then
    insert into public.invite_link_clicks (link_id, day, clicks)
    values (v_link.id, (pg_catalog.now() at time zone 'Europe/Berlin')::date, 1)
    on conflict (link_id, day) do update set clicks = public.invite_link_clicks.clicks + 1;
  end if;
  return jsonb_build_object(
    'state', 'open',
    'name', case when v_link.show_name then public.invite_link_public_name(v_link.user_id) end,
    'own', auth.uid() is not distinct from v_link.user_id
  );
end;
$$;

-- /start: Darf mit diesem Code ohne Beta-Code angemeldet werden? Zaehlt keinen Klick, nennt keinen Namen.
-- Antworten: ok, full (20 Anmeldungen in 30 Tagen erreicht), unavailable.
create function public.check_invite_code_for_signup(p_code text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_code text := public.invite_link_normalize_code(p_code);
  v_link_id uuid;
begin
  if v_code !~ '^[A-HJKMNP-Z2-9]{8}$' then
    return 'unavailable';
  end if;
  select id into v_link_id from public.invite_links where code = v_code;
  if v_link_id is null or not public.invite_link_usable(v_link_id) then
    return 'unavailable';
  end if;
  if public.invite_link_recent_signups(v_link_id) >= 20 then
    return 'full';
  end if;
  return 'ok';
end;
$$;

revoke all on function public.open_invite_landing(text, boolean) from public;
grant execute on function public.open_invite_landing(text, boolean) to anon, authenticated;
revoke all on function public.check_invite_code_for_signup(text) from public;
grant execute on function public.check_invite_code_for_signup(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Angemeldet: eigener Link, Herkunft, eigene Zahlen
-- ---------------------------------------------------------------------------

-- Eigener Link. Legt ihn beim ersten Aufruf an. Antworten: ok (code, show_name), paused (laufendes Programm, kein Code),
-- disabled (von Admins gesperrt, kein Code).
create function public.ensure_my_invite_link()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_link public.invite_links;
  v_try integer := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if public.invite_link_owner_in_running_program(v_uid) then
    return jsonb_build_object('state', 'paused');
  end if;
  select * into v_link from public.invite_links where user_id = v_uid;
  while v_link.id is null loop
    v_try := v_try + 1;
    if v_try > 5 then
      raise exception 'invite_link_code_exhausted' using errcode = '55000';
    end if;
    begin
      insert into public.invite_links (user_id, code) values (v_uid, public.invite_link_new_code())
      returning * into v_link;
    exception when unique_violation then
      -- Gleichzeitig angelegt oder (sehr selten) Code doppelt: nachsehen, sonst neu wuerfeln.
      select * into v_link from public.invite_links where user_id = v_uid;
    end;
  end loop;
  if v_link.disabled_at is not null then
    return jsonb_build_object('state', 'disabled');
  end if;
  return jsonb_build_object('state', 'ok', 'code', v_link.code, 'show_name', v_link.show_name);
end;
$$;

create function public.set_my_invite_name_visibility(p_show boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  update public.invite_links set show_name = coalesce(p_show, true) where user_id = auth.uid();
  if not found then
    raise exception 'invite_link_missing' using errcode = 'P0002';
  end if;
end;
$$;

-- Nach der Anmeldung ueber einen Link (Callback und Zahlencode). Nur neue Konten (24 Stunden), nur einmal,
-- nie der eigene Link, nie ein gesperrter oder ruhender, hoechstens 20 Anmeldungen je Link in 30 Tagen.
create function public.claim_signup_invite(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  return public.invite_link_try_claim(auth.uid(), p_code, interval '24 hours');
end;
$$;

-- Antwort auf die Frage im Einstieg (nur, wenn noch keine Herkunft da ist; vorhandene wird nie ueberschrieben).
-- Bei 'invite' darf ein Code dabei sein (freiwillig, Notnagel): er wird mit denselben Regeln eingeloest, aber fuer Konten
-- bis 30 Tage, weil der Einstieg spaeter abgeschlossen werden kann. Ungueltiger Code: Herkunft 'invite' ohne Bezug.
-- Gibt die gespeicherte Herkunft zurueck.
create function public.set_my_signup_source(p_source text, p_code text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_existing text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select source into v_existing from public.signup_sources where user_id = v_uid;
  if v_existing is not null then
    return v_existing;
  end if;
  if p_source is null or p_source not in (
    'invite', 'program', 'podcast', 'newsletter_blog', 'event', 'search', 'social', 'other', 'skipped'
  ) then
    raise exception 'invalid_signup_source' using errcode = '22023';
  end if;
  if p_source = 'invite' and public.invite_link_normalize_code(p_code) <> ''
     and public.invite_link_try_claim(v_uid, p_code, interval '30 days') then
    return 'invite';
  end if;
  insert into public.signup_sources (user_id, source) values (v_uid, p_source)
  on conflict (user_id) do nothing;
  return coalesce((select source from public.signup_sources where user_id = v_uid), p_source);
end;
$$;

-- Eigene Zahlen fuer die Karte "Dein Einladungslink": Klicks immer, Anmeldungen erst ab drei (sonst null).
-- Nie Namen, nie ob Eingeladene aktiv wurden.
create function public.get_my_invite_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_link_id uuid;
  v_clicks integer;
  v_signups integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select id into v_link_id from public.invite_links where user_id = v_uid;
  if v_link_id is null then
    return jsonb_build_object('clicks', 0, 'signups', null);
  end if;
  select coalesce(sum(clicks), 0)::integer into v_clicks from public.invite_link_clicks where link_id = v_link_id;
  select count(*)::integer into v_signups from public.signup_sources where invite_link_id = v_link_id;
  return jsonb_build_object('clicks', v_clicks, 'signups', case when v_signups >= 3 then v_signups end);
end;
$$;

-- Eigene Herkunft fuer das Konto ("Eingeladen von ..."): Name nur, wenn die einladende Person ihn zeigen laesst.
create function public.get_my_signup_source()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when source.user_id is null then jsonb_build_object('source', null)
  else jsonb_build_object(
    'source', source.source,
    'inviter_name', case when link.show_name then public.invite_link_public_name(link.user_id) end
  ) end
  from (select auth.uid() as uid) me
  left join public.signup_sources source on source.user_id = me.uid
  left join public.invite_links link on link.id = source.invite_link_id;
$$;

revoke all on function public.ensure_my_invite_link() from public, anon;
grant execute on function public.ensure_my_invite_link() to authenticated;
revoke all on function public.set_my_invite_name_visibility(boolean) from public, anon;
grant execute on function public.set_my_invite_name_visibility(boolean) to authenticated;
revoke all on function public.claim_signup_invite(text) from public, anon;
grant execute on function public.claim_signup_invite(text) to authenticated;
revoke all on function public.set_my_signup_source(text, text) from public, anon;
grant execute on function public.set_my_signup_source(text, text) to authenticated;
revoke all on function public.get_my_invite_stats() from public, anon;
grant execute on function public.get_my_invite_stats() to authenticated;
revoke all on function public.get_my_signup_source() from public, anon;
grant execute on function public.get_my_signup_source() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Admin: Herkunft und Wachstum
-- ---------------------------------------------------------------------------

-- Anmeldungen je Quelle und je einladender Person (mit Namen, sortiert nach Namen - keine Rangliste).
-- Zeitraum nach Anmeldedatum bzw. Klicktag. Keine Liste der eingeladenen Personen.
create function public.admin_signup_sources(p_from timestamptz default null, p_to timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from timestamptz := coalesce(p_from, '-infinity'::timestamptz);
  v_to timestamptz := coalesce(p_to, 'infinity'::timestamptz);
  v_by_source jsonb;
  v_by_inviter jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.source), '[]'::jsonb) into v_by_source
  from (
    select source.source,
           count(*)::integer as signups,
           count(*) filter (where public.invite_link_person_active(source.user_id))::integer as active
    from public.signup_sources source
    where source.created_at >= v_from and source.created_at < v_to
    group by source.source
  ) t;

  select coalesce(jsonb_agg(to_jsonb(t) order by lower(t.name), t.link_id), '[]'::jsonb) into v_by_inviter
  from (
    select link.id as link_id,
           coalesce(nullif(btrim(core.display_name), ''), nullif(btrim(profile.display_name), ''), '') as name,
           (select coalesce(sum(click.clicks), 0)::integer from public.invite_link_clicks click
             where click.link_id = link.id
               and click.day >= (v_from at time zone 'Europe/Berlin')::date
               and click.day <= (v_to at time zone 'Europe/Berlin')::date) as clicks,
           (select count(*)::integer from public.signup_sources source
             where source.invite_link_id = link.id and source.created_at >= v_from and source.created_at < v_to) as signups,
           (select count(*)::integer from public.signup_sources source
             where source.invite_link_id = link.id and source.created_at >= v_from and source.created_at < v_to
               and public.invite_link_person_active(source.user_id)) as active,
           link.disabled_at is not null as disabled
    from public.invite_links link
    left join public.person_core core on core.user_id = link.user_id
    left join public.profiles profile on profile.user_id = link.user_id
  ) t
  where t.clicks > 0 or t.signups > 0 or t.disabled;

  return jsonb_build_object('by_source', v_by_source, 'by_inviter', v_by_inviter);
end;
$$;

create function public.admin_set_invite_link_disabled(p_link_id uuid, p_disabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_platform_admin' using errcode = '42501';
  end if;
  update public.invite_links
  set disabled_at = case when p_disabled then coalesce(disabled_at, pg_catalog.now()) end,
      disabled_by = case when p_disabled then coalesce(disabled_by, auth.uid()) end
  where id = p_link_id;
  if not found then
    raise exception 'invite_link_missing' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_signup_sources(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_signup_sources(timestamptz, timestamptz) to authenticated;
revoke all on function public.admin_set_invite_link_disabled(uuid, boolean) from public, anon;
grant execute on function public.admin_set_invite_link_disabled(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Kodex beim Eintritt
-- ---------------------------------------------------------------------------

-- Die bisherige Liste vollstaendig uebernehmen und community_code ergaenzen.
alter table public.consent_events drop constraint consent_events_kind;
alter table public.consent_events add constraint consent_events_kind check (kind in (
  'advisor_person', 'advisor_team_review', 'advisor_setup', 'team_invite', 'team_share', 'program_code', 'values_share',
  'ec_strain', 'community_code'
));

-- Bestaetigung der angezeigten Fassung (etwa 'kodex-2026-12-18'). Mehrfaches Bestaetigen derselben Fassung legt nichts an.
create function public.accept_community_code(p_text_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if coalesce(p_text_version, '') !~ '^kodex-[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'invalid_text_version' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.consent_events
    where user_id = v_uid and kind = 'community_code' and action = 'granted' and text_version = p_text_version
  ) then
    return;
  end if;
  insert into public.consent_events (user_id, kind, action, actor_user_id, text_version)
  values (v_uid, 'community_code', 'granted', v_uid, p_text_version);
end;
$$;

create function public.has_accepted_community_code(p_text_version text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.consent_events
    where user_id = auth.uid() and kind = 'community_code' and action = 'granted' and text_version = p_text_version
  );
$$;

revoke all on function public.accept_community_code(text) from public, anon;
grant execute on function public.accept_community_code(text) to authenticated;
revoke all on function public.has_accepted_community_code(text) from public, anon;
grant execute on function public.has_accepted_community_code(text) to authenticated;

commit;
