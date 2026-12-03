\set ON_ERROR_STOP on
-- Namensaenderung im Team (03.12.2026): die letzte Aenderung eines gesetzten Namens wird gemerkt (alter Name, wer, wann); der erste Name
-- und Namen beim Anlegen sind keine Aenderung; Fremde koennen nichts aendern; ohne Konto bleibt "wer" leer.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'name-note: %', label; end if; end $$;

-- 1, 2 = Mitglieder, 3 = Fremde.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000', ('e9b00000-0000-4000-8000-00000000000' || n)::uuid, 'authenticated', 'authenticated', 'nn' || n || '@example.com', '', now(), '{}', '{}', now(), now()
from generate_series(1, 3) n;
insert into public.founder_teams(id, team_context) values ('e9b00000-0000-4000-8000-0000000000b0', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
  ('e9b00000-0000-4000-8000-0000000000b0','e9b00000-0000-4000-8000-000000000001'),
  ('e9b00000-0000-4000-8000-0000000000b0','e9b00000-0000-4000-8000-000000000002');

create function pg_temp.act(n integer) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', ('e9b00000-0000-4000-8000-00000000000' || n)::uuid, 'role', 'authenticated')::text, true) $$;
create function pg_temp.try(n integer, stmt text) returns text language plpgsql as $$
begin perform pg_temp.act(n); execute 'set local role authenticated'; execute stmt; execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm; end $$;
create function pg_temp.note() returns text language sql as $$
  select coalesce(name_previous, '-') || '|' || coalesce(name_changed_by::text, '-') || '|' || (name_changed_at is not null)::text from public.founder_teams where id = 'e9b00000-0000-4000-8000-0000000000b0' $$;

-- A) Der erste Name ist keine Aenderung.
select pg_temp.ok(pg_temp.try(1, $q$select public.rename_founder_team('e9b00000-0000-4000-8000-0000000000b0', 'Hebammen-App')$q$) is null, 'A: member names the team');
select pg_temp.ok(pg_temp.note() = '-|-|false', 'A: the first name leaves no note');

-- B) Eine Aenderung merkt alten Namen und Person.
select pg_temp.ok(pg_temp.try(2, $q$select public.set_founder_team_details('e9b00000-0000-4000-8000-0000000000b0', 'Nachtschicht', null)$q$) is null, 'B: another member renames');
select pg_temp.ok(pg_temp.note() = 'Hebammen-App|e9b00000-0000-4000-8000-000000000002|true', 'B: old name, who and when are kept');

-- C) Gleicher Name: nichts aendert sich am Vermerk.
select pg_temp.ok(pg_temp.try(1, $q$select public.rename_founder_team('e9b00000-0000-4000-8000-0000000000b0', 'Nachtschicht')$q$) is null, 'C: same name again');
select pg_temp.ok(pg_temp.note() = 'Hebammen-App|e9b00000-0000-4000-8000-000000000002|true', 'C: an unchanged name does not overwrite the note');

-- D) Name zuruecknehmen ist eine Aenderung; danach ein neuer Name ist wieder der erste (kein Vermerk).
select pg_temp.ok(pg_temp.try(1, $q$select public.rename_founder_team('e9b00000-0000-4000-8000-0000000000b0', null)$q$) is null, 'D: name taken back');
select pg_temp.ok(pg_temp.note() = 'Nachtschicht|e9b00000-0000-4000-8000-000000000001|true', 'D: taking the name back is a change');
select pg_temp.ok(pg_temp.try(2, $q$select public.rename_founder_team('e9b00000-0000-4000-8000-0000000000b0', 'Neu')$q$) is null, 'D: named again');
select pg_temp.ok(pg_temp.note() = '-|-|false', 'D: naming a team without a name is not a change');

-- E) Fremde koennen nicht umbenennen, der Vermerk bleibt.
select pg_temp.ok(pg_temp.try(3, $q$select public.rename_founder_team('e9b00000-0000-4000-8000-0000000000b0', 'Fremd')$q$) like '%team_not_found%', 'E: outsiders cannot rename');

-- F) Konto geloescht: der Vermerk bleibt, die Person nicht.
select pg_temp.ok(pg_temp.try(1, $q$select public.rename_founder_team('e9b00000-0000-4000-8000-0000000000b0', 'Zwei')$q$) is null, 'F: renamed once more');
delete from public.founder_team_members where user_id = 'e9b00000-0000-4000-8000-000000000001';
delete from auth.users where id = 'e9b00000-0000-4000-8000-000000000001';
select pg_temp.ok(pg_temp.note() = 'Neu|-|true', 'F: the note stays without the person');

select extensions.pass('team name change note');
select * from extensions.finish();
rollback;
