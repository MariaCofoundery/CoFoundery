-- Advisor ohne Programm und Fachperson: zwei Luecken geschlossen (28.12.2026, mit Maria abgestimmt).
--
-- 1. Wer als Fachperson die Advisor-Rolle abwaehlt, war weiter sichtbar und anfragbar, kam aber nicht mehr in
--    "Anbieten". Jetzt ist die fehlende Rolle ein eigener Grund, nicht sichtbar zu sein ('no_role'). Damit gilt
--    das ueberall, wo expert_profile_hidden_reasons zaehlt (Profil, Uebersicht, Vorschlaege, Anfragen).
--
-- 2. Einladungen an Personen und Team-Runden OHNE Organisation prueften die Advisor-Rolle nur in der Seite.
--    Die Datenbank prueft sie jetzt selbst, beim Anlegen der Zeile. Im Namen einer Organisation entscheidet wie
--    bisher die aktive Mitgliedschaft (die Funktionen pruefen sie schon). Ohne angemeldete Person (Dienstkonto,
--    Wartung) greift die Pruefung nicht.

begin;

create or replace function public.expert_profile_hidden_reasons(p_user uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select array_remove(array[
    case when not exists (select 1 from public.advisor_public_profiles where user_id = p_user) then 'no_profile' end,
    case when not public.advisor_has_role(p_user) then 'no_role' end,
    case when public.advisor_current_tier(p_user) < 2 then 'tier' end,
    case when not exists (
      select 1 from public.consent_events c
      where c.user_id = p_user and c.kind = 'expert_pledge' and c.action = 'granted'
        and c.text_version = public.current_expert_pledge_version()
    ) then 'pledge' end,
    case when public.expert_is_paused(p_user) then 'paused' end,
    case when public.is_account_restricted(p_user) then 'restricted' end,
    case when not public.experts_visible() then 'gate' end
  ], null);
$$;
revoke all on function public.expert_profile_hidden_reasons(uuid) from public, anon, authenticated;

create function public.require_advisor_role_without_org() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Wer einlaedt bzw. die Runde startet: die Zeile selbst sagt es.
  v_actor uuid := (to_jsonb(new) ->> case tg_table_name when 'advisor_person_invites' then 'advisor_user_id' else 'created_by' end)::uuid;
begin
  if new.org_id is null and auth.uid() is not null and not public.advisor_has_role(v_actor) then
    raise exception 'advisor_role_required' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.require_advisor_role_without_org() from public, anon, authenticated;

create trigger advisor_person_invites_require_role before insert on public.advisor_person_invites
  for each row execute function public.require_advisor_role_without_org();
create trigger team_intake_rounds_require_role before insert on public.team_intake_rounds
  for each row execute function public.require_advisor_role_without_org();

notify pgrst, 'reload schema';

commit;
