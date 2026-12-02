\set ON_ERROR_STOP on
-- Beitritt per Programmcode und per Einladungslink (02.12.2026): neue Konten bekommen die Founder-Rolle, der Code legt immer ein
-- neues Team an, der Einladungslink gilt fuer genau ein Team (erste Person legt an, weitere treten bei, hoechstens vier).
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'join-paths: %', label; end if; end $$;

-- 1 = Organisation, 2..7 = neue Konten OHNE Profil, 8 = Founder mit bestehendem Team (mit 9).
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9100000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'jp' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 9) n;
insert into public.profiles(user_id, display_name, roles) values
  ('e9100000-0000-4000-8000-000000000001', 'Orga', array['advisor']),
  ('e9100000-0000-4000-8000-000000000008', 'Acht', array['founder']),
  ('e9100000-0000-4000-8000-000000000009', 'Neun', array['founder']);
insert into public.advisor_orgs(id, name) values ('e9100000-0000-4000-8000-0000000000a0', 'Programm Join');
insert into public.advisor_org_members(org_id, user_id, role, status) values
  ('e9100000-0000-4000-8000-0000000000a0','e9100000-0000-4000-8000-000000000001','owner','active');
insert into public.founder_teams(id, name, team_context) values ('e9100000-0000-4000-8000-0000000000b0', 'Alt', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
  ('e9100000-0000-4000-8000-0000000000b0','e9100000-0000-4000-8000-000000000008'),
  ('e9100000-0000-4000-8000-0000000000b0','e9100000-0000-4000-8000-000000000009');

create function pg_temp.p(n integer) returns uuid language sql as $$ select ('e9100000-0000-4000-8000-00000000000' || n)::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.p(n), 'role', 'authenticated')::text, true) $$;
-- Ruft eine Funktion als Person n auf; gibt den Fehlertext zurueck (oder null).
create function pg_temp.try(n integer, stmt text) returns text language plpgsql as $$
begin perform pg_temp.act(n); execute 'set local role authenticated'; execute stmt; execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.val(n integer, q text) returns text language plpgsql as $$
declare r text; begin perform pg_temp.act(n); execute 'set local role authenticated'; execute q into r; execute 'reset role'; return r; end $$;
create function pg_temp.has_founder(n integer) returns boolean language sql as $$
  select coalesce((select 'founder' = any(roles) from public.profiles where user_id = pg_temp.p(n)), false) $$;

select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_code('e9100000-0000-4000-8000-0000000000a0', 'JQPN7345', 'Batch', 10, 30, now() + interval '200 days', false, array['setup'])$q$) is null, 'setup: code');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_invite('e9100000-0000-4000-8000-0000000000a0', repeat('a', 64), 'Hebammen-App', now() + interval '200 days', false, array['setup'])$q$) is null, 'setup: team link');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_invite('e9100000-0000-4000-8000-0000000000a0', repeat('b', 64), null, now() + interval '200 days', false, array['setup'])$q$) is null, 'setup: link without name');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_invite('e9100000-0000-4000-8000-0000000000a0', repeat('c', 64), 'Fuer Alt', now() + interval '200 days', false, array['setup'])$q$) is null, 'setup: link for an existing team');

-- A) Programmcode, neues Konto ohne Profil: Team mit Namen, Founder-Rolle, Zustimmung, Programm.
select pg_temp.ok(not pg_temp.has_founder(2), 'A: new account has no founder role yet');
select pg_temp.ok(pg_temp.val(2, $q$select public.create_team_for_program_code('jqpn7345', 'Seeblick')::text$q$) is not null, 'A: a new account creates a team with the code');
select pg_temp.ok(pg_temp.has_founder(2), 'A: and gets the founder role');
select pg_temp.ok((select t.name from public.founder_teams t join public.founder_team_members m on m.team_id = t.id where m.user_id = pg_temp.p(2)) = 'Seeblick', 'A: team carries the chosen name');
select pg_temp.ok(exists(select 1 from public.team_program_consents c join public.team_programs p on p.id = c.program_id where c.founder_user_id = pg_temp.p(2) and p.org_id = 'e9100000-0000-4000-8000-0000000000a0'), 'A: own consent recorded');

-- B) Wer schon ein Team hat, bekommt mit dem Code trotzdem ein NEUES Team (das bestehende bleibt unberuehrt).
select pg_temp.ok(pg_temp.val(8, $q$select public.create_team_for_program_code('JQPN7345', 'Neu von Acht')::text$q$) is not null, 'B: existing founder creates a new team');
select pg_temp.ok((select count(*) from public.founder_team_members where user_id = pg_temp.p(8)) = 2, 'B: now in two teams');
select pg_temp.ok(not exists(select 1 from public.team_programs where team_id = 'e9100000-0000-4000-8000-0000000000b0'), 'B: the old team is not pulled into the programme');

-- C) Falscher Code: kein Team, keine Rolle.
select pg_temp.ok(pg_temp.val(3, $q$select public.create_team_for_program_code('XXXXXXXX', 'Nein')::text$q$) is null, 'C: wrong code returns nothing');
select pg_temp.ok(not pg_temp.has_founder(3) and not exists(select 1 from public.founder_team_members where user_id = pg_temp.p(3)), 'C: no team and no role from a wrong code');

-- D) Teamlink: erste Person legt "Hebammen-App" an, weitere treten bei, hoechstens vier.
select pg_temp.ok(pg_temp.val(3, $q$select team_name || '|' || team_formed::text || '|' || member_count from public.get_team_program_invite(repeat('a', 64))$q$) = 'Hebammen-App|false|0', 'D: link shows the team name before anyone joined');
select pg_temp.ok(pg_temp.val(3, $q$select public.join_team_program_invite(repeat('a', 64), null, 'team-link-test')::text$q$) is not null, 'D: first person creates the team');
select pg_temp.ok(pg_temp.has_founder(3), 'D: first person gets the founder role');
select pg_temp.ok((select t.name from public.team_program_invites i join public.founder_teams t on t.id = i.team_id where i.token_hash = repeat('a', 64)) = 'Hebammen-App', 'D: team is named after the link');
select pg_temp.ok((select status from public.team_program_invites where token_hash = repeat('a', 64)) = 'open', 'D: the link stays open for co-founders');
select pg_temp.ok(pg_temp.val(4, $q$select public.join_team_program_invite(repeat('a', 64), 'Ignoriert', 'team-link-test')::text$q$) is not null, 'D: second person joins');
select pg_temp.ok((select count(*) from public.founder_team_members m join public.team_program_invites i on i.team_id = m.team_id where i.token_hash = repeat('a', 64)) = 2, 'D: same team, two members');
select pg_temp.ok((select t.name from public.team_program_invites i join public.founder_teams t on t.id = i.team_id where i.token_hash = repeat('a', 64)) = 'Hebammen-App', 'D: a later name does not rename the team');
select pg_temp.ok(pg_temp.val(4, $q$select is_member::text || '|' || member_count from public.get_team_program_invite(repeat('a', 64))$q$) = 'true|2', 'D: joiner sees membership and count');
select pg_temp.ok(exists(select 1 from public.team_program_consents c join public.team_program_invites i on true join public.team_programs p on p.team_id = i.team_id and p.id = c.program_id where i.token_hash = repeat('a', 64) and c.founder_user_id = pg_temp.p(4)), 'D: joiner consented for themself');
select pg_temp.ok(pg_temp.val(4, $q$select public.join_team_program_invite(repeat('a', 64), null, 'team-link-test')::text$q$) is not null, 'D: clicking again is harmless');
select pg_temp.ok(pg_temp.try(5, $q$select public.join_team_program_invite(repeat('a', 64), null, 'team-link-test')$q$) is null and pg_temp.try(6, $q$select public.join_team_program_invite(repeat('a', 64), null, 'team-link-test')$q$) is null, 'D: third and fourth join');
select pg_temp.ok(pg_temp.try(7, $q$select public.join_team_program_invite(repeat('a', 64), null, 'team-link-test')$q$) like '%team_program_team_full%', 'D: a fifth person is refused');
select pg_temp.ok(pg_temp.val(7, $q$select team_full::text from public.get_team_program_invite(repeat('a', 64))$q$) = 'true', 'D: and the page can say so');
select pg_temp.ok(not pg_temp.has_founder(7), 'D: refused person gets no role');

-- E) Link ohne Namen: der eingegebene Name gilt.
select pg_temp.ok(pg_temp.try(7, $q$select public.join_team_program_invite(repeat('b', 64), 'Eigener Name', 'team-link-test')$q$) is null, 'E: link without a name');
select pg_temp.ok((select t.name from public.team_program_invites i join public.founder_teams t on t.id = i.team_id where i.token_hash = repeat('b', 64)) = 'Eigener Name', 'E: typed name is used');

-- F) Bestehendes Team anmelden (alter Weg) verbraucht den Link weiterhin.
select pg_temp.ok(pg_temp.try(9, $q$select public.start_team_program(repeat('c', 64), 'e9100000-0000-4000-8000-0000000000b0')$q$) is null, 'F: existing team via link');
select pg_temp.ok((select status from public.team_program_invites where token_hash = repeat('c', 64)) = 'used', 'F: link is used up');
select pg_temp.ok(pg_temp.try(2, $q$select public.join_team_program_invite(repeat('c', 64), null, 'team-link-test')$q$) like '%team_program_invite_invalid%', 'F: used link lets nobody in');

-- G) Zurueckgezogen: niemand mehr. Ohne Anmeldung: nichts.
update public.team_program_invites set status = 'revoked' where token_hash = repeat('b', 64);
select pg_temp.ok(pg_temp.try(2, $q$select public.join_team_program_invite(repeat('b', 64), null, 'team-link-test')$q$) like '%team_program_invite_invalid%', 'G: revoked link lets nobody in');
select pg_temp.ok(pg_temp.val(2, $q$select count(*)::text from public.get_team_program_invite(repeat('b', 64))$q$) = '0', 'G: and shows nothing');

-- H) Die Organisation sieht in ihrer Liste, ob das Team entstanden ist und wie viele dabei sind - keine Namen von Personen.
select pg_temp.ok(pg_temp.val(1, $q$select team_formed::text || '|' || member_count from public.list_team_program_invites('e9100000-0000-4000-8000-0000000000a0') where label = 'Hebammen-App'$q$) = 'true|4', 'H: org sees team formed and count');
select pg_temp.ok(pg_temp.val(3, $q$select count(*)::text from public.list_team_program_invites('e9100000-0000-4000-8000-0000000000a0')$q$) = '0', 'H: founders do not see the org list');

-- J) Derselbe Ja-Schritt wie auf /join (Migration 20270603120000): beim Beitritt geteilt und protokolliert, nie ohne Textfassung,
--    ein erneuter Klick setzt eine zurueckgenommene Freigabe nicht wieder.
select pg_temp.ok(pg_temp.try(2, $q$select public.join_team_program_invite(repeat('a', 64), null, null)$q$) like '%team_share_consent_required%', 'J: no join without the shown text version');
select pg_temp.ok((select count(*) from public.team_shares s join public.team_program_invites i on i.team_id = s.team_id where i.token_hash = repeat('a', 64) and s.revoked_at is null) = 4, 'J: all four link members share workstyle and capability with the team');
select pg_temp.ok((select count(*) from public.team_profile_shares s join public.team_program_invites i on i.team_id = s.team_id where i.token_hash = repeat('a', 64)) = 4, 'J: and strengths and direction');
select pg_temp.ok((select count(*) from public.consent_events e join public.team_program_invites i on i.team_id = e.ref_id where i.token_hash = repeat('a', 64) and e.kind = 'team_invite' and e.text_version = 'team-link-test' and e.user_id = pg_temp.p(4)) = 1, 'J: one logged yes per person, even after clicking twice');
update public.team_shares set revoked_at = now() where owner_user_id = pg_temp.p(4) and team_id = (select team_id from public.team_program_invites where token_hash = repeat('a', 64));
select pg_temp.ok(pg_temp.try(4, $q$select public.join_team_program_invite(repeat('a', 64), null, 'team-link-test')$q$) is null, 'J: member clicks the link again');
select pg_temp.ok((select revoked_at is not null from public.team_shares where owner_user_id = pg_temp.p(4) and team_id = (select team_id from public.team_program_invites where token_hash = repeat('a', 64))), 'J: a withdrawn share stays withdrawn');
select pg_temp.ok(not exists(select 1 from public.team_shares s where s.owner_user_id = pg_temp.p(7) and s.team_id = (select team_id from public.team_program_invites where token_hash = repeat('a', 64))), 'J: a refused person shares nothing');

-- I) Die internen Helfer sind nicht direkt aufrufbar.
select pg_temp.ok(pg_temp.try(2, $q$select public.program_ensure_founder_role('e9100000-0000-4000-8000-000000000007')$q$) like '%permission denied%', 'I: role helper is internal');
select pg_temp.ok(pg_temp.try(2, $q$select public.program_create_team('e9100000-0000-4000-8000-000000000007', 'x')$q$) like '%permission denied%', 'I: team helper is internal');

select extensions.pass('programme join paths: founder role on join, code creates own team, link is one team up to four');
select * from extensions.finish();
rollback;
