-- Beliebige Seiten anheften (03.12.2026): bis zu fuenf Stellen im Schnellzugriff, Eintraege der Leiste UND einzelne Seiten des
-- Arbeitsbereichs (Adresse + Name beim Anheften), nur fuer die eigene Person.
--
-- Wunsch von Maria: jede Seite des Accelerator-Bereichs, die man oft braucht, soll sich anheften lassen - auch ein einzelnes Team.
-- Die Adresse wird nur angenommen, wenn sie eine Seite des Arbeitsbereichs ist (/advisor/... oder /events...), nie eine fremde.
-- Der Name steht beim Anheften fest. Reine Darstellung wie hidden/item_order/pinned: sie gibt keinen Zugang und nimmt keinen -
-- jede Seite prueft ihn selbst. Hoechstens fuenf Pins insgesamt (Eintraege + Seiten).

begin;

alter table public.advisor_nav_prefs drop constraint advisor_nav_prefs_pins_size;
alter table public.advisor_nav_prefs add column pinned_pages jsonb not null default '[]'::jsonb;
alter table public.advisor_nav_prefs add constraint advisor_nav_prefs_pins_size check (
  cardinality(pinned) <= 5 and jsonb_typeof(pinned_pages) = 'array' and jsonb_array_length(pinned_pages) <= 5
);

drop function public.save_advisor_nav_prefs(text[], text[], text[]);

create function public.save_advisor_nav_prefs(p_hidden text[], p_order text[], p_pinned text[] default '{}', p_pages jsonb default '[]'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keys constant text[] := array['home', 'tasks', 'chat', 'calendar', 'pages', 'teams', 'plan', 'social', 'report', 'funding', 'follow', 'content', 'events', 'setup', 'myProgram', 'invite', 'people', 'members', 'flow'];
  v_hidden text[] := coalesce(p_hidden, '{}');
  v_order text[] := coalesce(p_order, '{}');
  v_pinned text[] := coalesce(p_pinned, '{}');
  v_pages jsonb := coalesce(p_pages, '[]'::jsonb);
  v_page jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  -- Nur bekannte Stellen; "Heute" und "Einstellungen" nie ausgeblendet und nie angeheftet; jede Stelle hoechstens einmal.
  if not (v_hidden <@ v_keys) or not (v_order <@ v_keys) or not (v_pinned <@ v_keys)
     or 'home' = any (v_hidden) or 'setup' = any (v_hidden)
     or 'home' = any (v_pinned) or 'setup' = any (v_pinned) or 'myProgram' = any (v_pinned)
     or cardinality(v_hidden) <> (select count(distinct x) from unnest(v_hidden) as x)
     or cardinality(v_order) <> (select count(distinct x) from unnest(v_order) as x)
     or cardinality(v_pinned) <> (select count(distinct x) from unnest(v_pinned) as x) then
    raise exception 'nav_prefs_invalid' using errcode = '22023';
  end if;
  -- Seiten: Liste aus {href, label}; Adresse nur im Arbeitsbereich, Name 1 bis 60 Zeichen; keine Doppelten; insgesamt hoechstens fuenf Pins.
  if jsonb_typeof(v_pages) <> 'array' or cardinality(v_pinned) + jsonb_array_length(v_pages) > 5 then
    raise exception 'nav_prefs_invalid' using errcode = '22023';
  end if;
  for v_page in select * from jsonb_array_elements(v_pages) loop
    if jsonb_typeof(v_page) <> 'object'
       or (select count(*) from jsonb_object_keys(v_page) as k where k not in ('href', 'label')) > 0
       or jsonb_typeof(v_page -> 'href') <> 'string' or jsonb_typeof(v_page -> 'label') <> 'string'
       or char_length(v_page ->> 'label') not between 1 and 60
       or char_length(v_page ->> 'href') > 300
       or (v_page ->> 'href') !~ '^/(advisor/[A-Za-z0-9_./?=&%-]*|events[A-Za-z0-9_./?=&%-]*)$' then
      raise exception 'nav_prefs_invalid' using errcode = '22023';
    end if;
  end loop;
  if jsonb_array_length(v_pages) <> (select count(distinct p ->> 'href') from jsonb_array_elements(v_pages) as p) then
    raise exception 'nav_prefs_invalid' using errcode = '22023';
  end if;
  insert into public.advisor_nav_prefs (user_id, hidden, item_order, pinned, pinned_pages, updated_at)
  values (auth.uid(), v_hidden, v_order, v_pinned, v_pages, pg_catalog.now())
  on conflict (user_id) do update set hidden = excluded.hidden, item_order = excluded.item_order, pinned = excluded.pinned, pinned_pages = excluded.pinned_pages, updated_at = excluded.updated_at;
end;
$$;
revoke all on function public.save_advisor_nav_prefs(text[], text[], text[], jsonb) from public, anon;
grant execute on function public.save_advisor_nav_prefs(text[], text[], text[], jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
