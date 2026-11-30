-- Freigaben, Schritt 4: Das Ja beim Beitritt gilt fuer den BEREICH Werte - auch, wenn die Werte erst spaeter entstehen.
--
-- Bisher legte der Beitritt die Werte-Freigabe nur an, wenn schon Werte gespeichert waren. Wer sie erst nach dem Beitritt
-- ausfuellte, war nicht freigegeben - anders als bei Arbeitsweise, Faehigkeiten, Staerken und Richtung, bei denen die Freigabe
-- am Bereich haengt. Das war eine Luecke, keine Absicht.
--
-- GRENZEN BLEIBEN: nur fuer das Team, dem die Person beigetreten ist; jederzeit einzeln zuruecknehmbar
-- (`set_value_team_share(team, false)`); `get_team_values` liefert weiter nur Werte, die wirklich gespeichert sind - eine Freigabe
-- ohne Werte zeigt dem Team nichts. Loescht die Person alle Werte, entfaellt die Freigabe wie bisher (bewusste Handlung).
-- Connect, FIND, Advisor und Forschung sind davon nicht beruehrt.

begin;

create or replace function public.set_value_team_share(p_team_id uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_current_user_founder_team_member(p_team_id) then
    raise exception 'values_not_yours' using errcode = '42501';
  end if;
  if p_on then
    insert into public.person_value_team_shares (user_id, team_id) values (auth.uid(), p_team_id) on conflict do nothing;
  else
    delete from public.person_value_team_shares where user_id = auth.uid() and team_id = p_team_id;
  end if;
end;
$$;
revoke all on function public.set_value_team_share(uuid, boolean) from public, anon;
grant execute on function public.set_value_team_share(uuid, boolean) to authenticated;

create or replace function public.consent_team_share_on_join(p_team_id uuid, p_text_version text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_shared text[] := array['workstyle_capability', 'strengths_direction', 'values'];
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_team_id is null or not public.is_current_user_founder_team_member(p_team_id) then
    raise exception 'not_team_member' using errcode = '42501';
  end if;

  perform public.set_team_share(p_team_id, true);
  perform public.set_team_strengths_share(p_team_id, true);
  perform public.set_value_team_share(p_team_id, true);

  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  values (
    v_user, 'team_invite', p_team_id, 'granted',
    pg_catalog.jsonb_build_object('team_id', p_team_id, 'shared', v_shared, 'skipped', pg_catalog.to_jsonb(array[]::text[])),
    v_user,
    nullif(pg_catalog.btrim(coalesce(p_text_version, '')), '')
  );

  return pg_catalog.jsonb_build_object('team_id', p_team_id, 'shared', v_shared, 'skipped', pg_catalog.to_jsonb(array[]::text[]));
end;
$$;

revoke all on function public.consent_team_share_on_join(uuid, text) from public, anon;
grant execute on function public.consent_team_share_on_join(uuid, text) to authenticated;

commit;
