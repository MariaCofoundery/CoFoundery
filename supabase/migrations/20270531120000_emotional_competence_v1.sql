-- ---------------------------------------------------------------------------
-- Emotionale Kompetenzen v1: der fuenfte Ich-Teil (Fassung 2 vom 01.12.2026)
-- ---------------------------------------------------------------------------
--
-- WAS DAS IST: ein eigener Fragebogen mit 51 Fragen (23 Szenarien mit "am ehesten" und "am wenigsten",
-- Aussagen auf einer 6er-Skala, Haeufigkeiten der letzten drei Monate mit "kam nicht vor", ein freiwilliger
-- Block 8 "Belastung und Erholung" mit eigener ausdruecklicher Einwilligung, vier Kontrollfragen).
-- Quelle: docs/research/emotionale-kompetenzen/ec-v1-fragen-2026-12-02.json, die Fragen stehen in der
-- Folgemigration (item_seed), erzeugt von web/scripts/build-ec-v1-registry.py.
--
-- BEWUSST EIGENE TABELLEN: nicht `assessments`/`alignment_answers`. Deren Formate passen nicht (6er-Skala,
-- zwei Wahlen je Szenario, "kam nicht vor"), und ihre allgemeinen Freigabewege (alignment_shares,
-- Einladungs-Partner) wuerden rohe Antworten zeigen. Hier gibt es keinen solchen Weg: Antworten liest nur die
-- Person selbst ueber get_my_emotional_competence. Keine Teamfreigabe, kein FIND, keine Advisor, keine
-- Programme in diesem Schritt - Teamfreigabe je Bereich kommt mit eigener Migration.
--
-- BLOCK 8 (Belastung und Erholung) liegt in einer eigenen Tabelle `ec_strain_answers`. Antworten darauf gibt
-- es nur nach ausdruecklicher Einwilligung (`set_emotional_competence_strain`), protokolliert in
-- consent_events (kind 'ec_strain'). Widerruf loescht die Antworten sofort. Keine spaetere Freigabe liest
-- diese Tabelle.
--
-- Keine bestehende Zeile wird veraendert. Geaendert wird nur die Liste der Protokoll-Arten (consent_events)
-- und der Kontoexport (export_my_restricted_data, Stand 20270307120000 plus die drei neuen Tabellen).
-- ---------------------------------------------------------------------------
begin;

insert into public.instruments(id,label,status,introduced_at)
values ('founder-emotional-competence-v1','Emotionale Kompetenzen v1 (51 Fragen, 23 Szenarien)','draft','2026-12-02');

-- 1. Fragen: eingefroren, fuer Angemeldete lesbar (Wortlaut ist nicht vertraulich).
create table public.ec_item_versions (
  instrument_id text not null references public.instruments(id) on delete restrict,
  item_key text not null,
  item_version text not null,
  position integer not null check (position >= 0),
  definition jsonb not null,
  primary key (instrument_id, item_key, item_version),
  unique (instrument_id, position),
  check (definition->>'key' = item_key and definition->>'item_version' = item_version),
  check (definition->>'format' in ('most_least','agreement6','frequency5','recent5','care4')),
  check (item_key ~ '^(WAHR|REG|KON|FB|REF|UNS|VER|BEL|QC)-[0-9]{2}$')
);
comment on table public.ec_item_versions is
  'Emotionale Kompetenzen: eingefrorene Fragen je Fassung. Aendern oder Loeschen ist gesperrt; eine neue Fassung ist eine neue item_version.';
create function public.ec_item_versions_immutable() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'ec_items_immutable' using errcode='55000'; end $$;
create trigger ec_item_versions_immutable before update or delete on public.ec_item_versions
  for each row execute function public.ec_item_versions_immutable();
alter table public.ec_item_versions enable row level security;
revoke all on public.ec_item_versions from public, anon, authenticated;
grant select on public.ec_item_versions to authenticated;
create policy ec_item_versions_read on public.ec_item_versions for select to authenticated using (true);

-- 2. Durchgaenge: einer je Versuch. Die Person sieht ihre eigenen Zeilen; schreiben nur ueber die Funktionen.
create table public.ec_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  instrument_id text not null default 'founder-emotional-competence-v1' references public.instruments(id) on delete restrict,
  -- clock_timestamp: zwei Starts in einer Transaktion bekommen trotzdem eine eindeutige Reihenfolge.
  started_at timestamptz not null default clock_timestamp(),
  submitted_at timestamptz,
  strain_decision text check (strain_decision in ('consented','declined')),
  strain_decided_at timestamptz,
  strain_text_version text check (strain_text_version is null or char_length(strain_text_version) <= 80),
  check (instrument_id = 'founder-emotional-competence-v1'),
  check ((strain_decision is null) = (strain_decided_at is null)),
  check (submitted_at is null or submitted_at >= started_at)
);
create index ec_runs_user_idx on public.ec_runs (user_id, started_at desc);
comment on table public.ec_runs is
  'Emotionale Kompetenzen: ein Durchgang je Versuch. Privat; keine Freigabe, kein FIND, keine Advisor oder Programme.';
alter table public.ec_runs enable row level security;
revoke all on public.ec_runs from public, anon, authenticated;
grant select on public.ec_runs to authenticated;
create policy ec_runs_select_own on public.ec_runs for select to authenticated using (user_id = auth.uid());

-- 3. Antworten (ohne Block 8). Nur ueber Funktionen; nicht einmal die Person liest die Tabelle direkt.
create table public.ec_answers (
  run_id uuid not null references public.ec_runs(id) on delete cascade,
  item_key text not null,
  item_version text not null,
  scale_value smallint check (scale_value between 1 and 6),
  most_option text check (most_option in ('A','B','C','D')),
  least_option text check (least_option in ('A','B','C','D')),
  choice_option text check (choice_option in ('very','mostly','partly','casual')),
  did_not_occur boolean not null default false,
  answered_at timestamptz not null default now(),
  primary key (run_id, item_key),
  check (item_key !~ '^BEL-'),
  -- Genau eine Antwortform je Zeile.
  check (
    (scale_value is not null and most_option is null and least_option is null and choice_option is null and not did_not_occur)
    or (most_option is not null and least_option is not null and most_option <> least_option and scale_value is null and choice_option is null and not did_not_occur)
    or (choice_option is not null and scale_value is null and most_option is null and least_option is null and not did_not_occur)
    or (did_not_occur and scale_value is null and most_option is null and least_option is null and choice_option is null)
  )
);
comment on table public.ec_answers is
  'Emotionale Kompetenzen: Antworten ohne Block 8. Nur ueber save_emotional_competence; lesen nur ueber get_my_emotional_competence.';
alter table public.ec_answers enable row level security;
revoke all on public.ec_answers from public, anon, authenticated;

-- 4. Block 8 getrennt: nur mit ausdruecklicher Einwilligung, nie geteilt, beim Widerruf geloescht.
create table public.ec_strain_answers (
  run_id uuid not null references public.ec_runs(id) on delete cascade,
  item_key text not null check (item_key ~ '^BEL-[0-9]{2}$'),
  item_version text not null,
  value smallint not null check (value between 1 and 5),
  answered_at timestamptz not null default now(),
  primary key (run_id, item_key)
);
comment on table public.ec_strain_answers is
  'Emotionale Kompetenzen, Block 8 (Belastung und Erholung): moeglicherweise Gesundheitsdaten (Art. 9 DSGVO). Nur mit Einwilligung, nur fuer die Person selbst, Widerruf loescht. Keine Freigabe liest diese Tabelle.';
alter table public.ec_strain_answers enable row level security;
revoke all on public.ec_strain_answers from public, anon, authenticated;

-- 5. Protokoll der Einwilligung zu Block 8.
alter table public.consent_events drop constraint consent_events_kind;
alter table public.consent_events add constraint consent_events_kind check (kind in (
  'advisor_person', 'advisor_team_review', 'advisor_setup', 'team_invite', 'team_share', 'program_code', 'values_share',
  'ec_strain'
));

-- 6. Lesen: der eigene Stand. `current` ist der juengste Durchgang (auch laufend), `submitted` der juengste
-- abgeschlossene (fuer den Bericht, auch waehrend eines neuen Versuchs).
create function public.ec_run_json(p_run public.ec_runs) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when p_run.id is null then null else jsonb_build_object(
  'run_id', p_run.id, 'instrument_id', p_run.instrument_id, 'started_at', p_run.started_at, 'submitted_at', p_run.submitted_at,
  'strain_decision', p_run.strain_decision, 'strain_decided_at', p_run.strain_decided_at,
  'answers', coalesce((select jsonb_agg(jsonb_build_object('item_key', a.item_key, 'item_version', a.item_version,
      'scale_value', a.scale_value, 'most_option', a.most_option, 'least_option', a.least_option,
      'choice_option', a.choice_option, 'did_not_occur', a.did_not_occur) order by a.item_key)
    from public.ec_answers a where a.run_id = p_run.id), '[]'::jsonb),
  'strain_answers', coalesce((select jsonb_agg(jsonb_build_object('item_key', s.item_key, 'item_version', s.item_version,
      'value', s.value) order by s.item_key)
    from public.ec_strain_answers s where s.run_id = p_run.id), '[]'::jsonb)) end
$$;
revoke all on function public.ec_run_json(public.ec_runs) from public, anon, authenticated;

create function public.get_my_emotional_competence() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare cur public.ec_runs; done public.ec_runs;
begin
 if auth.uid() is null then raise exception 'not_authenticated' using errcode='42501'; end if;
 select * into cur from public.ec_runs where user_id = auth.uid() order by started_at desc, id limit 1;
 select * into done from public.ec_runs where user_id = auth.uid() and submitted_at is not null order by submitted_at desc, id limit 1;
 return jsonb_build_object('current', public.ec_run_json(cur), 'submitted', public.ec_run_json(done));
end $$;

-- 7. Start: setzt einen laufenden Durchgang fort; p_new beginnt nur nach einem abgeschlossenen neu.
create function public.start_emotional_competence(p_new boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare cur public.ec_runs;
begin
 if auth.uid() is null then raise exception 'not_authenticated' using errcode='42501'; end if;
 if p_new is null then raise exception 'invalid_ec_start' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('ec-v1-' || auth.uid(), 0));
 select * into cur from public.ec_runs where user_id = auth.uid() order by started_at desc, id limit 1 for update;
 if found and (cur.submitted_at is null or not p_new) then return public.get_my_emotional_competence(); end if;
 insert into public.ec_runs(user_id) values (auth.uid());
 return public.get_my_emotional_competence();
end $$;

-- 8. Abschluss (intern): alle Fragen ausser Block 8; Block 8 nur, wenn eingewilligt.
create function public.ec_sync_completion(p_run_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r public.ec_runs;
begin
 select * into r from public.ec_runs where id = p_run_id;
 if r.id is null or r.submitted_at is not null or r.strain_decision is null then return; end if;
 if (select count(*) from public.ec_answers a join public.ec_item_versions i
       on i.instrument_id = r.instrument_id and i.item_key = a.item_key and i.item_version = a.item_version
     where a.run_id = p_run_id)
    = (select count(*) from public.ec_item_versions where instrument_id = r.instrument_id and item_key !~ '^BEL-')
   and (r.strain_decision = 'declined' or
     (select count(*) from public.ec_strain_answers where run_id = p_run_id)
     = (select count(*) from public.ec_item_versions where instrument_id = r.instrument_id and item_key ~ '^BEL-')) then
   update public.ec_runs set submitted_at = clock_timestamp() where id = p_run_id and submitted_at is null;
 end if;
end $$;
revoke all on function public.ec_sync_completion(uuid) from public, anon, authenticated;

-- 9. Speichern: genau eine passende Antwortform je Frage, feste Reihenfolge (zurueck ja, ueberspringen nein),
-- Block 8 nur nach Einwilligung, ab Block 8 erst nach einer Entscheidung dazu. Abgeschlossen ist unveraenderlich;
-- eine identische Wiederholung ist erlaubt.
create function public.save_emotional_competence(
  p_run_id uuid, p_item_key text, p_item_version text, p_scale integer, p_most text, p_least text,
  p_choice text, p_did_not_occur boolean
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.ec_runs; item jsonb; pos integer; fmt text; strain_first integer; dno boolean := coalesce(p_did_not_occur, false);
  prev public.ec_answers; prev_strain public.ec_strain_answers;
begin
 select * into r from public.ec_runs where id = p_run_id and user_id = auth.uid() for update;
 if r.id is null then raise exception 'ec_run_unavailable' using errcode='42501'; end if;
 select i.definition, i.position into item, pos from public.ec_item_versions i
  where i.instrument_id = r.instrument_id and i.item_key = p_item_key and i.item_version = p_item_version;
 if item is null then raise exception 'invalid_ec_item' using errcode='22023'; end if;
 fmt := item->>'format';

 -- Antwortform passend zum Format.
 if fmt = 'most_least' then
   if p_most is null or p_least is null or p_most = p_least or p_scale is not null or p_choice is not null or dno
     or not exists(select 1 from jsonb_array_elements(item->'options') o where o->>'id' = p_most)
     or not exists(select 1 from jsonb_array_elements(item->'options') o where o->>'id' = p_least) then
     raise exception 'invalid_ec_most_least' using errcode='22023'; end if;
 elsif fmt = 'agreement6' then
   if p_scale is null or p_scale not between 1 and 6 or p_most is not null or p_least is not null or p_choice is not null or dno then
     raise exception 'invalid_ec_scale' using errcode='22023'; end if;
 elsif fmt = 'frequency5' then
   if p_most is not null or p_least is not null or p_choice is not null
     or (dno and (p_scale is not null or coalesce((item->>'did_not_occur')::boolean, false) is not true))
     or (not dno and (p_scale is null or p_scale not between 1 and 5)) then
     raise exception 'invalid_ec_frequency' using errcode='22023'; end if;
 elsif fmt = 'recent5' then
   if p_scale is null or p_scale not between 1 and 5 or p_most is not null or p_least is not null or p_choice is not null or dno then
     raise exception 'invalid_ec_scale' using errcode='22023'; end if;
 elsif fmt = 'care4' then
   if p_choice is null or p_scale is not null or p_most is not null or p_least is not null or dno
     or not exists(select 1 from jsonb_array_elements(item->'options') o where o->>'id' = p_choice) then
     raise exception 'invalid_ec_choice' using errcode='22023'; end if;
 end if;

 select min(position) into strain_first from public.ec_item_versions where instrument_id = r.instrument_id and item_key ~ '^BEL-';
 if pos >= strain_first and r.strain_decision is null then raise exception 'ec_strain_decision_required' using errcode='23514'; end if;
 if fmt = 'recent5' and r.strain_decision is distinct from 'consented' then raise exception 'ec_strain_consent_required' using errcode='42501'; end if;

 if r.submitted_at is not null then
   -- Abgeschlossen: nur eine identische Wiederholung.
   if fmt = 'recent5' then
     select * into prev_strain from public.ec_strain_answers where run_id = p_run_id and item_key = p_item_key;
     if prev_strain.run_id is null or prev_strain.item_version <> p_item_version or prev_strain.value <> p_scale then
       raise exception 'ec_completed_answer_immutable' using errcode='23514'; end if;
   else
     select * into prev from public.ec_answers where run_id = p_run_id and item_key = p_item_key;
     if prev.run_id is null or prev.item_version <> p_item_version or prev.scale_value is distinct from p_scale
       or prev.most_option is distinct from p_most or prev.least_option is distinct from p_least
       or prev.choice_option is distinct from p_choice or prev.did_not_occur <> dno then
       raise exception 'ec_completed_answer_immutable' using errcode='23514'; end if;
   end if;
   return jsonb_build_object('run_id', p_run_id, 'submitted_at', r.submitted_at);
 end if;

 -- Reihenfolge: alles davor beantwortet; Block 8 davor nur, wenn eingewilligt.
 if exists(select 1 from public.ec_item_versions i where i.instrument_id = r.instrument_id and i.position < pos
     and ((i.item_key !~ '^BEL-' and not exists(select 1 from public.ec_answers a where a.run_id = p_run_id and a.item_key = i.item_key))
       or (i.item_key ~ '^BEL-' and r.strain_decision = 'consented'
           and not exists(select 1 from public.ec_strain_answers s where s.run_id = p_run_id and s.item_key = i.item_key)))) then
   raise exception 'ec_previous_answer_required' using errcode='23514'; end if;

 if fmt = 'recent5' then
   insert into public.ec_strain_answers(run_id, item_key, item_version, value, answered_at)
   values (p_run_id, p_item_key, p_item_version, p_scale, clock_timestamp())
   on conflict (run_id, item_key) do update set item_version = excluded.item_version, value = excluded.value, answered_at = excluded.answered_at;
 else
   insert into public.ec_answers(run_id, item_key, item_version, scale_value, most_option, least_option, choice_option, did_not_occur, answered_at)
   values (p_run_id, p_item_key, p_item_version, case when dno then null else p_scale end, p_most, p_least, p_choice, dno, clock_timestamp())
   on conflict (run_id, item_key) do update set item_version = excluded.item_version, scale_value = excluded.scale_value,
     most_option = excluded.most_option, least_option = excluded.least_option, choice_option = excluded.choice_option,
     did_not_occur = excluded.did_not_occur, answered_at = excluded.answered_at;
 end if;
 perform public.ec_sync_completion(p_run_id);
 return jsonb_build_object('run_id', p_run_id, 'submitted_at', (select submitted_at from public.ec_runs where id = p_run_id));
end $$;

-- 10. Einwilligung zu Block 8. Zustimmen nur waehrend eines laufenden Durchgangs; Ablehnen oder Widerrufen
-- jederzeit, auch nach dem Abschluss - dann sind die Antworten sofort geloescht.
create function public.set_emotional_competence_strain(p_run_id uuid, p_consent boolean, p_text_version text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.ec_runs; was_consented boolean;
begin
 select * into r from public.ec_runs where id = p_run_id and user_id = auth.uid() for update;
 if r.id is null then raise exception 'ec_run_unavailable' using errcode='42501'; end if;
 if p_consent is null or p_text_version is null or char_length(btrim(p_text_version)) = 0 or char_length(p_text_version) > 80 then
   raise exception 'invalid_ec_strain_decision' using errcode='22023'; end if;
 was_consented := coalesce(r.strain_decision = 'consented', false);
 if p_consent then
   if r.submitted_at is not null then raise exception 'ec_strain_after_completion' using errcode='23514'; end if;
   update public.ec_runs set strain_decision = 'consented', strain_decided_at = clock_timestamp(), strain_text_version = p_text_version
    where id = p_run_id;
   if not was_consented then
     insert into public.consent_events(user_id, kind, ref_id, action, detail, actor_user_id, text_version)
     values (auth.uid(), 'ec_strain', p_run_id, 'granted', '{}'::jsonb, auth.uid(), p_text_version);
   end if;
 else
   delete from public.ec_strain_answers where run_id = p_run_id;
   update public.ec_runs set strain_decision = 'declined', strain_decided_at = clock_timestamp(), strain_text_version = p_text_version
    where id = p_run_id;
   insert into public.consent_events(user_id, kind, ref_id, action, detail, actor_user_id, text_version)
   values (auth.uid(), 'ec_strain', p_run_id, case when was_consented then 'revoked' else 'declined' end, '{}'::jsonb, auth.uid(), p_text_version);
 end if;
 perform public.ec_sync_completion(p_run_id);
 return public.get_my_emotional_competence();
end $$;

-- 11. Einen Durchgang ganz loeschen (Datensparsamkeit; die Person entscheidet).
create function public.delete_my_emotional_competence(p_run_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'not_authenticated' using errcode='42501'; end if;
 delete from public.ec_runs where id = p_run_id and user_id = auth.uid();
 if not found then raise exception 'ec_run_unavailable' using errcode='42501'; end if;
 return public.get_my_emotional_competence();
end $$;

revoke all on function public.get_my_emotional_competence(), public.start_emotional_competence(boolean),
  public.save_emotional_competence(uuid,text,text,integer,text,text,text,boolean),
  public.set_emotional_competence_strain(uuid,boolean,text), public.delete_my_emotional_competence(uuid) from public, anon;
grant execute on function public.get_my_emotional_competence(), public.start_emotional_competence(boolean),
  public.save_emotional_competence(uuid,text,text,integer,text,text,text,boolean),
  public.set_emotional_competence_strain(uuid,boolean,text), public.delete_my_emotional_competence(uuid) to authenticated;

-- 12. Kontoexport: Stand 20270307120000 plus die eigenen Durchgaenge und Antworten (auch Block 8).
create or replace function public.export_my_restricted_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  return jsonb_build_object(
    'network_messages', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.created_at, m.id)
      from public.network_messages m where m.sender_user_id = uid), '[]'::jsonb),
    'network_blocks', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.created_at)
      from public.network_blocks b where b.blocker_user_id = uid), '[]'::jsonb),
    'workstyle_pretest_sessions', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.started_at)
      from public.workstyle_pretest_sessions s
      where s.assessment_id in (select a.id from public.assessments a where a.user_id = uid)), '[]'::jsonb),
    'workstyle_research_responses', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.answered_at, r.item_key)
      from public.workstyle_research_responses r
      where r.assessment_id in (select a.id from public.assessments a where a.user_id = uid)), '[]'::jsonb),
    'team_program_consents', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.approved_at)
      from public.team_program_consents c where c.founder_user_id = uid), '[]'::jsonb),
    'team_program_updates', coalesce((
      select jsonb_agg(to_jsonb(u) order by u.submitted_at)
      from public.team_program_updates u where u.submitted_by_user_id = uid), '[]'::jsonb),
    'team_program_milestones', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.created_at)
      from public.team_program_milestones m where m.created_by_user_id = uid), '[]'::jsonb),
    'team_program_profiles', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.updated_at)
      from public.team_program_profiles p where p.updated_by_user_id = uid), '[]'::jsonb),
    'team_program_org_data', coalesce((
      select jsonb_agg(to_jsonb(d) order by d.updated_at)
      from public.team_program_org_data d where d.updated_by_user_id = uid), '[]'::jsonb),
    'team_check_in_reminders', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.due_on, r.team_id)
      from public.team_check_in_reminders r where r.user_id = uid), '[]'::jsonb),
    'team_program_event_rsvps', coalesce((
      select jsonb_agg(to_jsonb(v) order by v.set_at, v.event_id)
      from public.team_program_event_rsvps v where v.user_id = uid), '[]'::jsonb),
    -- Neu (20270531120000): Emotionale Kompetenzen, die eigenen Durchgaenge und Antworten, auch Block 8.
    'ec_runs', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.started_at, r.id)
      from public.ec_runs r where r.user_id = uid), '[]'::jsonb),
    'ec_answers', coalesce((
      select jsonb_agg(to_jsonb(a) order by a.run_id, a.item_key)
      from public.ec_answers a where a.run_id in (select r.id from public.ec_runs r where r.user_id = uid)), '[]'::jsonb),
    'ec_strain_answers', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.run_id, s.item_key)
      from public.ec_strain_answers s where s.run_id in (select r.id from public.ec_runs r where r.user_id = uid)), '[]'::jsonb)
  );
end $$;

notify pgrst, 'reload schema';
commit;
