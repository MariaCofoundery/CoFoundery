\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(8);

-- "Fuer euer Programm noch zu tun" (01.12.2026): der eigene Stand, nur die Schritte, die das Programm gewaehlt hat, nur ja/nein.

insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000',('a7000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated','td-'||n||'@example.test','',now(),'{}','{}',now(),now()
from generate_series(1,4) n;
-- 1 Leitung, 2 Anna, 3 Ben, 4 Aussenstehende.
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('a7000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated')::text,true)
$$;
create function pg_temp.todo(n integer) returns jsonb language plpgsql as $$
declare r jsonb;
begin
 perform pg_temp.act(n); execute 'set local role authenticated';
 r:=public.get_my_program_todo();
 execute 'reset role'; return r;
end $$;
insert into public.profiles(user_id,display_name,roles) select pg_temp.u(n),'TD '||n,array['founder'] from generate_series(2,4) n on conflict(user_id) do update set roles=excluded.roles;
insert into public.advisor_orgs(id, name) values ('a7000000-0000-4000-8000-0000000000a0','Beispiel-Accelerator');
insert into public.advisor_org_members(org_id,user_id,role,status) values ('a7000000-0000-4000-8000-0000000000a0',pg_temp.u(1),'owner','active');
insert into public.founder_teams(id,name,team_context) values ('a7000000-0000-4000-8000-0000000000b0','Pflegeleicht','existing_team');
insert into public.founder_team_members(team_id,user_id) values ('a7000000-0000-4000-8000-0000000000b0',pg_temp.u(2)),('a7000000-0000-4000-8000-0000000000b0',pg_temp.u(3));
-- Anna hat Werte eingetragen, Ben nichts.
insert into public.person_values(user_id,slot,value_key) values (pg_temp.u(2),1,'ehrlichkeit'),(pg_temp.u(2),2,'lernen'),(pg_temp.u(2),3,'mut');
-- Programm will: Werte, Staerken, Sicht aufs Vorhaben samt Vorhaben-Vergleich; Anna hat zugestimmt, Ben nicht.
insert into public.team_programs(id,org_id,team_id,started_by_user_id,access_ends_at,views,includes_setup)
values ('a7000000-0000-4000-8000-0000000000c0','a7000000-0000-4000-8000-0000000000a0','a7000000-0000-4000-8000-0000000000b0',pg_temp.u(2), now()+interval '6 months',
  array['values','strengths','venture','venture_compare'], false);
insert into public.team_program_consents(program_id,founder_user_id,views) values ('a7000000-0000-4000-8000-0000000000c0',pg_temp.u(2),array['values','strengths','venture','venture_compare']);

select extensions.is(jsonb_array_length(pg_temp.todo(4)), 0, 'someone outside every program has nothing to do');
select extensions.is(jsonb_array_length(pg_temp.todo(2)), 1, 'a member sees the program of the team');
select extensions.ok((pg_temp.todo(2)->0->'steps'->>'values')::boolean, 'her own values are done');
select extensions.ok(not (pg_temp.todo(2)->0->'steps'->>'strengths')::boolean, 'her missing strengths are open');
select extensions.ok(not (pg_temp.todo(2)->0->'steps') ? 'work' and not (pg_temp.todo(2)->0->'steps') ? 'capability', 'steps the program did not choose are not there at all');
select extensions.ok((pg_temp.todo(2)->0->'steps') ? 'venture_share' and (pg_temp.todo(2)->0->'steps') ? 'venture', 'sharing the venture comparison is a step when the program wants it');
select extensions.ok(not (pg_temp.todo(3)->0->>'i_approved')::boolean and (pg_temp.todo(2)->0->>'i_approved')::boolean, 'each person sees her own consent state');
select extensions.ok(not (pg_temp.todo(3)->0->'steps'->>'values')::boolean, 'Ben sees his own state, not Anna''s');

select * from extensions.finish();
rollback;
