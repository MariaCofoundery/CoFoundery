\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(1);

-- Der Zwischenspeicher der App (web/src/lib/supabase/requestMemoFetch.ts) speichert Aufrufe von Datenbank-Funktionen mit lesendem Namen
-- (get_, count_, is_, has_, can_, list_, load_, read_) fuer die Dauer eines Seitenaufbaus. Das ist nur sicher, wenn so eine Funktion nichts schreibt.
-- Funktionen, die nicht als stable/immutable deklariert sind, stehen deshalb in NOT_READ_ONLY_RPCS und werden nie gespeichert.
-- Kommt eine neue hinzu, schlaegt dieser Test an: Entweder `stable` setzen (nur lesen) oder in die Liste der App aufnehmen.
select extensions.is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}'::text[])
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname ~ '^(get|count|is|has|can|list|load|read)_' and p.provolatile = 'v'),
  array[
    'get_collaboration_prompt_reveal', 'get_founder_in_the_wild_prompt_reveal', 'get_my_workstyle_pretest', 'get_my_workstyle_pretest_version',
    'get_network_problem_confirmations', 'get_outcome_catalog', 'get_pending_announcement', 'get_program_entry_steps', 'get_program_outcomes',
    'get_team_program_code_options', 'get_team_program_code_summary', 'get_workstyle_research_dataset', 'get_workstyle_research_dataset_version',
    'get_workstyle_team_inputs'
  ]::text[],
  'read-named functions that are not declared stable are exactly the list the app never memoizes'
);

select * from extensions.finish();
rollback;
