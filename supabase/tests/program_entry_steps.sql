\set ON_ERROR_STOP on
-- Pflicht und optional vor dem Beitritt (03.12.2026): nur fuer offene Codes/Links, nur die Bereiche des Codes/Links, nach dem Ablauf
-- des Codes/Links oder dem Standard - dieselbe Regel wie nach dem Beitritt.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'entry-steps: %', label; end if; end $$;

-- 1 = Inhaberin, 2 = Founder ohne Team.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9700000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'es' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 2) n;
insert into public.profiles(user_id, display_name, roles) values
  ('e9700000-0000-4000-8000-000000000001', 'Orga', array['advisor']), ('e9700000-0000-4000-8000-000000000002', 'Eva', array['founder'])
on conflict (user_id) do update set roles = excluded.roles;
insert into public.advisor_orgs(id, name) values ('e9700000-0000-4000-8000-0000000000a0', 'Einstieg');
insert into public.advisor_org_members(org_id, user_id, role, status) values ('e9700000-0000-4000-8000-0000000000a0','e9700000-0000-4000-8000-000000000001','owner','active');

-- Standard: Arbeitsweise Pflicht mit Frist, Werte optional, Finanzierung Pflicht. Batch: nur Arbeitsweise optional, Stärken Pflicht.
insert into public.program_flows(id, org_id, name, is_default) values
  ('e9700000-0000-4000-8000-0000000000f0','e9700000-0000-4000-8000-0000000000a0','Standard', true),
  ('e9700000-0000-4000-8000-0000000000f1','e9700000-0000-4000-8000-0000000000a0','Batch', false);
insert into public.program_flow_steps(org_id, flow_id, view_key, step_order, required, due_on) values
  ('e9700000-0000-4000-8000-0000000000a0','e9700000-0000-4000-8000-0000000000f0','work',1,true,'2027-01-15'),
  ('e9700000-0000-4000-8000-0000000000a0','e9700000-0000-4000-8000-0000000000f0','financing',2,true,null),
  ('e9700000-0000-4000-8000-0000000000a0','e9700000-0000-4000-8000-0000000000f0','values',3,false,null),
  ('e9700000-0000-4000-8000-0000000000a0','e9700000-0000-4000-8000-0000000000f1','strengths',1,true,null),
  ('e9700000-0000-4000-8000-0000000000a0','e9700000-0000-4000-8000-0000000000f1','work',2,false,null);

-- Code ohne eigenen Ablauf (Standard), aber ohne "financing" freigegeben; Code mit Batch; abgelaufener Code; Link mit Batch.
insert into public.team_program_codes(org_id, code, label, max_uses, expires_at, program_ends_at, views, flow_id, created_by_user_id) values
  ('e9700000-0000-4000-8000-0000000000a0','STDE4567','Standard',5, now() + interval '10 days', now() + interval '200 days', array['work','values'], null, 'e9700000-0000-4000-8000-000000000001'),
  ('e9700000-0000-4000-8000-0000000000a0','BTCE4567','Batch',5, now() + interval '10 days', now() + interval '200 days', array['work','strengths'], 'e9700000-0000-4000-8000-0000000000f1', 'e9700000-0000-4000-8000-000000000001'),
  ('e9700000-0000-4000-8000-0000000000a0','ALTE4567','Alt',5, now() - interval '1 day', now() + interval '200 days', array['work','values'], null, 'e9700000-0000-4000-8000-000000000001');
insert into public.team_program_invites(org_id, token_hash, label, expires_at, program_ends_at, views, flow_id, created_by_user_id) values
  ('e9700000-0000-4000-8000-0000000000a0', '09ddc301d9bc3d045c09d4816c6a2a5c126c1768917985f38d03d0f4c783fba6', 'Team', now() + interval '10 days', now() + interval '200 days', array['work','strengths'], 'e9700000-0000-4000-8000-0000000000f1', 'e9700000-0000-4000-8000-000000000001');

create function pg_temp.steps(stmt text) returns jsonb language plpgsql as $$
declare r jsonb; begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', 'e9700000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
  execute 'set local role authenticated'; execute stmt into r; execute 'reset role'; return r; end $$;
create function pg_temp.views(j jsonb) returns text language sql as $$ select string_agg((e->>'view') || ':' || (e->>'required'), ',' order by ord) from jsonb_array_elements(j) with ordinality x(e, ord) $$;

-- A) Standard-Code: Reihenfolge des Standards, nur freigegebene Bereiche (keine Finanzierung), Frist dabei.
select pg_temp.ok(pg_temp.views(pg_temp.steps($q$select public.get_program_entry_steps('stde4567 ')$q$)) = 'work:true,values:false', 'A: standard flow, limited to the code views, code case-insensitive');
select pg_temp.ok((pg_temp.steps($q$select public.get_program_entry_steps('STDE4567')$q$)->0->>'due_on') = '2027-01-15', 'A: due date');
-- B) Batch-Code und Batch-Link: der eigene Ablauf.
select pg_temp.ok(pg_temp.views(pg_temp.steps($q$select public.get_program_entry_steps('BTCE4567')$q$)) = 'strengths:true,work:false', 'B: code with its own flow');
select pg_temp.ok(pg_temp.views(pg_temp.steps($q$select public.get_program_entry_steps(null, '09ddc301d9bc3d045c09d4816c6a2a5c126c1768917985f38d03d0f4c783fba6')$q$)) = 'strengths:true,work:false', 'B: link with its own flow');
-- C) Abgelaufen, unbekannt: nichts.
select pg_temp.ok(pg_temp.steps($q$select public.get_program_entry_steps('ALTE4567')$q$) = '[]'::jsonb, 'C: expired code gives nothing');
select pg_temp.ok(pg_temp.steps($q$select public.get_program_entry_steps('NOPE4567')$q$) = '[]'::jsonb, 'C: unknown code gives nothing');
select pg_temp.ok(pg_temp.steps($q$select public.get_program_entry_steps(null, 'd9298a10d1b0735837dc4bd85dac641b0f3cef27a47e5d53a54f2f3f5b2fcffa')$q$) = '[]'::jsonb, 'C: unknown link gives nothing');
-- D) Ohne Anmeldung nichts; der Helfer ist intern.
select pg_temp.ok(not has_function_privilege('anon', 'public.get_program_entry_steps(text, text)', 'execute'), 'D: anon cannot call');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.program_entry_steps_of(uuid, text[])', 'execute'), 'D: helper is internal');

select extensions.pass('entry steps: required/optional before joining, only for open codes/links, only their areas');
select * from extensions.finish();
rollback;
