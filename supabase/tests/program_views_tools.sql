\set ON_ERROR_STOP on

begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(21);

-- Accelerator-Programm, Schritt 1b: Werte, Vorhaben, Vorhaben-Vergleich und die Werkzeuge des Teams. Der Accelerator sieht nie
-- mehr als das Team: nur Abgeschlossenes, keine privaten Betraege, keine Einzelantworten im Check-in, nur Bereiche auf der Liste
-- und auf der Zustimmung jedes Mitglieds.

insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000',('a6000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated','pt-'||n||'@example.test','',now(),'{}','{}',now(),now()
from generate_series(1,5) n;
-- 1 Leitung, 2 Mitglied der Organisation ohne Zuordnung, 3 fremde Leitung, 4 Anna, 5 Ben.
create function pg_temp.u(n integer) returns uuid language sql as $$ select ('a6000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated')::text,true)
$$;
insert into public.profiles(user_id,display_name,roles) values
(pg_temp.u(4),'Anna',array['founder']),(pg_temp.u(5),'Ben',array['founder'])
on conflict(user_id) do update set display_name=excluded.display_name, roles=excluded.roles;

-- Ruft eine Lesefunktion als Person n auf; liefert das Ergebnis oder {"denied":true}.
create function pg_temp.call(n integer, q text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
 perform pg_temp.act(n); execute 'set local role authenticated';
 execute q into r;
 execute 'reset role'; return r;
exception when insufficient_privilege then execute 'reset role'; return jsonb_build_object('denied', true);
end $$;

insert into public.advisor_orgs(id, name) values
('a6000000-0000-4000-8000-0000000000a0', 'Beispiel-Accelerator'), ('a6000000-0000-4000-8000-0000000000a1', 'Fremd');
insert into public.advisor_org_members(org_id, user_id, role, status) values
('a6000000-0000-4000-8000-0000000000a0', pg_temp.u(1), 'owner', 'active'),
('a6000000-0000-4000-8000-0000000000a0', pg_temp.u(2), 'advisor', 'active'),
('a6000000-0000-4000-8000-0000000000a1', pg_temp.u(3), 'owner', 'active');
insert into public.founder_teams(id, name, team_context) values ('a6000000-0000-4000-8000-0000000000b0', 'Pflegeleicht', 'existing_team');
insert into public.founder_team_members(team_id, user_id) values
('a6000000-0000-4000-8000-0000000000b0', pg_temp.u(4)), ('a6000000-0000-4000-8000-0000000000b0', pg_temp.u(5));

-- Werte von Anna.
insert into public.person_values(user_id, slot, value_key) values (pg_temp.u(4),1,'ehrlichkeit'),(pg_temp.u(4),2,'verantwortung'),(pg_temp.u(4),3,'lernen');

-- Vorhaben: Anna und Ben geben ab (Anna mit privatem Betrag), noch nicht mit dem Team geteilt.
create function pg_temp.beta(n integer, id uuid, m01p int) returns void language plpgsql as $f$
begin
 perform pg_temp.act(n); execute 'set local role authenticated';
 insert into public.assessments (id, user_id, module, instrument_id, venture_id)
  values (id, pg_temp.u(n), 'venture_alignment', 'venture-alignment-v2-beta2', 'a6000000-0000-4000-8000-0000000000b0');
 insert into public.alignment_answers (assessment_id, block_id, answer_format, value) values
  (id,'Z01','single_choice','{"optionId":"Z01_o1"}'),(id,'Z02','multi_choice','{"optionIds":["Z02_o1"]}'),
  (id,'Z03','single_choice','{"optionId":"Z03_o1"}'),(id,'F01','single_choice','{"optionId":"F01_o1"}'),
  (id,'F02','single_choice','{"optionId":"F02_o1"}'),(id,'O01','multi_choice','{"optionIds":["O01_o2"]}'),
  (id,'A01','single_choice','{"optionId":"A01_o1"}'),(id,'A02','single_choice','{"optionId":"A02_o1"}'),
  (id,'C07','single_choice','{"optionId":"C07_o5"}'),(id,'C09','single_choice','{"optionId":"C09_o4"}'),
  (id,'C05','single_choice','{"optionId":"C05_o2"}'),(id,'C06','single_choice','{"optionId":"C06_o2"}'),
  (id,'C04','single_choice','{"optionId":"C04_o1"}'),
  (id,'M01','single_choice','{"optionId":"M01_o1"}'),(id,'M02','single_choice','{"optionId":"M02_o2"}'),
  (id,'M03','number_range','{"number":6,"unit":"Monate"}'),(id,'T01','single_choice','{"optionId":"T01_o2"}'),
  (id,'T02','single_choice','{"optionId":"T02_o2"}'),(id,'E01','single_choice','{"optionId":"E01_o3"}'),
  (id,'E02','single_choice','{"optionId":"E02_o1"}'),(id,'E03','multi_choice','{"optionIds":["E03_o2"]}'),
  (id,'N01','single_choice','{"optionId":"N01_o2"}');
 if m01p is not null then
  insert into public.alignment_answers (assessment_id, block_id, answer_format, value) values (id,'M01p','money_range', jsonb_build_object('amount', m01p, 'currency', 'EUR'));
 end if;
 update public.assessments set submitted_at = now() where assessments.id = beta.id;
 execute 'reset role';
end $f$;
select pg_temp.beta(4, 'a6000000-0000-4000-8000-0000000000c4', 5000);
select pg_temp.beta(5, 'a6000000-0000-4000-8000-0000000000c5', null);

-- Finanzierungs-Check: eine Runde komplett, eine nur von Anna abgegeben.
insert into public.team_financing_items(team_id, item_key, status) values ('a6000000-0000-4000-8000-0000000000b0','roles_defined','done');
insert into public.team_financing_alignments(id, team_id, status, started_at) values
('a6000000-0000-4000-8000-0000000000d1','a6000000-0000-4000-8000-0000000000b0','closed', now() - interval '20 days'),
('a6000000-0000-4000-8000-0000000000d2','a6000000-0000-4000-8000-0000000000b0','open', now());
insert into public.team_financing_alignment_answers(alignment_id, user_id, question_key, answer) values
('a6000000-0000-4000-8000-0000000000d1', pg_temp.u(4), 'pace', 'a'), ('a6000000-0000-4000-8000-0000000000d1', pg_temp.u(5), 'pace', 'b'),
('a6000000-0000-4000-8000-0000000000d2', pg_temp.u(4), 'pace', 'c');
insert into public.team_financing_alignment_submissions(alignment_id, user_id) values
('a6000000-0000-4000-8000-0000000000d1', pg_temp.u(4)), ('a6000000-0000-4000-8000-0000000000d1', pg_temp.u(5)),
('a6000000-0000-4000-8000-0000000000d2', pg_temp.u(4));

-- Check-in: eine Runde komplett, eine offen.
insert into public.team_check_ins(id, team_id, status, started_at, closed_at) values
('a6000000-0000-4000-8000-0000000000e1','a6000000-0000-4000-8000-0000000000b0','closed', now() - interval '10 days', now() - interval '9 days'),
('a6000000-0000-4000-8000-0000000000e2','a6000000-0000-4000-8000-0000000000b0','open', now(), null);
insert into public.team_check_in_topics(id, check_in_id, position, custom_text) values
('a6000000-0000-4000-8000-0000000000f1','a6000000-0000-4000-8000-0000000000e1',1,'Wer macht den Vertrieb?'),
('a6000000-0000-4000-8000-0000000000f2','a6000000-0000-4000-8000-0000000000e2',1,'Offene Runde');
insert into public.team_check_in_answers(check_in_id, topic_id, user_id, answer, note) values
('a6000000-0000-4000-8000-0000000000e1','a6000000-0000-4000-8000-0000000000f1', pg_temp.u(4), 'same', 'nur fuers Team'),
('a6000000-0000-4000-8000-0000000000e1','a6000000-0000-4000-8000-0000000000f1', pg_temp.u(5), 'talk', 'auch nur fuers Team'),
('a6000000-0000-4000-8000-0000000000e2','a6000000-0000-4000-8000-0000000000f2', pg_temp.u(4), 'talk', '');
insert into public.team_check_in_submissions(check_in_id, user_id) values
('a6000000-0000-4000-8000-0000000000e1', pg_temp.u(4)), ('a6000000-0000-4000-8000-0000000000e1', pg_temp.u(5)),
('a6000000-0000-4000-8000-0000000000e2', pg_temp.u(4));

-- Testprojekt des Paars Anna und Ben, Abschluss von beiden abgegeben.
insert into public.relationships(id, user_a_id, user_b_id, founder_team_id) values ('a6000000-0000-4000-8000-0000000000e9', pg_temp.u(4), pg_temp.u(5), 'a6000000-0000-4000-8000-0000000000b0');
insert into public.relationship_test_projects(id, relationship_id, title, task, status, started_at, ends_at) values
('a6000000-0000-4000-8000-0000000000ea','a6000000-0000-4000-8000-0000000000e9','Zehn Interviews','Mit Pflegeleitungen sprechen','active', now() - interval '14 days', now());
insert into public.relationship_test_project_responses(project_id, user_id, phase, outcome) values
('a6000000-0000-4000-8000-0000000000ea', pg_temp.u(4), 'closing', 'continue'), ('a6000000-0000-4000-8000-0000000000ea', pg_temp.u(5), 'closing', 'found_team');

-- Programm mit allem ausser Arbeitsweise.
select pg_temp.act(1);
set local role authenticated;
select public.create_team_program_code('a6000000-0000-4000-8000-0000000000a0','PTMXTX22','Werkzeuge',5,30, now() + interval '6 months', false,
  array['values','venture','venture_compare','financing','checkin','testproject']);
reset role;
select pg_temp.act(4);
set local role authenticated;
create temp table prog as select public.start_team_program_by_code('ptmxtx22','a6000000-0000-4000-8000-0000000000b0') as id;
reset role;
grant select on prog to authenticated;

select extensions.ok((pg_temp.call(1, $$select public.get_program_team_financing('a6000000-0000-4000-8000-0000000000b0')$$)->>'denied')::boolean,
  'before everybody consented the financing check stays closed');

select pg_temp.act(5);
set local role authenticated;
select public.consent_team_program((select id from prog));
reset role;

select extensions.is((pg_temp.call(1, $$select jsonb_agg(v) from public.get_program_person_values('a6000000-0000-4000-8000-000000000004') v$$)->0->>'value_key'), 'ehrlichkeit',
  'the leadership reads Anna''s values in her own order');
select extensions.ok((pg_temp.call(3, $$select jsonb_agg(v) from public.get_program_person_values('a6000000-0000-4000-8000-000000000004') v$$)->>'denied')::boolean,
  'a foreign organisation reads no values');
select extensions.ok((pg_temp.call(2, $$select jsonb_agg(v) from public.get_program_person_values('a6000000-0000-4000-8000-000000000004') v$$)->>'denied')::boolean,
  'an organisation member who is not assigned reads no values');

select extensions.is(pg_temp.call(1, $$select public.get_program_person_venture('a6000000-0000-4000-8000-000000000004','a6000000-0000-4000-8000-0000000000b0')$$), null,
  'before Anna shares her venture answers with the team, the program sees nothing (never more than the team)');

select extensions.is(pg_temp.call(1, $$select public.get_assessment_team_comparison('a6000000-0000-4000-8000-0000000000b0','venture-alignment-v2-beta2')$$)->>'status', 'not_ready',
  'the venture comparison waits until everybody shared with the team');
select pg_temp.act(4); set local role authenticated; select public.set_assessment_team_share('a6000000-0000-4000-8000-0000000000c4', true); reset role;
select pg_temp.act(5); set local role authenticated; select public.set_assessment_team_share('a6000000-0000-4000-8000-0000000000c5', true); reset role;
select extensions.is(jsonb_array_length(pg_temp.call(1, $$select public.get_program_person_venture('a6000000-0000-4000-8000-000000000004','a6000000-0000-4000-8000-0000000000b0')$$)->'answers'), 22,
  'the leadership reads Anna''s submitted venture answers (Beta 2: the 22 questions for someone whose venture is already the main occupation)');
select extensions.ok(not (pg_temp.call(1, $$select public.get_program_person_venture('a6000000-0000-4000-8000-000000000004','a6000000-0000-4000-8000-0000000000b0')$$)::text like '%M01p%'),
  'private amounts never reach the program');
select extensions.is(pg_temp.call(1, $$select public.get_assessment_team_comparison('a6000000-0000-4000-8000-0000000000b0','venture-alignment-v2-beta2')$$)->>'status', 'ready',
  'then the program reads the venture comparison');
select extensions.ok(not (pg_temp.call(1, $$select public.get_assessment_team_comparison('a6000000-0000-4000-8000-0000000000b0','venture-alignment-v2-beta2')$$)::text like '%M01p%'),
  'the comparison carries no private amounts');
select extensions.is(pg_temp.call(1, $$select public.get_assessment_team_comparison('a6000000-0000-4000-8000-0000000000b0','venture-alignment-v2-beta1')$$), null,
  'since 07.12.2026 the program reads only the current venture version (Beta 2), never Beta 1');
select extensions.is(pg_temp.call(1, $$select public.get_assessment_team_comparison('a6000000-0000-4000-8000-0000000000b0','venture-tradeoffs-v1')$$), null,
  'the trade-offs comparison is not part of the program');
select extensions.is(pg_temp.call(1, $$select public.get_workstyle_product_profile('a6000000-0000-4000-8000-000000000004')$$), null,
  'the work profile stays closed when it is not on the list');

select extensions.is(jsonb_array_length(pg_temp.call(1, $$select public.get_program_team_financing('a6000000-0000-4000-8000-0000000000b0')$$)->'alignments'), 1,
  'only alignments everybody submitted reach the program');
select extensions.is(pg_temp.call(1, $$select public.get_program_team_financing('a6000000-0000-4000-8000-0000000000b0')$$)->'items'->0->>'status', 'done',
  'the financing checklist is readable');

select extensions.is(jsonb_array_length(pg_temp.call(1, $$select public.get_program_team_check_ins('a6000000-0000-4000-8000-0000000000b0')$$)->'rounds'), 1,
  'only complete check-in rounds reach the program');
select extensions.ok(
  (pg_temp.call(1, $$select public.get_program_team_check_ins('a6000000-0000-4000-8000-0000000000b0')$$)->'rounds'->0->'topics'->0->>'talk')::int = 1
  and not (pg_temp.call(1, $$select public.get_program_team_check_ins('a6000000-0000-4000-8000-0000000000b0')$$)::text like '%nur fuers Team%'),
  'check-in topics are summarised, without notes or individual answers');

select extensions.is(jsonb_array_length(pg_temp.call(1, $$select public.get_program_team_test_projects('a6000000-0000-4000-8000-0000000000b0')$$)->'projects'->0->'phases'->0->'people'), 2,
  'the test project shows the closing once both submitted it');

select extensions.ok(
  (select (t->>'venture_compare')::boolean and (t->>'financing')::boolean and (t->>'testproject')::boolean and t->>'checkin_last' is not null
   from (select pg_temp.call(1, $$select public.get_program_team_checklist((select id from prog))$$)->'team' as t) x),
  'the checklist knows the state of the tools');

select extensions.ok((pg_temp.call(3, $$select public.get_program_team_test_projects('a6000000-0000-4000-8000-0000000000b0')$$)->>'denied')::boolean,
  'a foreign organisation reads no tools');

-- Eine Zustimmung ohne den Bereich (aeltere Fassung) schliesst ihn fuer das ganze Team.
update public.team_program_consents set views = array_remove(views, 'financing') where program_id=(select id from prog) and founder_user_id=pg_temp.u(5);
select extensions.ok((pg_temp.call(1, $$select public.get_program_team_financing('a6000000-0000-4000-8000-0000000000b0')$$)->>'denied')::boolean,
  'an area missing from one member''s consent stays closed for the team');

select * from extensions.finish();
rollback;
