-- Etappe 2, Luecken vor dem Tor (22.12.2026).
--
-- 1. Teams sehen "gerade nicht verfuegbar", wenn ein Mitglied gesperrt oder ausgeschlossen ist - ohne Grund,
--    Dauer oder Art (Bauplan Etappe 2, Abschnitt Sperren). Nur Mitglieder desselben Teams erfahren es, und nur
--    ueber die anderen Mitglieder, nie ueber sich selbst (die eigene Sperre zeigt /gesperrt).
-- 2. is_account_restricted(uuid) war fuer jedes angemeldete Konto aufrufbar: Wer eine Konto-ID kannte (sie steht
--    z. B. in /fachleute/[id]), konnte abfragen, ob jemand gesperrt ist. Alle Aufrufer sind SECURITY DEFINER-
--    Funktionen (geprueft 22.12. per pg_proc, keine Policy nutzt sie), deshalb nehmen wir authenticated das Recht.

revoke execute on function public.is_account_restricted(uuid) from authenticated;

create function public.get_team_unavailable_members(p_team_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(m.user_id order by m.user_id), '[]'::jsonb)
  from public.founder_team_members m
  where m.team_id = p_team_id
    and m.user_id <> auth.uid()
    and exists (
      select 1 from public.founder_team_members me
      where me.team_id = p_team_id and me.user_id = auth.uid()
    )
    and public.is_account_restricted(m.user_id);
$$;

revoke all on function public.get_team_unavailable_members(uuid) from public, anon;
grant execute on function public.get_team_unavailable_members(uuid) to authenticated;

comment on function public.get_team_unavailable_members(uuid) is
  'IDs der Mitglieder eines Teams, die gerade gesperrt oder ausgeschlossen sind; nur fuer andere Mitglieder desselben Teams, ohne Grund oder Dauer.';
