-- ---------------------------------------------------------------------------
-- Emotionale Kompetenzen: Teamfreigabe je Bereich und Teamvergleich (02.12.2026)
-- ---------------------------------------------------------------------------
--
-- EIGENER VERTRAG, nicht team_shares/team_profile_shares und nie automatisch beim Beitritt: Eine Person gibt einzelne
-- Bereiche ihres Ergebnisses fuer ein Team frei. Teilbar sind nur WAHR, REG, KON, FB, REF, UNS. Nie teilbar: Block 8
-- (ec_strain_answers, eigene Tabelle, hier gar nicht gelesen), VER (Vertrauen ist eine Beziehungsfrage; einzelne
-- Haeufigkeiten wie „Vertrauliches weitergegeben“ gehoeren nicht ins Team) und die Kontrollfragen (QC).
--
-- GEGENSEITIG je Bereich: get_ec_team zeigt einer Person die Antworten eines anderen Mitglieds in einem Bereich nur,
-- wenn beide diesen Bereich freigegeben haben und beide ein abgeschlossenes Ergebnis haben. Nur aktuelle Mitglieder
-- lesen; keine Advisor, keine Programme, kein FIND. Austritt beendet die Freigabe; Zustimmung und Widerruf landen in
-- consent_events (kind 'team_share', detail.scope 'emotional_competence').
--
-- Keine bestehende Zeile und kein bestehender Vertrag wird veraendert.
-- ---------------------------------------------------------------------------
begin;

create table public.ec_team_shares (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.founder_teams(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  area text not null check (area in ('WAHR','REG','KON','FB','REF','UNS')),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (team_id, owner_user_id, area),
  check (revoked_at is null or revoked_at >= granted_at)
);
create index ec_team_shares_team_idx on public.ec_team_shares (team_id) where revoked_at is null;
comment on table public.ec_team_shares is
  'Emotionale Kompetenzen: Freigabe einzelner Bereiche fuer ein Team. Eigener Vertrag, nie automatisch. Schreiben nur ueber set_ec_team_share, lesen der Inhalte nur ueber get_ec_team (gegenseitig je Bereich).';
alter table public.ec_team_shares enable row level security;
revoke all on public.ec_team_shares from public, anon, authenticated;
grant select on public.ec_team_shares to authenticated;
-- Nur die eigenen Freigaben: Niemand sonst sieht, wer was geteilt oder zurueckgenommen hat.
create policy ec_team_shares_select_own on public.ec_team_shares for select to authenticated using (owner_user_id = auth.uid());

-- Juengster abgeschlossener Durchgang einer Person (intern).
create function public.ec_latest_submitted_run(p_user uuid) returns uuid
language sql stable security definer set search_path='' as $$
  select r.id from public.ec_runs r where r.user_id = p_user and r.submitted_at is not null order by r.submitted_at desc, r.id limit 1
$$;
revoke all on function public.ec_latest_submitted_run(uuid) from public, anon, authenticated;

-- Freigaben setzen: die vollstaendige Liste der Bereiche, die fuer dieses Team gelten sollen.
create function public.set_ec_team_share(p_team_id uuid, p_areas text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare wanted text[] := coalesce(p_areas, '{}'); before text[]; after text[];
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if p_team_id is null or not public.is_current_user_founder_team_member(p_team_id) then
    raise exception 'not_team_member' using errcode='42501'; end if;
  if exists (select 1 from unnest(wanted) a where a not in ('WAHR','REG','KON','FB','REF','UNS')) then
    raise exception 'invalid_ec_area' using errcode='22023'; end if;
  if cardinality(wanted) > 0 and public.ec_latest_submitted_run(auth.uid()) is null then
    raise exception 'ec_result_required' using errcode='23514'; end if;
  select coalesce(array_agg(area order by area), '{}') into before from public.ec_team_shares
   where team_id = p_team_id and owner_user_id = auth.uid() and revoked_at is null;
  insert into public.ec_team_shares as existing (team_id, owner_user_id, area)
  select p_team_id, auth.uid(), a from unnest(wanted) a
  on conflict (team_id, owner_user_id, area) do update set
    granted_at = case when existing.revoked_at is null then existing.granted_at else now() end,
    revoked_at = null, updated_at = now();
  update public.ec_team_shares set revoked_at = now(), updated_at = now()
   where team_id = p_team_id and owner_user_id = auth.uid() and revoked_at is null and not (area = any (wanted));
  select coalesce(array_agg(area order by area), '{}') into after from public.ec_team_shares
   where team_id = p_team_id and owner_user_id = auth.uid() and revoked_at is null;
  if exists (select 1 from unnest(after) a where not (a = any (before))) then
    insert into public.consent_events(user_id, kind, ref_id, action, detail, actor_user_id)
    values (auth.uid(), 'team_share', p_team_id, 'granted', jsonb_build_object('scope', 'emotional_competence', 'areas', to_jsonb(after)), auth.uid());
  end if;
  if exists (select 1 from unnest(before) a where not (a = any (after))) then
    insert into public.consent_events(user_id, kind, ref_id, action, detail, actor_user_id)
    values (auth.uid(), 'team_share', p_team_id, 'revoked', jsonb_build_object('scope', 'emotional_competence', 'areas', to_jsonb(after)), auth.uid());
  end if;
  return jsonb_build_object('team_id', p_team_id, 'areas', to_jsonb(after));
end $$;

-- Teamvergleich: nur fuer aktuelle Mitglieder. Je Mitglied nur die Bereiche, die beide geteilt haben.
create function public.get_ec_team(p_team_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); my_run uuid; my_areas text[]; people jsonb := '[]'; m record; their_areas text[]; visible text[]; run uuid;
begin
  if me is null or p_team_id is null or not public.is_current_user_founder_team_member(p_team_id) then return null; end if;
  my_run := public.ec_latest_submitted_run(me);
  select coalesce(array_agg(area order by area), '{}') into my_areas from public.ec_team_shares
   where team_id = p_team_id and owner_user_id = me and revoked_at is null;
  for m in
    select tm.user_id, coalesce(nullif(btrim(p.display_name), ''), 'Founder') as name
    from public.founder_team_members tm left join public.profiles p on p.user_id = tm.user_id
    where tm.team_id = p_team_id order by tm.created_at, tm.user_id
  loop
    run := public.ec_latest_submitted_run(m.user_id);
    select coalesce(array_agg(area order by area), '{}') into their_areas from public.ec_team_shares
     where team_id = p_team_id and owner_user_id = m.user_id and revoked_at is null;
    if m.user_id = me then
      visible := case when run is null then '{}' else my_areas end;
    elsif run is null or my_run is null then
      visible := '{}';
    else
      select coalesce(array_agg(a order by a), '{}') into visible from unnest(their_areas) a where a = any (my_areas);
    end if;
    people := people || jsonb_build_array(jsonb_build_object(
      'person_id', m.user_id, 'name', m.name, 'is_viewer', m.user_id = me, 'has_result', run is not null,
      -- Wer etwas geteilt hat, sieht man nur fuer die Bereiche, die man selbst teilt (gegenseitig).
      'visible_areas', to_jsonb(visible),
      'answers', case when cardinality(visible) = 0 then '[]'::jsonb else coalesce((
        select jsonb_agg(jsonb_build_object('item_key', a.item_key, 'item_version', a.item_version, 'scale_value', a.scale_value,
          'most_option', a.most_option, 'least_option', a.least_option, 'did_not_occur', a.did_not_occur) order by a.item_key)
        from public.ec_answers a join public.ec_item_versions i on i.instrument_id = 'founder-emotional-competence-v1'
          and i.item_key = a.item_key and i.item_version = a.item_version
        where a.run_id = run and i.definition->>'area' = any (visible)), '[]'::jsonb) end
    ));
  end loop;
  return jsonb_build_object('team_id', p_team_id, 'own_areas', to_jsonb(my_areas), 'own_has_result', my_run is not null, 'people', people);
end $$;

revoke all on function public.set_ec_team_share(uuid, text[]), public.get_ec_team(uuid) from public, anon;
grant execute on function public.set_ec_team_share(uuid, text[]), public.get_ec_team(uuid) to authenticated;

-- Austritt beendet die Freigabe; ein spaeterer Wiedereintritt teilt nichts.
create function public.end_ec_team_shares_on_member_removal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update public.ec_team_shares set revoked_at = now(), updated_at = now()
   where team_id = old.team_id and owner_user_id = old.user_id and revoked_at is null;
  return old;
end $$;
revoke all on function public.end_ec_team_shares_on_member_removal() from public, anon, authenticated;
create trigger end_ec_team_shares_on_member_removal after delete on public.founder_team_members
  for each row execute function public.end_ec_team_shares_on_member_removal();

-- Wer sein Ergebnis loescht, teilt nichts mehr.
create function public.end_ec_team_shares_on_run_delete() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if public.ec_latest_submitted_run(old.user_id) is null then
    update public.ec_team_shares set revoked_at = now(), updated_at = now() where owner_user_id = old.user_id and revoked_at is null;
  end if;
  return old;
end $$;
revoke all on function public.end_ec_team_shares_on_run_delete() from public, anon, authenticated;
create trigger end_ec_team_shares_on_run_delete after delete on public.ec_runs
  for each row execute function public.end_ec_team_shares_on_run_delete();

notify pgrst, 'reload schema';
commit;
