-- Schnellzugriff je Organisation (15.12.2026): angeheftete Stellen gehoeren zu der Organisation, in der man sie angeheftet hat.
--
-- Befund von Maria: Wer in zwei Organisationen arbeitet, sah nach dem Wechsel den Schnellzugriff der anderen - z. B. ein angeheftetes
-- Team eines anderen Accelerators. Regel: In der Seitenleiste erscheint immer nur, was zur gewaehlten Organisation gehoert.
--
-- Neu: eine Zeile je Person UND Organisation (pinned = Eintraege der Leiste, pinned_pages = einzelne Seiten). Ausblenden und
-- Reihenfolge bleiben je Person in advisor_nav_prefs (reine Anordnung, kein Inhalt einer Organisation). Weiter reine Darstellung:
-- ein Pin gibt keinen Zugang und nimmt keinen - jede Seite prueft ihn selbst. Schreiben nur in Organisationen, in denen man
-- aktives Mitglied oder aktiver Gast ist.
--
-- Bestand: Die bisherigen Pins (je Person) werden verteilt. Eine Seite, die erkennbar zu einer Organisation gehoert (?org=<id> oder
-- ein Team im Programm /advisor/teams/<id>, /advisor/programm/<id>), kommt nur in diese Organisation. Eintraege der Leiste und Seiten
-- ohne erkennbare Organisation kommen in jede Organisation der Person (nichts geht verloren; loesen geht mit einem Klick). Danach
-- sind die alten Spalten leer und werden nicht mehr beschrieben.

begin;

create table public.advisor_nav_org_pins (
  user_id uuid not null references auth.users (id) on delete cascade,
  org_id uuid not null references public.advisor_orgs (id) on delete cascade,
  pinned text[] not null default '{}',
  pinned_pages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, org_id),
  constraint advisor_nav_org_pins_size check (
    jsonb_typeof(pinned_pages) = 'array' and cardinality(pinned) + jsonb_array_length(pinned_pages) <= 5
  )
);
create index advisor_nav_org_pins_org_idx on public.advisor_nav_org_pins (org_id);

alter table public.advisor_nav_org_pins enable row level security;
revoke all on public.advisor_nav_org_pins from public, anon, authenticated;
grant select on public.advisor_nav_org_pins to authenticated;
create policy advisor_nav_org_pins_own_read on public.advisor_nav_org_pins
  for select to authenticated using (user_id = auth.uid());

-- Gehoert eine angeheftete Seite erkennbar zu einer Organisation? Sonst null.
create function public.advisor_nav_page_org(p_href text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (pg_catalog.regexp_match(p_href, '[?&]org=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'))[1]::uuid),
    (select program.org_id from public.team_programs program
      where program.id::text = (pg_catalog.regexp_match(p_href, '^/advisor/(?:teams|programm)/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'))[1])
  );
$$;
revoke all on function public.advisor_nav_page_org(text) from public, anon, authenticated;

create function public.save_advisor_nav_pins(p_org_id uuid, p_pinned text[] default '{}', p_pages jsonb default '[]'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keys constant text[] := array['tasks', 'chat', 'calendar', 'pages', 'teams', 'plan', 'social', 'report', 'funding', 'follow', 'content', 'events', 'invite', 'people', 'members', 'flow'];
  v_pinned text[] := coalesce(p_pinned, '{}');
  v_pages jsonb := coalesce(p_pages, '[]'::jsonb);
  v_page jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  -- Nur in einer eigenen Organisation (aktives Mitglied oder aktiver Gast).
  if p_org_id is null or not (
    exists (select 1 from public.advisor_org_members m where m.org_id = p_org_id and m.user_id = auth.uid() and m.status = 'active')
    or exists (select 1 from public.advisor_org_guests g where g.org_id = p_org_id and g.user_id = auth.uid() and g.status = 'active')
  ) then
    raise exception 'org_not_allowed' using errcode = '42501';
  end if;
  -- Nur bekannte Stellen (Heute, Einstellungen und das Anlegen ohne Organisation nie); jede hoechstens einmal; insgesamt hoechstens fuenf.
  if not (v_pinned <@ v_keys)
     or cardinality(v_pinned) <> (select count(distinct x) from unnest(v_pinned) as x)
     or jsonb_typeof(v_pages) <> 'array'
     or cardinality(v_pinned) + jsonb_array_length(v_pages) > 5 then
    raise exception 'nav_prefs_invalid' using errcode = '22023';
  end if;
  -- Seiten: {href, label}; Adresse nur im Arbeitsbereich, Name 1 bis 60 Zeichen; keine Doppelten; keine Seite einer anderen Organisation.
  for v_page in select * from jsonb_array_elements(v_pages) loop
    if jsonb_typeof(v_page) <> 'object'
       or (select count(*) from jsonb_object_keys(v_page) as k where k not in ('href', 'label')) > 0
       or jsonb_typeof(v_page -> 'href') <> 'string' or jsonb_typeof(v_page -> 'label') <> 'string'
       or char_length(v_page ->> 'label') not between 1 and 60
       or char_length(v_page ->> 'href') > 300
       or (v_page ->> 'href') !~ '^/(advisor/[A-Za-z0-9_./?=&%-]*|events[A-Za-z0-9_./?=&%-]*)$'
       or coalesce(public.advisor_nav_page_org(v_page ->> 'href') <> p_org_id, false) then
      raise exception 'nav_prefs_invalid' using errcode = '22023';
    end if;
  end loop;
  if jsonb_array_length(v_pages) <> (select count(distinct p ->> 'href') from jsonb_array_elements(v_pages) as p) then
    raise exception 'nav_prefs_invalid' using errcode = '22023';
  end if;
  if cardinality(v_pinned) = 0 and jsonb_array_length(v_pages) = 0 then
    delete from public.advisor_nav_org_pins where user_id = auth.uid() and org_id = p_org_id;
    return;
  end if;
  insert into public.advisor_nav_org_pins (user_id, org_id, pinned, pinned_pages, updated_at)
  values (auth.uid(), p_org_id, v_pinned, v_pages, pg_catalog.now())
  on conflict (user_id, org_id) do update set pinned = excluded.pinned, pinned_pages = excluded.pinned_pages, updated_at = excluded.updated_at;
end;
$$;
revoke all on function public.save_advisor_nav_pins(uuid, text[], jsonb) from public, anon;
grant execute on function public.save_advisor_nav_pins(uuid, text[], jsonb) to authenticated;

-- Bestand verteilen: je Person und jede ihrer aktiven Organisationen (Mitglied oder Gast).
with person_orgs as (
  select m.user_id, m.org_id from public.advisor_org_members m where m.status = 'active'
  union
  select g.user_id, g.org_id from public.advisor_org_guests g where g.status = 'active'
),
candidates as (
  select prefs.user_id, person_orgs.org_id,
    coalesce((
      select array_agg(key order by ord) from unnest(prefs.pinned) with ordinality as k(key, ord)
      where key <> all (array['home', 'setup', 'myProgram'])
    ), '{}') as pinned,
    coalesce((
      select jsonb_agg(page order by ord) from jsonb_array_elements(prefs.pinned_pages) with ordinality as p(page, ord)
      where coalesce(public.advisor_nav_page_org(page ->> 'href') = person_orgs.org_id, true)
    ), '[]'::jsonb) as pinned_pages
  from public.advisor_nav_prefs prefs
  join person_orgs on person_orgs.user_id = prefs.user_id
  where cardinality(prefs.pinned) > 0 or jsonb_array_length(prefs.pinned_pages) > 0
)
insert into public.advisor_nav_org_pins (user_id, org_id, pinned, pinned_pages)
select user_id, org_id, pinned,
  -- Die Obergrenze von fuenf gilt auch hier (Eintraege zuerst, wie in der Leiste).
  coalesce((select jsonb_agg(page order by ord) from jsonb_array_elements(pinned_pages) with ordinality as p(page, ord) where ord <= 5 - cardinality(pinned)), '[]'::jsonb)
from candidates
where cardinality(pinned) > 0 or jsonb_array_length(pinned_pages) > 0;

update public.advisor_nav_prefs set pinned = '{}', pinned_pages = '[]'::jsonb
where cardinality(pinned) > 0 or jsonb_array_length(pinned_pages) > 0;

notify pgrst, 'reload schema';
commit;
