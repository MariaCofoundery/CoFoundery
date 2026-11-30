\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(9);

-- Ein Ja beim Beitritt: Teamfreigabe, Staerken/Richtung und Werte (auch noch ohne gespeicherte Werte) in einem Schritt, protokolliert,
-- nur fuer das eigene Team.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('00000000-0000-0000-0000-000000000000','d3000000-0000-4000-8000-000000000001','authenticated','authenticated','join1@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','d3000000-0000-4000-8000-000000000002','authenticated','authenticated','join2@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','d3000000-0000-4000-8000-000000000003','authenticated','authenticated','join3@example.com','',now(),'{}','{}',now(),now());
insert into public.profiles(user_id,display_name,roles) values
('d3000000-0000-4000-8000-000000000001','Beitritt 1',array['founder']),
('d3000000-0000-4000-8000-000000000002','Beitritt 2',array['founder']),
('d3000000-0000-4000-8000-000000000003','Aussen',array['founder'])
on conflict(user_id) do update set roles=excluded.roles,display_name=excluded.display_name;
insert into public.founder_teams(id,name,team_context) values
('d3001000-0000-4000-8000-000000000001','Beitrittsteam','existing_team'),
('d3001000-0000-4000-8000-000000000002','Anderes Team','existing_team');
insert into public.founder_team_members(team_id,user_id) values
('d3001000-0000-4000-8000-000000000001','d3000000-0000-4000-8000-000000000001'),
('d3001000-0000-4000-8000-000000000001','d3000000-0000-4000-8000-000000000002'),
('d3001000-0000-4000-8000-000000000002','d3000000-0000-4000-8000-000000000003');
-- Person 2 hat schon Werte, Person 1 noch nicht.
insert into public.person_values(user_id,slot,value_key) values
('d3000000-0000-4000-8000-000000000002',1,'ehrlichkeit'),
('d3000000-0000-4000-8000-000000000002',2,'lernen'),
('d3000000-0000-4000-8000-000000000002',3,'mut');

set local role authenticated;
set local request.jwt.claims = '{"sub":"d3000000-0000-4000-8000-000000000001","role":"authenticated"}';

select extensions.is(
  (public.consent_team_share_on_join('d3001000-0000-4000-8000-000000000001','join-2026-11') -> 'shared'),
  '["workstyle_capability","strengths_direction","values"]'::jsonb,
  'one yes shares workstyle, capability, strengths, direction and values'
);
select extensions.is(
  (select count(*)::int from public.team_shares where team_id='d3001000-0000-4000-8000-000000000001' and owner_user_id='d3000000-0000-4000-8000-000000000001' and revoked_at is null),
  1, 'the team share row exists'
);
select extensions.is(
  (select count(*)::int from public.team_profile_shares where team_id='d3001000-0000-4000-8000-000000000001' and owner_user_id='d3000000-0000-4000-8000-000000000001' and revoked_at is null),
  1, 'the strengths and direction share exists'
);
select extensions.is(
  (select count(*)::int from public.person_value_team_shares where user_id='d3000000-0000-4000-8000-000000000001'),
  1, 'the values share exists for the area even before values are stored'
);
select extensions.is(
  (select count(*)::int from public.get_team_values('d3001000-0000-4000-8000-000000000001') where user_id='d3000000-0000-4000-8000-000000000001'),
  0, 'but the team sees no values until the person has stored some'
);

set local request.jwt.claims = '{"sub":"d3000000-0000-4000-8000-000000000002","role":"authenticated"}';
select extensions.is(
  (public.consent_team_share_on_join('d3001000-0000-4000-8000-000000000001','join-2026-11') -> 'shared'),
  '["workstyle_capability","strengths_direction","values"]'::jsonb,
  'with stored values the values are shared as well'
);
select extensions.is(
  (select count(*)::int from public.consent_events where user_id='d3000000-0000-4000-8000-000000000002' and kind='team_invite' and text_version='join-2026-11'),
  1, 'the yes is logged with the dialog version'
);

-- Nur das eigene Team, und niemand fuer einen anderen.
select extensions.throws_ok(
  $$select public.consent_team_share_on_join('d3001000-0000-4000-8000-000000000002')$$,
  '42501', null, 'nobody shares for a team they are not in'
);
set local request.jwt.claims = '{"sub":"d3000000-0000-4000-8000-000000000003","role":"authenticated"}';
select extensions.is(
  (select count(*)::int from public.consent_events),
  0, 'an outsider sees nobody''s consent log'
);

select * from extensions.finish();
rollback;
