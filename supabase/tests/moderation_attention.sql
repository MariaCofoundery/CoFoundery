-- Etappe 2, Schritt 2 (Nachtrag): Was in der Moderation wartet, zaehlt am Admin-Herz und in "Zu tun".
begin;
select plan(8);

insert into auth.users (id, email, created_at) values
  ('fd10000a-0000-4000-8000-00000000000a', 'att-a@example.test', now() - interval '30 days'),
  ('fd10000b-0000-4000-8000-00000000000b', 'att-b@example.test', now() - interval '30 days'),
  ('fd10000d-0000-4000-8000-00000000000d', 'att-admin@example.test', now() - interval '30 days');
insert into public.platform_admins (user_id) values ('fd10000d-0000-4000-8000-00000000000d');

create temp table t_base as select public.moderation_waiting_count() as n;
grant select on t_base to authenticated;

-- Eine neue Meldung (Profil) zaehlt mit.
insert into public.safety_reports (reporter_user_id, reported_user_id, target_kind, target_id, category)
values ('fd10000a-0000-4000-8000-00000000000a', 'fd10000b-0000-4000-8000-00000000000b', 'profile', 'fd10000b-0000-4000-8000-00000000000b', 'threat');
select is(public.moderation_waiting_count(), (select n + 1 from t_base), 'eine offene neue Meldung zaehlt');

-- Ein Vorschlag mit laufender Anhoerung zaehlt NICHT, akut oder nach der Frist zaehlt er.
insert into public.moderation_actions (id, user_id, level, kind, reason, message, status, hearing_until, created_by)
values ('fd1000c1-0000-4000-8000-000000000001', 'fd10000b-0000-4000-8000-00000000000b', 3, 'warning', 'Grund intern, lang genug',
        'Nachricht an die Person, lang genug fuer die Pruefung.', 'proposed', current_date + 5, 'fd10000d-0000-4000-8000-00000000000d');
select is(public.moderation_waiting_count(), (select n + 1 from t_base), 'Vorschlag in laufender Anhoerung wartet noch nicht');
update public.moderation_actions set hearing_until = current_date - 1 where id = 'fd1000c1-0000-4000-8000-000000000001';
select is(public.moderation_waiting_count(), (select n + 2 from t_base), 'nach der Anhoerung wartet der Vorschlag auf Entscheidung');

-- Nur intern: Angemeldete koennen die Zaehlung nicht direkt aufrufen.
select ok(not has_function_privilege('authenticated', 'public.moderation_waiting_count()', 'execute'), 'Zaehlung ist nicht direkt aufrufbar');

-- Aufbewahrung: Ausschluss ohne Konto faellt nach drei Jahren weg, mit Konto bleibt er.
insert into public.moderation_actions (id, user_id, level, kind, reason, message, status, created_by, created_at, decided_at)
values ('fd1000c2-0000-4000-8000-000000000002', null, 5, 'exclusion', 'Grund intern, lang genug',
        'Nachricht an die Person, lang genug fuer die Pruefung.', 'active', null, now() - interval '4 years', now() - interval '4 years'),
       ('fd1000c3-0000-4000-8000-000000000003', 'fd10000b-0000-4000-8000-00000000000b', 5, 'exclusion', 'Grund intern, lang genug',
        'Nachricht an die Person, lang genug fuer die Pruefung.', 'active', null, now() - interval '4 years', now() - interval '4 years');
select public.purge_closed_moderation_records() into temp t_purge;
select is((select array_agg(id::text order by id) from public.moderation_actions where id in ('fd1000c2-0000-4000-8000-000000000002', 'fd1000c3-0000-4000-8000-000000000003')),
          array['fd1000c3-0000-4000-8000-000000000003'], 'Ausschluss ohne Konto wird nach drei Jahren geloescht, mit Konto bleibt er');

set local role authenticated;
set local request.jwt.claim.sub = 'fd10000d-0000-4000-8000-00000000000d';
select is((public.admin_attention_breakdown()->>'reports')::int, (select n + 2 from t_base), 'Admin-Herz zaehlt die wartende Moderation');
select is((public.admin_dashboard_stats()->>'open_reports')::int, (select n + 2 from t_base), 'Zu tun zaehlt die wartende Moderation');
select ok(public.admin_attention_breakdown() ? 'admissions', 'offene Aufnahmen sind ein eigener Teil');

select * from finish();
rollback;
