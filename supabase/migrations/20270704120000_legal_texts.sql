-- Rechtstexte an einem Ort im Admin (22.12.2026): Maria pflegt Nutzungsbedingungen und Impressum selbst, mit Fassungen
-- und Verlauf, ohne Code-Aenderung. Die Datenschutzerklaerung folgt in einem eigenen Schritt (sie ist noch Code).
--
--   * Je Text hoechstens ein Entwurf (Admin bearbeitet ihn) und beliebig viele veroeffentlichte Fassungen (1, 2, 3 ...).
--     Eine veroeffentlichte Fassung aendert sich nie mehr; eine Aenderung ist eine neue Fassung.
--   * Oeffentlich lesbar (auch ohne Konto) ist die neueste veroeffentlichte Fassung. Hat ein Text noch keine, ist der
--     Entwurf lesbar - so liegen die Nutzungsbedingungen unter /nutzungsbedingungen als "Entwurf, noch nicht
--     verbindlich", bis Maria sie nach der Pruefung durch die Anwaeltin veroeffentlicht. Sobald es eine Fassung gibt,
--     bleibt ein neuer Entwurf privat.
--   * Veroeffentlichen macht eine Fassung gueltig, verlangt aber von niemandem eine Zustimmung. Die Pflicht-Zustimmung
--     zu den Nutzungsbedingungen kommt beim Tor (eigene Zustimmungsart mit Fassung, wie der Kodex).
--   * Start: Nutzungsbedingungen als Entwurf (Teil A und B aus dem Entwurf vom 22.12.2026), Impressum als Fassung 1
--     (bisheriger Text der Seite /impressum).

create table public.legal_text_versions (
  id uuid primary key default gen_random_uuid(),
  text_key text not null,
  state text not null,
  version_no integer,
  body text not null,
  change_note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  published_at timestamptz,
  published_by uuid references auth.users (id) on delete set null,
  constraint legal_text_versions_key check (text_key in ('terms', 'imprint', 'privacy')),
  constraint legal_text_versions_state check (state in ('draft', 'published')),
  constraint legal_text_versions_published check ((state = 'published') = (version_no is not null and published_at is not null)),
  constraint legal_text_versions_body check (char_length(btrim(body)) between 1 and 200000),
  constraint legal_text_versions_note check (change_note is null or char_length(btrim(change_note)) between 1 and 300)
);
create unique index legal_text_versions_one_draft on public.legal_text_versions (text_key) where state = 'draft';
create unique index legal_text_versions_number on public.legal_text_versions (text_key, version_no) where state = 'published';

alter table public.legal_text_versions enable row level security;
revoke all on public.legal_text_versions from public, anon, authenticated;

comment on table public.legal_text_versions is
  'Rechtstexte (Nutzungsbedingungen, Impressum, spaeter Datenschutz): ein Entwurf je Text und unveraenderliche, nummerierte Fassungen.';

-- Veroeffentlichte Fassungen bleiben, wie sie sind. Einzige Ausnahme: Wird das Konto geloescht, das sie angelegt oder
-- veroeffentlicht hat, leert der Fremdschluessel created_by/published_by - der Text bleibt.
create or replace function public.legal_text_versions_freeze()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.state = 'published' and (
    tg_op = 'DELETE'
    or new.text_key is distinct from old.text_key or new.state is distinct from old.state
    or new.version_no is distinct from old.version_no or new.body is distinct from old.body
    or new.change_note is distinct from old.change_note or new.published_at is distinct from old.published_at
    or (new.created_by is distinct from old.created_by and new.created_by is not null)
    or (new.published_by is distinct from old.published_by and new.published_by is not null)
  ) then
    raise exception 'legal_text_published_frozen' using errcode = '55000';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger legal_text_versions_freeze before update or delete on public.legal_text_versions
  for each row execute function public.legal_text_versions_freeze();

-- ---------------------------------------------------------------------------
-- Lesen (oeffentlich)
-- ---------------------------------------------------------------------------

create function public.get_legal_text(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with published as (
    select v.* from public.legal_text_versions v
    where v.text_key = p_key and v.state = 'published'
    order by v.version_no desc limit 1
  ), draft as (
    select v.* from public.legal_text_versions v
    where v.text_key = p_key and v.state = 'draft' and not exists (select 1 from published)
  )
  select coalesce(
    (select jsonb_build_object('state', 'published', 'version_no', p.version_no, 'published_at', p.published_at, 'body', p.body) from published p),
    (select jsonb_build_object('state', 'draft', 'updated_at', d.updated_at, 'body', d.body) from draft d));
$$;
revoke all on function public.get_legal_text(text) from public;
grant execute on function public.get_legal_text(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------

create function public.admin_legal_texts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return (
    select jsonb_object_agg(k.key, jsonb_build_object(
      'draft', (select jsonb_build_object('body', d.body, 'updated_at', d.updated_at)
                from public.legal_text_versions d where d.text_key = k.key and d.state = 'draft'),
      'published', (select jsonb_build_object('version_no', p.version_no, 'published_at', p.published_at, 'body', p.body)
                    from public.legal_text_versions p where p.text_key = k.key and p.state = 'published'
                    order by p.version_no desc limit 1),
      'history', coalesce((select jsonb_agg(jsonb_build_object('version_no', h.version_no, 'published_at', h.published_at, 'change_note', h.change_note)
                                            order by h.version_no desc)
                           from public.legal_text_versions h where h.text_key = k.key and h.state = 'published'), '[]'::jsonb)))
    from (values ('terms'), ('imprint')) k(key));
end;
$$;
revoke all on function public.admin_legal_texts() from public, anon;
grant execute on function public.admin_legal_texts() to authenticated;

create function public.admin_save_legal_draft(p_key text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_key not in ('terms', 'imprint') or p_body is null or char_length(btrim(p_body)) not between 1 and 200000 then
    raise exception 'legal_text_invalid' using errcode = '22023';
  end if;
  update public.legal_text_versions set body = p_body, updated_at = pg_catalog.now()
  where text_key = p_key and state = 'draft';
  if not found then
    insert into public.legal_text_versions (text_key, state, body, created_by) values (p_key, 'draft', p_body, auth.uid());
  end if;
end;
$$;
revoke all on function public.admin_save_legal_draft(text, text) from public, anon;
grant execute on function public.admin_save_legal_draft(text, text) to authenticated;

create function public.admin_discard_legal_draft(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  delete from public.legal_text_versions where text_key = p_key and state = 'draft';
end;
$$;
revoke all on function public.admin_discard_legal_draft(text) from public, anon;
grant execute on function public.admin_discard_legal_draft(text) to authenticated;

-- Aus dem Entwurf wird die naechste Fassung. Der Entwurf verschwindet dabei (er ist jetzt die Fassung).
create function public.admin_publish_legal_text(p_key text, p_change_note text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_draft public.legal_text_versions%rowtype;
  v_no integer;
  v_note text := nullif(btrim(coalesce(p_change_note, '')), '');
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if v_note is not null and char_length(v_note) > 300 then
    raise exception 'legal_text_invalid' using errcode = '22023';
  end if;
  select * into v_draft from public.legal_text_versions where text_key = p_key and state = 'draft' for update;
  if v_draft.id is null then
    raise exception 'legal_text_no_draft' using errcode = '22023';
  end if;
  select coalesce(max(version_no), 0) + 1 into v_no from public.legal_text_versions where text_key = p_key and state = 'published';
  update public.legal_text_versions
  set state = 'published', version_no = v_no, change_note = v_note, published_at = pg_catalog.now(),
      published_by = auth.uid(), updated_at = pg_catalog.now()
  where id = v_draft.id;
  return v_no;
end;
$$;
revoke all on function public.admin_publish_legal_text(text, text) from public, anon;
grant execute on function public.admin_publish_legal_text(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Startfassungen
-- ---------------------------------------------------------------------------

insert into public.legal_text_versions (text_key, state, body)
values ('terms', 'draft', $legal$# Teil A: Nutzungsbedingungen für alle Mitglieder

## § 1 Wer wir sind und wofür diese Bedingungen gelten

1. Made2Found wird betrieben von Maria Schulz, Einzelunternehmen, Am Juliusturm 89, 13597 Berlin, E-Mail hello@cofoundery.de („Made2Found“, „wir“).
2. Diese Bedingungen gelten für alle, die ein Konto bei Made2Found haben („Mitglieder“). Für Fachleute gelten zusätzlich die Bedingungen für Fachleute (Teil B).
3. Wie wir mit deinen Daten umgehen, steht in der [Datenschutzerklärung](/datenschutz). Sie ist kein Teil dieser Bedingungen.

## § 2 Was Made2Found ist

1. Made2Found hilft Gründenden, ihre Arbeitsweise zu verstehen, sich im Team abzustimmen und Vereinbarungen festzuhalten. Dazu kommen ein Netzwerk für Kontakte und Gesuche und die Vermittlung von Fachleuten.
2. Für Mitglieder ist Made2Found kostenlos. Kostenpflichtig sind nur Pakete von Fachleuten; die bezahlst du direkt an die Fachperson (§ 7).
3. Made2Found ist im Aufbau. Funktionen können sich ändern, dazukommen oder wegfallen. Ändert sich etwas Wesentliches, sagen wir es vorher.
4. Made2Found gibt keine Rechts-, Steuer-, Finanz- oder Gesundheitsberatung. Ergebnisse aus Fragebögen beschreiben, sie bewerten keine Menschen und sagen keinen Erfolg voraus.

## § 3 Dein Konto

1. Ein Konto kann haben, wer mindestens 18 Jahre alt ist. [Anwältin: Altersgrenze bestätigen, auch für einen späteren Schul-Track.]
2. Ein Konto gehört einer Person. Du machst wahre Angaben zu deinem Namen und hältst deinen Zugang für dich.
3. Du kannst dein Konto jederzeit selbst löschen. Was dann mit deinen Inhalten passiert, regelt § 5.

## § 4 Der Kodex

1. Beim Eintritt bestätigst du unseren [Kodex](/kodex). Er ist Teil dieser Bedingungen.
2. Bekommt der Kodex eine neue Fassung, bestätigst du sie, bevor du weitermachst. Wir sagen dir, was neu ist.

## § 5 Deine Inhalte

1. Was du schreibst, bleibt deins. Du räumst uns nur das einfache Recht ein, es zu speichern und den Menschen zu zeigen, für die du es freigegeben hast. Wir verkaufen deine Inhalte nicht und nutzen sie nicht für Werbung.
2. Du stellst nur ein, wozu du berechtigt bist. Keine Geschäftsgeheimnisse anderer, keine erkennbaren Personen ohne deren Zustimmung, keine unbelegten Behauptungen über benennbare Unternehmen.
3. Wir prüfen Inhalte nicht vorab. Ausnahme sind Pakete von Fachleuten (§ 7 Abs. 4).
4. Löschst du dein Konto, löschen wir deine Inhalte. Ausnahmen, über die du beim Löschen selbst entscheidest, und was mit Nachrichten an andere passiert, regeln wir im Detail noch. [Anwältin: Teilentwurf „Inhalte, Rechte und Kontolöschung“ einarbeiten.]

## § 6 Melden und Moderation

1. Was gegen den Kodex oder das Gesetz verstößt, kannst du überall mit zwei Klicks melden. Die gemeldete Person erfährt nicht, wer gemeldet hat.
2. Wir schauen uns jede Meldung innerhalb von zwei Werktagen an. Was daraus wird, erfährst du, ohne Einzelheiten über die andere Person.
3. Mögliche Maßnahmen, in dieser Reihenfolge: ein Hinweis, eine Nachricht ausblenden, eine Verwarnung, eine zeitweise Sperre oder Herabstufung, ein Ausschluss. Wir wählen die mildeste, die reicht.
4. Ab der Verwarnung kannst du vorher fünf Werktage lang deine Sicht schildern, außer bei Bedrohung, Übergriffen oder sexualisierter Belästigung. Sperre und Ausschluss bestätigt eine zweite Person.
5. Jede Maßnahme bekommt eine Begründung. Gegen Sperre und Ausschluss kannst du einmal Einspruch einlegen; darüber entscheidet jemand, der vorher nicht beteiligt war. [Anwältin: Begründung und Beschwerdeweg nach Digital Services Act, Art. 16, 17 und 20.]
6. Ein Anspruch darauf, dass ein Inhalt sichtbar bleibt, besteht nicht.

## § 7 Vermittlung von Fachleuten

1. Über Made2Found findest du Fachleute mit kostenloser Sprechstunde oder bezahlten Paketen. Made2Found vermittelt nur den Kontakt.
2. **Made2Found ist nicht Vertragspartei.** Den Vertrag über ein Paket oder eine Sprechstunde schließt du direkt mit der Fachperson. Leistung, Termin, Preis, Rechnung, Zahlung, Widerruf und Gewährleistung klärt ihr untereinander. [Anwältin: Widerrufsrecht, wenn Gründende als Verbraucher:innen buchen.]
3. Was in Profil und Paket steht, schreibt die Fachperson. Sie steht dafür ein.
4. Wir prüfen jedes Paket, bevor es sichtbar wird, auf Verständlichkeit, Preisangabe und Kodex. Wir prüfen nicht, ob die Leistung gut ist oder zu dir passt, und versprechen kein Ergebnis.
5. Vorschläge folgen einer festen Regel: passendes Themenfeld, dann zuerst, wer am längsten nicht vorgeschlagen wurde. Einen Platz kann niemand kaufen.
6. Nach einem bezahlten Paket kannst du eine kurze Rückmeldung schreiben, mit oder ohne Namen. Es gibt keine Sterne und keine Noten. Die Fachperson kann eine Rückmeldung melden, aber nicht löschen.
7. Läuft etwas nicht gut, klärst du das zuerst mit der Fachperson. Geht es um Kodex oder Vertrauen, sag es der Moderation. Die Moderation kann Maßnahmen nach § 6 ergreifen, aber keine Zahlungen rückabwickeln.

## § 8 Netzwerk

1. Im Netzwerk kannst du Gesuche aufgeben, Kontakte anfragen und Nachrichten schreiben. Niemand ist verpflichtet zu antworten, aber der Kodex bittet darum, kurz abzusagen.
2. Wer über das Netzwerk zusammenarbeitet, tut das auf eigene Verantwortung. Made2Found ist auch hier nicht Vertragspartei.

## § 9 Verfügbarkeit

Wir bemühen uns, dass Made2Found erreichbar ist und deine Daten sicher sind. Eine ständige Erreichbarkeit können wir nicht zusagen, gerade während des Aufbaus.

## § 10 Haftung

1. Für Leistungen, Inhalte, Zahlungen und Versäumnisse von Fachleuten und anderen Mitgliedern haftet Made2Found nicht. Das gilt auch für Verträge, die über Made2Found angebahnt werden.
2. Für eigene Pflichten haften wir unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Schäden an Leben, Körper oder Gesundheit und nach dem Produkthaftungsgesetz.
3. Bei leichter Fahrlässigkeit haften wir nur, wenn wir eine wesentliche Pflicht verletzen, also eine, ohne die Made2Found nicht sinnvoll nutzbar wäre. Dann nur für den typischen, vorhersehbaren Schaden.
4. [Anwältin: Abs. 1 bis 3 auf § 309 Nr. 7 BGB und § 307 BGB prüfen; Höchstsumme für ein kostenloses Angebot; Berufshaftpflicht, sobald Provision fließt.]

## § 11 Ende der Mitgliedschaft

1. Du kannst jederzeit gehen, indem du dein Konto löschst.
2. Wir können die Mitgliedschaft mit vier Wochen Vorlauf beenden, wenn wir Made2Found einstellen. Bei einem schweren Verstoß gegen Kodex oder Gesetz gilt § 6 (Ausschluss).
3. Deine Daten kannst du vorher jederzeit exportieren.

## § 12 Änderungen dieser Bedingungen

Ändern sich diese Bedingungen, sagen wir dir mindestens vier Wochen vorher, was sich ändert. Die neue Fassung gilt, sobald du sie bestätigst. Bestätigst du sie nicht, kannst du dein Konto löschen. [Anwältin: Zustimmungsmodell statt Schweigen als Zustimmung.]

## § 13 Schlussbestimmungen

1. Es gilt deutsches Recht. Wenn du Verbraucher:in bist, behältst du den Schutz des Rechts deines Wohnsitzlandes.
2. Wir nehmen nicht an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teil. [Anwältin: Hinweis nach § 36 VSBG.]
3. Ist eine Bestimmung unwirksam, bleiben die übrigen wirksam.

# Teil B: Bedingungen für Fachleute

Teil B gilt zusätzlich für alle, die über Made2Found Sprechstunden oder Pakete anbieten.

## B 1 Rolle von Made2Found

1. Made2Found vermittelt nur. Den Vertrag über ein Paket schließt du direkt mit dem Team, und das Team zahlt dich direkt. Du stellst die Rechnung und bist für Steuern, Widerrufsbelehrung und Gewährleistung verantwortlich.
2. Du handelst als Unternehmer:in. Made2Found ist nicht deine Arbeitgeberin und nicht deine Auftraggeberin.
3. Deine Zusage als Fachperson (antworten innerhalb von drei Werktagen, erreichbar sein, pausieren statt schweigen, ein Nein mit einem Satz, Termine halten) ist Teil dieser Bedingungen.

## B 2 Pakete und Prüfung

1. Ein Paket ist erst sichtbar, wenn Maria es geprüft hat. Jede Änderung geht wieder in die Prüfung.
2. Du kannst bis zu drei Pakete anbieten. Preis und Umsatzsteuer stehen im Paket so, wie sie das Team zahlt.
3. Ein Paket verspricht kein Ergebnis, das du nicht in der Hand hast, etwa eine Bewilligung oder eine Finanzierung.

## B 3 Buchungen eintragen

1. Kommt über eine Anfrage bei Made2Found eine Buchung zustande, trägst du sie im Tool ein: Paket, Nettobetrag, Termin.
2. Du hältst fest, wenn das Team bezahlt hat, wenn sich der Termin verschiebt, wenn abgesagt oder erstattet wird. Das Team sieht jede Buchung und kann sagen, ob sie stimmt.

## B 4 Provision

1. Für jede bezahlte Buchung, die über eine Anfrage bei Made2Found zustande kommt, zahlst du eine Provision vom Nettobetrag. Der Satz beträgt 15 %, außer deine persönliche Vereinbarung mit Made2Found sagt etwas anderes. [Finanzperson: Höhe bestätigen.]
2. Es gilt der Satz vom Tag, an dem du die Buchung einträgst. Spätere Änderungen wirken nicht zurück.
3. Made2Found stellt die Provision in Rechnung, nachdem das Team bezahlt hat. Zahlungsziel: 14 Tage. [Finanzperson: Zahlungsziel.]
4. Wird eine Buchung abgesagt, bevor sie bezahlt ist, fällt keine Provision an. Wird sie erstattet, schreiben wir die Provision gut.

## B 5 Folgeaufträge und Umgehung

1. Arbeitet ein Team nach einer Buchung über Made2Found weiter mit dir, gilt für Folgeaufträge innerhalb von [Finanzperson: z. B. 12] Monaten derselbe Provisionssatz. Danach nicht mehr.
2. Du verlagerst eine Anfrage, die über Made2Found kommt, nicht außerhalb des Tools, um die Provision zu umgehen.
3. Ein Verstoß ist ein Grund für Maßnahmen nach Teil A § 6, bis zur Herabstufung. [Anwältin: Vertragsstrafe ja oder nein.]

## B 6 Rückmeldungen und Beschwerden

1. Teams können nach einem bezahlten Paket eine kurze Rückmeldung schreiben. Es stehen nur die drei neuesten am Paket, ohne Note. Du kannst eine Rückmeldung melden, nicht löschen.
2. Häufen sich Beschwerden über ein Paket oder dich, schaut sich die Moderation das an.

## B 7 Wie Vorschläge zustande kommen

1. Vorgeschlagen wird nur, wer im gefragten Themenfeld hilft: mit einem freigegebenen Paket (ab Stufe 3) oder mit kostenloser Sprechstunde.
2. Unter allen, die passen, kommt zuerst, wer am längsten nicht vorgeschlagen wurde. Bei Gleichstand entscheidet der Zufall.
3. Nicht vorgeschlagen wird, wer pausiert ist, wem die Person schon eine offene Anfrage geschickt hat, oder wer ihr in den letzten 90 Tagen abgesagt oder nicht geantwortet hat.
4. Einen besseren Platz kann niemand kaufen. Bewertungen, Antwortzeiten oder Buchungszahlen spielen keine Rolle. Persönliche Provisionssätze haben keinen Einfluss auf die Reihenfolge. [Anwältin: P2B-Verordnung Art. 5 und 7.]

## B 8 Erreichbarkeit und Pause

1. Zu Anfragen und Buchungen bekommst du eine Mail, solange dein Profil aktiv ist. Sie lässt sich nicht abbestellen und enthält keine Inhalte.
2. Bleibt eine Anfrage zwei Werktage offen, erinnern wir dich. Nach fünf Werktagen pausiert dein Profil von selbst; ein Klick holt es zurück.

## B 9 Ende

1. Du kannst jederzeit aufhören anzubieten, indem du deine Pakete offline nimmst oder dein Profil pausierst. Laufende Buchungen führst du zu Ende oder sagst sie mit Grund ab.
2. Made2Found kann die Rolle als Fachperson mit vier Wochen Vorlauf beenden. Bei einem schweren Verstoß gilt Teil A § 6. [Anwältin: Frist nach P2B-Verordnung Art. 4, dort 30 Tage.]
3. Provision für Buchungen, die vor dem Ende bezahlt wurden, bleibt geschuldet.$legal$);

insert into public.legal_text_versions (text_key, state, version_no, body, change_note, published_at)
values ('imprint', 'published', 1, $legal$Angaben gemäß § 5 DDG

**Maria Schulz**
Einzelunternehmen
Am Juliusturm 89, 13597 Berlin
Deutschland

**Kontakt**
Telefon: +49176 76 467099
E-Mail: hello@cofoundery.de

**Umsatzsteuer-ID**
Umsatzsteuer-Identifikationsnummer gemäß § 27a Umsatzsteuergesetz: DE340583737

**Hinweis**
Made2Found wird als Einzelunternehmen betrieben. Das Angebot ist bisher nicht kommerziell: Es gibt derzeit weder Einnahmen noch Werbung noch andere Angebote, die Geld einbringen.$legal$, 'Übernommen von der bisherigen Seite /impressum.', pg_catalog.now());
