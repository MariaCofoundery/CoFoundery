-- ---------------------------------------------------------------------------
-- Pflicht und optional schon vor dem Beitritt (03.12.2026, Entscheidung Maria)
-- ---------------------------------------------------------------------------
-- Wer einen Programmcode oder Teamlink oeffnet, sieht bisher nur, WAS das Programm sieht. Ob ein Bereich Pflicht oder optional ist
-- (und bis wann), stand erst nach dem Beitritt unter "Mein Programm". Jetzt liefert eine eigene Lesefunktion die Schritte des Ablaufs
-- fuer genau diesen Code oder Link, damit niemand erst nach der Zustimmung merkt, was verlangt wird.
--
-- Dieselbe Regel wie nach dem Beitritt (get_my_program_flow): der Ablauf des Codes/Links, sonst der Standard der Organisation
-- (program_flow_of), und nur die Bereiche, die der Code/Link auch freigibt. Nichts darueber hinaus: keine Teams, keine Zahlen.
-- Gueltig nur fuer offene Codes/Links wie get_team_program_code_summary bzw. get_team_program_invite; der Code-Weg haelt die
-- Versuchsbremse ein (zaehlt aber selbst keinen Versuch - das macht die Zusammenfassung, die die Seite ohnehin liest).
-- ---------------------------------------------------------------------------
begin;

create function public.program_entry_steps_of(p_flow_id uuid, p_views text[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('view', s.view_key, 'required', s.required, 'due_on', s.due_on) order by s.step_order), '[]'::jsonb)
  from public.program_flow_steps s
  where s.flow_id = p_flow_id and s.view_key = any (coalesce(p_views, '{}'::text[]));
$$;
revoke all on function public.program_entry_steps_of(uuid, text[]) from public, anon, authenticated;

create function public.get_program_entry_steps(p_code text default null, p_token_hash text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_flow uuid; v_views text[];
begin
  if auth.uid() is null then return '[]'::jsonb; end if;
  if p_code is not null then
    if not public.team_program_code_may_try() then return '[]'::jsonb; end if;
    select coalesce(c.flow_id, public.program_default_flow(c.org_id)), c.views into v_flow, v_views
    from public.team_program_codes c
    join public.advisor_orgs o on o.id = c.org_id and o.status = 'active'
    where c.code = upper(btrim(p_code)) and c.status = 'active' and c.expires_at > pg_catalog.now() and c.uses < c.max_uses;
  elsif p_token_hash is not null then
    select coalesce(i.flow_id, public.program_default_flow(i.org_id)), i.views into v_flow, v_views
    from public.team_program_invites i
    join public.advisor_orgs o on o.id = i.org_id and o.status = 'active'
    where i.token_hash = p_token_hash and i.status = 'open' and i.expires_at > pg_catalog.now();
  end if;
  if v_flow is null then return '[]'::jsonb; end if;
  return public.program_entry_steps_of(v_flow, v_views);
end $$;
revoke all on function public.get_program_entry_steps(text, text) from public, anon;
grant execute on function public.get_program_entry_steps(text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
