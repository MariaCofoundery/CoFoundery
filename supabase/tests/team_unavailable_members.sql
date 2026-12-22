\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(8);

-- "Gerade nicht verfuegbar" im Team (20270702120000): Nur andere Mitglieder desselben Teams erfahren, dass jemand
-- gesperrt ist, ohne Grund oder Dauer. is_account_restricted ist fuer normale Konten nicht mehr aufrufbar.
--   A und B im Team, B gesperrt; C ausserhalb; A2 zweites Mitglied ohne Sperre.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now(), now()
from (values
  ('fe00000a-0000-4000-8000-000000000000'::uuid, 'ua@example.com'),
  ('fe00000b-0000-4000-8000-000000000000'::uuid, 'ub@example.com'),
  ('fe00000c-0000-4000-8000-000000000000'::uuid, 'uc@example.com'),
  ('fe00000d-0000-4000-8000-000000000000'::uuid, 'ud@example.com')
) v(id, email);
insert into public.founder_teams (id, name, team_context) values ('fe0000ee-0000-4000-8000-000000000000', 'Team U', 'existing_team');
insert into public.founder_team_members (team_id, user_id) values
  ('fe0000ee-0000-4000-8000-000000000000', 'fe00000a-0000-4000-8000-000000000000'),
  ('fe0000ee-0000-4000-8000-000000000000', 'fe00000b-0000-4000-8000-000000000000'),
  ('fe0000ee-0000-4000-8000-000000000000', 'fe00000d-0000-4000-8000-000000000000');

select ok(not has_function_privilege('authenticated', 'public.is_account_restricted(uuid)', 'execute'), 'Sperrstatus fremder Konten ist nicht abfragbar');
select ok(not has_function_privilege('anon', 'public.get_team_unavailable_members(uuid)', 'execute'), 'anon: nichts');

set local role authenticated;
set local request.jwt.claims = '{"sub":"fe00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_team_unavailable_members('fe0000ee-0000-4000-8000-000000000000'), '[]'::jsonb, 'ohne Sperre: niemand');
reset role;

insert into public.moderation_actions (id, user_id, level, kind, reason, message, status, ends_at, created_at)
values ('fe0000ff-0000-4000-8000-000000000000', 'fe00000b-0000-4000-8000-000000000000', 4, 'suspension',
        'Wiederholt abwertende Nachrichten.', 'Dein Konto ist fuer zwei Wochen gesperrt, weil du andere abgewertet hast.',
        'active', now() + interval '14 days', now());
insert into public.account_restrictions (user_id, kind, until, action_id)
values ('fe00000b-0000-4000-8000-000000000000', 'suspended', now() + interval '14 days', 'fe0000ff-0000-4000-8000-000000000000');

set local role authenticated;
set local request.jwt.claims = '{"sub":"fe00000a-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_team_unavailable_members('fe0000ee-0000-4000-8000-000000000000'), '["fe00000b-0000-4000-8000-000000000000"]'::jsonb, 'Teammitglied sieht: B gerade nicht verfuegbar');
select throws_ok($$ select public.is_account_restricted('fe00000b-0000-4000-8000-000000000000') $$, '42501', null, 'direkte Abfrage abgewiesen');
set local request.jwt.claims = '{"sub":"fe00000d-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_team_unavailable_members('fe0000ee-0000-4000-8000-000000000000'), '["fe00000b-0000-4000-8000-000000000000"]'::jsonb, 'jedes andere Mitglied sieht es');
set local request.jwt.claims = '{"sub":"fe00000c-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_team_unavailable_members('fe0000ee-0000-4000-8000-000000000000'), '[]'::jsonb, 'Aussenstehende erfahren nichts');
set local request.jwt.claims = '{"sub":"fe00000b-0000-4000-8000-000000000000","role":"authenticated"}';
select is(public.get_team_unavailable_members('fe0000ee-0000-4000-8000-000000000000'), '[]'::jsonb, 'nie ueber sich selbst');
reset role;

select * from finish();
rollback;
