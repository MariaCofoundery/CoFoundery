-- Zustimmung zu den Nutzungsbedingungen (22.12.2026, mit Maria abgestimmt - "entspannt"):
--
--   * Erst ab der ersten veroeffentlichten Fassung. Solange die Nutzungsbedingungen ein Entwurf sind, fragt niemand.
--   * Neue Mitglieder stimmen im Einstieg zu, mit demselben Klick wie fuer den Kodex (der Kodex ist Teil der
--     Bedingungen, § 4). Bestehende sehen eine Karte, die nichts sperrt. Pflicht ist die Zustimmung nur dort, wo sie
--     zaehlt: bei der ersten Anfrage an eine Fachperson (send_expert_request).
--   * Eigene Zustimmungsart member_terms mit der Fassungsnummer ("nutzungsbedingungen-3"), getrennt von Kodex,
--     Forschung, Freigaben und den Bedingungen fuer Fachleute (expert_terms).
--   * Beim Veroeffentlichen einer spaeteren Fassung waehlt der Admin: kleine Korrektur (niemand stimmt neu zu) oder
--     inhaltliche Aenderung (alle stimmen neu zu; dann ist "Was ist neu?" Pflicht und wird den Mitgliedern gezeigt).
--     Die erste Fassung verlangt immer eine Zustimmung.
--   * Die Datenschutzerklaerung bekommt dazu einen Entwurf mit einem neuen Absatz in 14b - privat, bis Maria ihn
--     veroeffentlicht.

alter table public.consent_events drop constraint consent_events_kind;
alter table public.consent_events add constraint consent_events_kind check (kind in (
  'advisor_person', 'advisor_team_review', 'advisor_setup', 'team_invite', 'team_share', 'program_code', 'values_share',
  'ec_strain', 'community_code', 'expert_pledge', 'expert_terms', 'member_terms'
));

alter table public.legal_text_versions add column requires_consent boolean not null default false;
alter table public.legal_text_versions add constraint legal_text_versions_consent
  check (not requires_consent or (text_key = 'terms' and state = 'published'));
comment on column public.legal_text_versions.requires_consent is
  'Nur Nutzungsbedingungen: Diese Fassung verlangt eine (neue) Zustimmung aller Mitglieder. Fassungen ohne sind kleine Korrekturen.';

create or replace function public.legal_text_versions_freeze()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.state = 'published' and (
    tg_op = 'DELETE'
    or new.text_key is distinct from old.text_key or new.state is distinct from old.state
    or new.version_no is distinct from old.version_no or new.body is distinct from old.body
    or new.change_note is distinct from old.change_note or new.published_at is distinct from old.published_at
    or new.requires_consent is distinct from old.requires_consent
    or (new.created_by is distinct from old.created_by and new.created_by is not null)
    or (new.published_by is distinct from old.published_by and new.published_by is not null)
  ) then
    raise exception 'legal_text_published_frozen' using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

-- ---------------------------------------------------------------------------
-- Welche Fassung gilt, wer hat zugestimmt
-- ---------------------------------------------------------------------------

-- Die Fassung, der alle zugestimmt haben muessen (die neueste mit requires_consent), oder null ohne Fassung.
create function public.current_terms_version()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select max(v.version_no) from public.legal_text_versions v
  where v.text_key = 'terms' and v.state = 'published' and v.requires_consent;
$$;
revoke all on function public.current_terms_version() from public, anon, authenticated;

create function public.has_accepted_terms(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select c.v is null or exists (
    select 1 from public.consent_events e
    where e.user_id = p_user and e.kind = 'member_terms' and e.action = 'granted'
      and e.text_version = 'nutzungsbedingungen-' || c.v
  )
  from (select public.current_terms_version() as v) c;
$$;
revoke all on function public.has_accepted_terms(uuid) from public, anon, authenticated;

-- Fuer die eigene Person: gibt es etwas zuzustimmen, und was ist neu (nur, wenn man einer frueheren Fassung zugestimmt hat).
create function public.get_my_terms_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'required_version', c.v,
    'accepted', public.has_accepted_terms(auth.uid()),
    'accepted_before', exists (
      select 1 from public.consent_events e
      where e.user_id = auth.uid() and e.kind = 'member_terms' and e.action = 'granted'),
    'change_note', (select v.change_note from public.legal_text_versions v
                    where v.text_key = 'terms' and v.state = 'published' and v.version_no = c.v))
  from (select public.current_terms_version() as v) c
  where auth.uid() is not null;
$$;
revoke all on function public.get_my_terms_status() from public, anon;
grant execute on function public.get_my_terms_status() to authenticated;

-- Zustimmen - nur zu genau der Fassung, die gerade gilt (wer eine aeltere Seite offen hatte, stimmt nicht blind der neuen zu).
create function public.accept_terms(p_version integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_current integer := public.current_terms_version();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if v_current is null or p_version is distinct from v_current then
    raise exception 'terms_version_mismatch' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.consent_events
    where user_id = v_uid and kind = 'member_terms' and action = 'granted' and text_version = 'nutzungsbedingungen-' || v_current
  ) then
    return;
  end if;
  insert into public.consent_events (user_id, kind, action, actor_user_id, text_version)
  values (v_uid, 'member_terms', 'granted', v_uid, 'nutzungsbedingungen-' || v_current);
end;
$$;
revoke all on function public.accept_terms(integer) from public, anon;
grant execute on function public.accept_terms(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Admin: Veroeffentlichen mit der Wahl "kleine Korrektur" oder "inhaltliche Aenderung"
-- ---------------------------------------------------------------------------

drop function public.admin_publish_legal_text(text, text);
create function public.admin_publish_legal_text(p_key text, p_change_note text default null, p_requires_consent boolean default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_draft public.legal_text_versions%rowtype;
  v_no integer;
  v_note text := nullif(btrim(coalesce(p_change_note, '')), '');
  v_requires boolean := false;
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if v_note is not null and char_length(v_note) > 300 then
    raise exception 'legal_text_invalid' using errcode = '22023';
  end if;
  select * into v_draft from public.legal_text_versions where text_key = p_key and state = 'draft' for update;
  if v_draft.id is null then
    raise exception 'legal_text_no_draft' using errcode = '22023';
  end if;
  if p_key = 'terms' then
    if not exists (select 1 from public.legal_text_versions where text_key = 'terms' and state = 'published') then
      v_requires := true;  -- die erste Fassung: alle stimmen zu
    elsif p_requires_consent is null then
      raise exception 'legal_text_consent_choice' using errcode = '22023';
    else
      v_requires := p_requires_consent;
      if v_requires and v_note is null then
        raise exception 'legal_text_note_required' using errcode = '22023';
      end if;
    end if;
  end if;
  select coalesce(max(version_no), 0) + 1 into v_no from public.legal_text_versions where text_key = p_key and state = 'published';
  update public.legal_text_versions
  set state = 'published', version_no = v_no, change_note = v_note, published_at = pg_catalog.now(),
      published_by = auth.uid(), updated_at = pg_catalog.now(), requires_consent = v_requires
  where id = v_draft.id;
  return v_no;
end;
$$;
revoke all on function public.admin_publish_legal_text(text, text, boolean) from public, anon;
grant execute on function public.admin_publish_legal_text(text, text, boolean) to authenticated;

-- Admin-Sicht: je Fassung, ob sie eine Zustimmung verlangt; bei den Nutzungsbedingungen nur eine Zahl, wie viele der
-- geltenden Fassung zugestimmt haben (keine Namen).
create or replace function public.admin_legal_texts()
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
  return (
    select jsonb_object_agg(k.key, jsonb_build_object(
      'draft', (select jsonb_build_object('body', d.body, 'updated_at', d.updated_at)
                from public.legal_text_versions d where d.text_key = k.key and d.state = 'draft'),
      'published', (select jsonb_build_object('version_no', p.version_no, 'published_at', p.published_at, 'body', p.body)
                    from public.legal_text_versions p where p.text_key = k.key and p.state = 'published'
                    order by p.version_no desc limit 1),
      'history', coalesce((select jsonb_agg(jsonb_build_object('version_no', h.version_no, 'published_at', h.published_at,
                                                               'change_note', h.change_note, 'requires_consent', h.requires_consent)
                                            order by h.version_no desc)
                           from public.legal_text_versions h where h.text_key = k.key and h.state = 'published'), '[]'::jsonb),
      'consent_version', case when k.key = 'terms' then public.current_terms_version() end,
      'accepted_count', case when k.key = 'terms' and public.current_terms_version() is not null then (
        select count(distinct e.user_id) from public.consent_events e
        where e.kind = 'member_terms' and e.action = 'granted'
          and e.text_version = 'nutzungsbedingungen-' || public.current_terms_version()) end))
    from (values ('terms'), ('imprint'), ('privacy')) k(key));
end;
$$;
revoke all on function public.admin_legal_texts() from public, anon;
grant execute on function public.admin_legal_texts() to authenticated;

-- ---------------------------------------------------------------------------
-- Pflicht bei der Anfrage an eine Fachperson
-- ---------------------------------------------------------------------------

create or replace function public.send_expert_request(p_expert uuid, p_kind text, p_package uuid, p_team uuid, p_message text, p_wanted_by date, p_topic text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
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
  -- Nutzungsbedingungen (20270706120000): ab der ersten Fassung vor der ersten Anfrage zugestimmt.
  if not public.has_accepted_terms(v_user) then
    raise exception 'terms_required' using errcode = '42501';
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
$function$;

-- ---------------------------------------------------------------------------
-- Datenschutz: Entwurf mit einem Absatz zur Zustimmung (privat, bis Maria veroeffentlicht)
-- ---------------------------------------------------------------------------

do $$
declare
  v_anchor constant text := 'Den Kodex kannst du unter made2found.de/kodex jederzeit nachlesen.';
  v_body text;
begin
  if exists (select 1 from public.legal_text_versions where text_key = 'privacy' and state = 'draft') then
    return;  -- ein Entwurf ist schon da: nicht ueberschreiben, Maria fuegt den Absatz von Hand ein
  end if;
  select body into v_body from public.legal_text_versions
  where text_key = 'privacy' and state = 'published' order by version_no desc limit 1;
  if v_body is null or position(v_anchor in v_body) = 0 then
    return;
  end if;
  insert into public.legal_text_versions (text_key, state, body)
  values ('privacy', 'draft', replace(v_body, v_anchor, v_anchor || $privacy$

### Nutzungsbedingungen

Sobald unsere Nutzungsbedingungen gelten, stimmst du ihnen einmal zu: als neues Mitglied im Einstieg, mit demselben Klick wie für den Kodex; als bestehendes Mitglied, wann du möchtest, spätestens bei deiner ersten Anfrage an eine Fachperson. Ändern sie sich inhaltlich, stimmst du der neuen Fassung noch einmal zu. Wir speichern die Zustimmung mit der Fassung und dem Zeitpunkt (Art. 6 Abs. 1 lit. b DSGVO). Die Nutzungsbedingungen kannst du unter made2found.de/nutzungsbedingungen nachlesen.

%% LEGAL REVIEW REQUIRED (Zustimmung Nutzungsbedingungen, 22.12.2026): Einbeziehung für Bestandsmitglieder erst bei
%% der ersten Anfrage an eine Fachperson; bis dahin gilt für sie keine Fassung. Bitte bestätigen.$privacy$));
end;
$$;
