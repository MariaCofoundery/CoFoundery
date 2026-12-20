\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(13);

-- Einladung per Link (20270624120000): A ist im Team T, B und C haben Konten ausserhalb. Ein Link = ein Platz, 7 Tage.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now(), now()
from (values ('fa000001-0000-4000-8000-000000000000'::uuid, 'link-a@example.com'), ('fa000002-0000-4000-8000-000000000000'::uuid, 'link-b@example.com'),
             ('fa000003-0000-4000-8000-000000000000'::uuid, 'link-c@example.com')) v(id, email);
insert into public.founder_teams (id, name, team_context) values ('fa200001-0000-4000-8000-000000000000', 'Link Team', 'pre_founder');
insert into public.founder_team_members (team_id, user_id) values ('fa200001-0000-4000-8000-000000000000', 'fa000001-0000-4000-8000-000000000000');

set local role authenticated;
set local request.jwt.claims = '{"sub":"fa000001-0000-4000-8000-000000000000","role":"authenticated","email":"link-a@example.com"}';
select public.create_founder_team_invite_link('fa200001-0000-4000-8000-000000000000', encode(extensions.digest('token-one-aaaaaaaaaaaaaaaaaaaaaaaa', 'sha256'), 'hex'));
select extensions.is((select count(*)::int from public.founder_team_invite_links), 1, 'a member creates a link');
select extensions.is((select expires_at::date from public.founder_team_invite_links), (now() + interval '7 days')::date, 'valid for seven days');
select extensions.is(public.get_founder_team_invite_link_preview('token-one-aaaaaaaaaaaaaaaaaaaaaaaa') ->> 'state', 'own_link', 'the creator sees it as her own link');
-- Mitglieder + offene Links hoechstens vier.
select public.create_founder_team_invite_link('fa200001-0000-4000-8000-000000000000', encode(extensions.digest('token-two-' || n, 'sha256'), 'hex')) from generate_series(1, 2) n;
select extensions.throws_ok($$select public.create_founder_team_invite_link('fa200001-0000-4000-8000-000000000000', encode(extensions.digest('token-four', 'sha256'), 'hex'))$$,
  '23514', null, 'members and open links together at most four');

-- Ohne Anmeldung: nur Namen und Zustand.
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select extensions.is(public.get_founder_team_invite_link_preview('token-one-aaaaaaaaaaaaaaaaaaaaaaaa') ->> 'state', 'open', 'without an account the link shows as open');
select extensions.is(public.get_founder_team_invite_link_preview('quatsch') ->> 'state', 'unavailable', 'an unknown token reveals nothing');

-- B loest ein: daraus wird eine Einladung an Bs Adresse, Mitglied ist B damit noch nicht.
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"fa000002-0000-4000-8000-000000000000","role":"authenticated","email":"link-b@example.com"}';
select extensions.is((select count(*)::int from public.founder_team_invite_links), 0, 'outsiders cannot read the team''s links');
select public.claim_founder_team_invite_link('token-one-aaaaaaaaaaaaaaaaaaaaaaaa');
reset role;
select extensions.is((select invitee_email from public.invitations where id = (select invitation_id from public.founder_team_invite_links where claimed_by_user_id = 'fa000002-0000-4000-8000-000000000000')),
  'link-b@example.com', 'claiming creates an invitation bound to the claimer''s address');
select extensions.is((select target_founder_team_id from public.invitations where invitee_email = 'link-b@example.com'), 'fa200001-0000-4000-8000-000000000000'::uuid, 'for this team, from the creator');
select extensions.is((select count(*)::int from public.founder_team_members where team_id = 'fa200001-0000-4000-8000-000000000000'), 1, 'claiming alone joins nobody');

-- Die erwartete Einladung vorher als Besitzer lesen: Als angemeldete Person sieht die Tabelle nur, wer den Link angelegt hat,
-- die Unterabfrage lieferte sonst NULL und der Test haengte an der Zeilensichtbarkeit statt an der Zusage.
create temp table t_expected_invitation as
  select invitation_id from public.founder_team_invite_links where claimed_by_user_id = 'fa000002-0000-4000-8000-000000000000';
grant select on t_expected_invitation to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"fa000002-0000-4000-8000-000000000000","role":"authenticated","email":"link-b@example.com"}';
select extensions.is(public.claim_founder_team_invite_link('token-one-aaaaaaaaaaaaaaaaaaaaaaaa'),
  (select invitation_id from t_expected_invitation), 'claiming twice returns the same invitation');

-- C kommt zu spaet: ein Link = ein Platz.
set local request.jwt.claims = '{"sub":"fa000003-0000-4000-8000-000000000000","role":"authenticated","email":"link-c@example.com"}';
select extensions.throws_ok($$select public.claim_founder_team_invite_link('token-one-aaaaaaaaaaaaaaaaaaaaaaaa')$$, '42501', 'invite_link_used', 'a used link works for nobody else');
select extensions.throws_ok($$select public.revoke_founder_team_invite_link((select id from public.founder_team_invite_links limit 1))$$, '42501', null, 'only team members can withdraw a link');

select * from extensions.finish();
rollback;
