-- Freigaben, Schritt 8: Wer dem Team VOR dem Umbau beigetreten ist, bekommt dasselbe Ja wie alle, die danach beitreten.
--
-- Hintergrund: Seit dem Umbau gilt beim Beitritt EIN Ja fuer Arbeitsweise, Faehigkeiten, Staerken, Richtung und Werte
-- (`consent_team_share_on_join`). Wer frueher beigetreten ist, hat dieses Ja nie gegeben; auf der Teamseite stand "nicht geteilt".
-- Maria (Produktverantwortung) hat am 30.11.2026 entschieden, dass es alle gegenwaertigen Mitglieder betreffen soll - es gibt nur
-- Family & Friends, die einverstanden sind. Die Freigabe ist weiterhin je Bereich und jederzeit zuruecknehmbar.
--
-- WAS DIE FUNKTION TUT: Fuer jedes aktuelle Teammitglied und jeden der drei Bereiche legt sie eine Freigabe an, WENN es noch keine Zeile
-- gibt. Wer eine Freigabe schon einmal zurueckgenommen hat (Zeile mit `revoked_at`), bleibt zurueckgenommen - eine bewusste Entscheidung
-- wird nie ueberschrieben. Jede neue Freigabe steht im Zustimmungsprotokoll (`consent_events`, kind 'team_invite', Wortlaut
-- 'backfill-2026-11-30', `detail.backfill = true`). Sie gilt nur fuer das jeweilige Team; Connect, FIND, Advisor, Programme und
-- Forschung bleiben unberuehrt.
-- GRENZE BEI WERTEN: Dort gibt es kein `revoked_at`; wer die Werte-Freigabe zurueckgenommen hat, ist von "nie gesetzt" nicht zu
-- unterscheiden und wird mit freigegeben. Bei Family & Friends akzeptiert; zurueckzunehmen ist es weiterhin einzeln.

begin;

create or replace function public.backfill_team_member_shares(p_text_version text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed integer := 0;
  v_row record;
  v_shared text[];
  v_n integer;
begin
  for v_row in select m.team_id, m.user_id from public.founder_team_members m loop
    v_shared := array[]::text[];

    insert into public.team_shares (team_id, owner_user_id)
    select v_row.team_id, v_row.user_id
    where not exists (select 1 from public.team_shares s where s.team_id = v_row.team_id and s.owner_user_id = v_row.user_id);
    get diagnostics v_n = row_count;
    if v_n > 0 then v_shared := pg_catalog.array_append(v_shared, 'workstyle_capability'); end if;

    insert into public.team_profile_shares (team_id, owner_user_id)
    select v_row.team_id, v_row.user_id
    where not exists (select 1 from public.team_profile_shares s where s.team_id = v_row.team_id and s.owner_user_id = v_row.user_id);
    get diagnostics v_n = row_count;
    if v_n > 0 then v_shared := pg_catalog.array_append(v_shared, 'strengths_direction'); end if;

    insert into public.person_value_team_shares (user_id, team_id)
    select v_row.user_id, v_row.team_id
    where not exists (select 1 from public.person_value_team_shares s where s.user_id = v_row.user_id and s.team_id = v_row.team_id);
    get diagnostics v_n = row_count;
    if v_n > 0 then v_shared := pg_catalog.array_append(v_shared, 'values'); end if;

    if pg_catalog.cardinality(v_shared) > 0 then
      insert into public.consent_events (user_id, kind, ref_id, action, detail, actor_user_id, text_version)
      values (v_row.user_id, 'team_invite', v_row.team_id, 'granted',
              pg_catalog.jsonb_build_object('team_id', v_row.team_id, 'shared', v_shared, 'backfill', true), null,
              nullif(pg_catalog.btrim(coalesce(p_text_version, '')), ''));
      v_changed := v_changed + 1;
    end if;
  end loop;
  return v_changed;
end;
$$;
revoke all on function public.backfill_team_member_shares(text) from public, anon, authenticated;

select public.backfill_team_member_shares('backfill-2026-11-30');

commit;
