\set ON_ERROR_STOP on
-- Emotionale Kompetenzen im Team: eigene Freigabe je Bereich, gegenseitig, nie automatisch, nur Mitglieder,
-- nie Block 8, nie Vertrauen (VER), nie Kontrollfragen; Widerruf, Austritt und Loeschen beenden die Freigabe.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'ec-team: %', label; end if; end $$;

-- A, B, C in Team T; D ohne Team; C ohne Ergebnis.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000',('ec7e0000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated','ect-'||n||'@example.test','',now(),'{}','{}',now(),now() from generate_series(1,4) n;
insert into public.profiles(user_id,roles,display_name) select ('ec7e0000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid, array['founder'], 'P'||n from generate_series(1,4) n
on conflict(user_id) do update set roles=excluded.roles, display_name=excluded.display_name;
insert into public.founder_teams(id,name,team_context) values ('ec7e0000-0000-4000-8000-0000000000aa','ECT','pre_founder');
insert into public.founder_team_members(team_id,user_id) select 'ec7e0000-0000-4000-8000-0000000000aa',('ec7e0000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from generate_series(1,3) n;

create function pg_temp.p(n integer) returns uuid language sql as $$ select ('ec7e0000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.p(n), 'role', 'authenticated')::text, true) $$;
-- Ein abgeschlossener Durchgang mit je einer Antwort in jedem Bereich, dazu Block 8 und eine Kontrollfrage.
create function pg_temp.result(n integer) returns uuid language plpgsql as $$
declare r uuid;
begin
  insert into public.ec_runs(user_id, started_at, submitted_at, strain_decision, strain_decided_at)
  values (pg_temp.p(n), now() - interval '1 hour', now(), 'consented', now()) returning id into r;
  insert into public.ec_answers(run_id,item_key,item_version,most_option,least_option) values
    (r,'WAHR-01','v1.0','B','C'),(r,'KON-01','v1.0','A','C'),(r,'REG-05','v1.0','B','A'),(r,'FB-05','v1.0','B','A'),(r,'REF-05','v1.0','B','C');
  insert into public.ec_answers(run_id,item_key,item_version,scale_value) values (r,'UNS-01','v1.0',4),(r,'QC-02','v1.0',1),(r,'VER-03','v1.0',5);
  insert into public.ec_strain_answers(run_id,item_key,item_version,value) values (r,'BEL-01','v1.0',2);
  return r;
end $$;
select pg_temp.result(1); select pg_temp.result(2); select pg_temp.result(4);

create function pg_temp.team(n integer) returns jsonb language plpgsql as $$
declare j jsonb; begin perform pg_temp.act(n); execute 'set local role authenticated'; j := public.get_ec_team('ec7e0000-0000-4000-8000-0000000000aa'); execute 'reset role'; return j; end $$;
create function pg_temp.share(n integer, areas text[]) returns text language plpgsql as $$
begin perform pg_temp.act(n); execute 'set local role authenticated';
  perform public.set_ec_team_share('ec7e0000-0000-4000-8000-0000000000aa', areas); execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.person(j jsonb, n integer) returns jsonb language sql as $$
  select x from jsonb_array_elements(j->'people') x where (x->>'person_id')::uuid = pg_temp.p(n) $$;
create function pg_temp.keys(j jsonb) returns text[] language sql as $$
  select coalesce(array_agg(a->>'item_key' order by a->>'item_key'), '{}') from jsonb_array_elements(j->'answers') a $$;

-- A) Nie automatisch: am Anfang sieht niemand etwas.
select pg_temp.ok(jsonb_array_length(pg_temp.person(pg_temp.team(1), 2)->'answers') = 0, 'A: nothing shared at first');
select pg_temp.ok(pg_temp.team(4) is null, 'A: non-members read nothing');

-- B) Nur erlaubte Bereiche, nur mit eigenem Ergebnis, nur Mitglieder.
select pg_temp.ok(pg_temp.share(1, array['VER']) like '%invalid_ec_area%', 'B: trust is never shareable');
select pg_temp.ok(pg_temp.share(1, array['BEL']) like '%invalid_ec_area%', 'B: strain is never shareable');
select pg_temp.ok(pg_temp.share(3, array['KON']) like '%ec_result_required%', 'B: no result, nothing to share');
select pg_temp.ok(pg_temp.share(4, array['KON']) like '%not_team_member%', 'B: outsiders cannot share into a team');

-- C) Gegenseitig je Bereich: A teilt KON und WAHR, B nur KON. B sieht von A nur KON, A von B nur KON.
select pg_temp.ok(pg_temp.share(1, array['KON','WAHR']) is null, 'C: A shares');
select pg_temp.ok(jsonb_array_length(pg_temp.person(pg_temp.team(2), 1)->'answers') = 0, 'C: B sees nothing of A before sharing');
select pg_temp.ok(pg_temp.share(2, array['KON']) is null, 'C: B shares');
select pg_temp.ok(pg_temp.keys(pg_temp.person(pg_temp.team(2), 1)) = array['KON-01'], 'C: B sees only the mutually shared area of A');
select pg_temp.ok(pg_temp.keys(pg_temp.person(pg_temp.team(1), 2)) = array['KON-01'], 'C: A sees only the mutually shared area of B');
select pg_temp.ok(pg_temp.keys(pg_temp.person(pg_temp.team(1), 1)) = array['KON-01','WAHR-01'], 'C: own shared areas are part of the own column');
select pg_temp.ok(jsonb_array_length(pg_temp.person(pg_temp.team(3), 1)->'answers') = 0, 'C: C without own result and share sees nothing');

-- D) Nie Block 8, nie Vertrauen, nie Kontrollfragen - auch wenn alles Teilbare geteilt ist.
select pg_temp.share(1, array['WAHR','REG','KON','FB','REF','UNS']); select pg_temp.share(2, array['WAHR','REG','KON','FB','REF','UNS']);
select pg_temp.ok(pg_temp.keys(pg_temp.person(pg_temp.team(2), 1)) = array['FB-05','KON-01','REF-05','REG-05','UNS-01','WAHR-01'], 'D: exactly the shareable areas');
select pg_temp.ok(pg_temp.team(2)::text !~ 'BEL-|VER-|QC-', 'D: strain, trust and check items never reach the team');

-- E) Widerruf wirkt sofort; Protokoll.
select pg_temp.share(1, array['KON']);
select pg_temp.ok(pg_temp.keys(pg_temp.person(pg_temp.team(2), 1)) = array['KON-01'], 'E: revoking hides immediately');
select pg_temp.ok(exists(select 1 from public.consent_events where user_id = pg_temp.p(1) and kind = 'team_share' and action = 'revoked' and detail->>'scope' = 'emotional_competence'), 'E: revoke logged');
select pg_temp.ok(exists(select 1 from public.consent_events where user_id = pg_temp.p(1) and kind = 'team_share' and action = 'granted' and detail->>'scope' = 'emotional_competence'), 'E: grant logged');

-- F) Nur die eigenen Freigaben sind direkt lesbar.
do $$ declare c integer; begin
  perform pg_temp.act(2); execute 'set local role authenticated';
  select count(*) into c from public.ec_team_shares where owner_user_id <> auth.uid();
  execute 'reset role';
  if c <> 0 then raise exception 'ec-team: F: other people''s shares are invisible'; end if;
end $$;

-- G) Austritt beendet die Freigabe; Wiedereintritt teilt nichts.
delete from public.founder_team_members where team_id = 'ec7e0000-0000-4000-8000-0000000000aa' and user_id = pg_temp.p(1);
select pg_temp.ok(not exists(select 1 from public.ec_team_shares where owner_user_id = pg_temp.p(1) and revoked_at is null), 'G: leaving ends the share');
insert into public.founder_team_members(team_id,user_id) values ('ec7e0000-0000-4000-8000-0000000000aa', pg_temp.p(1));
select pg_temp.ok(jsonb_array_length(pg_temp.person(pg_temp.team(2), 1)->'answers') = 0, 'G: rejoining shares nothing');

-- H) Ergebnis loeschen beendet die Freigabe.
select pg_temp.share(1, array['KON']);
delete from public.ec_runs where user_id = pg_temp.p(1);
select pg_temp.ok(not exists(select 1 from public.ec_team_shares where owner_user_id = pg_temp.p(1) and revoked_at is null), 'H: deleting the result ends the share');

select extensions.pass('emotional competence team: own per-area share, mutual, members only, never strain/trust/checks');
select * from extensions.finish();
rollback;
