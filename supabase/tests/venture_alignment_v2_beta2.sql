\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(17);

-- ---------------------------------------------------------------------------
-- Venture Alignment v2 (Beta 2), 07.12.2026: neue Fassung der Vorhaben-Fragen
-- ---------------------------------------------------------------------------
-- A und B sind Mitglieder von T1. A hat Beta 1 abgegeben und geteilt, B Beta 2.
-- Vergleichbar ist nur die exakt gleiche Fassung; Pflicht sind 22 Fragen, die Anschlussfragen C08/C10/C11 nicht.

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
('00000000-0000-0000-0000-000000000000','f7000001-0000-4000-8000-000000000000','authenticated','authenticated','beta2-0@example.com','',now(),'{}','{}',now(),now()),
('00000000-0000-0000-0000-000000000000','f7000002-0000-4000-8000-000000000000','authenticated','authenticated','beta2-1@example.com','',now(),'{}','{}',now(),now());
insert into public.profiles (user_id, roles, display_name) values
 ('f7000001-0000-4000-8000-000000000000',array['founder'],'Anna'),('f7000002-0000-4000-8000-000000000000',array['founder'],'Ben')
on conflict (user_id) do update set roles=excluded.roles, display_name=excluded.display_name;
insert into public.founder_teams(id,name,team_context) values ('f7100001-0000-4000-8000-000000000001','T1','pre_founder');
insert into public.founder_team_members(team_id,user_id) values
 ('f7100001-0000-4000-8000-000000000001','f7000001-0000-4000-8000-000000000000'),('f7100001-0000-4000-8000-000000000001','f7000002-0000-4000-8000-000000000000');

-- Die 22 Pflichtfragen der Beta 2 (Vorhaben ist schon die Haupttätigkeit: keine Anschlussfragen).
create function pg_temp.beta2_required(p_id uuid) returns void language sql as $f$
 insert into public.alignment_answers (assessment_id, block_id, answer_format, value)
 select p_id, b, 'single_choice', jsonb_build_object('optionId', b || '_o1')
 from unnest(array['Z01','Z03','F01','F02','A01','A02','C07','C09','C05','C06','C04','M01','M02','T01','T02','E01','E02','N01']) b;
 insert into public.alignment_answers (assessment_id, block_id, answer_format, value) values
  (p_id,'Z02','multi_choice','{"optionIds":["Z02_o1"]}'),(p_id,'O01','multi_choice','{"optionIds":["O01_o2"]}'),
  (p_id,'E03','multi_choice','{"optionIds":["E03_o2"]}'),(p_id,'M03','number_range','{"number":6,"unit":"Monate"}');
$f$;

select extensions.is(public.current_venture_instrument(), 'venture-alignment-v2-beta2', 'the program reads Beta 2 as the current venture version');
select extensions.is((select status from public.instruments where id = 'venture-alignment-v2-beta2'), 'draft', 'the Beta 2 instrument exists');
select extensions.ok((select required_block_ids <@ team_visible_block_ids and cardinality(required_block_ids) = 22
  from public.assessment_share_instruments where instrument_id = 'venture-alignment-v2-beta2'), 'Beta 2 requires 22 questions, all of them shared with the team');
select extensions.ok((select not ('M01p' = any(team_visible_block_ids)) and not ('M02p' = any(team_visible_block_ids)) and 'M01p' = any(allowed_block_ids)
  from public.assessment_share_instruments where instrument_id = 'venture-alignment-v2-beta2'), 'the private amounts are storable but never team-visible');
select extensions.ok((select array['C08','C10','C11'] <@ team_visible_block_ids and not (array['C08','C10','C11'] && required_block_ids)
  from public.assessment_share_instruments where instrument_id = 'venture-alignment-v2-beta2'), 'follow-ups by starting point are team-visible but not required');
select extensions.ok((select not (array['C01','C02','C03'] && allowed_block_ids)
  from public.assessment_share_instruments where instrument_id = 'venture-alignment-v2-beta2'), 'the Beta 1 hours and main-occupation questions do not exist in Beta 2');
select extensions.ok((select cardinality(required_block_ids) = 19 from public.assessment_share_instruments where instrument_id = 'venture-alignment-v2-beta1'), 'Beta 1 stays unchanged');

-- A: Beta 1 abgegeben und geteilt (wie vor dem Wechsel).
set local role authenticated;
set local request.jwt.claims = '{"sub":"f7000001-0000-4000-8000-000000000000","role":"authenticated"}';
insert into public.assessments(id,user_id,module,instrument_id,venture_id) values ('f7200001-0000-4000-8000-000000000000','f7000001-0000-4000-8000-000000000000','venture_alignment','venture-alignment-v2-beta1','f7100001-0000-4000-8000-000000000001');
reset role;
insert into public.alignment_answers (assessment_id, block_id, answer_format, value)
select 'f7200001-0000-4000-8000-000000000000', b, 'single_choice', jsonb_build_object('optionId', b || '_o1')
from unnest(array['Z01','Z03','F01','F02','C04','M01','M02','T01','T02','E01','E02','N01']) b;
insert into public.alignment_answers (assessment_id, block_id, answer_format, value) values
 ('f7200001-0000-4000-8000-000000000000','Z02','multi_choice','{"optionIds":["Z02_o1"]}'),('f7200001-0000-4000-8000-000000000000','O01','multi_choice','{"optionIds":["O01_o2"]}'),
 ('f7200001-0000-4000-8000-000000000000','E03','multi_choice','{"optionIds":["E03_o2"]}'),('f7200001-0000-4000-8000-000000000000','C03','multi_choice','{"optionIds":["C03_o2"]}'),
 ('f7200001-0000-4000-8000-000000000000','C01','number_range','{"number":20,"unit":"Stunden pro Woche"}'),('f7200001-0000-4000-8000-000000000000','C02','number_range','{"number":20,"unit":"Stunden pro Woche"}'),
 ('f7200001-0000-4000-8000-000000000000','M03','number_range','{"number":6,"unit":"Monate"}');
set local role authenticated;
set local request.jwt.claims = '{"sub":"f7000001-0000-4000-8000-000000000000","role":"authenticated"}';
update public.assessments set submitted_at = now() where id = 'f7200001-0000-4000-8000-000000000000';
select public.set_assessment_team_share('f7200001-0000-4000-8000-000000000000', true);

-- A beginnt Beta 2 neben der abgegebenen Beta 1.
select extensions.lives_ok($$insert into public.assessments(id,user_id,module,instrument_id,venture_id) values ('f7200002-0000-4000-8000-000000000000','f7000001-0000-4000-8000-000000000000','venture_alignment','venture-alignment-v2-beta2','f7100001-0000-4000-8000-000000000001')$$,
  'a Beta 2 draft can start next to a submitted Beta 1');
select extensions.throws_ok($$insert into public.alignment_answers(assessment_id,block_id,answer_format,value) values ('f7200002-0000-4000-8000-000000000000','C01','number_range','{"number":20,"unit":"Stunden pro Woche"}')$$,
  '23514', null, 'a Beta 1 hours answer is rejected in Beta 2 (no silent carry-over of a changed question)');
select extensions.lives_ok($$insert into public.alignment_answers(assessment_id,block_id,answer_format,value) values ('f7200002-0000-4000-8000-000000000000','C08','single_choice','{"optionId":"C08_o5"}')$$,
  'a follow-up by starting point is storable');
select extensions.throws_ok($$update public.assessments set submitted_at = now() where id='f7200002-0000-4000-8000-000000000000'$$,
  '23514', null, 'without the 22 required questions there is no submission');
reset role;

-- B: Beta 2 abgegeben und geteilt.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f7000002-0000-4000-8000-000000000000","role":"authenticated"}';
insert into public.assessments(id,user_id,module,instrument_id,venture_id) values ('f7200003-0000-4000-8000-000000000000','f7000002-0000-4000-8000-000000000000','venture_alignment','venture-alignment-v2-beta2','f7100001-0000-4000-8000-000000000001');
reset role;
select pg_temp.beta2_required('f7200003-0000-4000-8000-000000000000');
set local role authenticated;
set local request.jwt.claims = '{"sub":"f7000002-0000-4000-8000-000000000000","role":"authenticated"}';
select extensions.lives_ok($$update public.assessments set submitted_at = now() where id='f7200003-0000-4000-8000-000000000000'$$,
  'the 22 required questions are enough when the follow-ups do not apply');
select public.set_assessment_team_share('f7200003-0000-4000-8000-000000000000', true);
select extensions.is(public.get_assessment_team_comparison('f7100001-0000-4000-8000-000000000001','venture-alignment-v2-beta2')->>'status', 'not_ready',
  'Beta 1 and Beta 2 are never compared: the team waits until everybody has shared Beta 2');
reset role;

-- A gibt Beta 2 ab und teilt: jetzt ist der Vergleich da, mit der Anschlussfrage, ohne private Beträge.
select pg_temp.beta2_required('f7200002-0000-4000-8000-000000000000');
update public.alignment_answers set value = '{"optionId":"A02_o2"}' where assessment_id = 'f7200002-0000-4000-8000-000000000000' and block_id = 'A02';
insert into public.alignment_answers (assessment_id, block_id, answer_format, value) values
 ('f7200002-0000-4000-8000-000000000000','C10','multi_choice','{"optionIds":["C10_o2"]}'),('f7200002-0000-4000-8000-000000000000','C11','single_choice','{"optionId":"C11_o2"}'),
 ('f7200002-0000-4000-8000-000000000000','M01p','money_range','{"amount":3000,"currency":"EUR"}');
set local role authenticated;
set local request.jwt.claims = '{"sub":"f7000001-0000-4000-8000-000000000000","role":"authenticated"}';
update public.assessments set submitted_at = now() where id = 'f7200002-0000-4000-8000-000000000000';
select public.set_assessment_team_share('f7200002-0000-4000-8000-000000000000', true);
select extensions.is(public.get_assessment_team_comparison('f7100001-0000-4000-8000-000000000001','venture-alignment-v2-beta2')->>'status', 'ready',
  'once everybody has shared Beta 2, the comparison is there');
select extensions.ok(public.get_assessment_team_comparison('f7100001-0000-4000-8000-000000000001','venture-alignment-v2-beta2')::text like '%C11_o2%',
  'the follow-ups by starting point reach the team');
select extensions.ok(not (public.get_assessment_team_comparison('f7100001-0000-4000-8000-000000000001','venture-alignment-v2-beta2')::text like '%M01p%'),
  'the private amount never reaches the team');
select extensions.is((select count(*)::int from public.assessment_team_shares where owner_user_id = 'f7000001-0000-4000-8000-000000000000' and revoked_at is null), 2,
  'sharing Beta 2 does not touch the Beta 1 share (one active share per person, team and version)');
reset role;

select * from extensions.finish();
rollback;
