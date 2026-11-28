-- Freigaben, Schritt 1 (Entwurf 11/2026): Zustimmungsprotokoll und befristete Advisor-Freigaben.
--
-- WAS DAS TUT
--   1. `consent_events`: ein angehaengtes Protokoll, wer wann was freigegeben, geaendert oder widerrufen hat, mit dem
--      Wortlaut-Stand des Dialogs. Es ist ein Beleg, keine Berechtigung: Sichtbarkeit kommt weiter allein aus den
--      bestehenden Freigabe-Tabellen und ihren Funktionen.
--   2. Ein Trigger auf `advisor_person_grants` schreibt dieses Protokoll fuer JEDEN Weg (Zustimmen, Widerruf, Ablehnen,
--      Fristaenderung), ohne dass die bestehenden, sicherheitsrelevanten Funktionen kopiert oder veraendert werden.
--   3. `approve_advisor_person_access`: Zustimmen mit Frist in einem Schritt (zum Beispiel 30 Tage).
--   4. `set_advisor_person_access_period`: die Person verlaengert oder verkuerzt die Frist einer aktiven Freigabe.
--
-- WAS BEWUSST UNVERAENDERT BLEIBT
--   - `has_advisor_person_access` beachtet `expires_at` schon; eine abgelaufene Freigabe zeigt dort nichts mehr.
--   - `decide_advisor_person_access` bleibt wie in 20261121120000 (null-sicherer Widerruf, Org-Zugaenge).
--   - Eine Anfrage ist keine Zustimmung und wird nicht protokolliert; erst "aktiv" ist eine Einwilligung.
--   - Teamfreigabe, Werte, Teamreviews, Setup-Zugaenge: spaetere Schritte mit eigener Migration.

begin;

create table public.consent_events (
  id uuid primary key default gen_random_uuid(),
  -- Wessen Einwilligung es ist. Mit dem Konto verschwindet auch das Protokoll.
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Welche Art Freigabe. Die Liste nennt auch spaetere Schritte, damit die Tabelle nicht je Schritt umgebaut wird.
  kind text not null,
  -- Die Zeile der Freigabe selbst (zum Beispiel advisor_person_grants.id).
  ref_id uuid,
  action text not null,
  -- Umfang, Halter, Frist: was zum Zeitpunkt galt.
  detail jsonb not null default '{}'::jsonb,
  -- Wer es ausgeloest hat (die Person, der Advisor beim Widerruf, die Organisation).
  actor_user_id uuid references auth.users (id) on delete set null,
  -- Welche Fassung des Dialogtexts die Person gesehen hat.
  text_version text,
  created_at timestamptz not null default pg_catalog.now(),
  constraint consent_events_kind check (kind in (
    'advisor_person', 'advisor_team_review', 'advisor_setup', 'team_invite', 'team_share', 'program_code', 'values_share'
  )),
  constraint consent_events_action check (action in ('granted', 'revoked', 'declined', 'period_changed')),
  constraint consent_events_text_version check (text_version is null or char_length(text_version) <= 80)
);

create index consent_events_user_idx on public.consent_events (user_id, created_at desc);
create index consent_events_ref_idx on public.consent_events (ref_id) where ref_id is not null;
create index consent_events_actor_idx on public.consent_events (actor_user_id) where actor_user_id is not null;

comment on table public.consent_events is
  'Freigaben 11/2026: angehaengtes Protokoll von Zustimmung, Widerruf und Fristaenderung. Beleg, keine Berechtigung. Schreiben nur ueber Trigger/Funktionen, lesen nur die eigenen Zeilen.';

alter table public.consent_events enable row level security;
revoke all on public.consent_events from public, anon, authenticated;
grant select on public.consent_events to authenticated;
create policy consent_events_select_own on public.consent_events
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Protokoll fuer Personen-Freigaben an Advisor
-- ---------------------------------------------------------------------------
create or replace function public.log_advisor_person_grant_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action text;
begin
  if tg_op = 'INSERT' then
    -- Eine Anfrage ist keine Zustimmung. Nur eine Zeile, die gleich aktiv entsteht, ist eine.
    if new.status <> 'active' then
      return new;
    end if;
    v_action := 'granted';
  elsif new.status is distinct from old.status then
    v_action := case new.status
      when 'active' then 'granted'
      when 'revoked' then 'revoked'
      when 'declined' then 'declined'
      else null
    end;
  elsif new.status = 'active' and new.expires_at is distinct from old.expires_at then
    v_action := 'period_changed';
  end if;

  if v_action is null then
    return new;
  end if;

  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  values (
    new.subject_user_id,
    'advisor_person',
    new.id,
    v_action,
    pg_catalog.jsonb_build_object(
      'scope', new.scope,
      'advisor_user_id', new.advisor_user_id,
      'org_id', new.org_id,
      'expires_at', new.expires_at
    ),
    auth.uid(),
    nullif(pg_catalog.current_setting('app.consent_text_version', true), '')
  );
  return new;
end;
$$;
revoke all on function public.log_advisor_person_grant_consent() from public, anon, authenticated;

create trigger trg_log_advisor_person_grant_consent
after insert or update of status, expires_at on public.advisor_person_grants
for each row execute function public.log_advisor_person_grant_consent();

-- ---------------------------------------------------------------------------
-- Zustimmen mit Frist, Frist spaeter aendern
-- ---------------------------------------------------------------------------
create or replace function public.approve_advisor_person_access(
  p_grant_id uuid,
  p_valid_days integer default null,
  p_text_version text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if p_valid_days is not null and (p_valid_days < 1 or p_valid_days > 365) then
    raise exception 'invalid_period' using errcode = '22023';
  end if;

  -- Wortlaut-Stand fuer das Protokoll, nur innerhalb dieser Transaktion.
  perform pg_catalog.set_config('app.consent_text_version', coalesce(p_text_version, ''), true);

  -- Die Frist steht VOR der Zustimmung fest, damit das Protokoll "freigegeben bis ..." in einer Zeile haelt.
  -- Nur die Person selbst, nur bei einer offenen Anfrage; alles Weitere prueft die bestehende Funktion.
  if p_valid_days is not null then
    update public.advisor_person_grants
    set expires_at = pg_catalog.now() + pg_catalog.make_interval(days => p_valid_days)
    where id = p_grant_id and subject_user_id = v_user and status = 'requested';
  end if;

  return public.decide_advisor_person_access(p_grant_id, 'approve');
end;
$$;
revoke all on function public.approve_advisor_person_access(uuid, integer, text) from public, anon;
grant execute on function public.approve_advisor_person_access(uuid, integer, text) to authenticated;

create or replace function public.set_advisor_person_access_period(
  p_grant_id uuid,
  p_valid_days integer,
  p_text_version text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_grant public.advisor_person_grants;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if p_valid_days is null or p_valid_days < 1 or p_valid_days > 365 then
    raise exception 'invalid_period' using errcode = '22023';
  end if;

  select * into v_grant from public.advisor_person_grants where id = p_grant_id for update;
  if not found then return false; end if;

  -- Nur die Person, um die es geht, bestimmt die Frist. Weder der Advisor noch eine Organisation.
  if v_user <> v_grant.subject_user_id then
    raise exception 'advisor_grant_not_yours' using errcode = '42501';
  end if;
  -- Verlaengern geht auch nach Ablauf (Status bleibt aktiv), aber nie nach Widerruf oder Ablehnung.
  if v_grant.status <> 'active' or v_grant.revoked_at is not null then
    return false;
  end if;

  perform pg_catalog.set_config('app.consent_text_version', coalesce(p_text_version, ''), true);
  update public.advisor_person_grants
  set expires_at = pg_catalog.now() + pg_catalog.make_interval(days => p_valid_days)
  where id = p_grant_id;
  return true;
end;
$$;
revoke all on function public.set_advisor_person_access_period(uuid, integer, text) from public, anon;
grant execute on function public.set_advisor_person_access_period(uuid, integer, text) to authenticated;

commit;
