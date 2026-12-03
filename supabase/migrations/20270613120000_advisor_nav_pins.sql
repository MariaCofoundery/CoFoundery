-- Schnellzugriff in der eigenen Seitenleiste (03.12.2026): bis zu drei angeheftete Stellen, nur fuer die eigene Person.
--
-- Wunsch von Maria: Wer eine Funktion oft braucht, setzt sie nach oben; was man nie braucht, wird ausgeblendet und
-- steht dann unter "Mehr" (Auffindbarkeit). Das gilt je Person (diese Zeile), nicht fuer die ganze Organisation. Reine
-- Darstellung wie hidden/item_order: sie gibt keinen Zugang und nimmt keinen.
-- Neue Stellen: "invite" (Einladen), "people" (Personenliste), "members" (Mitglieder & Rollen) - anheftbar, wie plan/social/funding.

begin;

alter table public.advisor_nav_prefs add column pinned text[] not null default '{}';
alter table public.advisor_nav_prefs add constraint advisor_nav_prefs_pins_size check (cardinality(pinned) <= 3);

drop function public.save_advisor_nav_prefs(text[], text[]);

create function public.save_advisor_nav_prefs(p_hidden text[], p_order text[], p_pinned text[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keys constant text[] := array['home', 'tasks', 'chat', 'calendar', 'pages', 'teams', 'plan', 'social', 'report', 'funding', 'follow', 'content', 'events', 'setup', 'myProgram', 'invite', 'people', 'members'];
  v_hidden text[] := coalesce(p_hidden, '{}');
  v_order text[] := coalesce(p_order, '{}');
  v_pinned text[] := coalesce(p_pinned, '{}');
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  -- Nur bekannte Stellen; "Heute" und "Einrichten" nie ausgeblendet und nie angeheftet; hoechstens drei Pins; jede Stelle hoechstens einmal.
  if not (v_hidden <@ v_keys) or not (v_order <@ v_keys) or not (v_pinned <@ v_keys)
     or 'home' = any (v_hidden) or 'setup' = any (v_hidden)
     or 'home' = any (v_pinned) or 'setup' = any (v_pinned) or 'myProgram' = any (v_pinned)
     or cardinality(v_pinned) > 3
     or cardinality(v_hidden) <> (select count(distinct x) from unnest(v_hidden) as x)
     or cardinality(v_order) <> (select count(distinct x) from unnest(v_order) as x)
     or cardinality(v_pinned) <> (select count(distinct x) from unnest(v_pinned) as x) then
    raise exception 'nav_prefs_invalid' using errcode = '22023';
  end if;
  insert into public.advisor_nav_prefs (user_id, hidden, item_order, pinned, updated_at)
  values (auth.uid(), v_hidden, v_order, v_pinned, pg_catalog.now())
  on conflict (user_id) do update set hidden = excluded.hidden, item_order = excluded.item_order, pinned = excluded.pinned, updated_at = excluded.updated_at;
end;
$$;
revoke all on function public.save_advisor_nav_prefs(text[], text[], text[]) from public, anon;
grant execute on function public.save_advisor_nav_prefs(text[], text[], text[]) to authenticated;

notify pgrst, 'reload schema';
commit;
