-- Wer hat den Teamnamen geaendert? (03.12.2026)
--
-- Der Name gehoert dem Team, jedes Mitglied darf ihn aendern, die Organisation nicht. Damit sich im Team niemand wundert, merkt sich das
-- Team die LETZTE Aenderung: alter Name, wer, wann - sichtbar nur fuer die Mitglieder auf der Teamseite (dort stehen die Namen ohnehin).
-- Gemerkt wird nur eine echte Aenderung eines schon gesetzten Namens durch ein Mitglied. Der erste Name (vorher "A + B") und Namen, die beim
-- Anlegen ueber Code oder Link entstehen, sind keine Aenderung. Loescht jemand sein Konto, bleibt die Zeile ohne Namen ("jemand aus dem Team").

begin;

alter table public.founder_teams
  add column name_previous text,
  add column name_changed_by uuid references auth.users (id) on delete set null,
  add column name_changed_at timestamptz,
  add constraint founder_teams_name_previous_len check (name_previous is null or char_length(name_previous) <= 60);

create function public.founder_teams_note_name_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.name is distinct from old.name then
    if old.name is not null and auth.uid() is not null then
      new.name_previous := old.name;
      new.name_changed_by := auth.uid();
      new.name_changed_at := pg_catalog.now();
    else
      new.name_previous := null;
      new.name_changed_by := null;
      new.name_changed_at := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger founder_teams_note_name_change
  before update of name on public.founder_teams
  for each row execute function public.founder_teams_note_name_change();

notify pgrst, 'reload schema';
commit;
