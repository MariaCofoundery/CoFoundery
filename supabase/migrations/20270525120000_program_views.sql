-- Accelerator-Programm, Schritt 1a: Das Programm legt vorher fest, was es sehen will (Maria, 01.12.2026).
--
-- ENTSCHEIDUNG: Der Accelerator kreuzt beim Code bzw. bei der Einladung an, was er von den Teams sehen will (`views`). Genau diese
-- Liste sieht jede Person beim Beitritt; ihr Ja gilt fuer diese Liste, bis zum Programmende oder Austritt. Sehen duerfen die
-- Programmleitung und die dem Team zugeordneten Bezugspersonen (`can_manage_team_program`: Programm aktiv = alle aktuellen
-- Mitglieder haben zugestimmt, Besetzung stimmt, Ende nicht erreicht). Nur lesen.
--
-- BEREICHE (`views`)
--   je Person:  work (Arbeitsweise mit Auswertung), capability, strengths, direction (Antrieb), values, background, venture
--   fuers Team: team_compare (Teamvergleich), venture_compare, setup, financing, testproject, checkin
--
-- WAS DAS TUT
--   1. `views` an Code, Einladung und Programm; `views` und `text_version` an der Zustimmung je Person.
--      Bestehende Programme/Codes/Einladungen: genau das, was sie heute oeffnen (Teambericht-Flag -> team_compare, Setup -> setup).
--      Die alten Flags `includes_team_report`/`includes_setup` werden aus `views` gesetzt und bleiben fuer bestehende Leser stimmig.
--   2. `program_viewer_sees(person, view)`: die eine Pruefung fuer alle Lesewege. Die Person muss aktuelles Mitglied sein, das
--      Programm aktiv, der Bereich auf der Liste UND auf ihrer eigenen Zustimmung.
--   3. Diese Pruefung als zweiter Weg in die bestehenden Lesefunktionen:
--      - `has_advisor_person_access` (Basisdaten/Hintergrund, Faehigkeiten, Staerken, Antrieb) - wie eine Personenfreigabe;
--      - `get_workstyle_product_profile` (Arbeitsweise) - damit wird auch der Teambericht fuer Programme lesbar, ohne dass jede
--        Person zusaetzlich an jeden Coach teilen muss (Befund der Bestandsaufnahme 01.12.2026);
--      - `can_read_workstyle_team` nimmt `team_compare` statt des Flags.
--   4. `get_program_team_checklist`: der Stand je Person und Team fuer die Checkliste des Accelerators - nur erledigt/offen,
--      keine Inhalte. Vor der Zustimmung aller: nur, wer schon zugestimmt hat (ohne Namen der anderen).
--
-- NIE: Entwuerfe, Forschungsantworten, private Betragsfelder. Die bestehenden Lesefunktionen filtern das bereits; hier kommt nur
-- ein weiterer Berechtigter dazu, kein neuer Inhalt.

begin;

-- ---------------------------------------------------------------------------
-- 1. Die Liste der Bereiche
-- ---------------------------------------------------------------------------
create or replace function public.program_view_keys()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['work','capability','strengths','direction','values','background','venture',
               'team_compare','venture_compare','setup','financing','testproject','checkin']::text[];
$$;

alter table public.team_programs add column views text[] not null default '{}';
alter table public.team_program_codes add column views text[] not null default '{}';
alter table public.team_program_invites add column views text[] not null default '{}';
alter table public.team_program_consents add column views text[];
alter table public.team_program_consents add column text_version text;

-- Bestehendes: genau das, was heute offen ist.
update public.team_programs set views =
  (case when includes_team_report then array['team_compare'] else '{}'::text[] end)
  || (case when includes_setup then array['setup'] else '{}'::text[] end);
update public.team_program_codes set views =
  (case when includes_team_report then array['team_compare'] else '{}'::text[] end) || array['setup'];
update public.team_program_invites set views =
  (case when includes_team_report then array['team_compare'] else '{}'::text[] end) || array['setup'];
update public.team_program_consents c set views = p.views from public.team_programs p where p.id = c.program_id;

alter table public.team_programs add constraint team_programs_views_known check (views <@ public.program_view_keys());
alter table public.team_program_codes add constraint team_program_codes_views_known check (views <@ public.program_view_keys());
alter table public.team_program_invites add constraint team_program_invites_views_known check (views <@ public.program_view_keys());

-- Neue Codes/Einladungen ohne Angabe: wie bisher (Setup ja, Teambericht laut Flag).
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
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- Code und Einladung: die Liste mitgeben (alte Aufrufe ohne Liste verhalten sich wie bisher)
-- ---------------------------------------------------------------------------
drop function if exists public.create_team_program_code(uuid, text, text, integer, integer, timestamptz, boolean);

create function public.create_team_program_code(
  p_org_id uuid,
  p_code text,
  p_label text default null,
  p_max_uses integer default 10,
  p_valid_days integer default 90,
  p_program_ends_at timestamptz default null,
  p_includes_team_report boolean default false,
  p_views text[] default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_end timestamptz := coalesce(p_program_ends_at, pg_catalog.now() + interval '12 months');
  v_views text[] := public.program_views_or_default(p_views, p_includes_team_report);
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.org_has_right(p_org_id, 'teams') then
    raise exception 'advisor_org_owner_required' using errcode = '42501';
  end if;
  if v_end <= pg_catalog.now() + interval '1 day' or v_end > pg_catalog.now() + interval '36 months' then
    raise exception 'invalid_program_end' using errcode = '22023';
  end if;
  if (select count(*) from public.team_program_codes c
      where c.org_id = p_org_id and c.status = 'active' and c.expires_at > pg_catalog.now()) >= 5 then
    raise exception 'team_program_code_limit' using errcode = '53400';
  end if;
  insert into public.team_program_codes (org_id, created_by_user_id, label, code, max_uses, expires_at, program_ends_at, includes_team_report, views)
  values (
    p_org_id, auth.uid(), nullif(btrim(coalesce(p_label, '')), ''), p_code,
    least(greatest(coalesce(p_max_uses, 10), 1), 100),
    pg_catalog.now() + make_interval(days => least(greatest(coalesce(p_valid_days, 90), 1), 365)),
    v_end,
    'team_compare' = any(v_views),
    v_views
  )
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.create_team_program_code(uuid, text, text, integer, integer, timestamptz, boolean, text[]) from public, anon;
grant execute on function public.create_team_program_code(uuid, text, text, integer, integer, timestamptz, boolean, text[]) to authenticated;

drop function if exists public.create_team_program_invite(uuid, text, text, timestamptz, boolean);

create function public.create_team_program_invite(
  p_org_id uuid,
  p_token_hash text,
  p_label text default null,
  p_program_ends_at timestamptz default null,
  p_includes_team_report boolean default false,
  p_views text[] default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_end timestamptz := coalesce(p_program_ends_at, pg_catalog.now() + interval '12 months');
  v_views text[] := public.program_views_or_default(p_views, p_includes_team_report);
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.org_has_right(p_org_id, 'teams') then
    raise exception 'advisor_org_owner_required' using errcode = '42501';
  end if;
  if v_end <= pg_catalog.now() + interval '1 day' or v_end > pg_catalog.now() + interval '36 months' then
    raise exception 'invalid_program_end' using errcode = '22023';
  end if;
  if (
    select count(*) from public.team_program_invites i
    where i.org_id = p_org_id and i.status = 'open' and i.expires_at > pg_catalog.now()
  ) >= 25 then
    raise exception 'team_program_invite_limit' using errcode = '53400';
  end if;
  insert into public.team_program_invites (org_id, created_by_user_id, token_hash, label, program_ends_at, includes_team_report, views)
  values (p_org_id, auth.uid(), p_token_hash, nullif(btrim(coalesce(p_label, '')), ''), v_end, 'team_compare' = any(v_views), v_views)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.create_team_program_invite(uuid, text, text, timestamptz, boolean, text[]) from public, anon;
grant execute on function public.create_team_program_invite(uuid, text, text, timestamptz, boolean, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Start und Zustimmung: Liste kopieren, an jeder Zustimmung festhalten
-- ---------------------------------------------------------------------------
create or replace function public.start_team_program_by_code(p_code text, p_team_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_code public.team_program_codes%rowtype;
  v_program uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not public.team_program_code_may_try() then
    return null;
  end if;
  if not exists (
    select 1 from public.founder_team_members m
    join public.founder_teams t on t.id = m.team_id and t.archived_at is null
    where m.team_id = p_team_id and m.user_id = v_user
  ) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;

  select * into v_code from public.team_program_codes c
  where c.code = upper(btrim(coalesce(p_code, '')))
    and c.status = 'active' and c.expires_at > pg_catalog.now() and c.uses < c.max_uses
    and c.program_ends_at > pg_catalog.now()
    and exists (select 1 from public.advisor_orgs o where o.id = c.org_id and o.status = 'active')
  for update;
  if not found then
    insert into public.team_program_code_attempts (user_id) values (v_user);
    return null;
  end if;
  if exists (select 1 from public.team_programs p where p.org_id = v_code.org_id and p.team_id = p_team_id and p.status <> 'ended') then
    raise exception 'team_program_already_in' using errcode = '23505';
  end if;

  insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report, includes_setup, views)
  values (v_code.org_id, p_team_id, v_user, v_code.program_ends_at, 'team_compare' = any(v_code.views), 'setup' = any(v_code.views), v_code.views)
  returning id into v_program;
  insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
  values (v_program, v_user, v_code.views, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''));
  update public.team_program_codes set uses = uses + 1 where id = v_code.id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, v_user, 'program_invited', v_program, '/programm'
  from public.founder_team_members m
  where m.team_id = p_team_id and m.user_id <> v_user
  on conflict do nothing;

  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$$;
revoke all on function public.start_team_program_by_code(text, uuid) from public, anon;
grant execute on function public.start_team_program_by_code(text, uuid) to authenticated;

create or replace function public.start_team_program(p_token_hash text, p_team_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_invite public.team_program_invites%rowtype;
  v_program uuid;
begin
  if v_user is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.founder_team_members m
    join public.founder_teams t on t.id = m.team_id and t.archived_at is null
    where m.team_id = p_team_id and m.user_id = v_user
  ) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;

  select * into v_invite from public.team_program_invites
  where token_hash = p_token_hash and status = 'open' and expires_at > pg_catalog.now()
  for update;
  if not found
     or not exists (select 1 from public.advisor_orgs o where o.id = v_invite.org_id and o.status = 'active') then
    raise exception 'team_program_invite_invalid' using errcode = '22023';
  end if;

  insert into public.team_programs (org_id, team_id, started_by_user_id, access_ends_at, includes_team_report, includes_setup, views)
  values (v_invite.org_id, p_team_id, v_user, v_invite.program_ends_at, 'team_compare' = any(v_invite.views), 'setup' = any(v_invite.views), v_invite.views)
  returning id into v_program;

  insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
  values (v_program, v_user, v_invite.views, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''));
  update public.team_program_invites
  set status = 'used', used_at = pg_catalog.now(), used_by_user_id = v_user
  where id = v_invite.id;

  insert into public.in_app_notices (recipient_user_id, actor_user_id, kind, subject_id, path)
  select m.user_id, v_user, 'program_invited', v_program, '/programm'
  from public.founder_team_members m
  where m.team_id = p_team_id and m.user_id <> v_user
  on conflict do nothing;

  perform public.team_program_try_activate(v_program);
  return v_program;
end;
$$;
revoke all on function public.start_team_program(text, uuid) from public, anon;
grant execute on function public.start_team_program(text, uuid) to authenticated;

create or replace function public.consent_team_program(p_program_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team uuid;
  v_views text[];
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  select team_id, views into v_team, v_views from public.team_programs where id = p_program_id and status <> 'ended';
  if v_team is null or not exists (
    select 1 from public.founder_team_members m where m.team_id = v_team and m.user_id = auth.uid()
  ) then
    raise exception 'team_program_not_your_team' using errcode = '42501';
  end if;
  insert into public.team_program_consents (program_id, founder_user_id, views, text_version)
  values (p_program_id, auth.uid(), v_views, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''))
  on conflict do nothing;
  update public.in_app_notices
  set read_at = coalesce(read_at, pg_catalog.now())
  where recipient_user_id = auth.uid() and kind = 'program_invited' and subject_id = p_program_id;
  perform public.team_program_try_activate(p_program_id);
end;
$$;
revoke all on function public.consent_team_program(uuid) from public, anon;
grant execute on function public.consent_team_program(uuid) to authenticated;

-- Protokoll: die Liste steht im Zustimmungseintrag.
create or replace function public.log_team_program_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_program public.team_programs%rowtype;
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
    coalesce(auth.uid(), new.founder_user_id),
    coalesce(new.text_version, nullif(pg_catalog.current_setting('app.consent_text_version', true), ''))
  );
  return new;
end;
$$;
revoke all on function public.log_team_program_consent() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Die eine Pruefung: sieht die angemeldete Person diesen Bereich dieser Person ueber ein Programm?
-- ---------------------------------------------------------------------------
create or replace function public.program_viewer_sees(p_person uuid, p_view text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and p_person is not null
    and p_person <> auth.uid()
    and exists (
      select 1
      from public.team_programs pr
      join public.founder_team_members m on m.team_id = pr.team_id and m.user_id = p_person
      join public.team_program_consents c on c.program_id = pr.id and c.founder_user_id = p_person
      where p_view = any(pr.views)
        and p_view = any(coalesce(c.views, pr.views))
        and public.can_manage_team_program(pr.id)
    );
$$;
revoke all on function public.program_viewer_sees(uuid, text) from public, anon;
grant execute on function public.program_viewer_sees(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3a. Personenzugang: ein aktives Programm mit dem Bereich zaehlt wie eine Freigabe (nur fuer die angemeldete Person selbst)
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
        when 'base' then 'background'
        when 'capability' then 'capability'
        when 'capability_depth' then 'capability'
        when 'strengths' then 'strengths'
        when 'direction' then 'direction'
        else null
      end
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- 3b. Arbeitsweise: Programm mit `work` wie ein Teilen mit dem Team (keine ausgeblendeten Bloecke - die Liste ist die Freigabe)
-- ---------------------------------------------------------------------------
create or replace function public.get_workstyle_product_profile(p_person_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a public.assessments; rows jsonb; manifest text; via_team boolean:=false; items_version text;
begin
 if auth.uid() is null then return null; end if;
 select * into a from public.assessments where id=public.workstyle_current_core_assessment(p_person_id);
 if a.id is null and p_person_id=auth.uid() then
  select * into a from public.assessments where user_id=p_person_id
  and instrument_id in ('founder-workstyle-pretest-8-5a-v4','founder-workstyle-pretest-8-5a-v3')
  and submitted_at is not null order by created_at desc,id limit 1;
 end if;
 if a.id is null then return null; end if;
 if p_person_id<>auth.uid() then
  via_team:=public.team_share_visible(p_person_id,auth.uid()) or public.program_viewer_sees(p_person_id,'work');
  if not via_team and not public.alignment_share_is_effective(a.id,auth.uid()) then return null; end if;
 end if;
 select manifest_version into manifest from public.workstyle_pretest_sessions where assessment_id=a.id;
 if manifest is distinct from (case a.instrument_id when 'founder-workstyle-pretest-8-5a-v5' then '5.0.0' when 'founder-workstyle-pretest-8-5a-v4' then '4.0.0' when 'founder-workstyle-pretest-8-5a-v3' then '3.0.0' end) then return null; end if;
 items_version:=case a.instrument_id when 'founder-workstyle-pretest-8-5a-v5' then 'v5.0' when 'founder-workstyle-pretest-8-5a-v4' then 'v4.0' else '8.4-v0.4' end;
 select coalesce(jsonb_agg(jsonb_build_object('item_key',r.block_id,'item_version',r.item_version,'value',r.value,'missing_reason',r.missing_code) order by i.position),'[]') into rows
 from public.alignment_answers r join public.workstyle_item_versions i on i.instrument_id=a.instrument_id and i.item_key=r.block_id and i.item_version=r.item_version
 where r.assessment_id=a.id and i.item_version=items_version and i.definition->>'scientific_status'='core'
 and i.definition->>'usage'='core' and i.definition->>'research_only'='false'
 and (p_person_id=auth.uid() or via_team or not exists(select 1 from public.alignment_shares s join public.alignment_share_hidden_blocks h on h.share_id=s.id where s.assessment_id=a.id and s.recipient_user_id=auth.uid() and h.block_id=r.block_id));
 if jsonb_array_length(rows)=0 then return null; end if;
 return jsonb_build_object('person_id',p_person_id,'assessment_id',a.id,'instrument_id',a.instrument_id,
  'assessment_version',case a.instrument_id when 'founder-workstyle-pretest-8-5a-v5' then '8.5a-v5' when 'founder-workstyle-pretest-8-5a-v4' then '8.5a-v4' else '8.5a-v3' end,
  'manifest_version',manifest,'item_version',items_version,'completed_at',a.submitted_at,'answers',rows);
end $$;

-- ---------------------------------------------------------------------------
-- 3c. Teambericht: `team_compare` auf der Liste statt des Flags (das Flag bleibt synchron)
-- ---------------------------------------------------------------------------
create or replace function public.can_read_workstyle_team(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
 select auth.uid() is not null and (
 public.is_current_user_founder_team_member(p_team_id)
 or exists(select 1 from public.advisor_team_reviews r where r.team_id=p_team_id and r.team_access_ended_at is null and public.has_advisor_team_review_access(r.id,auth.uid())
 and not exists(select 1 from public.founder_team_members m where m.team_id=p_team_id and not exists(select 1 from public.advisor_team_review_members rm where rm.review_id=r.id and rm.subject_user_id=m.user_id and rm.decision='approved'))
 and (select count(*) from public.advisor_team_review_members rm where rm.review_id=r.id)=(select count(*) from public.founder_team_members m where m.team_id=p_team_id))
 or exists(select 1 from public.team_programs pr where pr.team_id=p_team_id and 'team_compare' = any(pr.views) and public.can_manage_team_program(pr.id))
 or ((select count(*) from public.founder_team_members where team_id=p_team_id)=2 and exists(
 select 1 from public.relationships r join public.relationship_advisors ra on ra.relationship_id=r.id
 where r.founder_team_id=p_team_id and ra.advisor_user_id=auth.uid() and ra.status='linked'
 and ra.revoked_at is null and ra.founder_a_approved and ra.founder_b_approved
 and exists(select 1 from public.founder_team_members m where m.team_id=p_team_id and m.user_id=r.user_a_id)
 and exists(select 1 from public.founder_team_members m where m.team_id=p_team_id and m.user_id=r.user_b_id))))
$$;

-- ---------------------------------------------------------------------------
-- 4. Checkliste fuer den Accelerator: erledigt/offen je Person und Bereich, keine Inhalte
-- ---------------------------------------------------------------------------
create or replace function public.is_team_program_staff(p_program_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.team_programs p
    where p.id = p_program_id and p.status <> 'ended'
      and (
        exists (select 1 from public.team_program_contacts c where c.program_id = p.id and c.advisor_user_id = auth.uid()
                and public.is_advisor_org_member(p.org_id))
        or public.is_advisor_org_lead_of(p.org_id)
      )
  );
$$;
revoke all on function public.is_team_program_staff(uuid) from public, anon;
grant execute on function public.is_team_program_staff(uuid) to authenticated;

create or replace function public.get_program_team_checklist(p_program_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.team_programs%rowtype;
  v_active boolean;
  v_members jsonb;
  v_team jsonb := '{}'::jsonb;
begin
  if not public.is_team_program_staff(p_program_id) then
    raise exception 'team_program_not_staff' using errcode = '42501';
  end if;
  select * into p from public.team_programs where id = p_program_id;
  v_active := public.can_manage_team_program(p_program_id);

  if not v_active then
    -- Noch nicht alle haben zugestimmt: nur, wer schon zugestimmt hat. Die anderen ohne Namen.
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
    return jsonb_build_object('active', false, 'views', to_jsonb(p.views), 'members', v_members, 'team', '{}'::jsonb);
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
      'venture', case when 'venture' = any(p.views) then exists (
        select 1 from public.assessments a
        where a.user_id = m.user_id and a.venture_id = p.team_id
          and a.instrument_id = 'venture-alignment-v2-beta1' and a.submitted_at is not null) end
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
  if 'setup' = any(p.views) then
    v_team := v_team || jsonb_build_object('setup',
      exists (select 1 from public.founder_team_setup_items i where i.team_id = p.team_id));
  end if;

  return jsonb_build_object('active', true, 'views', to_jsonb(p.views), 'members', v_members, 'team', v_team);
end;
$$;
revoke all on function public.get_program_team_checklist(uuid) from public, anon;
grant execute on function public.get_program_team_checklist(uuid) to authenticated;

commit;
