\set ON_ERROR_STOP on
-- Founder Setup im Team-Arbeitsplatz (02.12.2026): Stand je Thema erst nach Zustimmung aller zur neuen Fassung, nie Inhalte von
-- Entwuerfen; Hinweise der Begleitung je Thema, Team antwortet und markiert erledigt; Aussenstehende sehen nichts.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'setup-hints: %', label; end if; end $$;

-- 1 = Inhaberin, 2 und 3 = Team, 4 = andere Organisation, 5 = Founder ausserhalb.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9500000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'sh' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 5) n;
insert into public.profiles(user_id, display_name, roles) values
  ('e9500000-0000-4000-8000-000000000001', 'Coach Pia', array['advisor']), ('e9500000-0000-4000-8000-000000000002', 'Zwei', array['founder']),
  ('e9500000-0000-4000-8000-000000000003', 'Drei', array['founder']), ('e9500000-0000-4000-8000-000000000004', 'Andere', array['advisor']),
  ('e9500000-0000-4000-8000-000000000005', 'Fuenf', array['founder'])
on conflict (user_id) do update set roles = excluded.roles, display_name = excluded.display_name;
insert into public.advisor_orgs(id, name) values ('e9500000-0000-4000-8000-0000000000a0', 'Setup-Programm'), ('e9500000-0000-4000-8000-0000000000a1', 'Andere');
insert into public.advisor_org_members(org_id, user_id, role, status) values
  ('e9500000-0000-4000-8000-0000000000a0','e9500000-0000-4000-8000-000000000001','owner','active'),
  ('e9500000-0000-4000-8000-0000000000a1','e9500000-0000-4000-8000-000000000004','owner','active');
insert into public.founder_teams(id, name, team_context) values ('e9500000-0000-4000-8000-0000000000b0', 'Team', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
  ('e9500000-0000-4000-8000-0000000000b0','e9500000-0000-4000-8000-000000000002'), ('e9500000-0000-4000-8000-0000000000b0','e9500000-0000-4000-8000-000000000003');
insert into public.team_programs(id, org_id, team_id, started_by_user_id, access_ends_at, includes_setup, views) values
  ('e9500000-0000-4000-8000-0000000000c0','e9500000-0000-4000-8000-0000000000a0','e9500000-0000-4000-8000-0000000000b0','e9500000-0000-4000-8000-000000000002', now() + interval '200 days', true, array['setup']);
-- Alte Zustimmungen (vor der neuen Fassung).
insert into public.team_program_consents(program_id, founder_user_id, views, text_version) values
  ('e9500000-0000-4000-8000-0000000000c0','e9500000-0000-4000-8000-000000000002', array['setup'], 'program-views-2026-12-01'),
  ('e9500000-0000-4000-8000-0000000000c0','e9500000-0000-4000-8000-000000000003', array['setup'], 'program-views-2026-12-01');
select public.team_program_try_activate('e9500000-0000-4000-8000-0000000000c0');
-- Das Team arbeitet an "Entscheidungsrechte" mit einer Notiz (Entwurf).
insert into public.founder_team_setup_items(team_id, item_key, work_status, working_note) values
  ('e9500000-0000-4000-8000-0000000000b0', 'decision_rights', 'discussing', 'GEHEIMER ENTWURF');

create function pg_temp.p(n integer) returns uuid language sql as $$ select ('e9500000-0000-4000-8000-00000000000' || n)::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.p(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.try(n integer, stmt text) returns text language plpgsql as $$
begin perform pg_temp.act(n); execute 'set local role authenticated'; execute stmt; execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.val(n integer, q text) returns text language plpgsql as $$
declare r text; begin perform pg_temp.act(n); execute 'set local role authenticated'; execute q into r; execute 'reset role'; return r; end $$;
create function pg_temp.board() returns jsonb language plpgsql as $$
declare r jsonb; begin perform pg_temp.act(1); execute 'set local role authenticated';
  r := public.get_program_setup_board('e9500000-0000-4000-8000-0000000000c0'); execute 'reset role'; return r; end $$;
create function pg_temp.status(k text) returns text language sql as $$ select i->>'status' from jsonb_array_elements(pg_temp.board()->'items') i where i->>'item_key' = k $$;

select pg_temp.ok(public.team_program_is_active('e9500000-0000-4000-8000-0000000000c0'), 'setup: active');

-- A) Ohne neue Zustimmung aller: kein Stand, aber die Themen und das Vereinbarte.
select pg_temp.ok((pg_temp.board()->>'status_allowed')::boolean = false, 'A: status not allowed with old consents');
select pg_temp.ok(pg_temp.status('decision_rights') is null, 'A: no status per topic');
select pg_temp.ok(jsonb_array_length(pg_temp.board()->'items') = 23, 'A: all topics listed');
select pg_temp.ok(pg_temp.try(4, $q$select public.get_program_setup_board('e9500000-0000-4000-8000-0000000000c0')$q$) like '%not_staff%', 'A: other orgs see nothing');
select pg_temp.ok(pg_temp.try(2, $q$select public.get_program_setup_board('e9500000-0000-4000-8000-0000000000c0')$q$) like '%not_staff%', 'A: founders do not use the staff board');

-- B) Neue Fassung: einer allein reicht nicht, beide - dann Stand, nie der Entwurf.
select pg_temp.ok(pg_temp.try(5, $q$select public.reconsent_team_program('e9500000-0000-4000-8000-0000000000c0')$q$) like '%not_your_team%', 'B: outsiders cannot consent');
select pg_temp.ok(pg_temp.try(2, $q$select public.reconsent_team_program('e9500000-0000-4000-8000-0000000000c0')$q$) is null, 'B: first member consents');
select pg_temp.ok((pg_temp.board()->>'status_allowed')::boolean = false, 'B: one is not enough');
select pg_temp.ok(pg_temp.try(3, $q$select public.reconsent_team_program('e9500000-0000-4000-8000-0000000000c0')$q$) is null, 'B: second member consents');
select pg_temp.ok((pg_temp.board()->>'status_allowed')::boolean, 'B: now the status is visible');
select pg_temp.ok(pg_temp.status('decision_rights') = 'discussing' and pg_temp.status('equity') = 'open', 'B: status per topic');
select pg_temp.ok(pg_temp.board()::text !~ 'GEHEIMER ENTWURF', 'B: never the draft note');
select pg_temp.ok(exists(select 1 from public.consent_events where user_id = pg_temp.p(2) and detail->>'scope' = 'reconsent'), 'B: logged');
-- Ein neues Mitglied (mit aktueller Fassung) haelt das offen; ein Mitglied mit alter Fassung schliesst wieder.
insert into public.founder_team_members(team_id, user_id) values ('e9500000-0000-4000-8000-0000000000b0', pg_temp.p(5));
insert into public.team_program_consents(program_id, founder_user_id, views, text_version) values ('e9500000-0000-4000-8000-0000000000c0', pg_temp.p(5), array['setup'], 'program-views-2026-12-01');
select pg_temp.ok(public.program_consent_at_least('e9500000-0000-4000-8000-0000000000c0', 'program-views-2026-12-03') = false, 'B: a member on the old version closes it again');
delete from public.founder_team_members where team_id = 'e9500000-0000-4000-8000-0000000000b0' and user_id = pg_temp.p(5);

-- C) Hinweis geben, Team sieht ihn, antwortet, markiert erledigt.
select pg_temp.ok(pg_temp.try(4, $q$select public.add_program_setup_hint('e9500000-0000-4000-8000-0000000000c0', 'decision_rights', 'Fremd')$q$) like '%not_staff%', 'C: other orgs cannot give hints');
select pg_temp.ok(pg_temp.try(2, $q$select public.add_program_setup_hint('e9500000-0000-4000-8000-0000000000c0', 'decision_rights', 'Selbst')$q$) like '%not_staff%', 'C: founders do not write hints');
select pg_temp.ok(pg_temp.try(1, $q$select public.add_program_setup_hint('e9500000-0000-4000-8000-0000000000c0', 'decision_rights', 'Wer entscheidet bei zwei Gegenstimmen?')$q$) is null, 'C: coach gives a hint');
select pg_temp.ok((select count(*) from public.in_app_notices where kind = 'program_setup_hint' and recipient_user_id in (pg_temp.p(2), pg_temp.p(3))) = 2, 'C: the team is told');
select pg_temp.ok(pg_temp.val(2, $q$select (public.get_team_setup_hints('e9500000-0000-4000-8000-0000000000b0', 'decision_rights')->0)->>'author'$q$) = 'Coach Pia', 'C: team sees the hint with author');
select pg_temp.ok(pg_temp.val(5, $q$select jsonb_array_length(public.get_team_setup_hints('e9500000-0000-4000-8000-0000000000b0'))::text$q$) = '0', 'C: outsiders see no hints');
select pg_temp.ok(pg_temp.try(3, format($q$select public.reply_program_setup_hint(%L, 'Nehmen wir mit.')$q$, (select id from public.program_setup_hints where program_id = 'e9500000-0000-4000-8000-0000000000c0' limit 1))) is null, 'C: team replies');
select pg_temp.ok((select count(*) from public.in_app_notices where kind = 'program_setup_hint_reply' and recipient_user_id = pg_temp.p(1)) = 1, 'C: the coach is told');
select pg_temp.ok(pg_temp.try(5, format($q$select public.reply_program_setup_hint(%L, 'Ich auch')$q$, (select id from public.program_setup_hints where program_id = 'e9500000-0000-4000-8000-0000000000c0' limit 1))) like '%forbidden%', 'C: outsiders cannot reply');
select pg_temp.ok(pg_temp.try(2, format($q$select public.set_program_setup_hint_resolved(%L, true)$q$, (select id from public.program_setup_hints where program_id = 'e9500000-0000-4000-8000-0000000000c0' limit 1))) is null, 'C: team marks it done');
select pg_temp.ok(((pg_temp.board()->'hints'->0)->>'resolved')::boolean and jsonb_array_length((pg_temp.board()->'hints'->0)->'replies') = 1, 'C: the coach sees reply and done');

select extensions.pass('founder setup in the team workspace: status only with current consent of all, hints both ways, outsiders nothing');
select * from extensions.finish();
rollback;
