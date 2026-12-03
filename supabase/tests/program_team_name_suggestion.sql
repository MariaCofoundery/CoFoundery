\set ON_ERROR_STOP on
-- Teamname (03.12.2026): Der Link-Name der Organisation ist nur ein Vorschlag, die erste Person entscheidet. Und die Organisation sieht
-- je Team, ueber welchen Code oder Link es kam - nur fuer die eigene Organisation.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'team-name: %', label; end if; end $$;

-- 1 = Inhaberin, 2/3/4 = Founder ueber Link bzw. Code, 5 = andere Organisation.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9a00000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'tn' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 5) n;
insert into public.profiles(user_id, display_name, roles) values
  ('e9a00000-0000-4000-8000-000000000001', 'Orga', array['advisor']), ('e9a00000-0000-4000-8000-000000000005', 'Fremd', array['advisor'])
on conflict (user_id) do update set roles = excluded.roles;
insert into public.advisor_orgs(id, name) values ('e9a00000-0000-4000-8000-0000000000a0', 'Namen'), ('e9a00000-0000-4000-8000-0000000000a1', 'Fremd');
insert into public.advisor_org_members(org_id, user_id, role, status) values
  ('e9a00000-0000-4000-8000-0000000000a0','e9a00000-0000-4000-8000-000000000001','owner','active'),
  ('e9a00000-0000-4000-8000-0000000000a1','e9a00000-0000-4000-8000-000000000005','owner','active');

create function pg_temp.p(n integer) returns uuid language sql as $$ select ('e9a00000-0000-4000-8000-00000000000' || n)::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.p(n), 'role', 'authenticated')::text, true) $$;
create function pg_temp.try(n integer, stmt text) returns text language plpgsql as $$
begin perform pg_temp.act(n); execute 'set local role authenticated'; execute stmt; execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.val(n integer, q text) returns text language plpgsql as $$
declare r text; begin perform pg_temp.act(n); execute 'set local role authenticated'; execute q into r; execute 'reset role'; return r; end $$;
create function pg_temp.team_of(token text) returns text language sql as $$
  select t.name from public.team_program_invites i join public.founder_teams t on t.id = i.team_id where i.token_hash = token $$;

select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_invite('e9a00000-0000-4000-8000-0000000000a0', repeat('d', 64), 'Hebammen-App', now() + interval '200 days', false, array['setup'])$q$) is null, 'setup: link with suggestion');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_invite('e9a00000-0000-4000-8000-0000000000a0', repeat('e', 64), 'Vorschlag', now() + interval '200 days', false, array['setup'])$q$) is null, 'setup: second link');
select pg_temp.ok(pg_temp.try(1, $q$select public.create_team_program_code('e9a00000-0000-4000-8000-0000000000a0', 'NMEN7345', 'Batch Fruehjahr', 10, 30, now() + interval '200 days', false, array['setup'])$q$) is null, 'setup: code');

-- A) Die erste Person gibt einen eigenen Namen ein: er gilt, nicht der Vorschlag.
select pg_temp.ok(pg_temp.val(2, $q$select public.join_team_program_invite(repeat('d', 64), '  Nachtschicht  ', 'team-link-test')::text$q$) is not null, 'A: first person joins with an own name');
select pg_temp.ok(pg_temp.team_of(repeat('d', 64)) = 'Nachtschicht', 'A: the own name wins over the suggestion');

-- B) Leeres Feld: der Vorschlag gilt.
select pg_temp.ok(pg_temp.val(3, $q$select public.join_team_program_invite(repeat('e', 64), '   ', 'team-link-test')::text$q$) is not null, 'B: first person joins without a name');
select pg_temp.ok(pg_temp.team_of(repeat('e', 64)) = 'Vorschlag', 'B: the suggestion is used');

-- C) Der Codeweg bleibt wie er war: die erste Person benennt ihr Team selbst.
select pg_temp.ok(pg_temp.val(4, $q$select public.create_team_for_program_code('NMEN7345', 'Code-Team')::text$q$) is not null, 'C: code path unchanged');

-- D) Herkunft je Programm, nur fuer die eigene Organisation.
select pg_temp.ok(pg_temp.val(1, $q$select string_agg(o.kind || ':' || coalesce(o.label, ''), ',' order by o.kind, o.label) from public.list_program_origins('e9a00000-0000-4000-8000-0000000000a0') o$q$) = 'code:Batch Fruehjahr,invite:Hebammen-App,invite:Vorschlag', 'D: origin per programme, the link keeps its own label after the team renamed');
select pg_temp.ok(pg_temp.val(5, $q$select count(*)::text from public.list_program_origins('e9a00000-0000-4000-8000-0000000000a0')$q$) = '0', 'D: other organisations see nothing');
select pg_temp.ok(not has_function_privilege('anon', 'public.list_program_origins(uuid)', 'execute'), 'D: anon cannot call');

select extensions.pass('team name: the link name is a suggestion, origin per team for the own organisation');
select * from extensions.finish();
rollback;
