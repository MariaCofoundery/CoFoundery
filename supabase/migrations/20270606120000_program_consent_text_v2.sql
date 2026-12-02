-- ---------------------------------------------------------------------------
-- Programm-Zustimmung: neue Textfassung (02.12.2026)
-- ---------------------------------------------------------------------------
-- Der Text vor der Zustimmung hat sich geaendert:
--   - jeder Bereich steht jetzt mit einem erklaerenden Satz da (vorher nur die Ueberschrift);
--   - der Teamvergleich nennt ausdruecklich, dass er je Person die Faehigkeiten und Verantwortungswuensche zeigt
--     (vorher nur "Komponenten" in einem Hinweis, den Founder nicht sahen);
--   - seit 20270605120000 steht bei Emotionalen Kompetenzen ein Beta-Hinweis mit den Grenzen (nie Belastung, nie Vertrauen).
-- Neue Zustimmungen tragen deshalb die Fassung 'program-views-2026-12-02'. Bestehende Zustimmungen behalten ihre Fassung.
begin;
create or replace function public.set_program_consent_text_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.text_version is null and cardinality(coalesce(new.views, '{}')) > 0 then
    new.text_version := 'program-views-2026-12-02';
  end if;
  return new;
end;
$$;
revoke all on function public.set_program_consent_text_version() from public, anon, authenticated;
commit;
