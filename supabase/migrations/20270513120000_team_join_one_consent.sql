-- Freigaben, Schritt 3: Beim Beitritt ins Team ein einziges Ja fuer alles, was zum Teamvergleich gehoert.
--
-- Der Dialog nennt: Arbeitsweise, Faehigkeiten, Staerken, Werte, Richtung. Bisher setzte der Beitritt nur die Teamfreigabe
-- (Arbeitsweise + Faehigkeiten). Diese Funktion setzt in EINEM Schritt zusaetzlich die Freigabe fuer Staerken und Richtung
-- sowie fuer Werte und schreibt das Zustimmungsprotokoll.
--
-- BEWUSST OHNE NEUE RECHTE: Jede der vier Freigaben bleibt eine eigene Zeile in ihrer eigenen Tabelle, mit ihren eigenen
-- Setzern (`set_team_share`, `set_team_strengths_share`, `set_value_team_share`). Diese Funktion ruft sie nur nacheinander
-- auf, fuer das Team, dem die Person gerade beigetreten ist. Sie kann nichts fuer andere Teams, Advisor, Programme, FIND
-- oder Forschung freigeben. Widerruf geht weiter einzeln ueber die bestehenden Setter.
--
-- WERTE: `set_value_team_share` verlangt gespeicherte Werte. Hat die Person noch keine, wird dieser Teil uebersprungen und
-- steht nicht im Protokoll; die Antwort sagt es ("skipped").

begin;

create or replace function public.consent_team_share_on_join(p_team_id uuid, p_text_version text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_shared text[] := array['workstyle_capability'];
  v_skipped text[] := array[]::text[];
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_team_id is null or not public.is_current_user_founder_team_member(p_team_id) then
    raise exception 'not_team_member' using errcode = '42501';
  end if;

  perform public.set_team_share(p_team_id, true);

  perform public.set_team_strengths_share(p_team_id, true);
  v_shared := pg_catalog.array_append(v_shared, 'strengths_direction');

  if exists (select 1 from public.person_values v where v.user_id = v_user) then
    perform public.set_value_team_share(p_team_id, true);
    v_shared := pg_catalog.array_append(v_shared, 'values');
  else
    v_skipped := pg_catalog.array_append(v_skipped, 'values');
  end if;

  insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
  values (
    v_user, 'team_invite', p_team_id, 'granted',
    pg_catalog.jsonb_build_object('team_id', p_team_id, 'shared', v_shared, 'skipped', v_skipped),
    v_user,
    nullif(pg_catalog.btrim(coalesce(p_text_version, '')), '')
  );

  return pg_catalog.jsonb_build_object('team_id', p_team_id, 'shared', v_shared, 'skipped', v_skipped);
end;
$$;

revoke all on function public.consent_team_share_on_join(uuid, text) from public, anon;
grant execute on function public.consent_team_share_on_join(uuid, text) to authenticated;

commit;
