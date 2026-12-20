\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(9);

-- Notizblock der Begleitung (20270622120000): drei Sichtbarkeiten, nur ueber Funktionen.
-- Org mit Inhaberin O (darf Notizen fuehren), Coach C (zugeordnet), Fremde X; Team T mit F1 und F2; Programm P aktiv.

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', now(), '{}', '{}', now(), now()
from (values ('f8000001-0000-4000-8000-000000000000'::uuid, 'notes-o@example.com'), ('f8000002-0000-4000-8000-000000000000'::uuid, 'notes-c@example.com'),
             ('f8000003-0000-4000-8000-000000000000'::uuid, 'notes-x@example.com'), ('f8000004-0000-4000-8000-000000000000'::uuid, 'notes-f1@example.com'),
             ('f8000005-0000-4000-8000-000000000000'::uuid, 'notes-f2@example.com')) v(id, email);
insert into public.advisor_orgs (id, name) values ('f8100001-0000-4000-8000-000000000000', 'Notes Org');
insert into public.advisor_org_members (org_id, user_id, role, status) values
 ('f8100001-0000-4000-8000-000000000000', 'f8000001-0000-4000-8000-000000000000', 'owner', 'active'),
 ('f8100001-0000-4000-8000-000000000000', 'f8000002-0000-4000-8000-000000000000', 'advisor', 'active');
insert into public.founder_teams (id, name, team_context) values ('f8200001-0000-4000-8000-000000000000', 'Notes Team', 'pre_founder');
insert into public.founder_team_members (team_id, user_id) values ('f8200001-0000-4000-8000-000000000000', 'f8000004-0000-4000-8000-000000000000'), ('f8200001-0000-4000-8000-000000000000', 'f8000005-0000-4000-8000-000000000000');
insert into public.team_programs (id, org_id, team_id, status, activated_at, solo_confirmed_at) values ('f8300001-0000-4000-8000-000000000000', 'f8100001-0000-4000-8000-000000000000', 'f8200001-0000-4000-8000-000000000000', 'active', now(), now());
insert into public.team_program_contacts (program_id, advisor_user_id) values ('f8300001-0000-4000-8000-000000000000', 'f8000002-0000-4000-8000-000000000000');

-- O schreibt drei Zettel: nur ich, Begleitung, Team.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f8000001-0000-4000-8000-000000000000","role":"authenticated"}';
select public.save_program_note(null, 'f8300001-0000-4000-8000-000000000000', 'privat', 'A', 'me');
select public.save_program_note(null, 'f8300001-0000-4000-8000-000000000000', 'intern', 'B', 'org');
select public.save_program_note(null, 'f8300001-0000-4000-8000-000000000000', 'fuers Team', 'C', 'team');
select extensions.is(jsonb_array_length(public.list_program_notes('f8300001-0000-4000-8000-000000000000')), 3, 'the author sees all own notes');

set local request.jwt.claims = '{"sub":"f8000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select count(*)::int from jsonb_array_elements(public.list_program_notes('f8300001-0000-4000-8000-000000000000')) e where e->>'visibility' = 'me'), 0,
  'the assigned coach never sees someone else''s private note');
select extensions.is(jsonb_array_length(public.list_program_notes('f8300001-0000-4000-8000-000000000000')), 2, 'the coach sees support-team and team notes');
select extensions.throws_ok($$select public.set_program_note_state((select id from public.program_notes where body = 'intern'), 'team', null)$$, '42501', null,
  'only the author can change a note');

set local request.jwt.claims = '{"sub":"f8000003-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is(jsonb_array_length(public.list_program_notes(null)), 0, 'someone outside the programme sees nothing');
select extensions.throws_ok($$select public.save_program_note(null, 'f8300001-0000-4000-8000-000000000000', 'x', null, 'me')$$, '42501', null, 'and cannot write notes');

set local request.jwt.claims = '{"sub":"f8000004-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.is((select string_agg(e->>'body', ',') from jsonb_array_elements(public.get_team_program_notes('f8200001-0000-4000-8000-000000000000')) e), 'fuers Team',
  'the team sees only the team note');
select extensions.is((select count(*)::int from public.in_app_notices where kind = 'program_note_shared' and recipient_user_id = auth.uid()), 1,
  'and got one message for it');
reset role;

-- Programmende: alle Zettel weg.
update public.team_programs set status = 'ended', ended_at = now() where id = 'f8300001-0000-4000-8000-000000000000';
select extensions.is((select count(*)::int from public.program_notes where program_id = 'f8300001-0000-4000-8000-000000000000'), 0, 'ending the programme deletes all notes');

select * from extensions.finish();
rollback;
