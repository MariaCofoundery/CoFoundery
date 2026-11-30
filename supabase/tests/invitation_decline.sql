\set ON_ERROR_STOP on
-- Freigaben, Schritt 5: Eine Einladung ablehnen. Ablehnen gibt nichts frei, macht niemanden zum Mitglied und ist endgueltig.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.check(ok boolean,label text) returns void language plpgsql as $$ begin if ok is not true then raise exception 'invitation_decline: %',label; end if; end $$;
create temp table dc_people(n integer,person uuid);
grant all on dc_people to authenticated;
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000',('e9990000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated','decline-'||n||'@example.test','',now(),'{}','{}',now(),now() from generate_series(1,5)n;
insert into dc_people select n,('e9990000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from generate_series(1,5)n;
insert into public.profiles(user_id,display_name,roles) select person,'Decline '||n,array['founder'] from dc_people on conflict(user_id) do update set roles=excluded.roles;
insert into public.founder_teams(id,name,team_context) values ('e9991000-0000-4000-8000-000000000001','Decline team','existing_team');
insert into public.founder_team_members(team_id,user_id) values ('e9991000-0000-4000-8000-000000000001',(select person from dc_people where n=1));
create function pg_temp.p(k integer) returns uuid language sql as $$ select person from dc_people where dc_people.n=k $$;
insert into public.invitations(id,inviter_user_id,invitee_email,status,token_hash,expires_at,team_context,target_founder_team_id) values
 ('e9994000-0000-4000-8000-000000000002',pg_temp.p(1),'decline-2@example.test','sent',encode(extensions.digest('dc-2','sha256'),'hex'),now()+interval '7 days','existing_team','e9991000-0000-4000-8000-000000000001'),
 ('e9994000-0000-4000-8000-000000000003',pg_temp.p(1),'decline-3@example.test','sent',encode(extensions.digest('dc-3','sha256'),'hex'),now()+interval '7 days','existing_team','e9991000-0000-4000-8000-000000000001'),
 ('e9994000-0000-4000-8000-000000000004',pg_temp.p(1),'decline-4@example.test','sent',encode(extensions.digest('dc-4','sha256'),'hex'),now()-interval '1 day','existing_team','e9991000-0000-4000-8000-000000000001');

create function pg_temp.as_user(k integer) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.p(k),'email','decline-'||k||'@example.test','role','authenticated')::text,true); end $$;
create function pg_temp.decline(k integer,inv uuid) returns text language plpgsql as $$
begin perform pg_temp.as_user(k); execute 'set local role authenticated';
 perform public.decline_invitation(inv); execute 'reset role'; return 'ok';
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.state(k integer,inv uuid) returns text language plpgsql as $$
declare r text; begin perform pg_temp.as_user(k); execute 'set local role authenticated';
 r:=public.get_invitation_decision_state(inv); execute 'reset role'; return r; end $$;
create function pg_temp.accept(k integer,inv uuid) returns text language plpgsql as $$
begin perform pg_temp.as_user(k); execute 'set local role authenticated';
 perform * from public.accept_invitation_by_id_with_team_share(inv,false); execute 'reset role'; return 'ok';
exception when others then execute 'reset role'; return sqlerrm; end $$;

-- A) Offene Einladung: vorher pending, nur die eingeladene Person kann ablehnen.
select pg_temp.check(pg_temp.state(2,'e9994000-0000-4000-8000-000000000002')='pending','A: pending before');
select pg_temp.check(pg_temp.decline(3,'e9994000-0000-4000-8000-000000000002') like '%invitation_email_mismatch%','A: a stranger cannot decline');
select pg_temp.check(pg_temp.state(2,'e9994000-0000-4000-8000-000000000002')='pending','A: still pending after a stranger tried');

-- B) Ablehnen: abgelehnt, keine Mitgliedschaft, keine Beziehung, keine Freigabe.
select pg_temp.check(pg_temp.decline(2,'e9994000-0000-4000-8000-000000000002')='ok','B: the invitee declines');
select pg_temp.check(pg_temp.state(2,'e9994000-0000-4000-8000-000000000002')='declined','B: state is declined, not revoked');
select pg_temp.check(not exists(select 1 from public.founder_team_members where user_id=pg_temp.p(2)),'B: no membership');
select pg_temp.check(not exists(select 1 from public.team_shares where owner_user_id=pg_temp.p(2)),'B: nothing shared');
select pg_temp.check((select status::text from public.invitations where id='e9994000-0000-4000-8000-000000000002')='revoked','B: ended like any ended invitation');

-- C) Endgueltig: erneutes Ablehnen ist still in Ordnung, Annehmen scheitert.
select pg_temp.check(pg_temp.decline(2,'e9994000-0000-4000-8000-000000000002')='ok','C: declining twice is harmless');
select pg_temp.check(pg_temp.accept(2,'e9994000-0000-4000-8000-000000000002') like '%revoked%','C: a declined invitation cannot be accepted');
select pg_temp.check(not exists(select 1 from public.founder_team_members where user_id=pg_temp.p(2)),'C: still no membership');

-- D) Angenommene und abgelaufene Einladungen lassen sich nicht mehr ablehnen.
select pg_temp.check(pg_temp.accept(3,'e9994000-0000-4000-8000-000000000003')='ok','D: acceptance works');
select pg_temp.check(pg_temp.decline(3,'e9994000-0000-4000-8000-000000000003') like '%invitation_already_accepted%','D: an accepted invitation cannot be declined');
select pg_temp.check(pg_temp.decline(4,'e9994000-0000-4000-8000-000000000004') like '%expired%','D: an expired invitation cannot be declined');

-- E) Ueber den Link (Token): dieselben Pruefungen.
insert into public.invitations(id,inviter_user_id,invitee_email,status,token_hash,expires_at,team_context,target_founder_team_id) values
 ('e9994000-0000-4000-8000-000000000005',pg_temp.p(1),'decline-5@example.test','sent',encode(extensions.digest('dc-5','sha256'),'hex'),now()+interval '7 days','existing_team','e9991000-0000-4000-8000-000000000001');
create function pg_temp.decline_token(k integer,tok text) returns text language plpgsql as $$
begin perform pg_temp.as_user(k); execute 'set local role authenticated';
 perform public.decline_invitation_with_token(tok); execute 'reset role'; return 'ok';
exception when others then execute 'reset role'; return sqlerrm; end $$;
select pg_temp.check(pg_temp.decline_token(5,'falsch') like '%invalid_token%','E: unknown token');
select pg_temp.check(pg_temp.decline_token(3,'dc-5') like '%invitation_email_mismatch%','E: wrong account cannot decline by token');
select pg_temp.check(pg_temp.decline_token(5,'dc-5')='ok','E: the invitee declines by token');
select pg_temp.check(pg_temp.state(5,'e9994000-0000-4000-8000-000000000005')='declined','E: declined by token');

select extensions.ok(true,'invitation decline');
select * from extensions.finish();
rollback;
