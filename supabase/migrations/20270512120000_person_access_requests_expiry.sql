-- Freigaben, Schritt 2: Die Liste "Wer dich begleitet" bekommt das Ablaufdatum.
--
-- `get_person_access_requests` liefert bisher keine Frist. Ohne sie koennte die Person nicht sehen, bis wann ein Zugang gilt,
-- und nicht verlaengern. Die Spalte `expires_at` wird ANGEHAENGT; alles andere (Zeilen, Filter, Rechte) bleibt wie in
-- 20261046120000. Der Rueckgabetyp aendert sich, deshalb wird die Funktion ersetzt statt nur neu definiert.

begin;

drop function if exists public.get_person_access_requests();

create function public.get_person_access_requests()
returns table (
  id uuid,
  holder text,
  advisor_user_id uuid,
  org_id uuid,
  asked_by_name text,
  asked_by_headline text,
  org_name text,
  org_description text,
  org_website_url text,
  org_focus text[],
  org_location_region text,
  scope text,
  status text,
  request_note text,
  approved_at timestamptz,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select grant_row.id,
         case when grant_row.org_id is not null then 'org' else 'person' end,
         grant_row.advisor_user_id,
         grant_row.org_id,
         asker.display_name,
         asker.headline,
         org.name,
         org.description,
         org.website_url,
         org.focus,
         org.location_region,
         grant_row.scope,
         grant_row.status,
         grant_row.request_note,
         grant_row.approved_at,
         grant_row.expires_at
  from public.advisor_person_grants grant_row
  left join public.person_core asker on asker.user_id = grant_row.requested_by_user_id
  left join public.advisor_orgs org on org.id = grant_row.org_id
  where grant_row.subject_user_id = auth.uid()
    and grant_row.status in ('requested', 'active')
  order by grant_row.created_at;
$$;

revoke all on function public.get_person_access_requests() from public, anon;
grant execute on function public.get_person_access_requests() to authenticated;

commit;
