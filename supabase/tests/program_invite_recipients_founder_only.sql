\set ON_ERROR_STOP on
-- Eingeladene je Code/Link und "nur Founder" (03.12.2026): Wer ueber Code/Link einem Programm zustimmt und noch nicht Advisor ist,
-- bleibt Founder (keine Advisor-Rolle, keine eigene Organisation), bis eine Organisation ihn ausdruecklich aufnimmt. Adressen nur fuer
-- die eigene Organisation, einzeln loeschbar, mit Loeschregel. Alle Abfragen nur auf die Ids dieses Tests.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'founder-only: %', label; end if; end $$;

-- 1 = Inhaberin, 2 = Founder ueber Code, 3 = Advisor ueber Code, 4 = Founder ohne Programm, 5 = andere Organisation.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9900000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'fo' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 5) n;
insert into public.profiles(user_id, display_name, roles) values
  ('e9900000-0000-4000-8000-000000000001', 'Orga', array['advisor']), ('e9900000-0000-4000-8000-000000000002', 'Founderin', array['founder']),
  ('e9900000-0000-4000-8000-000000000003', 'Coach', array['advisor']), ('e9900000-0000-4000-8000-000000000004', 'Frei', array['founder']),
  ('e9900000-0000-4000-8000-000000000005', 'Fremd', array['advisor'])
on conflict (user_id) do update set roles = excluded.roles;
insert into public.advisor_orgs(id, name) values ('e9900000-0000-4000-8000-0000000000a0', 'Programm'), ('e9900000-0000-4000-8000-0000000000a1', 'Fremd');
insert into public.advisor_org_members(org_id, user_id, role, status) values
  ('e9900000-0000-4000-8000-0000000000a0','e9900000-0000-4000-8000-000000000001','owner','active'),
  ('e9900000-0000-4000-8000-0000000000a1','e9900000-0000-4000-8000-000000000005','owner','active');
insert into public.team_program_codes(id, org_id, code, label, max_uses, expires_at, program_ends_at, views, created_by_user_id) values
  ('e9900000-0000-4000-8000-0000000000c0','e9900000-0000-4000-8000-0000000000a0','FNDR2345','Batch',5, now() + interval '10 days', now() + interval '200 days', array['work'], 'e9900000-0000-4000-8000-000000000001');

create function pg_temp.p(n integer) returns uuid language sql as $$ select ('e9900000-0000-4000-8000-00000000000' || n)::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.p(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.try(n integer, stmt text) returns text language plpgsql as $$
begin perform pg_temp.act(n); execute 'set local role authenticated'; execute stmt; execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.val(n integer, q text) returns text language plpgsql as $$
declare r text; begin perform pg_temp.act(n); execute 'set local role authenticated'; execute q into r; execute 'reset role'; return r; end $$;
create function pg_temp.roles(n integer) returns text language sql as $$ select array_to_string(roles, ',') from public.profiles where user_id = pg_temp.p(n) $$;

-- A) Founder ueber Code: markiert, die Advisor-Rolle wird entfernt, keine eigene Organisation.
select pg_temp.ok(pg_temp.val(2, $q$select public.create_team_for_program_code('FNDR2345', 'Team Zwei')::text$q$) is not null, 'A: founder joins via code');
select pg_temp.ok((select reason from public.founder_only_accounts where user_id = pg_temp.p(2)) = 'program_code', 'A: marked as program_code');
select pg_temp.ok(pg_temp.try(2, format($q$update public.profiles set roles = array['founder','advisor'] where user_id = %L$q$, pg_temp.p(2))) is null, 'A: profile update itself works');
select pg_temp.ok(pg_temp.roles(2) = 'founder', 'A: but the advisor role is removed');
select pg_temp.ok(pg_temp.try(2, $q$select public.create_advisor_org('Eigene Organisation')$q$) like '%founder_only_account%', 'A: no own organisation');
select pg_temp.ok(pg_temp.val(2, $q$select count(*)::text from public.founder_only_accounts$q$) = '1', 'A: the person sees their own mark');
select pg_temp.ok(pg_temp.val(4, format($q$select count(*)::text from public.founder_only_accounts where user_id = %L$q$, pg_temp.p(2))) = '0', 'A: nobody else sees it');

-- B) Wer schon Advisor ist, wird nicht markiert.
select pg_temp.ok(pg_temp.val(3, $q$select public.create_team_for_program_code('FNDR2345', 'Team Drei')::text$q$) is not null, 'B: advisor joins via code');
select pg_temp.ok(not exists (select 1 from public.founder_only_accounts where user_id = pg_temp.p(3)), 'B: advisor is not marked');

-- C) Gewoehnliche Anmeldung ohne Code bleibt frei.
select pg_temp.ok(pg_temp.try(4, format($q$update public.profiles set roles = array['founder','advisor'] where user_id = %L$q$, pg_temp.p(4))) is null and pg_temp.roles(4) = 'founder,advisor', 'C: normal founder may become advisor');
select pg_temp.ok(pg_temp.try(4, $q$select public.create_advisor_org('Freie Organisation')$q$) is null, 'C: and create an organisation');

-- D) Ausdrueckliche Aufnahme durch eine Organisation hebt die Sperre auf.
insert into public.advisor_org_members(org_id, user_id, role, status) values ('e9900000-0000-4000-8000-0000000000a0', pg_temp.p(2), 'advisor', 'active');
select pg_temp.ok(not exists (select 1 from public.founder_only_accounts where user_id = pg_temp.p(2)), 'D: membership lifts the mark');
select pg_temp.ok(pg_temp.try(2, format($q$update public.profiles set roles = array['founder','advisor'] where user_id = %L$q$, pg_temp.p(2))) is null and pg_temp.roles(2) = 'founder,advisor', 'D: then the advisor role stays');

-- E) Teams je Code, nur fuer die eigene Organisation.
select pg_temp.ok((select count(*) from public.team_programs where entry_code_id = 'e9900000-0000-4000-8000-0000000000c0') = 2, 'E: both programs remember the code');
select pg_temp.ok(pg_temp.val(1, $q$select string_agg(team_name, ',' order by team_name) from public.list_program_entry_teams('e9900000-0000-4000-8000-0000000000a0')$q$) = 'Team Drei,Team Zwei', 'E: the org sees the teams per code');
select pg_temp.ok(pg_temp.val(5, $q$select count(*)::text from public.list_program_entry_teams('e9900000-0000-4000-8000-0000000000a0')$q$) = '0', 'E: other orgs see nothing');

-- F) Adressen: eintragen, lesen, loeschen - nur die eigene Organisation.
select pg_temp.ok(pg_temp.val(1, $q$select public.record_program_invite_recipients('code', 'e9900000-0000-4000-8000-0000000000c0', array['A@x.de','b@y.de'], array[true,false])::text$q$) = '2', 'F: org records two recipients');
select pg_temp.ok(pg_temp.val(1, $q$select string_agg(email || ':' || delivered, ',' order by email) from public.list_program_invite_recipients('e9900000-0000-4000-8000-0000000000a0')$q$) = 'a@x.de:true,b@y.de:false', 'F: listed in lower case with delivery state');
select pg_temp.ok(pg_temp.try(5, $q$select public.record_program_invite_recipients('code', 'e9900000-0000-4000-8000-0000000000c0', array['c@z.de'], array[true])$q$) like '%org_forbidden%', 'F: other orgs cannot record');
select pg_temp.ok(pg_temp.val(5, $q$select count(*)::text from public.list_program_invite_recipients('e9900000-0000-4000-8000-0000000000a0')$q$) = '0', 'F: other orgs cannot read');
select pg_temp.ok(pg_temp.try(1, format($q$select public.delete_program_invite_recipient(%L)$q$, (select id from public.program_invite_recipients where email = 'b@y.de' and code_id = 'e9900000-0000-4000-8000-0000000000c0'))) is null, 'F: org deletes one');
select pg_temp.ok((select count(*) from public.program_invite_recipients where code_id = 'e9900000-0000-4000-8000-0000000000c0') = 1, 'F: one left');
select pg_temp.ok(not has_function_privilege('anon', 'public.list_program_invite_recipients(uuid)', 'execute'), 'F: anon cannot read');
select pg_temp.ok(pg_temp.try(1, $q$select count(*) from public.program_invite_recipients$q$) like '%permission denied%', 'F: no direct table access');

-- G) Loeschregel: Code gilt noch -> bleibt; gesperrt und Mail aelter als 30 Tage -> weg.
update public.program_invite_recipients set sent_at = now() - interval '40 days' where code_id = 'e9900000-0000-4000-8000-0000000000c0';
select public.purge_program_invite_recipients();
select pg_temp.ok((select count(*) from public.program_invite_recipients where code_id = 'e9900000-0000-4000-8000-0000000000c0') = 1, 'G: active code keeps its recipients');
update public.team_program_codes set status = 'revoked' where id = 'e9900000-0000-4000-8000-0000000000c0';
select public.purge_program_invite_recipients();
select pg_temp.ok((select count(*) from public.program_invite_recipients where code_id = 'e9900000-0000-4000-8000-0000000000c0') = 0, 'G: revoked code + old mail -> deleted');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.purge_program_invite_recipients()', 'execute'), 'G: users cannot trigger the purge');

select extensions.pass('invite recipients and founder-only accounts');
select * from extensions.finish();
rollback;
