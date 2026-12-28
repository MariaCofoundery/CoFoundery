-- ---------------------------------------------------------------------------
-- Founder Friction Check: anonyme Statistik und Schutz des Mailversands
-- ---------------------------------------------------------------------------
--
-- ENTSCHIEDEN AM 28.12.2026 (Maria):
--   * Zaehlen immer, anonym: wie viele den Check oeffnen, starten, wie weit sie kommen, was sie anklicken.
--     Nur Tag + Name des Schritts. Kein Cookie, keine IP, keine Kennung, kein Inhalt.
--   * Antworten nur mit ausdruecklichem "Ja, anonym mitzaehlen" am Ende. Gespeichert werden nur die IDs der
--     gewaehlten Optionen und der Tag - nie Uhrzeit, IP, E-Mail, Konto oder Freitext. Keine Verbindung zu
--     Newsletter, Mail oder Konto.
--   * Ergebnis per Mail: Die Antworten werden dabei NICHT gespeichert. Gegen Missbrauch (fremde Postfaecher
--     zuschuetten) steht nur ein Pruefwert der Adresse (HMAC, ohne Schluessel nicht umkehrbar) fuer hoechstens
--     einen Tag in der Bremse, ohne Bezug zu den Antworten.
--   * Forschung ist das NICHT. Dafuer kommt spaeter eine eigene Zustimmung.
--
-- Alles nur ueber den Dienst-Schluessel (Server); der Browser kommt nie an die Tabellen. Lesen nur Admins,
-- und nur zusammengezaehlt.
-- ---------------------------------------------------------------------------

create table public.friction_check_counters (
  day date not null,
  event text not null,
  n integer not null default 0,
  primary key (day, event),
  constraint friction_check_counters_event check (event ~ '^[a-z_]{2,30}$')
);
alter table public.friction_check_counters enable row level security;
revoke all on public.friction_check_counters from public, anon, authenticated;

create table public.friction_check_responses (
  id uuid primary key default gen_random_uuid(),
  day date not null default (pg_catalog.now() at time zone 'Europe/Berlin')::date,
  content_version text not null,
  stage text not null,
  goal text,
  answers jsonb not null default '{}'::jsonb,
  focus text,
  need text,
  q1 text,
  q2 text,
  pattern text,
  constraint friction_check_responses_shape check (
    content_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'
    and stage in ('idea', 'solo', 'search', 'team', 'lead', 'explore')
    and (goal is null or goal ~ '^goal_[a-z]{2,20}$')
    and jsonb_typeof(answers) = 'object'
    and (focus is null or focus in ('identity', 'courage', 'action', 'cofounder', 'team', 'decision', 'resilience', 'leadership', 'neutral'))
    and (need is null or need in ('wissen', 'ressourcen', 'absprachen', 'reflexion', 'orientierung', 'kombination', 'kein_bedarf'))
    and (q1 is null or q1 ~ '^b[1-8]_q1_[a-z_]{2,20}$')
    and (q2 is null or q2 ~ '^b[1-8]_q2_[a-z_]{2,20}$')
    and (pattern is null or pattern ~ '^pattern_[a-z_]{2,50}$')
  )
);
create index friction_check_responses_day_idx on public.friction_check_responses (day);
alter table public.friction_check_responses enable row level security;
revoke all on public.friction_check_responses from public, anon, authenticated;

create table public.friction_check_mail_brake (
  sent_at timestamptz not null default pg_catalog.now(),
  address_check text not null,
  constraint friction_check_mail_brake_check check (address_check ~ '^[a-f0-9]{64}$')
);
create index friction_check_mail_brake_idx on public.friction_check_mail_brake (address_check, sent_at);
alter table public.friction_check_mail_brake enable row level security;
revoke all on public.friction_check_mail_brake from public, anon, authenticated;

-- Zaehler: nur bekannte Namen, ein Tag je Zeile, Europe/Berlin.
create or replace function public.friction_check_count(p_event text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_event is null or p_event not in (
    'view', 'start', 'goal', 'cards', 'extra_added', 'focus', 'need', 'deep', 'result', 'result_neutral',
    'print', 'change_topic', 'restart', 'mail_result', 'mail_newsletter', 'workshop_click', 'article_click', 'platform_click',
    'stats_yes', 'stats_no'
  ) then
    return;
  end if;
  insert into public.friction_check_counters (day, event, n)
  values ((pg_catalog.now() at time zone 'Europe/Berlin')::date, p_event, 1)
  on conflict (day, event) do update set n = public.friction_check_counters.n + 1;
end;
$$;

-- Antworten mit Ja: Form wird hier noch einmal geprueft (der Server prueft vorher jede ID gegen den Inhalt).
create or replace function public.friction_check_submit(p_response jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_key text; v_value jsonb;
begin
  if p_response is null or jsonb_typeof(p_response) <> 'object' then return false; end if;
  if jsonb_typeof(coalesce(p_response -> 'answers', '{}'::jsonb)) <> 'object' then return false; end if;
  for v_key, v_value in select * from jsonb_each(coalesce(p_response -> 'answers', '{}'::jsonb)) loop
    if v_key not in ('identity', 'courage', 'action', 'cofounder', 'team', 'decision', 'resilience', 'leadership')
       or jsonb_typeof(v_value) <> 'string'
       or not ((v_value #>> '{}') ~ '^b[1-8]_[a-z_]{2,20}$' or (v_value #>> '{}') in ('shared_skip', 'shared_unknown')) then
      return false;
    end if;
  end loop;
  -- Grobe Bremse gegen Massen-Eintraege von aussen.
  if (select count(*) from public.friction_check_responses where day = (pg_catalog.now() at time zone 'Europe/Berlin')::date) >= 5000 then
    return false;
  end if;
  insert into public.friction_check_responses (content_version, stage, goal, answers, focus, need, q1, q2, pattern)
  values (
    p_response ->> 'content_version', p_response ->> 'stage', p_response ->> 'goal', coalesce(p_response -> 'answers', '{}'::jsonb),
    p_response ->> 'focus', p_response ->> 'need', p_response ->> 'q1', p_response ->> 'q2', p_response ->> 'pattern'
  );
  return true;
exception when check_violation then
  return false;
end;
$$;

-- Mailbremse: hoechstens 3 Mails je Adresse am Tag, 60 je Stunde insgesamt. Alte Eintraege fliegen sofort raus.
create or replace function public.friction_check_mail_allowed(p_address_check text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friction_check_mail_brake where sent_at < pg_catalog.now() - interval '1 day';
  if p_address_check is null or p_address_check !~ '^[a-f0-9]{64}$' then return false; end if;
  if (select count(*) from public.friction_check_mail_brake where sent_at > pg_catalog.now() - interval '1 hour') >= 60 then return false; end if;
  if (select count(*) from public.friction_check_mail_brake where address_check = p_address_check) >= 3 then return false; end if;
  insert into public.friction_check_mail_brake (address_check) values (p_address_check);
  return true;
end;
$$;

revoke all on function public.friction_check_count(text) from public, anon, authenticated;
revoke all on function public.friction_check_submit(jsonb) from public, anon, authenticated;
revoke all on function public.friction_check_mail_allowed(text) from public, anon, authenticated;
grant execute on function public.friction_check_count(text) to service_role;
grant execute on function public.friction_check_submit(jsonb) to service_role;
grant execute on function public.friction_check_mail_allowed(text) to service_role;

-- Auswertung fuer Admins: nur Summen. Kleine Zahlen blendet die Admin-Seite aus (unter 5).
create or replace function public.admin_friction_check_stats(p_from date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_from date := coalesce(p_from, '2000-01-01'::date);
begin
  if not public.is_platform_admin() then raise exception 'admin_required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'events', coalesce((select jsonb_object_agg(event, total) from (select event, sum(n)::int as total from public.friction_check_counters where day >= v_from group by event) e), '{}'::jsonb),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'start', s, 'result', r) order by day) from (
        select day, sum(n) filter (where event = 'start')::int as s, sum(n) filter (where event in ('result', 'result_neutral'))::int as r
        from public.friction_check_counters where day >= v_from group by day) d), '[]'::jsonb),
    'responses', (select count(*)::int from public.friction_check_responses where day >= v_from),
    'stage', coalesce((select jsonb_object_agg(stage, c) from (select stage, count(*)::int c from public.friction_check_responses where day >= v_from group by stage) x), '{}'::jsonb),
    'goal', coalesce((select jsonb_object_agg(goal, c) from (select goal, count(*)::int c from public.friction_check_responses where day >= v_from and goal is not null group by goal) x), '{}'::jsonb),
    'focus', coalesce((select jsonb_object_agg(focus, c) from (select focus, count(*)::int c from public.friction_check_responses where day >= v_from and focus is not null group by focus) x), '{}'::jsonb),
    'need', coalesce((select jsonb_object_agg(need, c) from (select need, count(*)::int c from public.friction_check_responses where day >= v_from and need is not null group by need) x), '{}'::jsonb),
    'pattern', coalesce((select jsonb_object_agg(pattern, c) from (select pattern, count(*)::int c from public.friction_check_responses where day >= v_from and pattern is not null group by pattern) x), '{}'::jsonb),
    'options', coalesce((select jsonb_object_agg(option_id, c) from (
        select a.value #>> '{}' as option_id, count(*)::int c
        from public.friction_check_responses r, jsonb_each(r.answers) a
        where r.day >= v_from and a.key in ('identity', 'courage', 'action', 'cofounder', 'team', 'decision', 'resilience', 'leadership')
        group by 1) x), '{}'::jsonb),
    'option_world', coalesce((select jsonb_object_agg(world || ':' || option_id, c) from (
        select a.key as world, a.value #>> '{}' as option_id, count(*)::int c
        from public.friction_check_responses r, jsonb_each(r.answers) a
        where r.day >= v_from and (a.value #>> '{}') in ('shared_skip', 'shared_unknown')
        group by 1, 2) x), '{}'::jsonb),
    'deep', coalesce((select jsonb_object_agg(id, c) from (
        select q1 as id, count(*)::int c from public.friction_check_responses where day >= v_from and q1 is not null group by q1
        union all
        select q2, count(*)::int from public.friction_check_responses where day >= v_from and q2 is not null group by q2) x), '{}'::jsonb)
  );
end;
$$;
revoke all on function public.admin_friction_check_stats(date) from public, anon;
grant execute on function public.admin_friction_check_stats(date) to authenticated;
