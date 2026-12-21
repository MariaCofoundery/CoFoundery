-- Etappe 2, Schritt 2 (Nachtrag): Was in der Moderation wartet, zaehlt am Admin-Herz und in "Zu tun" mit.
--
-- Bisher zaehlten admin_attention_breakdown und admin_dashboard_stats nur offene ALTE Connect-Meldungen
-- (network_reports). Neue Meldungen (safety_reports), entscheidungsreife Vorschlaege und offene Einsprueche fehlten -
-- damit haette eine akute Meldung kein Herz bekommen. Zusaetzlich: offene Aufnahmen (Schritt 1) als eigener Teil.
--
-- Beide Funktionen sind aus dem LAUFENDEN Stand (pg_get_functiondef) uebernommen und nur in der einen Zeile geaendert.

-- Was auf die Moderation wartet: offene Meldungen (neu und alt), Vorschlaege, ueber die jetzt entschieden werden kann
-- (akut, Anhoerung vorbei oder die Person hat geantwortet), und Einsprueche ohne Entscheidung.
create function public.moderation_waiting_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (
    (select count(*) from public.safety_reports r where r.status = 'open')
    + (select count(*) from public.network_reports n where n.status = 'open')
    + (select count(*) from public.moderation_actions a
       where a.status = 'proposed'
         and (a.acute
              or a.hearing_until is null
              or a.hearing_until < (pg_catalog.now() at time zone 'Europe/Berlin')::date
              or exists (select 1 from public.moderation_statements s where s.action_id = a.id)))
    + (select count(*) from public.moderation_appeals ap where ap.outcome is null)
  )::integer;
$$;
revoke all on function public.moderation_waiting_count() from public, anon, authenticated;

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

CREATE OR REPLACE FUNCTION public.admin_dashboard_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_week timestamptz := now() - interval '7 days'; v_prev timestamptz := now() - interval '14 days';
begin
  perform public.radar_require_admin();
  return jsonb_build_object(
    'accounts_week', (select count(*) from public.person_core where created_at >= v_week),
    'accounts_prev_week', (select count(*) from public.person_core where created_at >= v_prev and created_at < v_week),
    'onboarded_week', (select count(*) from public.person_core where created_at >= v_week and onboarding_completed_at is not null),
    'highlight_consent', (select count(*) from public.network_profiles where status = 'active' and highlightable),
    'connect_week', jsonb_build_object(
      'seeking', (select count(*) from public.network_listings where status = 'active' and direction = 'seeking' and published_at >= v_week),
      'offering', (select count(*) from public.network_listings where status = 'active' and direction = 'offering' and published_at >= v_week),
      'problems', (select count(*) from public.network_problems where status = 'active' and not moderation_blocked and published_at >= v_week),
      'ventures', (select count(*) from public.network_ventures where status = 'active' and created_at >= v_week)),
    'open_reports', public.moderation_waiting_count(),
    'radar_new', (select count(*) from public.radar_signals where review_status = 'new'),
    'highlights_ending', (select count(*) from public.connect_highlight_placements where starts_at <= now() and ends_at > now() and ends_at <= now() + interval '3 days'),
    'cron', coalesce((select jsonb_object_agg(job, jsonb_build_object('last_run_at', last_run_at, 'ok', last_ok)) from public.cron_heartbeats), '{}'::jsonb));
end $function$;

-- Aufbewahrung: Ein wirksamer Ausschluss wurde nie geloescht - richtig, solange es das Konto gibt. Nach einer
-- Kontoloeschung (user_id null) blieb er aber fuer immer liegen. Jetzt gilt auch dann die Frist von drei Jahren.
-- Aus dem laufenden Stand uebernommen, nur die eine Bedingung ergaenzt.
CREATE OR REPLACE FUNCTION public.purge_closed_moderation_records()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_reports integer;
  v_actions integer;
begin
  delete from public.moderation_actions a
  where (a.status in ('lifted', 'rejected') and coalesce(a.lifted_at, a.decided_at, a.created_at) < pg_catalog.now() - interval '3 years')
     or (a.status = 'active' and a.kind in ('notice', 'hide', 'warning', 'demotion')
         and coalesce(a.decided_at, a.created_at) < pg_catalog.now() - interval '3 years')
     or (a.status = 'active' and a.kind = 'suspension' and a.ends_at < pg_catalog.now() - interval '3 years')
     -- Ein Ausschluss bleibt, solange es das Konto gibt. Ist das Konto geloescht, gilt auch fuer ihn die Frist.
     or (a.user_id is null and coalesce(a.lifted_at, a.decided_at, a.created_at) < pg_catalog.now() - interval '3 years');
  get diagnostics v_actions = row_count;
  delete from public.safety_reports r
  where r.status = 'closed' and r.closed_at < pg_catalog.now() - interval '3 years';
  get diagnostics v_reports = row_count;
  -- Abgelaufene Sperren raeumen (sie gelten ohnehin nicht mehr).
  delete from public.account_restrictions where until is not null and until < pg_catalog.now();
  return jsonb_build_object('deletedModerationActions', v_actions, 'deletedSafetyReports', v_reports);
end;
$function$;
