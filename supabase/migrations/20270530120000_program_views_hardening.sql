-- Accelerator-Programm, Schritt 6: Haertung nach der Sicherheitsdurchsicht (01.12.2026). Zwei unabhaengige Pruefungen haben gefunden:
--
--   1. Ehemalige Mitglieder: Finanzierungs-Antworten und Check-in-Zaehlungen enthielten Personen, die das Team verlassen hatten
--      (und nie zugestimmt hatten). -> nur aktuelle Mitglieder.
--   2. Austritt und Wiedereintritt: die alte Zustimmung lebte wieder auf. -> Austritt loescht die Zustimmung (mit Protokoll), der
--      Hinweis "Programm eingeladen" wird beim Wiedereintritt neu gezeigt.
--   3. Sicht aufs Vorhaben: das Programm las die letzte ABGEGEBENE Fassung, auch ungeteilt. "Nie mehr als das Team" -> nur die
--      mit dem Team geteilte Fassung (`assessment_shared_run`).
--   4. Gesperrte Organisation: zugeordnete Bezugspersonen behielten den Zugang (die Leitung nicht). -> Organisation muss aktiv sein,
--      auch beim Founder Setup und in der Checkliste.
--   5. Zugangszustand der Personenseite haengte an fremden (auch widerrufenen) Freigaben. -> nur eigene bzw. die der eigenen Organisation.
--   6. Checkliste nach Programmende noch mit Namen. -> nur bis zum Programmende.
--   7. Testprojekt: auch Paare aus anderen Zusammenhaengen. -> nur Paare dieses Teams.
--   8. Hintergrund und Staerken gaben mehr frei als der Zustimmungstext sagt (Kurzbeschreibung, Fremdeinschaetzung). -> eigene
--      Lesefunktionen mit genau den versprochenen Feldern; die allgemeinen Advisor-Leser oeffnen sich dafuer nicht mehr.
--   9. Teamvergleich ohne Arbeitsweise blieb fuer immer zu. -> wer den Teamvergleich ankreuzt, bekommt die Arbeitsweise dazu (der
--      Vergleich zeigt die Antworten je Person). Altprogramme behalten ihr bisheriges Verhalten.
--  10. Checkliste/To-do: Grund, warum ein Team zu ist (Zustimmung fehlt, allein im Team, Programm beendet); abgelaufene Programme
--      erscheinen nicht mehr in "Noch zu tun".
--  11. Zustimmungsprotokoll: Ein unbekannter Akteur darf die Zustimmung nicht blockieren (Rueckfall aus 20270517120000 behoben);
--      die Textfassung der Liste wird festgehalten.
--  12. Zusammenfassung eines Codes ohne passendes Team (Neues-Team-Weg): damit auch dort die Liste VOR der Zustimmung steht.

begin;

-- ---------------------------------------------------------------------------
-- 4. Bezugspersonen nur bei aktiver Organisation
-- ---------------------------------------------------------------------------
create or replace function public.can_manage_team_program(p_program_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and public.team_program_is_active(p_program_id)
    and exists (
      select 1 from public.team_programs p
      join public.advisor_orgs o on o.id = p.org_id and o.status = 'active'
      where p.id = p_program_id
        and (
          exists (select 1 from public.team_program_contacts c where c.program_id = p.id and c.advisor_user_id = auth.uid()
                  and public.is_advisor_org_member(p.org_id))
          or public.is_advisor_org_lead_of(p.org_id)
        )
    );
$$;

-- 4 + 6: Programm-Mitarbeitende nur bei aktiver Organisation und bis zum Programmende.
create or replace function public.is_team_program_staff(p_program_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.team_programs p
    join public.advisor_orgs o on o.id = p.org_id and o.status = 'active'
    where p.id = p_program_id and p.status <> 'ended' and p.access_ends_at > pg_catalog.now()
      and (
        exists (select 1 from public.team_program_contacts c where c.program_id = p.id and c.advisor_user_id = auth.uid()
                and public.is_advisor_org_member(p.org_id))
        or public.is_advisor_org_lead_of(p.org_id)
      )
  );
$$;

-- 4: Founder Setup des Programms - Bezugsperson nur als aktives Mitglied einer aktiven Organisation.
create or replace function public.get_program_confirmed_setup(p_program_id uuid)
returns table (item_key text, resolution_status text, note text, documentation_reference text, confirmed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select item.item_key, revision.resolution_status, revision.note, revision.documentation_reference, revision.confirmed_at
  from public.team_programs p
  join public.advisor_orgs o on o.id = p.org_id and o.status = 'active'
  join public.founder_team_setup_items item on item.team_id = p.team_id
  join public.founder_team_setup_revisions revision
    on revision.id = item.current_confirmed_revision_id and revision.setup_item_id = item.id
  where p.id = p_program_id
    and auth.uid() is not null
    and p.status = 'active'
    and p.includes_setup
    and public.team_program_is_active(p.id)
    and (
      public.is_advisor_org_lead_of(p.org_id)
      or exists (select 1 from public.team_program_contacts c where c.program_id = p.id and c.advisor_user_id = auth.uid()
                 and public.is_advisor_org_member(p.org_id))
    )
    and revision.confirmed_at is not null
    and revision.superseded_at is null
    and not exists (
      select 1 from public.founder_team_members current_member
      where current_member.team_id = p.team_id
        and not exists (
          select 1 from public.founder_team_setup_confirmations confirmation
          where confirmation.revision_id = revision.id
            and confirmation.user_id = current_member.user_id
            and public.setup_confirmation_is_current(p.team_id, confirmation.user_id, confirmation.confirmed_at)))
  order by item.item_key;
$$;

-- ---------------------------------------------------------------------------
-- 2. Austritt beendet die Zustimmung; Wiedereintritt fragt neu
-- ---------------------------------------------------------------------------
create or replace function public.end_team_program_consent_on_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  with gone as (
    delete from public.team_program_consents c
    using public.team_programs p
    where p.id = c.program_id and p.team_id = old.team_id and p.status <> 'ended'
      and c.founder_user_id = old.user_id
    returning c.program_id, c.founder_user_id, p.org_id, p.team_id
  )
  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  select g.founder_user_id, 'program_code', g.program_id, 'revoked',
         pg_catalog.jsonb_build_object('org_id', g.org_id, 'team_id', g.team_id, 'reason', 'left_team'),
         (select u.id from auth.users u where u.id = coalesce(auth.uid(), g.founder_user_id)),
         null
  from gone g
  where exists (select 1 from auth.users u where u.id = g.founder_user_id);
  -- Der Hinweis "Programm eingeladen" soll bei einem Wiedereintritt wieder erscheinen.
  delete from public.in_app_notices n
  using public.team_programs p
  where n.recipient_user_id = old.user_id and n.kind = 'program_invited' and n.subject_id = p.id
    and p.team_id = old.team_id;
  return old;
end;
$$;
revoke all on function public.end_team_program_consent_on_leave() from public, anon, authenticated;

drop trigger if exists end_team_program_consent_on_leave on public.founder_team_members;
create trigger end_team_program_consent_on_leave
after delete on public.founder_team_members
for each row execute function public.end_team_program_consent_on_leave();

-- Bestand: Zustimmungen von Personen, die das Team schon verlassen haben.
delete from public.team_program_consents c
using public.team_programs p
where p.id = c.program_id and p.status <> 'ended'
  and not exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = c.founder_user_id);

-- ---------------------------------------------------------------------------
-- 11. Protokoll: unbekannter Akteur blockiert nicht; Textfassung der Liste
-- ---------------------------------------------------------------------------
create or replace function public.log_team_program_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_program public.team_programs%rowtype;
  v_actor uuid := (select u.id from auth.users u where u.id = coalesce(auth.uid(), new.founder_user_id));
begin
  select * into v_program from public.team_programs where id = new.program_id;
  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  values (
    new.founder_user_id, 'program_code', new.program_id, 'granted',
    pg_catalog.jsonb_build_object(
      'org_id', v_program.org_id,
      'team_id', v_program.team_id,
      'access_ends_at', v_program.access_ends_at,
      'includes_setup', v_program.includes_setup,
      'includes_team_report', v_program.includes_team_report,
      'views', coalesce(new.views, v_program.views)
    ),
    v_actor,
    coalesce(new.text_version, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''))
  );
  return new;
end;
$$;
revoke all on function public.log_team_program_consent() from public, anon, authenticated;

-- Die Zustimmung haelt die Textfassung fest, die zur Liste gehoert ("Das sieht ...", 01.12.2026). Sie steht vor jeder Zustimmung
-- (Code, Einladung, Programmseite, Neues-Team-Weg).
create or replace function public.set_program_consent_text_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.text_version is null and cardinality(coalesce(new.views, '{}')) > 0 then
    new.text_version := 'program-views-2026-12-01';
  end if;
  return new;
end;
$$;
revoke all on function public.set_program_consent_text_version() from public, anon, authenticated;
drop trigger if exists set_program_consent_text_version on public.team_program_consents;
create trigger set_program_consent_text_version
before insert on public.team_program_consents
for each row execute function public.set_program_consent_text_version();

-- ---------------------------------------------------------------------------
-- 9. Teamvergleich bringt die Arbeitsweise mit (neue Listen)
-- ---------------------------------------------------------------------------
create or replace function public.program_views_or_default(p_views text[], p_includes_team_report boolean)
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text[];
begin
  if p_views is null then
    return (case when coalesce(p_includes_team_report, false) then array['team_compare'] else '{}'::text[] end) || array['setup'];
  end if;
  select coalesce(array_agg(distinct x order by x), '{}') into v from unnest(p_views) x where x is not null;
  if not v <@ public.program_view_keys() then
    raise exception 'program_view_unknown' using errcode = '22023';
  end if;
  if cardinality(v) = 0 then
    raise exception 'program_views_empty' using errcode = '22023';
  end if;
  -- Der Teamvergleich zeigt die Antworten je Person: ohne die Arbeitsweise bliebe er fuer das Programm immer zu.
  if 'team_compare' = any(v) and not 'work' = any(v) then
    v := array(select distinct x from unnest(v || array['work']) x order by x);
  end if;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Hintergrund und Staerken: genau die versprochenen Felder; die allgemeinen Leser oeffnen sich dafuer nicht mehr
-- ---------------------------------------------------------------------------
create or replace function public.has_advisor_person_access(
  p_subject_user_id uuid,
  p_scope text,
  p_advisor_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.advisor_person_grants grant_row
    left join public.advisor_org_members member
      on member.org_id = grant_row.org_id
     and member.user_id = p_advisor_user_id
     and member.status = 'active'
    left join public.advisor_orgs org on org.id = grant_row.org_id
    where grant_row.subject_user_id = p_subject_user_id
      and grant_row.scope = p_scope
      and grant_row.status = 'active'
      and grant_row.revoked_at is null
      and (grant_row.expires_at is null or grant_row.expires_at > pg_catalog.now())
      and (
        grant_row.advisor_user_id = p_advisor_user_id
        or (member.user_id is not null and org.status = 'active')
      )
      and (p_advisor_user_id is not distinct from auth.uid() or auth.uid() is null)
  )
  or (
    p_advisor_user_id is not distinct from auth.uid()
    and auth.uid() is not null
    and public.program_viewer_sees(
      p_subject_user_id,
      case p_scope
        when 'capability' then 'capability'
        when 'capability_depth' then 'capability'
        when 'direction' then 'direction'
        else null
      end
    )
  );
$$;

create or replace function public.get_program_person_background(p_person_id uuid)
returns table (location_region text, industries text[], expertise text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.program_viewer_sees(p_person_id, 'background') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  return query
  select core.location_region, coalesce(core.industries, '{}'), coalesce(core.expertise, '{}')
  from public.person_core core where core.user_id = p_person_id;
end;
$$;
revoke all on function public.get_program_person_background(uuid) from public, anon;
grant execute on function public.get_program_person_background(uuid) to authenticated;

-- Staerken in eigenen Worten: Bezeichnung und Satz, keine Fremdeinschaetzung.
create or replace function public.get_program_person_strengths(p_person_id uuid)
returns table (label text, statement text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.program_viewer_sees(p_person_id, 'strengths') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  return query
  select s.label, s.statement from public.person_strengths s where s.user_id = p_person_id order by s.created_at;
end;
$$;
revoke all on function public.get_program_person_strengths(uuid) from public, anon;
grant execute on function public.get_program_person_strengths(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Zugangszustand: nur eigene Freigaben bzw. die der eigenen Organisation
-- ---------------------------------------------------------------------------
create or replace function public.get_advisor_person_access_state(p_subject_user_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or p_subject_user_id is null or p_subject_user_id = v_user then return 'none'; end if;

  if exists (
    select 1 from public.advisor_person_grants g
    left join public.advisor_org_members m on m.org_id = g.org_id and m.user_id = v_user and m.status = 'active'
    where g.subject_user_id = p_subject_user_id
      and g.status = 'active' and g.revoked_at is null
      and (g.advisor_user_id = v_user or m.user_id is not null)
      and public.has_advisor_person_access(p_subject_user_id, g.scope, v_user)
  ) then
    return 'active';
  end if;

  if exists (
    select 1 from public.advisor_person_grants g
    join public.advisor_org_members m on m.org_id = g.org_id and m.user_id = v_user
    where g.subject_user_id = p_subject_user_id and g.status in ('active', 'requested')
      and m.status <> 'active'
  ) then
    return 'org_membership_ended';
  end if;
  if exists (
    select 1 from public.advisor_person_grants g
    join public.advisor_org_members m on m.org_id = g.org_id and m.user_id = v_user and m.status = 'active'
    join public.advisor_orgs o on o.id = g.org_id
    where g.subject_user_id = p_subject_user_id and g.status in ('active', 'requested')
      and o.status <> 'active'
  ) then
    return 'org_suspended';
  end if;

  if exists (
    select 1 from public.advisor_person_grants g
    left join public.advisor_org_members m on m.org_id = g.org_id and m.user_id = v_user and m.status = 'active'
    where g.subject_user_id = p_subject_user_id and g.status = 'requested'
      and (g.advisor_user_id = v_user or m.user_id is not null)
  ) then
    return 'pending';
  end if;

  if exists (
    select 1 from public.advisor_person_grants g
    left join public.advisor_org_members m on m.org_id = g.org_id and m.user_id = v_user
    where g.subject_user_id = p_subject_user_id
      and (g.advisor_user_id = v_user or m.user_id is not null)
  ) then
    return 'ended';
  end if;

  return 'none';
end $$;

-- ---------------------------------------------------------------------------
-- 3. Sicht aufs Vorhaben: nur die mit dem Team geteilte Fassung
-- ---------------------------------------------------------------------------
create or replace function public.get_program_person_venture(p_person_id uuid, p_team_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_visible text[];
  v_run uuid;
  v_submitted timestamptz;
  v_answers jsonb;
begin
  if auth.uid() is null or p_person_id = auth.uid()
     or not exists (select 1 from public.founder_team_members m where m.team_id = p_team_id and m.user_id = p_person_id)
     or not public.program_team_sees(p_team_id, 'venture') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  select c.team_visible_block_ids into v_visible
  from public.assessment_share_instruments c where c.instrument_id = 'venture-alignment-v2-beta1';
  v_run := public.assessment_shared_run(p_team_id, p_person_id, 'venture-alignment-v2-beta1');
  if v_run is null or v_visible is null then
    return null;
  end if;
  select a.submitted_at into v_submitted from public.assessments a where a.id = v_run;
  select coalesce(jsonb_agg(jsonb_build_object('item_key', r.block_id, 'value', r.value, 'missing_reason', r.missing_code) order by r.block_id), '[]')
  into v_answers
  from public.alignment_answers r
  where r.assessment_id = v_run and r.block_id = any(v_visible);
  return jsonb_build_object('person_id', p_person_id, 'submitted_at', v_submitted, 'answers', v_answers);
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Finanzierung und Check-in: nur aktuelle Mitglieder
-- ---------------------------------------------------------------------------
create or replace function public.get_program_team_financing(p_team_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_items jsonb;
  v_alignments jsonb;
begin
  if not public.program_team_sees(p_team_id, 'financing') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('item_key', i.item_key, 'status', i.status, 'updated_at', i.updated_at) order by i.item_key), '[]')
  into v_items
  from public.team_financing_items i where i.team_id = p_team_id;

  select coalesce(jsonb_agg(x.doc order by x.started_at desc), '[]')
  into v_alignments
  from (
    select a.started_at, jsonb_build_object(
      'started_at', a.started_at,
      'closed_at', a.closed_at,
      'people', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'person_id', s.user_id,
          'name', coalesce(nullif(p.display_name, ''), 'Founder'),
          'answers', (select coalesce(jsonb_object_agg(ans.question_key, ans.answer), '{}'::jsonb)
                      from public.team_financing_alignment_answers ans
                      where ans.alignment_id = a.id and ans.user_id = s.user_id)
        ) order by s.submitted_at), '[]')
        from public.team_financing_alignment_submissions s
        join public.founder_team_members tm on tm.team_id = p_team_id and tm.user_id = s.user_id
        left join public.profiles p on p.user_id = s.user_id
        where s.alignment_id = a.id
      )
    ) as doc
    from public.team_financing_alignments a
    where a.team_id = p_team_id and public.team_financing_alignment_complete(a.id)
    order by a.started_at desc
    limit 3
  ) x;

  return jsonb_build_object('items', v_items, 'alignments', v_alignments);
end;
$$;

create or replace function public.get_program_team_check_ins(p_team_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_rounds jsonb;
  v_interval smallint;
  v_open boolean;
begin
  if not public.program_team_sees(p_team_id, 'checkin') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  select s.interval_days into v_interval from public.team_check_in_settings s where s.team_id = p_team_id;
  select exists (select 1 from public.team_check_ins c where c.team_id = p_team_id and c.status = 'open'
                 and not public.team_check_in_complete(c.id)) into v_open;

  select coalesce(jsonb_agg(x.doc order by x.started_at desc), '[]')
  into v_rounds
  from (
    select c.started_at, jsonb_build_object(
      'started_at', c.started_at,
      'closed_at', c.closed_at,
      'topics', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'item_key', t.item_key,
          'custom_text', t.custom_text,
          'same', (select count(*) from public.team_check_in_answers a join public.founder_team_members tm on tm.team_id = p_team_id and tm.user_id = a.user_id where a.topic_id = t.id and a.answer = 'same'),
          'partly', (select count(*) from public.team_check_in_answers a join public.founder_team_members tm on tm.team_id = p_team_id and tm.user_id = a.user_id where a.topic_id = t.id and a.answer = 'partly'),
          'talk', (select count(*) from public.team_check_in_answers a join public.founder_team_members tm on tm.team_id = p_team_id and tm.user_id = a.user_id where a.topic_id = t.id and a.answer = 'talk')
        ) order by t.position), '[]')
        from public.team_check_in_topics t
        where t.check_in_id = c.id and t.included
      )
    ) as doc
    from public.team_check_ins c
    where c.team_id = p_team_id and c.status <> 'skipped' and public.team_check_in_complete(c.id)
    order by c.started_at desc
    limit 5
  ) x;

  return jsonb_build_object('interval_days', coalesce(v_interval, 90), 'open_round', v_open, 'rounds', v_rounds);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Testprojekt: nur Paare dieses Teams
-- ---------------------------------------------------------------------------
create or replace function public.get_program_team_test_projects(p_team_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_projects jsonb;
begin
  if not public.program_team_sees(p_team_id, 'testproject') then
    raise exception 'program_view_not_granted' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'project_id', tp.id,
    'pair', jsonb_build_array(coalesce(nullif(pa.display_name, ''), 'Founder'), coalesce(nullif(pb.display_name, ''), 'Founder')),
    'title', tp.title, 'task', tp.task, 'weeks', tp.weeks, 'roles', tp.roles,
    'status', tp.status, 'started_at', tp.started_at, 'ends_at', tp.ends_at, 'closed_at', tp.closed_at,
    'phases', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'phase', ph.phase,
        'people', (select coalesce(jsonb_agg(jsonb_build_object(
                     'name', coalesce(nullif(pp.display_name, ''), 'Founder'),
                     'outcome', resp.outcome, 'answers', resp.answers) order by resp.submitted_at), '[]')
                   from public.relationship_test_project_responses resp
                   left join public.profiles pp on pp.user_id = resp.user_id
                   where resp.project_id = tp.id and resp.phase = ph.phase)
      ) order by ph.phase desc), '[]')
      from (values ('interim'), ('closing')) ph(phase)
      where public.test_project_phase_complete(tp.id, ph.phase)
    )
  ) order by tp.started_at desc nulls last), '[]')
  into v_projects
  from public.relationship_test_projects tp
  join public.relationships r on r.id = tp.relationship_id and r.founder_team_id = p_team_id
  left join public.profiles pa on pa.user_id = r.user_a_id
  left join public.profiles pb on pb.user_id = r.user_b_id
  where tp.status in ('active', 'closed')
    and exists (select 1 from public.founder_team_members m where m.team_id = p_team_id and m.user_id = r.user_a_id)
    and exists (select 1 from public.founder_team_members m where m.team_id = p_team_id and m.user_id = r.user_b_id);
  return jsonb_build_object('projects', v_projects);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6 + 7 + 10. Checkliste: Grund, warum ein Team zu ist; Testprojekt nur dieses Team
-- ---------------------------------------------------------------------------
create or replace function public.get_program_team_checklist(p_program_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.team_programs%rowtype;
  v_members jsonb;
  v_team jsonb := '{}'::jsonb;
  v_count integer;
  v_reason text;
begin
  if not public.is_team_program_staff(p_program_id) then
    raise exception 'team_program_not_staff' using errcode = '42501';
  end if;
  select * into p from public.team_programs where id = p_program_id;

  if not public.can_manage_team_program(p_program_id) then
    select count(*) into v_count from public.founder_team_members m where m.team_id = p.team_id;
    v_reason := case
      when exists (select 1 from public.founder_team_members m where m.team_id = p.team_id
                   and not exists (select 1 from public.team_program_consents c where c.program_id = p.id and c.founder_user_id = m.user_id))
        then 'waiting_consent'
      when v_count < 2 and p.solo_confirmed_at is null then 'solo_unconfirmed'
      else 'closed'
    end;
    select coalesce(jsonb_agg(jsonb_build_object(
      'person_id', case when c.founder_user_id is not null then m.user_id end,
      'name', case when c.founder_user_id is not null then coalesce(nullif(btrim(core.display_name), ''), '') end,
      'consented', c.founder_user_id is not null
    ) order by (c.founder_user_id is null), m.created_at), '[]'::jsonb)
    into v_members
    from public.founder_team_members m
    left join public.team_program_consents c on c.program_id = p.id and c.founder_user_id = m.user_id
    left join public.person_core core on core.user_id = m.user_id
    where m.team_id = p.team_id;
    return jsonb_build_object('active', false, 'reason', v_reason, 'views', to_jsonb(p.views), 'members', v_members, 'team', '{}'::jsonb);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'person_id', m.user_id,
    'name', coalesce(nullif(btrim(core.display_name), ''), ''),
    'consented', true,
    'steps', jsonb_strip_nulls(jsonb_build_object(
      'work', case when 'work' = any(p.views) then public.workstyle_current_core_assessment(m.user_id) is not null end,
      'capability', case when 'capability' = any(p.views) then exists (select 1 from public.person_capability_entries e where e.user_id = m.user_id) end,
      'strengths', case when 'strengths' = any(p.views) then exists (select 1 from public.person_strengths s where s.user_id = m.user_id) end,
      'direction', case when 'direction' = any(p.views) then exists (select 1 from public.direction_statements d where d.user_id = m.user_id) end,
      'values', case when 'values' = any(p.views) then exists (select 1 from public.person_values v where v.user_id = m.user_id) end,
      'background', case when 'background' = any(p.views) then (
        nullif(btrim(coalesce(core.location_region, '')), '') is not null
        or cardinality(coalesce(core.industries, '{}')) > 0
        or cardinality(coalesce(core.expertise, '{}')) > 0) end,
      'venture', case when 'venture' = any(p.views) then
        public.assessment_shared_run(p.team_id, m.user_id, 'venture-alignment-v2-beta1') is not null end
    ))
  ) order by m.created_at), '[]'::jsonb)
  into v_members
  from public.founder_team_members m
  left join public.person_core core on core.user_id = m.user_id
  where m.team_id = p.team_id;

  if 'team_compare' = any(p.views) then
    v_team := v_team || jsonb_build_object('team_compare',
      coalesce((public.get_workstyle_product_team(p.team_id) ->> 'status') = 'ready', false));
  end if;
  if 'venture_compare' = any(p.views) then
    v_team := v_team || jsonb_build_object('venture_compare', public.assessment_team_ready(p.team_id, 'venture-alignment-v2-beta1'));
  end if;
  if 'setup' = any(p.views) then
    v_team := v_team || jsonb_build_object('setup', exists (select 1 from public.founder_team_setup_items i where i.team_id = p.team_id));
  end if;
  if 'financing' = any(p.views) then
    v_team := v_team || jsonb_build_object('financing', exists (
      select 1 from public.team_financing_alignments a where a.team_id = p.team_id and public.team_financing_alignment_complete(a.id)));
  end if;
  if 'checkin' = any(p.views) then
    v_team := v_team || jsonb_build_object('checkin_last', (
      select max(coalesce(c.closed_at, c.started_at)) from public.team_check_ins c
      where c.team_id = p.team_id and c.status <> 'skipped' and public.team_check_in_complete(c.id)));
  end if;
  if 'testproject' = any(p.views) then
    v_team := v_team || jsonb_build_object('testproject', exists (
      select 1 from public.relationship_test_projects tp
      join public.relationships r on r.id = tp.relationship_id and r.founder_team_id = p.team_id
      where tp.status in ('active', 'closed')
        and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = r.user_a_id)
        and exists (select 1 from public.founder_team_members m where m.team_id = p.team_id and m.user_id = r.user_b_id)));
  end if;

  return jsonb_build_object('active', true, 'reason', null, 'views', to_jsonb(p.views), 'members', v_members, 'team', v_team);
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. "Noch zu tun": abgelaufene Programme nicht mehr
-- ---------------------------------------------------------------------------
create or replace function public.get_my_program_todo()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_out jsonb := '[]'::jsonb;
  p record;
  v_core public.person_core%rowtype;
  v_steps jsonb;
  v_team jsonb;
  v_readiness jsonb;
  v_venture jsonb;
begin
  if v_me is null then
    return v_out;
  end if;
  select * into v_core from public.person_core where user_id = v_me;

  for p in
    select pr.id, pr.team_id, pr.views, pr.access_ends_at, o.name as org_name, t.name as team_name,
           exists (select 1 from public.team_program_consents c where c.program_id = pr.id and c.founder_user_id = v_me) as i_approved,
           public.team_program_is_active(pr.id) as is_active
    from public.team_programs pr
    join public.advisor_orgs o on o.id = pr.org_id and o.status = 'active'
    join public.founder_teams t on t.id = pr.team_id
    where pr.status <> 'ended' and pr.access_ends_at > pg_catalog.now()
      and exists (select 1 from public.founder_team_members m where m.team_id = pr.team_id and m.user_id = v_me)
    order by pr.created_at
  loop
    v_steps := jsonb_build_object(
      'work', case when 'work' = any(p.views) then public.workstyle_current_core_assessment(v_me) is not null end,
      'capability', case when 'capability' = any(p.views) then exists (select 1 from public.person_capability_entries e where e.user_id = v_me) end,
      'strengths', case when 'strengths' = any(p.views) then exists (select 1 from public.person_strengths s where s.user_id = v_me) end,
      'direction', case when 'direction' = any(p.views) then exists (select 1 from public.direction_statements d where d.user_id = v_me) end,
      'values', case when 'values' = any(p.views) then exists (select 1 from public.person_values v where v.user_id = v_me) end,
      'background', case when 'background' = any(p.views) then (
        nullif(btrim(coalesce(v_core.location_region, '')), '') is not null
        or cardinality(coalesce(v_core.industries, '{}')) > 0
        or cardinality(coalesce(v_core.expertise, '{}')) > 0) end
    );
    v_readiness := public.get_workstyle_team_share_readiness(p.team_id);
    v_venture := public.get_assessment_team_readiness(p.team_id, 'venture-alignment-v2-beta1');
    if 'work' = any(p.views) and 'team_compare' = any(p.views) then
      v_steps := v_steps || jsonb_build_object('work_share', coalesce((v_readiness ->> 'viewer_team_share')::boolean, false));
    end if;
    if 'venture' = any(p.views) then
      v_steps := v_steps || jsonb_build_object('venture', coalesce(v_venture #>> '{own,state}' = 'completed', false));
      -- Das Programm sieht nur die mit dem Team geteilte Fassung: das Teilen gehoert deshalb immer dazu.
      v_steps := v_steps || jsonb_build_object('venture_share', coalesce((v_venture #>> '{own,shared}')::boolean, false));
    end if;
    v_steps := jsonb_strip_nulls(v_steps);

    v_team := '{}'::jsonb;
    if 'team_compare' = any(p.views) then
      v_team := v_team || jsonb_build_object('team_compare', coalesce((public.get_workstyle_product_team(p.team_id) ->> 'status') = 'ready', false));
    end if;
    if 'venture_compare' = any(p.views) then
      v_team := v_team || jsonb_build_object('venture_compare', coalesce(v_venture ->> 'status' = 'ready', false));
    end if;
    if 'setup' = any(p.views) then
      v_team := v_team || jsonb_build_object('setup', exists (select 1 from public.founder_team_setup_items i where i.team_id = p.team_id));
    end if;

    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'program_id', p.id, 'team_id', p.team_id, 'team_name', p.team_name, 'org_name', p.org_name,
      'access_ends_at', p.access_ends_at, 'views', to_jsonb(p.views),
      'i_approved', p.i_approved, 'is_active', p.is_active,
      'steps', v_steps, 'team', v_team
    ));
  end loop;
  return v_out;
end;
$$;

-- ---------------------------------------------------------------------------
-- 12. Zusammenfassung eines Codes - auch ohne passendes Team (Neues-Team-Weg), mit derselben Versuchsbremse
-- ---------------------------------------------------------------------------
create or replace function public.get_team_program_code_summary(p_code text)
returns table (org_name text, views text[], program_ends_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code public.team_program_codes%rowtype;
begin
  if auth.uid() is null or not public.team_program_code_may_try() then
    return;
  end if;
  select * into v_code from public.team_program_codes c
  where c.code = upper(btrim(coalesce(p_code, '')))
    and c.status = 'active' and c.expires_at > pg_catalog.now() and c.uses < c.max_uses
    and exists (select 1 from public.advisor_orgs o where o.id = c.org_id and o.status = 'active');
  if not found then
    insert into public.team_program_code_attempts (user_id) values (auth.uid());
    return;
  end if;
  return query select o.name, v_code.views, v_code.program_ends_at from public.advisor_orgs o where o.id = v_code.org_id;
end;
$$;
revoke all on function public.get_team_program_code_summary(text) from public, anon;
grant execute on function public.get_team_program_code_summary(text) to authenticated;

commit;
