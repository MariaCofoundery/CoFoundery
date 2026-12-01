\set ON_ERROR_STOP on
-- Emotionale Kompetenzen v1: eigene Tabellen, nur fuer die Person selbst, Block 8 nur mit Einwilligung.
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);
create function pg_temp.ok(c boolean,label text) returns void language plpgsql as $$ begin if c is not true then raise exception 'ec: %',label; end if; end $$;
create temp table ec_people(n integer primary key,person uuid,run uuid);
grant all on ec_people to authenticated;
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select '00000000-0000-0000-0000-000000000000',('ec000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated','ec-'||n||'@example.test','',now(),'{}','{}',now(),now() from generate_series(1,3)n;
insert into ec_people select n,('ec000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,null from generate_series(1,3)n;

create function pg_temp.person(n integer) returns uuid language sql as $$ select person from ec_people p where p.n=person.n $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.person(n),'role','authenticated')::text,true)
$$;
create function pg_temp.run(n integer) returns uuid language sql as $$ select run from ec_people p where p.n=run.n $$;
create function pg_temp.item(k text) returns public.ec_item_versions language sql as $$
 select * from public.ec_item_versions where instrument_id='founder-emotional-competence-v1' and item_key=k
$$;
create function pg_temp.start(n integer,p_new boolean default false) returns uuid language plpgsql as $$
declare id uuid;
begin
 perform pg_temp.act(n); execute 'set local role authenticated';
 id:=(public.start_emotional_competence(p_new)->'current'->>'run_id')::uuid;
 execute 'reset role';
 update ec_people set run=id where ec_people.n=start.n;
 return id;
end $$;
create function pg_temp.mine(n integer) returns jsonb language plpgsql as $$
declare r jsonb;
begin
 perform pg_temp.act(n); execute 'set local role authenticated';
 r:=public.get_my_emotional_competence(); execute 'reset role'; return r;
end $$;
-- Speichert als Person n im eigenen Durchgang (oder in p_run); liefert die Fehlermeldung oder null.
create function pg_temp.try_save(n integer,k text,scale integer,m_opt text,l_opt text,choice text,dno boolean default false,p_run uuid default null,version text default 'v1.0') returns text language plpgsql as $$
begin
 perform pg_temp.act(n); execute 'set local role authenticated';
 perform public.save_emotional_competence(coalesce(p_run,pg_temp.run(n)),k,version,scale,m_opt,l_opt,choice,dno);
 execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm;
end $$;
create function pg_temp.try_strain(n integer,consent boolean) returns text language plpgsql as $$
begin
 perform pg_temp.act(n); execute 'set local role authenticated';
 perform public.set_emotional_competence_strain(pg_temp.run(n),consent,'ec-strain-test');
 execute 'reset role'; return null;
exception when others then execute 'reset role'; return sqlerrm;
end $$;
-- Eine gueltige Standardantwort je Format.
create function pg_temp.save_default(n integer,i public.ec_item_versions) returns text language plpgsql as $$
declare f text:=i.definition->>'format';
begin
 return pg_temp.try_save(n,i.item_key,
  case f when 'agreement6' then 4 when 'frequency5' then 3 when 'recent5' then 3 end,
  case when f='most_least' then 'A' end, case when f='most_least' then 'B' end,
  case when f='care4' then 'very' end);
end $$;
-- Beantwortet alles bis vor `stop_at` (oder alles); vor Block 8 die Entscheidung `strain`.
create function pg_temp.answer_all(n integer,strain boolean,stop_at text default null) returns void language plpgsql as $$
declare i public.ec_item_versions; e text;
begin
 for i in select * from public.ec_item_versions where instrument_id='founder-emotional-competence-v1' order by position loop
  exit when i.item_key=stop_at;
  if i.item_key='BEL-01' then e:=pg_temp.try_strain(n,strain); if e is not null then raise exception 'strain %: %',n,e; end if; end if;
  continue when i.item_key ~ '^BEL-' and not strain;
  e:=pg_temp.save_default(n,i); if e is not null then raise exception 'save % %: %',n,i.item_key,e; end if;
 end loop;
end $$;

-- A) Fragen: 51, davon 23 Szenarien, Block 8 mit 4 Fragen am Stueck; eingefroren; Anonyme starten nichts.
select pg_temp.ok((select count(*) from public.ec_item_versions where instrument_id='founder-emotional-competence-v1')=51,'A: 51 items');
select pg_temp.ok((select count(*) from public.ec_item_versions where definition->>'format'='most_least')=23,'A: 23 scenarios');
select pg_temp.ok((select max(position)-min(position) from public.ec_item_versions where item_key ~ '^BEL-')=3,'A: block 8 contiguous');
select pg_temp.ok((select item_key from public.ec_item_versions where instrument_id='founder-emotional-competence-v1' order by position desc limit 1)='QC-04','A: care question last');
do $$ begin
 begin update public.ec_item_versions set position=position where item_key='WAHR-01';
   raise exception 'ec: A: items are immutable'; exception when others then if sqlerrm like 'ec:%' then raise; end if; end;
end $$;
select pg_temp.ok(not has_function_privilege('anon','public.start_emotional_competence(boolean)','execute'),'A: anon cannot start');
select pg_temp.ok(not has_table_privilege('authenticated','public.ec_answers','select')
  and not has_table_privilege('authenticated','public.ec_strain_answers','select')
  and not has_table_privilege('authenticated','public.ec_runs','insert'),'A: answers RPC-only, runs not writable');

-- B) Start: ein Durchgang, ein zweiter Start setzt fort.
select pg_temp.start(1);
select pg_temp.ok(pg_temp.start(1)=pg_temp.run(1),'B: second start resumes');
select pg_temp.ok((select count(*) from public.ec_runs where user_id=pg_temp.person(1))=1,'B: one run');

-- C) Antwortformen und Reihenfolge.
select pg_temp.ok(pg_temp.try_save(1,'WAHR-01',null,'A','A',null) like '%invalid_ec_most_least%','C: most and least must differ');
select pg_temp.ok(pg_temp.try_save(1,'WAHR-01',null,'E','A',null) like '%invalid_ec_most_least%','C: unknown option rejected');
select pg_temp.ok(pg_temp.try_save(1,'WAHR-01',3,null,null,null) like '%invalid_ec_most_least%','C: scenario needs two choices');
select pg_temp.ok(pg_temp.try_save(1,'WAHR-01',null,'B','C',null,false,null,'v9') like '%invalid_ec_item%','C: unknown version rejected');
select pg_temp.ok(pg_temp.try_save(1,'REG-01',4,null,null,null) like '%ec_previous_answer_required%','C: no skipping ahead');
select pg_temp.ok(pg_temp.try_save(1,'WAHR-01',null,'B','C',null) is null,'C: scenario saved');
select pg_temp.ok(pg_temp.try_save(1,'REG-01',7,null,null,null) like '%invalid_ec_scale%','C: agreement is 1-6');
select pg_temp.ok(pg_temp.try_save(1,'REG-01',6,null,null,null) is null,'C: agreement 6 accepted');
select pg_temp.ok(pg_temp.try_save(1,'KON-01',null,'B','D',null) is null,'C: KON-01 saved');
select pg_temp.ok(pg_temp.try_save(1,'FB-01',6,null,null,null) like '%invalid_ec_frequency%','C: frequency is 1-5');
select pg_temp.ok(pg_temp.try_save(1,'FB-01',null,null,null,null,true) is null,'C: did not occur allowed on FB-01');
select pg_temp.ok((select did_not_occur and scale_value is null from public.ec_answers where run_id=pg_temp.run(1) and item_key='FB-01'),'C: did not occur stored without a value');
-- Zurueckgehen ist erlaubt.
select pg_temp.ok(pg_temp.try_save(1,'WAHR-01',null,'C','B',null) is null,'C: going back allowed');

-- D) Block 8: ohne Entscheidung keine Frage ab Block 8; abgelehnt heisst keine Antworten dort.
select pg_temp.answer_all(1,false,'BEL-01');
select pg_temp.ok(pg_temp.try_save(1,'BEL-01',3,null,null,null) like '%ec_strain_decision_required%','D: decision required before block 8');
select pg_temp.ok(pg_temp.try_save(1,'QC-04',null,null,null,'very') like '%ec_strain_decision_required%','D: also for the final question');
select pg_temp.ok(pg_temp.try_strain(1,false) is null,'D: decline');
select pg_temp.ok(pg_temp.try_save(1,'BEL-01',3,null,null,null) like '%ec_strain_consent_required%','D: no strain answers after declining');
select pg_temp.ok((pg_temp.mine(1)->'current'->>'submitted_at') is null,'D: not complete before the final question');
select pg_temp.ok(pg_temp.try_save(1,'QC-04',null,null,null,'nope') like '%invalid_ec_choice%','D: care options are fixed');
select pg_temp.ok(pg_temp.try_save(1,'QC-04',null,null,null,'mostly') is null,'D: final question saved');
select pg_temp.ok((pg_temp.mine(1)->'submitted'->>'run_id')::uuid=pg_temp.run(1),'D: complete without block 8 when declined');
select pg_temp.ok(exists(select 1 from public.consent_events where user_id=pg_temp.person(1) and kind='ec_strain' and action='declined'),'D: decline logged');

-- E) Abgeschlossen ist unveraenderlich; identisch wiederholen geht.
select pg_temp.ok(pg_temp.try_save(1,'REG-01',5,null,null,null) like '%ec_completed_answer_immutable%','E: completed answers immutable');
select pg_temp.ok(pg_temp.try_save(1,'REG-01',4,null,null,null) is null,'E: identical resave allowed');
select pg_temp.ok(pg_temp.try_strain(1,true) like '%ec_strain_after_completion%','E: no consent after completion');

-- F) Einwilligung, Antworten, Widerruf loescht sofort - auch nach dem Abschluss.
select pg_temp.start(2);
select pg_temp.answer_all(2,true);
select pg_temp.ok((pg_temp.mine(2)->'submitted'->>'run_id')::uuid=pg_temp.run(2),'F: complete with block 8');
select pg_temp.ok(jsonb_array_length(pg_temp.mine(2)->'submitted'->'strain_answers')=4,'F: owner reads block 8');
select pg_temp.ok(exists(select 1 from public.consent_events where user_id=pg_temp.person(2) and kind='ec_strain' and action='granted' and text_version='ec-strain-test'),'F: consent logged with text version');
select pg_temp.ok(pg_temp.try_strain(2,false) is null,'F: withdraw');
select pg_temp.ok((select count(*) from public.ec_strain_answers where run_id=pg_temp.run(2))=0,'F: withdrawal deletes block 8');
select pg_temp.ok((pg_temp.mine(2)->'submitted'->>'run_id')::uuid=pg_temp.run(2),'F: profile stays complete');
select pg_temp.ok(exists(select 1 from public.consent_events where user_id=pg_temp.person(2) and kind='ec_strain' and action='revoked'),'F: withdrawal logged');

-- G) Privat: niemand sonst liest oder schreibt.
select pg_temp.start(3);
select pg_temp.ok(pg_temp.try_save(3,'WAHR-01',null,'A','B',null,false,pg_temp.run(1)) like '%ec_run_unavailable%','G: cannot write into someone else''s run');
do $$ declare c integer; begin
 perform pg_temp.act(3); execute 'set local role authenticated';
 select count(*) into c from public.ec_runs where user_id<>auth.uid();
 execute 'reset role';
 if c<>0 then raise exception 'ec: G: others'' runs are invisible'; end if;
end $$;
select pg_temp.ok(pg_temp.mine(3)->'submitted' = 'null'::jsonb and (pg_temp.mine(3)->'current'->>'run_id')::uuid=pg_temp.run(3),'G: own state only');
do $$ begin
 perform pg_temp.act(3); execute 'set local role authenticated';
 begin perform public.delete_my_emotional_competence(pg_temp.run(1));
   execute 'reset role'; raise exception 'ec: G: cannot delete someone else''s run';
 exception when others then execute 'reset role'; if sqlerrm like 'ec:%' then raise; end if; end;
end $$;

-- H) Neu machen: erst nach dem Abschluss; der alte Stand bleibt der Bericht, bis der neue fertig ist.
create temp table before_retake as select pg_temp.run(2) id;
select pg_temp.ok(pg_temp.start(2,true)<>(select id from before_retake),'H: retake creates a new run');
select pg_temp.ok((pg_temp.mine(2)->'submitted'->>'run_id')::uuid=(select id from before_retake),'H: previous result stays until the retake is complete');
select pg_temp.ok(pg_temp.start(2,true)=pg_temp.run(2),'H: an open retake is resumed, not duplicated');

-- I) Kontoexport enthaelt die eigenen Durchgaenge, Antworten und Block 8.
do $$ declare e jsonb; begin
 perform pg_temp.act(2); execute 'set local role authenticated';
 e:=public.export_my_restricted_data(); execute 'reset role';
 if jsonb_array_length(e->'ec_runs')<>2 or jsonb_array_length(e->'ec_answers')<47 or e->'ec_strain_answers' is null then
   raise exception 'ec: I: export contains runs and answers'; end if;
end $$;

-- J) Loeschen: der ganze Durchgang verschwindet mit allen Antworten.
do $$ declare rid uuid:=pg_temp.run(1); begin
 perform pg_temp.act(1); execute 'set local role authenticated';
 perform public.delete_my_emotional_competence(rid); execute 'reset role';
 if exists(select 1 from public.ec_runs r where r.id=rid) or exists(select 1 from public.ec_answers a where a.run_id=rid) then
   raise exception 'ec: J: delete removes run and answers'; end if;
end $$;

select extensions.pass('emotional competence v1: own tables, owner-only, ordered saves, strain block only with consent');
select * from extensions.finish();
rollback;
