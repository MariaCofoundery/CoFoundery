-- Datenschutzerklaerung zieht in die Rechtstexte (22.12.2026): Maria pflegt alle drei Texte - Nutzungsbedingungen,
-- Impressum, Datenschutz - an einem Ort im Admin (/admin/rechtstexte), mit Entwurf, Vorschau, Fassungen und Verlauf.
--
--   * Startfassung 1 ist der bisherige Text der Seite /datenschutz (Stand 19.12.2026), Wort fuer Wort uebernommen,
--     samt Quellenzeile von eRecht24 am Ende von A5. Die Seite zeigt ab jetzt die neueste Fassung; der Text im Code
--     bleibt nur als Rueckfall, falls die Datenbank nicht antwortet.
--   * Die Pruefhinweise aus dem Code ("LEGAL REVIEW REQUIRED") stehen als interne Notizen im Text: Zeilen, die mit
--     "%%" beginnen. Sie sind nur in der Admin-Vorschau zu sehen. get_legal_text liefert sie nicht aus - auch nicht
--     ueber die Schnittstelle, die ohne Konto abrufbar ist. Das gilt fuer alle drei Texte.

-- ---------------------------------------------------------------------------
-- Lesen (oeffentlich): ohne interne Notizen
-- ---------------------------------------------------------------------------

create or replace function public.legal_text_public_body(p_body text)
returns text
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.regexp_replace(p_body, '^%%( [^\n]*)?(\n|$)', '', 'gn');
$$;
revoke all on function public.legal_text_public_body(text) from public, anon, authenticated;

create or replace function public.get_legal_text(p_key text)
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
    (select jsonb_build_object('state', 'published', 'version_no', p.version_no, 'published_at', p.published_at,
                               'body', public.legal_text_public_body(p.body)) from published p),
    (select jsonb_build_object('state', 'draft', 'updated_at', d.updated_at,
                               'body', public.legal_text_public_body(d.body)) from draft d));
$$;
revoke all on function public.get_legal_text(text) from public;
grant execute on function public.get_legal_text(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin: Datenschutz dazu
-- ---------------------------------------------------------------------------

create or replace function public.admin_legal_texts()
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
    from (values ('terms'), ('imprint'), ('privacy')) k(key));
end;
$$;
revoke all on function public.admin_legal_texts() from public, anon;
grant execute on function public.admin_legal_texts() to authenticated;

create or replace function public.admin_save_legal_draft(p_key text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_key not in ('terms', 'imprint', 'privacy') or p_body is null or char_length(btrim(p_body)) not between 1 and 200000 then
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

comment on table public.legal_text_versions is
  'Rechtstexte (Nutzungsbedingungen, Impressum, Datenschutz): ein Entwurf je Text und unveraenderliche, nummerierte Fassungen. Zeilen mit "%%" sind interne Notizen und werden nie oeffentlich ausgeliefert.';

-- ---------------------------------------------------------------------------
-- Startfassung 1: der bisherige Text der Seite /datenschutz (Stand 19.12.2026)
-- ---------------------------------------------------------------------------

insert into public.legal_text_versions (text_key, state, version_no, body, change_note, published_at)
values ('privacy', 'published', 1, $privacy$Diese Datenschutzerklärung beschreibt, welche personenbezogenen Daten Made2Found verarbeitet, wofür, auf welcher Grundlage, wie lange – und welche Rechte du hast. Sie beschreibt den tatsächlichen technischen Stand des Produkts.

Teil A enthält allgemeine Hinweise und Pflichtangaben. Er beruht auf dem Datenschutz-Generator von eRecht24 (Stand 23.11.2026) und ist an Made2Found angepasst. Teil B ist eigener Text und beschreibt das Produkt im Einzelnen.

Stand: 19. Dezember 2026

# Teil A · Allgemeine Hinweise und Pflichtangaben

## A1 · Datenschutz auf einen Blick

### Allgemeine Hinweise

Die folgenden Hinweise geben einen einfachen Überblick darüber, was mit Ihren personenbezogenen Daten passiert, wenn Sie diese Website besuchen. Personenbezogene Daten sind alle Daten, mit denen Sie persönlich identifiziert werden können. Ausführliche Informationen zum Thema Datenschutz entnehmen Sie unserer unter diesem Text aufgeführten Datenschutzerklärung.

### Datenerfassung auf dieser Website

### Wer ist verantwortlich für die Datenerfassung auf dieser Website?

Die Datenverarbeitung auf dieser Website erfolgt durch den Websitebetreiber. Dessen Kontaktdaten können Sie dem Abschnitt „Hinweis zur verantwortlichen Stelle“ in dieser Datenschutzerklärung entnehmen.

### Wie erfassen wir Ihre Daten?

Ihre Daten werden zum einen dadurch erhoben, dass Sie uns diese mitteilen. Hierbei kann es sich z. B. um Daten handeln, die Sie bei der Registrierung eingeben oder uns per E-Mail senden.

Andere Daten werden automatisch oder nach Ihrer Einwilligung beim Besuch der Website durch unsere IT-Systeme erfasst. Das sind vor allem technische Daten (z. B. Internetbrowser, Betriebssystem oder Uhrzeit des Seitenaufrufs). Die Erfassung dieser Daten erfolgt automatisch, sobald Sie diese Website betreten.

### Wofür nutzen wir Ihre Daten?

Ein Teil der Daten wird erhoben, um eine fehlerfreie Bereitstellung der Website zu gewährleisten. Andere Daten können zur Analyse Ihres Nutzerverhaltens verwendet werden. Sofern über die Website Verträge geschlossen oder angebahnt werden können, werden die übermittelten Daten auch für Vertragsangebote, Bestellungen oder sonstige Auftragsanfragen verarbeitet.

### Welche Rechte haben Sie bezüglich Ihrer Daten?

Sie haben jederzeit das Recht, unentgeltlich Auskunft über Herkunft, Empfänger und Zweck Ihrer gespeicherten personenbezogenen Daten zu erhalten. Sie haben außerdem ein Recht, die Berichtigung oder Löschung dieser Daten zu verlangen. Wenn Sie eine Einwilligung zur Datenverarbeitung erteilt haben, können Sie diese Einwilligung jederzeit für die Zukunft widerrufen. Außerdem haben Sie das Recht, unter bestimmten Umständen die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen. Des Weiteren steht Ihnen ein Beschwerderecht bei der zuständigen Aufsichtsbehörde zu.

Hierzu sowie zu weiteren Fragen zum Thema Datenschutz können Sie sich jederzeit an uns wenden.

## A2 · Hosting

Wir hosten die Inhalte unserer Website bei folgendem Anbieter:

### Externes Hosting

Diese Website wird extern gehostet. Die personenbezogenen Daten, die auf dieser Website erfasst werden, werden auf den Servern des Hosters / der Hoster gespeichert. Hierbei kann es sich v. a. um IP-Adressen, Kontaktanfragen, Meta- und Kommunikationsdaten, Vertragsdaten, Kontaktdaten, Namen, Websitezugriffe und sonstige Daten, die über eine Website generiert werden, handeln.

Das externe Hosting erfolgt zum Zwecke der Vertragserfüllung gegenüber unseren potenziellen und bestehenden Kunden (Art. 6 Abs. 1 lit. b DSGVO) und im Interesse einer sicheren, schnellen und effizienten Bereitstellung unseres Online-Angebots durch einen professionellen Anbieter (Art. 6 Abs. 1 lit. f DSGVO). Sofern eine entsprechende Einwilligung abgefragt wurde, erfolgt die Verarbeitung ausschließlich auf Grundlage von Art. 6 Abs. 1 lit. a DSGVO und § 25 Abs. 1 TDDDG, soweit die Einwilligung die Speicherung von Cookies oder den Zugriff auf Informationen im Endgerät des Nutzers (z. B. Device-Fingerprinting) im Sinne des TDDDG umfasst. Die Einwilligung ist jederzeit widerrufbar.

Unser(e) Hoster wird bzw. werden Ihre Daten nur insoweit verarbeiten, wie dies zur Erfüllung seiner Leistungspflichten erforderlich ist und unsere Weisungen in Bezug auf diese Daten befolgen.

Wir setzen folgende(n) Hoster ein:

Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA
Datenschutzkontakt: privacy@vercel.com
EU-Vertreter: EDPO (European Data Protection Office), Avenue Huart Hamoir 71, 1030 Brüssel, Belgien
Zweck und Daten: Hosting, Serverfunktionen und Zeitpläne. Verarbeitet werden Aufrufe, IP-Adresse und Protokolle.
Serverstandort: London, Vereinigtes Königreich (Region lhr1)
Übermittlung in die USA: EU-U.S. Data Privacy Framework (Vercel ist zertifiziert), zusätzlich Standardvertragsklauseln im Vertrag zur Auftragsverarbeitung (vercel.com/legal/dpa)

### Auftragsverarbeitung

Wir haben einen Vertrag über Auftragsverarbeitung (AVV) zur Nutzung des oben genannten Dienstes geschlossen. Hierbei handelt es sich um einen datenschutzrechtlich vorgeschriebenen Vertrag, der gewährleistet, dass dieser die personenbezogenen Daten unserer Websitebesucher nur nach unseren Weisungen und unter Einhaltung der DSGVO verarbeitet.

Weitere Dienstleister, etwa für Datenbank, Anmeldung und E-Mail-Versand, nennen wir in Teil B, Abschnitt 3 und 20.

## A3 · Allgemeine Hinweise und Pflichtinformationen

### Datenschutz

Die Betreiber dieser Seiten nehmen den Schutz Ihrer persönlichen Daten sehr ernst. Wir behandeln Ihre personenbezogenen Daten vertraulich und entsprechend den gesetzlichen Datenschutzvorschriften sowie dieser Datenschutzerklärung.

Wenn Sie diese Website benutzen, werden verschiedene personenbezogene Daten erhoben. Personenbezogene Daten sind Daten, mit denen Sie persönlich identifiziert werden können. Die vorliegende Datenschutzerklärung erläutert, welche Daten wir erheben und wofür wir sie nutzen. Sie erläutert auch, wie und zu welchem Zweck das geschieht.

Wir weisen darauf hin, dass die Datenübertragung im Internet (z. B. bei der Kommunikation per E-Mail) Sicherheitslücken aufweisen kann. Ein lückenloser Schutz der Daten vor dem Zugriff durch Dritte ist nicht möglich.

### Hinweis zur verantwortlichen Stelle

Die verantwortliche Stelle für die Datenverarbeitung auf dieser Website ist:

Maria Schulz (Einzelunternehmen)
Am Juliusturm 89
13597 Berlin
Telefon: +49176 76 467099
E-Mail: hello@cofoundery.de

Verantwortliche Stelle ist die natürliche oder juristische Person, die allein oder gemeinsam mit anderen über die Zwecke und Mittel der Verarbeitung von personenbezogenen Daten (z. B. Namen, E-Mail-Adressen o. Ä.) entscheidet.

### Speicherdauer

Soweit innerhalb dieser Datenschutzerklärung keine speziellere Speicherdauer genannt wurde, verbleiben Ihre personenbezogenen Daten bei uns, bis der Zweck für die Datenverarbeitung entfällt. Wenn Sie ein berechtigtes Löschersuchen geltend machen oder eine Einwilligung zur Datenverarbeitung widerrufen, werden Ihre Daten gelöscht, sofern wir keine anderen rechtlich zulässigen Gründe für die Speicherung Ihrer personenbezogenen Daten haben (z. B. steuer- oder handelsrechtliche Aufbewahrungsfristen); im letztgenannten Fall erfolgt die Löschung nach Fortfall dieser Gründe.

### Allgemeine Hinweise zu den Rechtsgrundlagen der Datenverarbeitung auf dieser Website

Sofern Sie in die Datenverarbeitung eingewilligt haben, verarbeiten wir Ihre personenbezogenen Daten auf Grundlage von Art. 6 Abs. 1 lit. a DSGVO bzw. Art. 9 Abs. 2 lit. a DSGVO, sofern besondere Datenkategorien nach Art. 9 Abs. 1 DSGVO verarbeitet werden. Im Falle einer ausdrücklichen Einwilligung in die Übertragung personenbezogener Daten in Drittstaaten erfolgt die Datenverarbeitung außerdem auf Grundlage von Art. 49 Abs. 1 lit. a DSGVO. Sofern Sie in die Speicherung von Cookies oder in den Zugriff auf Informationen in Ihr Endgerät (z. B. via Device-Fingerprinting) eingewilligt haben, erfolgt die Datenverarbeitung zusätzlich auf Grundlage von § 25 Abs. 1 TDDDG. Die Einwilligung ist jederzeit widerrufbar. Sind Ihre Daten zur Vertragserfüllung oder zur Durchführung vorvertraglicher Maßnahmen erforderlich, verarbeiten wir Ihre Daten auf Grundlage des Art. 6 Abs. 1 lit. b DSGVO. Des Weiteren verarbeiten wir Ihre Daten, sofern diese zur Erfüllung einer rechtlichen Verpflichtung erforderlich sind, auf Grundlage von Art. 6 Abs. 1 lit. c DSGVO. Die Datenverarbeitung kann ferner auf Grundlage unseres berechtigten Interesses nach Art. 6 Abs. 1 lit. f DSGVO erfolgen. Über die jeweils im Einzelfall einschlägigen Rechtsgrundlagen wird in den folgenden Absätzen dieser Datenschutzerklärung informiert.

### Empfänger von personenbezogenen Daten

Im Rahmen unserer Geschäftstätigkeit arbeiten wir mit verschiedenen externen Stellen zusammen. Dabei ist teilweise auch eine Übermittlung von personenbezogenen Daten an diese externen Stellen erforderlich. Wir geben personenbezogene Daten nur dann an externe Stellen weiter, wenn dies im Rahmen einer Vertragserfüllung erforderlich ist, wenn wir gesetzlich hierzu verpflichtet sind (z. B. Weitergabe von Daten an Steuerbehörden), wenn wir ein berechtigtes Interesse nach Art. 6 Abs. 1 lit. f DSGVO an der Weitergabe haben oder wenn eine sonstige Rechtsgrundlage die Datenweitergabe erlaubt. Beim Einsatz von Auftragsverarbeitern geben wir personenbezogene Daten unserer Kunden nur auf Grundlage eines gültigen Vertrags über Auftragsverarbeitung weiter. Im Falle einer gemeinsamen Verarbeitung wird ein Vertrag über gemeinsame Verarbeitung geschlossen.

### Widerruf Ihrer Einwilligung zur Datenverarbeitung

Viele Datenverarbeitungsvorgänge sind nur mit Ihrer ausdrücklichen Einwilligung möglich. Sie können eine bereits erteilte Einwilligung jederzeit widerrufen. Die Rechtmäßigkeit der bis zum Widerruf erfolgten Datenverarbeitung bleibt vom Widerruf unberührt.

### Widerspruchsrecht gegen die Datenerhebung in besonderen Fällen sowie gegen Direktwerbung (Art. 21 DSGVO)

WENN DIE DATENVERARBEITUNG AUF GRUNDLAGE VON ART. 6 ABS. 1 LIT. E ODER F DSGVO ERFOLGT, HABEN SIE JEDERZEIT DAS RECHT, AUS GRÜNDEN, DIE SICH AUS IHRER BESONDEREN SITUATION ERGEBEN, GEGEN DIE VERARBEITUNG IHRER PERSONENBEZOGENEN DATEN WIDERSPRUCH EINZULEGEN; DIES GILT AUCH FÜR EIN AUF DIESE BESTIMMUNGEN GESTÜTZTES PROFILING. DIE JEWEILIGE RECHTSGRUNDLAGE, AUF DENEN EINE VERARBEITUNG BERUHT, ENTNEHMEN SIE DIESER DATENSCHUTZERKLÄRUNG. WENN SIE WIDERSPRUCH EINLEGEN, WERDEN WIR IHRE BETROFFENEN PERSONENBEZOGENEN DATEN NICHT MEHR VERARBEITEN, ES SEI DENN, WIR KÖNNEN ZWINGENDE SCHUTZWÜRDIGE GRÜNDE FÜR DIE VERARBEITUNG NACHWEISEN, DIE IHRE INTERESSEN, RECHTE UND FREIHEITEN ÜBERWIEGEN ODER DIE VERARBEITUNG DIENT DER GELTENDMACHUNG, AUSÜBUNG ODER VERTEIDIGUNG VON RECHTSANSPRÜCHEN (WIDERSPRUCH NACH ART. 21 ABS. 1 DSGVO).

WERDEN IHRE PERSONENBEZOGENEN DATEN VERARBEITET, UM DIREKTWERBUNG ZU BETREIBEN, SO HABEN SIE DAS RECHT, JEDERZEIT WIDERSPRUCH GEGEN DIE VERARBEITUNG SIE BETREFFENDER PERSONENBEZOGENER DATEN ZUM ZWECKE DERARTIGER WERBUNG EINZULEGEN; DIES GILT AUCH FÜR DAS PROFILING, SOWEIT ES MIT SOLCHER DIREKTWERBUNG IN VERBINDUNG STEHT. WENN SIE WIDERSPRECHEN, WERDEN IHRE PERSONENBEZOGENEN DATEN ANSCHLIESSEND NICHT MEHR ZUM ZWECKE DER DIREKTWERBUNG VERWENDET (WIDERSPRUCH NACH ART. 21 ABS. 2 DSGVO).

### Beschwerderecht bei der zuständigen Aufsichtsbehörde

Im Falle von Verstößen gegen die DSGVO steht den Betroffenen ein Beschwerderecht bei einer Aufsichtsbehörde, insbesondere in dem Mitgliedstaat ihres gewöhnlichen Aufenthalts, ihres Arbeitsplatzes oder des Orts des mutmaßlichen Verstoßes zu. Das Beschwerderecht besteht unbeschadet anderweitiger verwaltungsrechtlicher oder gerichtlicher Rechtsbehelfe.

### Recht auf Datenübertragbarkeit

Sie haben das Recht, Daten, die wir auf Grundlage Ihrer Einwilligung oder in Erfüllung eines Vertrags automatisiert verarbeiten, an sich oder an einen Dritten in einem gängigen, maschinenlesbaren Format aushändigen zu lassen. Sofern Sie die direkte Übertragung der Daten an einen anderen Verantwortlichen verlangen, erfolgt dies nur, soweit es technisch machbar ist.

### Auskunft, Berichtigung und Löschung

Sie haben im Rahmen der geltenden gesetzlichen Bestimmungen jederzeit das Recht auf unentgeltliche Auskunft über Ihre gespeicherten personenbezogenen Daten, deren Herkunft und Empfänger und den Zweck der Datenverarbeitung und ggf. ein Recht auf Berichtigung oder Löschung dieser Daten. Hierzu sowie zu weiteren Fragen zum Thema personenbezogene Daten können Sie sich jederzeit an uns wenden.

### Recht auf Einschränkung der Verarbeitung

Sie haben das Recht, die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen. Hierzu können Sie sich jederzeit an uns wenden. Das Recht auf Einschränkung der Verarbeitung besteht in folgenden Fällen:

- Wenn Sie die Richtigkeit Ihrer bei uns gespeicherten personenbezogenen Daten bestreiten, benötigen wir in der Regel Zeit, um dies zu überprüfen. Für die Dauer der Prüfung haben Sie das Recht, die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen.
- Wenn die Verarbeitung Ihrer personenbezogenen Daten unrechtmäßig geschah/geschieht, können Sie statt der Löschung die Einschränkung der Datenverarbeitung verlangen.
- Wenn wir Ihre personenbezogenen Daten nicht mehr benötigen, Sie sie jedoch zur Ausübung, Verteidigung oder Geltendmachung von Rechtsansprüchen benötigen, haben Sie das Recht, statt der Löschung die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen.
- Wenn Sie einen Widerspruch nach Art. 21 Abs. 1 DSGVO eingelegt haben, muss eine Abwägung zwischen Ihren und unseren Interessen vorgenommen werden. Solange noch nicht feststeht, wessen Interessen überwiegen, haben Sie das Recht, die Einschränkung der Verarbeitung Ihrer personenbezogenen Daten zu verlangen.

Wenn Sie die Verarbeitung Ihrer personenbezogenen Daten eingeschränkt haben, dürfen diese Daten – von ihrer Speicherung abgesehen – nur mit Ihrer Einwilligung oder zur Geltendmachung, Ausübung oder Verteidigung von Rechtsansprüchen oder zum Schutz der Rechte einer anderen natürlichen oder juristischen Person oder aus Gründen eines wichtigen öffentlichen Interesses der Europäischen Union oder eines Mitgliedstaats verarbeitet werden.

### SSL- bzw. TLS-Verschlüsselung

Diese Seite nutzt aus Sicherheitsgründen und zum Schutz der Übertragung vertraulicher Inhalte, wie zum Beispiel Bestellungen oder Anfragen, die Sie an uns als Seitenbetreiber senden, eine SSL- bzw. TLS-Verschlüsselung. Eine verschlüsselte Verbindung erkennen Sie daran, dass die Adresszeile des Browsers von „http://“ auf „https://“ wechselt und an dem Schloss-Symbol in Ihrer Browserzeile.

Wenn die SSL- bzw. TLS-Verschlüsselung aktiviert ist, können die Daten, die Sie an uns übermitteln, nicht von Dritten mitgelesen werden.

### Widerspruch gegen Werbe-E-Mails

Der Nutzung von im Rahmen der Impressumspflicht veröffentlichten Kontaktdaten zur Übersendung von nicht ausdrücklich angeforderter Werbung und Informationsmaterialien wird hiermit widersprochen. Die Betreiber der Seiten behalten sich ausdrücklich rechtliche Schritte im Falle der unverlangten Zusendung von Werbeinformationen, etwa durch Spam-E-Mails, vor.

## A4 · Datenerfassung auf dieser Website

### Cookies

Unsere Internetseiten verwenden so genannte „Cookies“. Cookies sind kleine Datenpakete und richten auf Ihrem Endgerät keinen Schaden an. Sie werden entweder vorübergehend für die Dauer einer Sitzung (Session-Cookies) oder dauerhaft (permanente Cookies) auf Ihrem Endgerät gespeichert. Session-Cookies werden nach Ende Ihres Besuchs automatisch gelöscht. Permanente Cookies bleiben auf Ihrem Endgerät gespeichert, bis Sie diese selbst löschen oder eine automatische Löschung durch Ihren Webbrowser erfolgt.

Cookies können von uns (First-Party-Cookies) oder von Drittunternehmen stammen (sog. Third-Party-Cookies). Third-Party-Cookies ermöglichen die Einbindung bestimmter Dienstleistungen von Drittunternehmen innerhalb von Webseiten (z. B. Cookies zur Abwicklung von Zahlungsdienstleistungen).

Cookies haben verschiedene Funktionen. Zahlreiche Cookies sind technisch notwendig, da bestimmte Webseitenfunktionen ohne diese nicht funktionieren würden (z. B. die Warenkorbfunktion oder die Anzeige von Videos). Andere Cookies können zur Auswertung des Nutzerverhaltens oder zu Werbezwecken verwendet werden.

Cookies, die zur Durchführung des elektronischen Kommunikationsvorgangs, zur Bereitstellung bestimmter, von Ihnen erwünschter Funktionen (z. B. für die Warenkorbfunktion) oder zur Optimierung der Website (z. B. Cookies zur Messung des Webpublikums) erforderlich sind (notwendige Cookies), werden auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO gespeichert, sofern keine andere Rechtsgrundlage angegeben wird. Der Websitebetreiber hat ein berechtigtes Interesse an der Speicherung von notwendigen Cookies zur technisch fehlerfreien und optimierten Bereitstellung seiner Dienste. Sofern eine Einwilligung zur Speicherung von Cookies und vergleichbaren Wiedererkennungstechnologien abgefragt wurde, erfolgt die Verarbeitung ausschließlich auf Grundlage dieser Einwilligung (Art. 6 Abs. 1 lit. a DSGVO und § 25 Abs. 1 TDDDG); die Einwilligung ist jederzeit widerrufbar.

Sie können Ihren Browser so einstellen, dass Sie über das Setzen von Cookies informiert werden und Cookies nur im Einzelfall erlauben, die Annahme von Cookies für bestimmte Fälle oder generell ausschließen sowie das automatische Löschen der Cookies beim Schließen des Browsers aktivieren. Bei der Deaktivierung von Cookies kann die Funktionalität dieser Website eingeschränkt sein.

Sofern weitere Cookies und Dienste auf dieser Website eingesetzt werden, können Sie dies dieser Datenschutzerklärung entnehmen. Welche Cookies Made2Found setzt, steht in Teil B, Abschnitt 21.

### Server-Log-Dateien

Der Provider der Seiten erhebt und speichert automatisch Informationen in so genannten Server-Log-Dateien, die Ihr Browser automatisch an uns übermittelt. Dies sind:

- Browsertyp und Browserversion
- verwendetes Betriebssystem
- Referrer URL
- Hostname des zugreifenden Rechners
- Uhrzeit der Serveranfrage
- IP-Adresse

Eine Zusammenführung dieser Daten mit anderen Datenquellen wird nicht vorgenommen.

Die Erfassung dieser Daten erfolgt auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO. Der Websitebetreiber hat ein berechtigtes Interesse an der technisch fehlerfreien Darstellung und der Optimierung seiner Website – hierzu müssen die Server-Log-Files erfasst werden.

### Anfrage per E-Mail oder Telefon

Wenn Sie uns per E-Mail oder Telefon kontaktieren, wird Ihre Anfrage inklusive aller daraus hervorgehenden personenbezogenen Daten (Name, Anfrage) zum Zwecke der Bearbeitung Ihres Anliegens bei uns gespeichert und verarbeitet. Diese Daten geben wir nicht ohne Ihre Einwilligung weiter.

Die Verarbeitung dieser Daten erfolgt auf Grundlage von Art. 6 Abs. 1 lit. b DSGVO, sofern Ihre Anfrage mit der Erfüllung eines Vertrags zusammenhängt oder zur Durchführung vorvertraglicher Maßnahmen erforderlich ist. In allen übrigen Fällen beruht die Verarbeitung auf unserem berechtigten Interesse an der effektiven Bearbeitung der an uns gerichteten Anfragen (Art. 6 Abs. 1 lit. f DSGVO) oder auf Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) sofern diese abgefragt wurde; die Einwilligung ist jederzeit widerrufbar.

Die von Ihnen an uns per Kontaktanfragen übersandten Daten verbleiben bei uns, bis Sie uns zur Löschung auffordern, Ihre Einwilligung zur Speicherung widerrufen oder der Zweck für die Datenspeicherung entfällt (z. B. nach abgeschlossener Bearbeitung Ihres Anliegens). Zwingende gesetzliche Bestimmungen – insbesondere gesetzliche Aufbewahrungsfristen – bleiben unberührt.

## A5 · Newsletter

### Newsletterdaten

Wenn Sie den auf der Website angebotenen Newsletter beziehen möchten, benötigen wir von Ihnen eine E-Mail-Adresse sowie Informationen, welche uns die Überprüfung gestatten, dass Sie der Inhaber der angegebenen E-Mail-Adresse sind und mit dem Empfang des Newsletters einverstanden sind. Diese Daten verwenden wir für den Versand der angeforderten Informationen und geben diese nicht an Dritte weiter. Der Versand läuft über unseren E-Mail-Dienstleister Resend (Teil B, Abschnitt 3). Eine Öffnungs- oder Klickmessung findet nicht statt.

Die Verarbeitung der in das Newsletteranmeldeformular eingegebenen Daten erfolgt ausschließlich auf Grundlage Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Die erteilte Einwilligung zur Speicherung der Daten, der E-Mail-Adresse sowie deren Nutzung zum Versand des Newsletters können Sie jederzeit widerrufen, etwa über den „Austragen“-Link im Newsletter. Die Rechtmäßigkeit der bereits erfolgten Datenverarbeitungsvorgänge bleibt vom Widerruf unberührt.

Die von Ihnen zum Zwecke des Newsletter-Bezugs bei uns hinterlegten Daten werden von uns bis zu Ihrer Austragung aus dem Newsletter gespeichert und nach der Abbestellung des Newsletters oder nach Zweckfortfall aus der Newsletterverteilerliste gelöscht. Wir behalten uns vor, E-Mail-Adressen aus unserem Newsletterverteiler nach eigenem Ermessen im Rahmen unseres berechtigten Interesses nach Art. 6 Abs. 1 lit. f DSGVO zu löschen oder zu sperren.

Daten, die zu anderen Zwecken bei uns gespeichert wurden, bleiben hiervon unberührt.

Nach Ihrer Austragung aus der Newsletterverteilerliste wird Ihre E-Mail-Adresse bei uns ggf. in einer Blacklist gespeichert, sofern dies zur Verhinderung künftiger Mailings erforderlich ist. Die Daten aus der Blacklist werden nur für diesen Zweck verwendet und nicht mit anderen Daten zusammengeführt. Dies dient sowohl Ihrem Interesse als auch unserem Interesse an der Einhaltung der gesetzlichen Vorgaben beim Versand von Newslettern (berechtigtes Interesse im Sinne des Art. 6 Abs. 1 lit. f DSGVO). Die Speicherung in der Blacklist ist zeitlich nicht befristet. Sie können der Speicherung widersprechen, sofern Ihre Interessen unser berechtigtes Interesse überwiegen.

Ausführlich beschreiben wir den Newsletter, auch die Anmeldung ohne Konto, in Teil B, Abschnitt 15b.

Quelle: [https://www.e-recht24.de](https://www.e-recht24.de)

# Teil B · So funktioniert Made2Found

## 1 · Verantwortlicher

Verantwortlich für die Datenverarbeitung bei Made2Found ist:

Maria Schulz (Einzelunternehmen)
Am Juliusturm 89
13597 Berlin
Telefon: +49176 76 467099
E-Mail: hello@cofoundery.de

Made2Found ist der neue Name von CoFoundery. Die E-Mail-Adresse hello@cofoundery.de gilt weiterhin.

Made2Found wird als Einzelunternehmen betrieben und ist derzeit nicht kommerziell: Es gibt keine Einnahmen und keine Werbung. Das kann sich künftig ändern, etwa durch kostenpflichtige Tarife. Wir passen diese Erklärung dann rechtzeitig an.

%% LEGAL REVIEW REQUIRED: Absatz zur Betriebsart am 23.11.2026 auf Wunsch eingefügt. Ob er
%% in die Datenschutzerklärung, das Impressum oder die Nutzungsbedingungen gehört, klärt
%% die Beratung.

## 2 · Worum es bei Made2Found geht – und was wir nicht tun

Made2Found hilft Menschen, die gemeinsam gründen wollen oder schon gründen, ihre Arbeitsweise, ihre Fähigkeiten und ihre Absprachen sichtbar zu machen. Dafür verarbeiten wir die Angaben, die du selbst machst, und die Inhalte, die du mit anderen teilst.

Was wir ausdrücklich nicht tun:

- Wir berechnen keinen Gesamtwert für „Passung“ oder „Kompatibilität“ zwischen Menschen und geben keine Erfolgsprognose ab.
- Wir ordnen dich keinem Persönlichkeitstyp zu.
- Wir setzen keine Werbe-, Analyse- oder Marketing-Cookies und binden keine Tracking-Dienste Dritter ein.
- Wir verkaufen keine Daten.
- Forschung ist freiwillig. Das Produkt funktioniert ohne deine Teilnahme genauso.

Made2Found richtet sich an Menschen ab 18 Jahren. Wir verarbeiten wissentlich keine Daten von Personen unter 18 Jahren. Wird uns bekannt, dass sich eine Person unter 18 registriert hat, löschen wir das Konto.

%% LEGAL REVIEW REQUIRED: Mindestalter 18 am 23.11.2026 eingefügt. Die Nutzungsbedingungen
%% mit demselben Satz stehen noch aus; eine Bestätigung bei der Registrierung ist nicht
%% gebaut. Art. 8 DSGVO (16 Jahre in Deutschland) und Wirksamkeit der Aussage klären.

## 3 · Hosting, Infrastruktur und Empfänger

Für den Betrieb von Made2Found setzen wir folgende Dienstleister ein. Sie verarbeiten Daten in unserem Auftrag und nach unseren Weisungen.

%% LEGAL REVIEW REQUIRED:
%% - Abgeschlossene Auftragsverarbeitungsverträge (AVV/DPA) mit Vercel, Supabase und
%% Resend bestätigen.
%% - Genaue Vertragspartner (Gesellschaft, Sitz) eintragen; im Repo nicht belegt.
%% - Supabase-Region: London (eu-west-2), laut Supabase-Dashboard am 23.10.2026
%% bestätigt.
%% - Resend-Region: im Repo nicht belegt.
%% - Welcher Dienst die Anmelde-E-Mails von Supabase Auth versendet (Supabase-Standard
%% oder eigenes SMTP), ist im Repo nicht belegt (supabase/config.toml: SMTP
%% auskommentiert, Produktionsvorlagen im Dashboard).

- Vercel – Hosting der Website und der Serverfunktionen. Die Serverfunktionen laufen nach unserer Konfiguration in der Region London (Vereinigtes Königreich).
- Supabase – Datenbank, Anmeldung (Authentifizierung) und Dateispeicher, z. B. für Profilfotos. Die Datenbank liegt in der Region London (Vereinigtes Königreich).
- Resend – Versand von E-Mails aus dem Produkt, z. B. Anmelde-Mails, Einladungen, Benachrichtigungen und der Newsletter. Der Versand läuft über die Region Irland (EU).

Wenn du Mitteilungen aufs Gerät (Push) aktivierst, werden diese über den Push-Dienst deines Browser- bzw. Betriebssystemanbieters zugestellt, z. B. Apple, Google, Mozilla oder Microsoft (siehe Abschnitt 15).

Für Gespräche nutzen wir Zoom (Abschnitt 20b). Weitere externe Dienste, an die im laufenden Betrieb Nutzerdaten gehen, setzen wir nicht ein. Schriftarten liefern wir selbst aus; es werden keine Inhalte von Drittservern wie Google Fonts oder externen Bild-Diensten nachgeladen.

### Übermittlung in Drittländer

%% LEGAL REVIEW REQUIRED:
%% - Vereinigtes Königreich: Status des Angemessenheitsbeschlusses zum Zeitpunkt der
%% Veröffentlichung prüfen.
%% - Vercel, Supabase und Resend haben ihren Unternehmenssitz bzw. Unterauftragnehmer in
%% den USA. Grundlage (EU-US Data Privacy Framework, Standardvertragsklauseln) je
%% Anbieter prüfen und konkret benennen.
%% - Bis dahin bewusst keine Aussage „alle Daten bleiben in der EU“.

Unsere Serverfunktionen und unsere Datenbank liegen im Vereinigten Königreich und damit außerhalb der EU. Die Anbieter haben ihren Sitz bzw. Unterauftragnehmer teilweise in den USA, sodass ein Zugriff aus Drittländern nicht ausgeschlossen werden kann. Übermittlungen in Staaten außerhalb der EU bzw. des EWR erfolgen nur, wenn die gesetzlichen Voraussetzungen erfüllt sind, insbesondere auf Grundlage eines Angemessenheitsbeschlusses oder geeigneter Garantien wie Standardvertragsklauseln.

## 4 · Konto und Anmeldung

Die Anmeldung funktioniert ohne Passwort: Du gibst deine E-Mail-Adresse ein und erhältst einen Anmeldelink bzw. einen Code per E-Mail. Die Anmeldung läuft über Supabase, die Anmelde-E-Mails verschicken wir über Resend.

- verarbeitet werden deine E-Mail-Adresse, der Anmeldezeitpunkt und technische Sitzungsdaten
- die Sprache, in der du Made2Found nutzt, damit die Anmelde-E-Mail in dieser Sprache ankommt
- nach der Anmeldung halten Sitzungs-Cookies dich angemeldet (Abschnitt 21)
- die E-Mail-Adresse ist für die Registrierung erforderlich; ohne sie können wir kein Konto bereitstellen
- wir speichern diese Daten, solange dein Konto besteht; du kannst es jederzeit in deinen Kontoeinstellungen löschen (Abschnitt 24)

Rechtsgrundlage ist die Bereitstellung des Produkts (Art. 6 Abs. 1 lit. b DSGVO).

## 5 · Dein Profil

Du entscheidest selbst, welche Angaben du machst. Dazu gehören:

- Name, Kurzbeschreibung (Headline), Text über dich, Ort und Arbeitsweise (vor Ort, hybrid, remote)
- Fachgebiete (Expertise) und Branchen
- optional ein Profilfoto und ein LinkedIn-Link; den LinkedIn-Link sehen nur Personen, mit denen du verbunden bist, oder niemand, je nach deiner Wahl – er erscheint nirgends öffentlich
- deine Angabe, wofür du Made2Found nutzen möchtest (z. B. Team verstehen, Mitgründende finden, vernetzen, begleiten); sie ist nur für dich sichtbar und bestimmt allein, was dir die Startseite vorschlägt – sie schaltet nichts frei
- deine Sprache und deine Rolle(n) im Produkt, z. B. Founder oder Advisor

Diese Grunddaten speicherst du einmal. Wo sie für andere sichtbar werden, entscheidest du über die jeweiligen Bereiche: Dein FIND-Profil sehen angemeldete Founder, dein CONNECT-Profil sehen Mitglieder des Netzwerks (Abschnitte 10 und 11). Dein Profilfoto wird nur über eine geschützte Abfrage an angemeldete Personen ausgeliefert, die es sehen dürfen.

Lebenslauf-Import: Du kannst eine Textdatei mit deinem Lebenslauf auswählen. Sie wird nur in deinem Browser ausgewertet und nicht hochgeladen oder gespeichert. Übernommen werden nur die Vorschläge, die du selbst anhakst.

## 6 · Fragebögen und Arbeitsprofil

Du kannst strukturierte Fragebögen beantworten, insbesondere:

- den Fragebogen zur Arbeitsweise; daraus entsteht dein Arbeitsprofil – eine beschreibende Auswertung ohne Gesamtwert und ohne Typzuordnung
- den Fragebogen zu eurem Vorhaben, den ihr als Team ausfüllt
- Fragen in gemeinsamen Formaten zu zweit, z. B. Commitment Lab, Read My Mind oder Founder in the Wild

Deine Antworten und dein Arbeitsprofil siehst zunächst nur du. Andere sehen sie nur, soweit du sie freigibst (Abschnitt 8). Die abgegebenen Antworten zum Vorhaben sehen alle aktuellen Mitglieder deines Teams.

Aus älteren Fragebogen-Versionen können noch Auswertungen mit Dimensionswerten vorhanden sein. Diese Fragebögen lassen sich nicht mehr neu ausfüllen; ihre Ergebnisse bleiben für bestehende Daten lesbar.

%% Ausfüllverlauf (alignment_item_views): bis 28.09.2026 nur in einer Testfassung,
%% heute im Vorhaben-Fragebogen für noch nicht abgegebene Bögen erhoben
%% (itemViewActions.ts). Personenbezogen, deshalb eigener
%% Absatz; der Test datenschutzNenntDieMessung.test.ts hält ihn fest.

## 6b · Ausfüllverlauf beim Fragebogen zum Vorhaben

Damit wir erkennen, ob die Fragen verständlich sind, zeichnen wir beim Ausfüllen des Fragebogens zum Vorhaben zusätzlich auf, wann eine Frage angezeigt und wann sie beantwortet wurde und wie oft eine Antwort noch geändert wurde.

Daraus lesen wir ab, welche Fragen lange dauern, welche oft ausgelassen werden und an welcher Stelle Menschen abbrechen. Das sagt nichts über die Person aus – lange gebraucht heißt nicht unentschlossen, oft geändert heißt nicht unsicher.

Diese Aufzeichnung gehört zu deinem Fragebogen und wird mit ihm gelöscht. Sie wird niemandem sonst gezeigt – auch nicht den Personen, denen du deine Antworten freigegeben hast, und nicht deinem Team. Rechtsgrundlage ist unser berechtigtes Interesse an einem verständlichen Produkt (Art. 6 Abs. 1 lit. f DSGVO). Sie ist von einer Einwilligung in die Nutzung deiner Daten für Forschung getrennt und ersetzt sie nicht.

## 6c · Werte

Im Bereich „Werte“ wählst du drei bis fünf Werte, die dir wichtig sind, aus einem Katalog oder mit einem eigenen Begriff, in deiner Reihenfolge. Du kannst jedem Wert ein paar eigene Worte dazuschreiben und optional kurz notieren, woran du merkst, dass ein Wert verletzt wird. Es gibt keine Punkte und keinen Vergleich von Plätzen.

- Gespeichert werden die Werte mit Platz, Begriff, deinen Worten (bis 200 Zeichen), die Notiz (bis 300 Zeichen) und deine Einstellungen zur Freigabe.
- Standard: Niemand sieht sie. Zwei getrennte Freigaben: (1) mit einem bestimmten Team teilen, (2) die Begriffe in deinem CONNECT-Profil zeigen. Ein Teambeitritt, ein Programm oder ein CONNECT-Profil gibt nichts frei.
- Teilst du mit einem Team, sehen die Mitglieder dieses Teams deine Werte nebeneinander mit denen der anderen, die ebenfalls geteilt haben. Verlässt du das Team, endet die Freigabe für dieses Team.
- Advisors und Organisationen sehen Werte nie.
- Beim Löschen deines Kontos werden deine Werte und Freigaben gelöscht.

Rechtsgrundlage ist die Bereitstellung des Produkts (Art. 6 Abs. 1 lit. b DSGVO) und, soweit du etwas teilst oder im Profil zeigst, deine Entscheidung dazu (Art. 6 Abs. 1 lit. a DSGVO), die du jederzeit zurücknehmen kannst.

## 7 · Fähigkeiten (Capabilities) und Interview

Du kannst angeben, in welchen Bereichen du Erfahrung hast, wie tief diese Erfahrung ist und welche Verantwortung du dir dort wünschst. Erfahrung und Verantwortungswunsch sind zwei getrennte Angaben. Dazu kannst du Belege in eigenen Worten schreiben und Fragen in einem geführten Interview beantworten.

- Deine Belege und Interview-Antworten siehst nur du. Sie werden nie an andere weitergegeben.
- Was andere von deinen Fähigkeiten sehen, legst du selbst fest: nichts (Standard), nur die Bereiche, oder die Bereiche und – nach einer Kontaktaufnahme – auch die Tiefe.
- Gibst du deinem Team dein Arbeitsprofil frei, sieht es auch deine Stufen und Verantwortungswünsche.
- Für automatische Vorschläge oder eine Reihenfolge von Personen werden deine Fähigkeiten nicht verwendet.

## 8 · Teams, Freigaben und gemeinsame Inhalte

Teams bestehen aus zwei bis vier Personen. Mitglied eines Teams zu sein gibt noch niemandem Einblick in deine persönlichen Auswertungen – dafür gibt es jeweils eine eigene, ausdrückliche Freigabe, die du jederzeit beenden kannst.

- Freigabe deines Arbeitsprofils an dein Team oder an einzelne Personen
- gemeinsame Team-Inhalte, z. B. Rollen, der Fragebogen zum Vorhaben und das Founder Setup mit euren Absprachen
- Formate zu zweit (z. B. Commitment Lab), deren Inhalte nur die beiden Beteiligten sehen

Gemeinsame Inhalte betreffen mehrere Personen. Was bei der Löschung eines Kontos mit ihnen geschieht, steht in Abschnitt 24.

Rechtsgrundlage ist die Bereitstellung des Produkts (Art. 6 Abs. 1 lit. b DSGVO).

## 9 · Advisors

Founder können Advisors einbeziehen. Ein Advisor sieht nur, was ausdrücklich freigegeben wurde:

- Freigaben einzelner Personen, aufgeteilt nach Bereichen (z. B. Auswertungen, Fähigkeiten, Stärken, Ausrichtung)
- Team-Reviews, die erst entstehen, wenn alle Teammitglieder zugestimmt haben, und die enden, sobald sich das Team ändert
- Einblick in das Founder Setup nur mit Zustimmung aller und nur in bestätigte Inhalte
- Advisor-Organisationen mit ihren Mitgliedern

Hinweise, die ein Advisor für Founder schreibt, sind für diese sichtbar. Private Notizen und Wiedervorlagen eines Advisors sieht nur der Advisor selbst – weder die Founder noch andere Mitglieder seiner Organisation.

Im Teamraum einer Organisation tragen ihre Mitglieder Aufgaben, Seiten, Kommentare, ihre Rolle im Team und Abwesenheiten mit Vertretung ein. Das sehen nur die aktiven Mitglieder dieser Organisation, nie die Teams im Programm. Eigene Notizen sieht nur, wer sie schreibt – auch nicht die Führung –, bis sie mit dem Team geteilt werden. Hängt eine Aufgabe an einem Team im Programm, sehen den Namen des Teams nur Mitglieder, die dieses Team ohnehin betreuen. Im Social-Media-Kalender plant das Team Postings und Kampagnen; veröffentlicht wird dort nichts, und Teams im Programm sehen ihn nicht. Im Chat des Teamraums lesen alle aktiven Mitglieder den Teamchat, eigene Gruppen nur deren Mitglieder und Direktchats nur die beiden Beteiligten. Bilder und Dateien (höchstens 10 MB) liegen in einem nicht öffentlichen Speicher und sind nur für die Beteiligten des Chats abrufbar; Reaktionen sehen alle im Chat. Eine eigene Nachricht lässt sich samt Datei zurücknehmen, mit dem Konto gehen die eigenen Nachrichten, Dateien und Reaktionen. Mitteilungen aufs Gerät zum Chat nennen nie den Text. Endet eine Mitgliedschaft, verlieren ihre Aufgaben die Zuständigkeit und ihre Angabe zu Rolle und Abwesenheit wird gelöscht; mit dem Konto gehen auch die eigenen Kommentare.

Im Bereich Events stehen Termine aus deinem Programm und aus dem Startup-Ökosystem – nur Fakten (Titel, Zeit, Ort, Veranstalter, Link zur offiziellen Seite), aus Quellen, die wir nutzen dürfen, oder von Mitgliedern einer Organisation eingetragen und von uns vor der Veröffentlichung geprüft. Bei einem Vorschlag speichern wir, wer ihn eingereicht hat und für welche Organisation; den Namen der Person sieht niemand außer dir und den Plattform-Admins. Was du dir merkst, siehst nur du. Mit dem Konto geht das Gemerkte; eingereichte Termine bleiben ohne Bezug zu dir stehen. Termine, die länger als 60 Tage vorbei sind, löschen wir automatisch.

## 9b · Teilnahme an einem Programm einer Organisation

Eine Advisor-Organisation, zum Beispiel ein Accelerator, kann dein Team zu ihrem Programm einladen. Die Teilnahme beginnt erst, wenn jede Person im Team ausdrücklich zugestimmt hat. Kommt jemand ins Team, ist die Zustimmung für das Team nicht mehr vollständig, bis auch diese Person zugestimmt hat. Jede Person im Team kann die Teilnahme jederzeit beenden.

- Wir speichern, welches Team in welchem Programm ist, wer zugestimmt hat und wann.
- Sehen können das Programm die Inhaberinnen und Inhaber der Organisation sowie die Bezugspersonen, die der Organisation deinem Team zuordnet. Du siehst, wer das ist.
- Dein Team kann ein Programmprofil mit freien Angaben anlegen (Name des Unternehmens, Gründerinnen und Gründer, Adresse, E-Mail, Telefon). Es kommt nicht aus euren persönlichen Profilen und ist für dieselben Personen sichtbar wie die übrigen Angaben im Programm.
- Im Programm legt dein Team zusammen mit den Bezugspersonen Meilensteine fest und gibt alle zwei Wochen ein kurzes Update mit Antworten auf die Fragen der Bezugspersonen ab. Diese Angaben sehen das Team, die Bezugspersonen und die Inhaberinnen und Inhaber der Organisation, solange alle im Team zugestimmt haben.
- Vor einem fälligen Update erinnern wir mit einem Hinweis in der App. Eine Mitteilung aufs Gerät oder eine E-Mail bekommst du nur, wenn du sie in deinem Konto eingeschaltet hast (Abschnitt 15); die Erinnerung nennt weder Team noch Organisation.
- Eine Organisation kann eine öffentliche Programmseite einrichten (Kurzname, Willkommenstext, Logo). Sie ist erst nach ausdrücklicher Veröffentlichung für alle mit dem Link sichtbar und zeigt nichts über Teams oder Mitglieder. Mit einem gültigen Programmcode oder einer gültigen Programm-Einladung kann man über diesen Weg auch ein Konto anlegen.
- Mit einem Programmcode kann ein Team selbst beitreten. Wir speichern den Code, wie oft er benutzt wurde und bis wann er gilt. Gibst du einen falschen Code ein, speichern wir den Fehlversuch mit deinem Konto, höchstens einen Tag lang, damit niemand Codes durchprobieren kann.
- Lädt eine Organisation per E-Mail ein (mit einem Teamlink oder einem Programmcode), gibt sie dafür E-Mail-Adressen ein. Wir versenden die Einladung über unseren E-Mail-Dienst und speichern die Adresse zusammen mit dem Datum und ob die Mail zugestellt wurde an diesem Link oder Code. Sehen können das nur die Mitglieder der Organisation, die Teams aufnehmen dürfen; sie können einzelne Adressen jederzeit entfernen. Gelöscht wird eine Adresse, sobald der Link oder Code nicht mehr gilt (abgelaufen, gesperrt oder aufgebraucht) und die Mail mindestens 30 Tage alt ist, spätestens zum Programmende. Die Einladungsmail selbst sagt das. Rechtsgrundlage ist das berechtigte Interesse der Organisation, ihre Einladungen nachzuvollziehen (Art. 6 Abs. 1 lit. f DSGVO).
- Wir speichern außerdem, über welchen Programmcode ein Team beigetreten ist, damit die Organisation sieht, welche Teams über welchen Code kamen.
- Wer über einen Programmcode oder Teamlink einem Programm zustimmt und dabei noch keinen Advisor-Zugang hat und zu keiner Organisation gehört, behält einen Founder-Zugang: Wir speichern dafür eine Markierung am Konto. Solange sie besteht, lässt sich keine Advisor-Rolle wählen und keine eigene Organisation anlegen. Sie entfällt, sobald eine Organisation die Person ausdrücklich aufnimmt, und mit dem Löschen des Kontos.
- Mit der Zustimmung zum Programm sehen die Inhaberinnen und Inhaber der Organisation und die Bezugspersonen deines Teams auch die gemeinsam bestätigten Vereinbarungen im Founder Setup, nur lesend. Entwürfe und Punkte, die nicht alle bestätigt haben, sehen sie nicht. Das steht vor der Zustimmung ausdrücklich da. Programme, die vor dieser Regel begonnen haben, bekommen sie nicht nachträglich.
- Eine Organisation kann einen Programmplan mit Veranstaltungen anlegen, den die Teams im Programm sehen. Die Inhaberinnen und Inhaber und die Bezugspersonen deines Teams tragen von Hand ein, ob dein Team teilgenommen hat (da, fehlte, entschuldigt). Du siehst den Eintrag deines Teams, nicht die anderer Teams. Die Einträge werden gelöscht, sobald dein Team das Programm verlässt.
- Wenn die Organisation die Funktion „Erfolge“ einschaltet (sie ist freiwillig und standardmäßig aus), können dein Team und die Organisation Ergebnisse eintragen (zum Beispiel „Gesellschaft gegründet“) und dazu je einen kurzen Satz schreiben. Die Organisation bestätigt die Einträge, bestätigte geben Sterne. Die Organisation kann Belohnungen für Sternzahlen festlegen. Alles gehört deinem Team, es gibt keinen Vergleich mit anderen Teams, und es wird gelöscht, sobald dein Team das Programm verlässt.
- Dein Team und die Organisation halten Gespräche zum Stand mit Datum, Zusammenfassung und nächstem Termin fest – auch ohne die Funktion „Erfolge“. Sie sehen dein Team, die Bezugspersonen und die Inhaberinnen und Inhaber; gelöscht werden sie, sobald dein Team das Programm verlässt.
- Ist die Organisation öffentlich gefördert, kann sie unter „Förderauflagen“ zählen, ob ihr Programm die Auflagen erfüllt – zum Beispiel wie oft dein Team an Veranstaltungen teilgenommen hat oder wie viele Gespräche zum Stand es gab, dazu Nachweise wie Coaching-Stunden. Für den Bericht an den Geldgeber kann die Führung der Organisation diesen Stand festhalten. Ein festgehaltener Stand enthält den Namen deines Teams und diese Zahlen, keine Inhalte aus Gesprächen oder Updates, und bleibt erhalten, auch wenn dein Team das Programm verlässt, bis die Organisation ihn löscht.
- Die Teilnahme öffnet keine weiteren Freigaben: Arbeitsweisen und Team-Review bleiben getrennte Entscheidungen.
- Wer über einen Programmcode ein Konto anlegt, wird mit diesem Code verknüpft (damit ein Code nicht beliebig viele Konten erzeugt: höchstens fünf je Team-Platz). Das Konto bleibt damit verknüpft, bis du es löschst. Mit dem Löschen entfällt die Verknüpfung.
- Besteht ein Team nur aus einer Person, kann das Team selbst oder die Organisation (Inhaber oder Bezugsperson) es als vollständig markieren. Wir speichern, wann und von wem. Die Markierung ersetzt keine Zustimmung.
- Beendest du die Teilnahme, endet der Zugriff der Organisation auf das Programm; zugeordnete Bezugspersonen, Programmprofil, Meilensteine, Updates, Teilnahme-Einträge und die privaten Notizen der Beratenden zu deinem Team werden gelöscht. Diese Notizen sieht nur die Person, die sie schreibt.

## 10 · FIND – Mitgründende finden

- Dein FIND-Profil (z. B. Rollen, die du mitbringst und suchst, verfügbare Zeit, Phase und Ziel deines Vorhabens, Suchstand, Startzeitpunkt) sehen angemeldete Founder, sobald du es veröffentlichst. Entwürfe siehst nur du.
- Deine Suchkriterien (Muss-Kriterien) sind privat und werden niemandem angezeigt.
- Kontaktanfragen (Intros) sehen nur die beiden Beteiligten; gespeicherte Suchen nur du.
- Suchergebnisse werden heute nach deinen ausdrücklichen Kriterien gefiltert und nach Veröffentlichungsdatum sortiert. Es wird keine Punktzahl und kein Prozentwert berechnet.
- Gemeinsamkeiten und Gesprächspunkte aus dem Arbeitsprofil erscheinen nur, wenn beide Personen dem ausdrücklich zugestimmt haben – als Beschreibung, nicht als Wertung, und ohne Einfluss auf die Reihenfolge.

## 11 · CONNECT – das Netzwerk

CONNECT ist derzeit eine geschlossene Beta; Inhalte sehen nur Mitglieder.

- Netzwerk-Profil, Anzeigen (Gesuche und Angebote), Probleme, Ansätze und Vorhaben, die du einstellst
- Kontaktanfragen und Nachrichten, die nur die Beteiligten sehen
- Blockierungen und Meldungen; Meldungen bearbeiten wir zur Moderation und zum Schutz der Gemeinschaft
- gespeicherte Suchen und Benachrichtigungen dazu

Vorschläge („Für dich“): Einmal täglich prüfen wir, ob sich deine eingetragenen Fachgebiete, Branchen und Themen mit denen anderer überschneiden – ein reiner Begriffsabgleich, ohne KI. Du erhältst höchstens drei Vorschläge pro Woche. Ob du selbst anderen vorgeschlagen wirst, kannst du in deinem Netzwerk-Profil abschalten.

Rechtsgrundlage ist die Bereitstellung des Produkts (Art. 6 Abs. 1 lit. b DSGVO); für Moderation und Sicherheit zusätzlich unser berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO).

%% LEGAL REVIEW REQUIRED: „Vorgeschlagen werden“ ist standardmäßig eingeschaltet
%% (network_profiles.suggestable default true, Migration 20261018120000). Prüfen, ob
%% lit. b/f trägt oder eine Voreinstellung „aus“ geboten ist.

## 11b · Danke und Herz in CONNECT

In CONNECT kannst du Mitgliedern danken, die dir geholfen haben, auch ohne vorheriges Gespräch (etwa von einem Profil, einem Gesuch, einem Problem oder einem Unternehmen aus). Das Herz ist ein Zeichen, keine Zahl: Es erscheint auf Profilen und Karten, wenn eine Person schon mindestens einmal Dank bekommen hat. Wir zählen, listen oder sortieren Danksagungen nicht.

- Gespeichert werden: wer wem gedankt hat, wobei geholfen wurde (z. B. Wissen, Feedback, Kontakt, Zeit), was daraus wurde (freiwillig: Treffen, Vermittlung, noch offen), freiwillig ein paar Worte (bis 280 Zeichen), woran sich der Dank knüpft (z. B. ein Profil oder ein Gesuch) und der Zeitpunkt.
- Deine Worte sind privat, bis du sie ausdrücklich für das Profil der anderen Person freigibst. Die Person, der gedankt wurde, kann einen freigegebenen Dank jederzeit ausblenden. Auf einem Profil zeigen wir höchstens drei freigegebene Danksagungen, mit dem Vornamen der dankenden Person, für angemeldete Personen.
- Die Person, der du dankst, bekommt einen Hinweis in der App ohne deinen Text. Dazu kann eine Mail und eine Mitteilung aufs Gerät kommen, wenn sie diese Art Benachrichtigung eingeschaltet hat; sie nennen deinen Vornamen und nie deine Worte.
- Grenzen gegen Missbrauch: Je Person einmal in 90 Tagen, höchstens fünf direkte Danksagungen am Tag, nicht an dich selbst, nicht an Blockierte und nur an Mitglieder mit aktivem Profil.
- Löschst du dein Konto oder die andere Person ihres, wird der gemeinsame Dank gelöscht (Abschnitt 24).

Rechtsgrundlage ist die Bereitstellung des Produkts (Art. 6 Abs. 1 lit. b DSGVO); die Freigabe deiner Worte für ein Profil beruht auf deiner Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), die du über das Ausblenden bzw. deine Löschwünsche zurücknehmen kannst.

%% LEGAL REVIEW REQUIRED: Die Einwilligung zur Freigabe der Worte fürs Profil wird bei
%% der dankenden Person abgefragt (show_on_profile); die Person, der gedankt wird, kann
%% ausblenden (helper_hidden). Prüfen, ob die Rollenverteilung im Text so ausreicht.

## 12 · Wie Made2Found Vorschläge und Auswertungen bildet

- Auswertungen beschreiben Gemeinsamkeiten und Unterschiede als Anlass für ein Gespräch. Sie sagen nicht, ob Menschen „zusammenpassen“.
- Es gibt keinen Kompatibilitäts- oder Passungswert, keine Erfolgsprognose und keine Persönlichkeitstypen.
- Dein Arbeitsprofil fließt in keine Reihenfolge und keine automatische Auswahl von Personen ein.
- Deine Fähigkeiten werden nicht für automatische Vorschläge verwendet.

Wir werten deine Angaben automatisiert aus, um dir Auswertungen und Vorschläge zu zeigen. Entscheidungen mit rechtlicher Wirkung oder vergleichbar erheblicher Beeinträchtigung treffen wir dabei nicht automatisiert (Art. 22 DSGVO).

## 13 · Optionale KI-Unterstützung

An einigen Stellen kannst du dir Vorschläge von einem Sprachmodell machen lassen, z. B. Stichworte zu einer CONNECT-Anzeige, Vorschläge für Fähigkeitsbereiche aus deinem Interview oder Formulierungsvorschläge für deine Ausrichtung.

- Das passiert nur, wenn du es an der jeweiligen Stelle ausdrücklich anforderst – nicht automatisch im Hintergrund.
- Verarbeitet wird nur der Text, um den es geht, z. B. der Text deiner Anzeige oder deine Interview-Antworten.
- Das Sprachmodell läuft auf einem Rechner, den wir selbst betreiben. Es wird kein externer KI-Anbieter eingesetzt.
- Das Ergebnis ist ein Vorschlag. Übernommen wird nur, was du bestätigst.

Rechtsgrundlage ist, dass du die Vorschläge an der jeweiligen Stelle ausdrücklich anforderst und wir damit deinen Auftrag ausführen (Art. 6 Abs. 1 lit. b DSGVO).

%% LEGAL REVIEW REQUIRED: Rechtsgrundlage der optionalen KI-Vorschläge (Ausführung einer
%% ausdrücklichen Nutzeranfrage, lit. b, oder Einwilligung, lit. a). Technisch belegt:
%% Auslösung nur per Nutzeraktion (connectAiActions.ts, capabilityInterviewActions.ts,
%% directionStatementActions.ts), Worker mit lokalem Ollama (web/scripts/ai-worker.ts,
%% web/src/lib/ai/ollama.ts). Dass der Worker im Betrieb lokal läuft, ist eine
%% Betriebszusage, keine Code-Eigenschaft.

## 14 · Einladungen

Wenn du jemanden einlädst – als Co-Founder, ins Team oder als Advisor –:

- speichern wir die E-Mail-Adresse der eingeladenen Person, den Einladungskontext (z. B. Team- und Absendername) und einen nur verschlüsselt (gehasht) gespeicherten Einladungscode
- senden wir ihr eine Einladungs-E-Mail über Resend
- ist die Einladung je nach Art 14 oder 30 Tage gültig

Die Daten der eingeladenen Person stammen von dir als einladender Person. Rechtsgrundlage ist unser berechtigtes Interesse, die von dir gewünschte Einladung zuzustellen (Art. 6 Abs. 1 lit. f DSGVO).

%% LEGAL REVIEW REQUIRED (Einladungslink, Herkunft, Kodex; Etappe 1, 19.12.2026):
%% Rechtsgrundlagen (lit. f für Zuordnung und Auswertung, lit. a für die freiwillige Antwort, lit. b für die
%% Bestätigung des Kodex als Nutzungsvoraussetzung), die Aussage "kein Cookie / keine Speicherung im Browser"
%% (§ 25 TDDDG: der Code steht nur in der Adresse und im Anmeldeformular) und die Zahl der Anmeldungen ab drei
%% gegen die tatsächliche Datenbank prüfen lassen: supabase/migrations/20270626120000_invite_links_signup_source.sql.

## 14b · Persönlicher Einladungslink, Herkunft und Kodex

### Dein Einladungslink

Jedes Mitglied bekommt einen persönlichen Einladungslink (made2found.de/e/ und acht Zeichen). Wer ihn öffnet, sieht eine Einladungsseite. Wir speichern dafür:

- deinen Einladungscode (zufällig erzeugt) und deine Einstellung, ob dein Vorname auf der Einladungsseite stehen soll (Standard: ja; du kannst es jederzeit abschalten, dann steht dort „Eine Person aus dem Netzwerk“)
- wie oft der Link je Tag geöffnet wurde – nur als Zahl, ohne IP-Adresse, ohne Gerät und ohne Zeitpunkt
- bei einer Person, die über deinen Link ein Konto anlegt: dass sie über deinen Link gekommen ist

Wer deinen Link öffnet, sieht nur dann deinen Vornamen, wenn die Namensanzeige an ist. Der Code steht in der Adresse und im Anmeldeformular und wird nach der Anmeldung eingelöst. Wir setzen dafür kein Cookie und speichern nichts in deinem Browser. Solange du in einem laufenden Programm bist, gibt es keinen Link.

### Wie bist du zu Made2Found gekommen?

Beim Einstieg fragen wir freiwillig, wie du zu uns gekommen bist (Einladung, Podcast, Newsletter oder Blog, Programm, Veranstaltung, Suche, Social Media, anderes). Du kannst überspringen; auch das speichern wir als Antwort und fragen nicht noch einmal. Namen von anderen Personen frägt die Auswahl nicht ab, und sie zeigt auch keine Liste von Mitgliedern.

### Wer was sieht

- Einladende sehen nur ihre eigenen Klicks und die Zahl der Anmeldungen, die Anmeldungen erst ab drei. Sie sehen nie Namen und nie, ob Eingeladene aktiv geworden sind.
- Du siehst in deinem Konto, wer dich eingeladen hat – mit Namen nur, wenn diese Person die Namensanzeige nicht abgeschaltet hat.
- Plattform-Admins sehen die Zuordnung mit Namen und ob Eingeladene aktiv geworden sind (Arbeitsweise abgeschlossen oder Mitglied eines Teams). Sie können Links sperren, etwa bei Missbrauch. Die Herkunft einer einzelnen Person sehen sie nur auf deren Personenseite, nicht als Liste.

### Wozu, Rechtsgrundlage und Dauer

Wir ordnen Einladungen zu und werten aus, über welche Wege Menschen zu uns kommen, und schützen die Einladungen vor Missbrauch (höchstens 20 Anmeldungen je Link in 30 Tagen). Rechtsgrundlage ist unser berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO). Deine Antwort auf die Frage nach dem Weg ist freiwillig (Art. 6 Abs. 1 lit. a DSGVO). Wenn wir künftig Dank oder Boni für Einladungen einführen, nutzen wir die Zuordnung auch dafür und informieren dich vorher. Link, Einstellung und Herkunft löschen wir mit deinem Konto; löscht die einladende Person ihr Konto, bleibt bei der eingeladenen Person nur „Einladung“ ohne Bezug zu ihr. Den Tageszahlen der Klicks fehlt jeder Personenbezug, sie bleiben bestehen. Du kannst der Zuordnung jederzeit widersprechen (siehe „Deine Rechte“).

### Unser Kodex

Beim Eintritt bestätigst du unseren Kodex, acht Sätze dazu, wie wir miteinander umgehen. Wir speichern die Bestätigung mit der Fassung des Textes und dem Zeitpunkt (Art. 6 Abs. 1 lit. b DSGVO: Die Bestätigung gehört zu den Nutzungsregeln). Den Kodex kannst du unter made2found.de/kodex jederzeit nachlesen.

%% LEGAL REVIEW REQUIRED (Aufnahme als Advisor, Stufen, Zusage; Etappe 2, 21.12.2026):
%% Rechtsgrundlagen (lit. b fuer Steckbrief, Entscheidung, Stufe und Zusage als Teil der Teilnahme als Fachperson;
%% lit. f fuer die interne Notiz), die Loeschfrist der Notiz (zwoelf Monate nach der Entscheidung) und die
%% Pflicht-Mail ohne Abbestellmoeglichkeit pruefen lassen: supabase/migrations/20270627120000_advisor_tiers_admissions.sql.

## 14c · Aufnahme als Advisor, Stufen und Zusage der Fachleute

Wer als Advisor bei Made2Found Pakete anbieten möchte, stellt sich mit einem kurzen Steckbrief vor. Danach führt Maria ein Gespräch und entscheidet über die Aufnahme. Wir speichern dafür:

- deinen Steckbrief: bis zu drei Themenfelder, deine Erfahrung, wie du arbeitest und auf Wunsch einen Link
- die Entscheidung mit Datum und, wenn es sie gibt, die Zeilen dazu an dich; bei „passt noch nicht“ das Datum, ab dem du dich wieder vorstellen kannst
- deine Stufe (angemeldet, aufgenommen, Fachperson) mit einem Verlauf: wann, warum und von wem sie gesetzt wurde
- als Fachperson deine Zusage zur Erreichbarkeit, mit der Fassung des Textes und dem Zeitpunkt
- eine interne Notiz zum Gespräch, die nur Plattform-Admins sehen

Steckbrief, Stufe und Verlauf siehst du selbst und bekommst sie mit dem Datenexport, die interne Notiz nicht. Andere Mitglieder sehen davon nichts; sichtbar wirst du erst, wenn du Pakete anbietest. Über die Entscheidung informieren wir dich per E-Mail, auch wenn du andere Benachrichtigungen abbestellt hast. Die Mail sagt nur, dass entschieden wurde, nicht was.

Rechtsgrundlage ist deine Teilnahme als Fachperson (Art. 6 Abs. 1 lit. b DSGVO), für die interne Notiz unser berechtigtes Interesse an einer fairen und nachvollziehbaren Aufnahme (Art. 6 Abs. 1 lit. f DSGVO). Die Notiz löschen wir zwölf Monate nach der Entscheidung, alles andere mit deinem Konto.

%% LEGAL REVIEW REQUIRED (Profil, Pakete, Bedingungen fuer Fachleute; Etappe 2, Schritt 3, 21.12.2026):
%% Rechtsgrundlage lit. b fuer Profil, Pakete und Bedingungen; Sichtbarkeit nur fuer Angemeldete; die
%% Bedingungen selbst (Provision, Storno) sind ein Entwurf und gehoeren in die Nutzungsbedingungen.
%% supabase/migrations/20270630120000_expert_profiles_packages.sql.

### Profil und Pakete

Ab der Aufnahme kannst du ein Profil anlegen und Pakete anbieten. Wir speichern dafür:

- dein Profil: Themenfelder, ein paar Sätze, wobei du hilfst, Sprachen und, wenn du magst, eine kostenlose Sprechstunde mit Dauer, Rhythmus und einem Link zu deinem Kalender
- ob und bis wann du Pause machst
- deine Pakete mit allen Fassungen: Titel, Ergebnis, für wen, Ablauf, Dauer, Preis, Umsatzsteuer-Hinweis, Grenzen und Themenfeld, dazu ob und wann Maria eine Fassung freigegeben oder mit Hinweis zurückgegeben hat
- deine Bestätigung der Bedingungen für Fachleute, mit der Fassung des Textes und dem Zeitpunkt
- für eine faire Reihenfolge bei Vorschlägen später nur das Datum, an dem du zuletzt vorgeschlagen wurdest, keine Klicks

Dein Profil sehen nur angemeldete Mitglieder, und erst, wenn wir Fachleute insgesamt sichtbar schalten. Nie während einer Pause oder Sperre. Pakete sind nur in der freigegebenen Fassung und erst ab Stufe 3 sichtbar. Dein Foto erscheint nur, wenn du es in deinem Profil für Mitglieder freigegeben hast. Angaben zu Geschlecht, Herkunft oder Alter fragen wir nicht ab. Profil und Pakete erscheinen nicht in Suchmaschinen. Du bekommst alles mit dem Datenexport. Rechtsgrundlage ist deine Teilnahme als Fachperson (Art. 6 Abs. 1 lit. b DSGVO). Wir löschen alles mit deinem Konto; ein Paket kannst du jederzeit selbst löschen.

%% LEGAL REVIEW REQUIRED (Anfragen, Buchungen, Rueckmeldungen; Etappe 2, Schritt 4, 21.12.2026):
%% Aufbewahrung der Buchungen ohne Namen als Provisionsnachweis (Dauer mit Steuerberatung klaeren),
%% Pflicht-Mails ohne Abbestellmoeglichkeit, Rueckmeldungen mit oder ohne Namen.
%% supabase/migrations/20270701120000_expert_requests_bookings.sql.

### Anfragen, Buchungen und Rückmeldungen

Wenn du eine Fachperson anfragst, speichern wir die Anfrage: an wen, Paket oder Sprechstunde, deinen Text, falls gewählt dein Team und ein Wunschdatum, dazu den Stand (offen, angenommen, abgesagt mit einem Satz, zurückgezogen oder ohne Antwort). Die Fachperson sieht deinen Namen, den Teamnamen und deinen Text, sonst nichts, auch nichts aus Align. Nimmt sie an, öffnet sich ein Gespräch in den Nachrichten.

- Buchungen: Paket, Nettobetrag, Termin und Stand (gebucht, bezahlt, abgesagt, erstattet), dazu ob das Team „stimmt so“ gesagt hat und bei Fachleuten die vereinbarte Provision. Es fließt kein Geld durch Made2Found.
- Vereinbarungen zur Provision (nur Fachleute): Satz, Zeitraum, Tag der Absprache und wann du sie bestätigt hast. Marias Notiz dazu sieht nur sie; sie gehört nicht in den Datenexport. Vereinbarungen löschen wir mit deinem Konto, die Buchungen behalten ihren Satz.
- Rückmeldungen: dein Text zu einem bezahlten Paket, mit deinem Namen oder ohne, wie du es wählst. Am Paket stehen nur die drei neuesten, ohne Note.
- Für Vorschläge merken wir uns bei Fachleuten nur das Datum, an dem sie zuletzt vorgeschlagen wurden. Antwortzeiten werten wir nicht aus und zeigen sie nirgends.
- Damit niemand ins Leere läuft, bekommen beide Seiten zu einer laufenden Anfrage oder Buchung eine kurze Mail ohne Inhalt, auch wenn andere Benachrichtigungen aus sind. Fachleute werden nach zwei Werktagen ohne Antwort erinnert; nach fünf Werktagen pausiert ihr Profil von selbst.

Rechtsgrundlage ist die Vermittlung, um die du gebeten hast (Art. 6 Abs. 1 lit. b DSGVO). Nicht angenommene Anfragen löschen wir zwölf Monate nach Abschluss. Angenommene Anfragen und Buchungen bleiben, solange es die Konten gibt. Löschst du dein Konto, bleiben Buchungen ohne Namen und ohne Text als Nachweis für die Provision; Rückmeldungen löschen wir mit deinem Konto. Du bekommst alles mit dem Datenexport.

%% LEGAL REVIEW REQUIRED (Melden, Moderation, Sperren; Etappe 2, 21.12.2026):
%% Rechtsgrundlagen (lit. f fuer Meldungen, Kurzsicht und Massnahmen; lit. b fuer Kodex-Pflicht und Sperre als
%% Teil der Nutzungsregeln), die Aufbewahrung von drei Jahren nach Abschluss (auch nach Kontoloeschung, ohne
%% Personenbezug), die Kurzsicht fuer Moderator:innen, die Pflicht-Mail ohne Abbestellmoeglichkeit und die Frage,
%% ob Hinweise an Behoerden geregelt werden muessen, pruefen lassen:
%% supabase/migrations/20270628120000_safety_moderation.sql, 20270629120000_moderation_attention.sql.

## 14d · Melden, Moderation und Sperren

Du kannst Profile, Nachrichten und Nachrichten im Teamraum melden, wenn sie gegen unseren Kodex verstoßen. Jede Meldung schauen wir uns innerhalb von zwei Werktagen an. Bei einer Meldung speichern wir:

- wer gemeldet hat und wer gemeldet wurde
- was gemeldet wurde (ein Verweis auf das Profil oder die einzelne Nachricht, nicht das ganze Gespräch), den Grund aus der Auswahl und, wenn du magst, einen Satz dazu
- wann gemeldet wurde, ob die Meldung erledigt ist und ob wir gehandelt haben

### Wer was sieht

- Die gemeldete Person erfährt nie, wer gemeldet hat.
- Wer meldet, sieht unter „Nachrichten der Moderation“, ob die Meldung erledigt ist, ohne Einzelheiten über die andere Person.
- Plattform-Admins und Moderator:innen sehen die Meldung, bei Nachrichten den Text der gemeldeten Nachricht und eine Kurzsicht der beiden Beteiligten: Name, Rolle, Advisor-Stufe, seit wann dabei, wie oft gemeldet, wie viele Maßnahmen, ob gesperrt. Moderator:innen wählt Maria aus; sie sagen schriftlich Vertraulichkeit zu, und die Rolle lässt sich jederzeit entziehen.

### Maßnahmen

Es gibt fünf Stufen: ein freundlicher Hinweis, eine Nachricht ausblenden, eine Verwarnung, eine zeitweise Sperre oder Herabstufung und ein Ausschluss. Ab der Verwarnung kannst du vorher fünf Werktage lang deine Sicht schildern, außer bei Bedrohung, Übergriffen oder sexualisierter Belästigung. Sperre und Ausschluss bestätigt eine zweite Person. Gegen eine Sperre oder einen Ausschluss kannst du einmal Einspruch einlegen; darüber entscheidet jemand, der vorher nicht beteiligt war. Wir speichern dazu:

- die Maßnahme mit Stufe, Datum und, bei einer Sperre, ihrem Ende
- die Nachricht an dich, deine Sicht dazu und deinen Einspruch mit der Entscheidung
- einen internen Grund und wer vorgeschlagen, bestätigt oder aufgehoben hat – das sieht nur die Moderation

Ist dein Konto gesperrt oder ausgeschlossen, sehen andere dein Profil und deine Inhalte nicht, und du kannst keine Nachrichten und Kontaktanfragen schreiben. Die anderen Mitglieder deiner Teams sehen bei deinem Namen nur „gerade nicht verfügbar“, ohne Grund und ohne Dauer. Anmelden, deine Daten exportieren und dein Konto löschen gehen weiter. Über eine Nachricht der Moderation informieren wir dich per E-Mail, auch wenn du andere Benachrichtigungen abbestellt hast. Die Mail sagt nur, dass es eine Nachricht gibt, nicht was drinsteht.

Zum Schutz vor Missbrauch können neue Konten in den ersten sieben Tagen höchstens fünf Kontaktanfragen am Tag schicken, und niemand kann mehr als 20 Meldungen am Tag abgeben. Den Kodex bestätigt jedes Mitglied einmal, bevor es die App nutzt; auch das speichern wir mit Fassung und Zeitpunkt (siehe 14b).

### Wozu, Rechtsgrundlage und Dauer

Wir wollen, dass sich alle hier sicher fühlen, und schützen Mitglieder vor Abwertung, Belästigung und Missbrauch. Rechtsgrundlage ist dieses berechtigte Interesse (Art. 6 Abs. 1 lit. f DSGVO); Kodex und Sperre gehören außerdem zu den Nutzungsregeln (Art. 6 Abs. 1 lit. b DSGVO). Deine eigenen Meldungen, die Maßnahmen gegen dich (ohne den internen Grund), deine Sicht und deinen Einspruch bekommst du mit dem Datenexport. Erledigte Meldungen und abgeschlossene Maßnahmen löschen wir drei Jahre nach dem Abschluss. Löschst du dein Konto, bleiben sie bis dahin ohne Bezug zu deinem Konto stehen, damit die Entscheidungen nachvollziehbar bleiben. Ein Ausschluss bleibt bestehen, solange es das ausgeschlossene Konto gibt. Alte Meldungen aus Connect bleiben, wie sie sind, und werden in der Moderation mit angezeigt.

## 15 · E-Mails und Mitteilungen

### E-Mails

Wir senden E-Mails, die für die Nutzung nötig sind, z. B. Anmelde-E-Mails und Einladungen. Benachrichtigungen per E-Mail, etwa zu Kontaktanfragen, Nachrichten oder Vorstellungsanfragen, bekommst du, bis du sie in deinem Konto abbestellst. Mails zu neuen Vorschlägen, zu fälligen Check-ins und zu Programm-Updates schicken wir nur, wenn du sie ausdrücklich eingeschaltet hast. Benachrichtigungen enthalten in der Regel nur, dass etwas passiert ist, und den Namen der beteiligten Person – nicht den Inhalt von Nachrichten.

### Erinnerungen

Neben dem Newsletter (Abschnitt 15b) schicken wir drei Arten von Erinnerungen. Sie nennen immer nur, dass etwas ansteht, nicht den Inhalt und keine Namen von Teams oder Organisationen.

- Erinnerungen nach dem Einstieg: nur mit deiner ausdrücklichen Zustimmung (auf der Willkommensseite „Erinnere mich morgen“ oder die einmalige Frage nach dem ersten Erfolg im Fragebogen; ein „Nein danke“ wird festgehalten, damit wir nicht noch einmal fragen). Höchstens zwei Mails, nach etwa einem und nach etwa drei Tagen, und nur, solange in deinem Profil oder in den von dir gewählten Bereichen noch etwas offen ist. Die Mail führt zum nächsten offenen Schritt. Gespeichert werden deine Zustimmung mit Zeitpunkt, die Quelle und die Zeitpunkte der gesendeten Mails. Abmelden geht mit einem Klick in der Mail, auch ohne Anmeldung.
- Erinnerungen an fällige Team-Check-ins: eine Mitteilung aufs Gerät (wenn du Push eingeschaltet hast und die Art nicht abbestellt ist) und eine Mail nur mit deiner ausdrücklichen Zustimmung im Konto. Höchstens eine Erinnerung je Person, Team und Fälligkeit; wir speichern dafür einen Vermerk, dass sie gesendet wurde.
- Erinnerungen an Programm-Updates (nur bei aktivem Programm einer Organisation, an dem dein Team teilnimmt): zwei Tage vor Fälligkeit ein Hinweis im Postfach der App; Mitteilung aufs Gerät und Mail nur, wenn du sie eingeschaltet hast.

Rechtsgrundlage für Erinnerungs-Mails und Push ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, bei Push zusätzlich § 25 Abs. 1 TDDDG), für Hinweise in der App die Bereitstellung des Produkts (Art. 6 Abs. 1 lit. b DSGVO).

### Mitteilungen aufs Gerät (Push)

Push-Mitteilungen sind aus, bis du sie in deinem Konto ausdrücklich einschaltest und in deinem Browser erlaubst. Dann speichern wir die Zustelladresse deines Browsers, die zugehörigen Schlüssel, eine gekürzte Browserkennung und den Zeitpunkt der letzten Nutzung. Stellst du Feierabend-Zeiten ein, speichern wir Zeitfenster, Tage, deine Zeitzone und einen Schnellschalter; in dieser Zeit schicken wir keine Mitteilung aufs Gerät, Hinweise in der App bleiben.

Mit dem Rhythmus in deinem Konto legst du fest, wie Hinweise ankommen: gebündelt, sofort oder ruhig. Dafür speichern wir diese Einstellung, ob die Zahl am App-Symbol angezeigt werden soll, und den Zeitpunkt der letzten Morgenübersicht. Bei „gebündelt“ zählen wir kurzzeitig mit, wie viele Mitteilungen im laufenden Drei-Stunden-Fenster an dich gegangen sind, damit mehrere zu einer werden. Die Morgenübersicht ist eine E-Mail mit Art und Anzahl wartender Hinweise, nie mit Namen oder Inhalten. Ohne Einstellung gilt „gebündelt“.

- Die Mitteilung wird verschlüsselt an den Push-Dienst deines Browsers übergeben (z. B. Apple, Google, Mozilla, Microsoft) und dort höchstens 24 Stunden zur Zustellung bereitgehalten.
- Sie enthält einen kurzen Hinweis, z. B. den Namen der Person, die dir geschrieben hat, aber nicht den Inhalt der Nachricht.
- Du kannst Push jederzeit ausschalten; die Zustelladresse wird dann gelöscht. Sie wird auch gelöscht, wenn der Push-Dienst sie als ungültig meldet oder die Zustellung wiederholt scheitert.

%% LEGAL REVIEW REQUIRED: Rechtsgrundlage für Push (Einwilligung nach Art. 6 Abs. 1
%% lit. a DSGVO und § 25 Abs. 1 TDDDG für den Service Worker / die Browser-Berechtigung)
%% und für E-Mail-Benachrichtigungen mit Opt-in (notification_opt_ins).

## 15b · Newsletter

Wir verschicken einen Newsletter, etwa alle zwei Wochen. Er ist freiwillig und nie vorangekreuzt. Du kannst dich auf zwei Wegen anmelden: in der App mit deinem Konto oder ohne Konto über den Blog, nur mit deiner E-Mail-Adresse. Die beiden Listen sind getrennt. Eine Anmeldung ohne Konto macht dich nicht zum Mitglied und schaltet in keinem Konto etwas frei; umgekehrt gilt deine Anmeldung als Mitglied nur für die Mitglieder-Liste.

### Anmeldung mit Konto

- Wir speichern deine Entscheidung (angefragt, bestätigt, abgemeldet), die Zeitpunkte und wo du dich angemeldet hast (Willkommensseite, Einstellungen oder Startseite).
- Die Sprache der Mails richtet sich nach der Sprache deines Kontos.
- Abmelden kannst du dich in deinen Kontoeinstellungen oder mit einem Klick in jeder Mail.
- Löschst du dein Konto, wird auch diese Anmeldung gelöscht (Abschnitt 24).

### Anmeldung ohne Konto (Blog)

- Wir speichern deine E-Mail-Adresse (klein geschrieben), die Sprache des Beitrags, auf dem du dich eingetragen hast, die Zeitpunkte von Anfrage, Bestätigung und Abmeldung, den Zeitpunkt der Willkommensmail und die Quelle (Blog).
- In unserer Datenbank speichern wir dabei keine IP-Adresse, wir setzen kein Cookie und verknüpfen die Adresse nicht mit einem Konto. Die technisch notwendigen Verbindungsdaten bei den Hosting-Diensten (Abschnitt 22) bleiben davon unberührt.
- Double-Opt-in: Nach dem Eintragen schicken wir dir eine Mail mit einem Bestätigungslink. Erst wenn du dort auf den Knopf klickst, gilt die Anmeldung. Das Öffnen des Links allein ändert nichts. Den Zeitpunkt der Bestätigung speichern wir als Nachweis deiner Einwilligung.
- Nie bestätigte Anfragen löschen wir nach 14 Tagen automatisch.
- Gegen automatische Eintragungen schützen ein verstecktes Formularfeld und eine Begrenzung der Anfragen pro Stunde (insgesamt, nicht pro Person). Dafür werden keine IP-Adressen gespeichert.

### Willkommensmail, Abmeldung und Sperre

Nach der Bestätigung schicken wir einmal eine Willkommensmail, bei beiden Wegen. Sie weist auf die App hin; ein Konto ist freiwillig und für den Newsletter nicht nötig. Jede Ausgabe enthält einen Link, mit dem du dich mit einem Klick abmeldest (auch ohne Konto). Danach schicken wir dir nichts mehr. Bei der Anmeldung ohne Konto bleibt deine Adresse danach als Sperre gespeichert, damit dich niemand ungewollt wieder anschreibt. Schreib uns, wenn wir auch diesen Eintrag löschen sollen.

### Inhalt und Versand

- Der Newsletter enthält Gedanken und Geschichten sowie manchmal Einträge aus dem Netzwerk. Einträge aus CONNECT erscheinen nur, wenn die einstellende Person bei ihrem Eintrag „darf in Mails erscheinen“ gesetzt hat (Standard: aus), und ohne Namen.
- Der Versand läuft über Resend (Abschnitt 3). Wir bauen kein Zählpixel und keine Link-Verfolgung in die Mails ein.
- Die Sprache einer Ausgabe ist Deutsch oder Englisch; du bekommst die Ausgaben in der Sprache deines Kontos bzw. des Beitrags, auf dem du dich angemeldet hast.

Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 7 Abs. 2 Nr. 3 UWG). Du kannst sie jederzeit mit Wirkung für die Zukunft widerrufen. Die Sperre nach einer Abmeldung speichern wir auf Grundlage unseres berechtigten Interesses, deinen Widerruf zu beachten (Art. 6 Abs. 1 lit. f DSGVO).

%% LEGAL REVIEW REQUIRED:
%% - Resend: Öffnungs- und Klickverfolgung (open/click tracking) ist im Repo nicht
%% steuerbar; im Resend-Dashboard für die Absender-Domain ausgeschaltet bestätigen,
%% bevor der Satz „kein Zählpixel, keine Link-Verfolgung“ veröffentlicht wird
%% (der Code baut weder Pixel noch umgeschriebene Links ein).
%% - Einordnung der Sperrliste (Art. 6 Abs. 1 lit. f) und der Speicherung des
%% Bestätigungszeitpunkts als Nachweis (Art. 7 Abs. 1 DSGVO).
%% - Hinweistext zum Newsletter direkt am Eintragefeld (Blog) auf Vollständigkeit prüfen.
%% - Zusage, dass Zitate aus Danke-Nachrichten nur mit Erlaubnis erscheinen: im Code
%% nicht erzwungen (Handarbeit im Newsletter-Editor), deshalb nicht im Text.

## 15c · Der öffentliche Blog

Der Blog unter /blog ist öffentlich lesbar, ohne Konto und ohne Anmeldung. Er liest keine Daten aus Konten, Teams oder Forschung und zeigt keine Mitgliederdaten.

- Der Blog setzt keine Cookies, nutzt keine Analyse- oder Marketing-Dienste und lädt keine Skripte von Dritten. Deshalb gibt es dort keinen Cookie-Banner.
- Beim Aufruf entstehen die technisch notwendigen Verbindungsdaten wie bei jeder Seite (Abschnitt 22).
- Bilder in Beiträgen und Titelbilder laden aus unserem Dateispeicher bei Supabase (Abschnitt 3). Dabei sieht Supabase deine IP-Adresse und die Adresse des Bildes.
- Die Sprache eines Beitrags steht in seiner Adresse bzw. wird vom Beitrag bestimmt; der Blog schreibt dafür nichts in deinen Browser.
- Der RSS-Feed des Blogs enthält nur Titel, Kurztext, Datum und Link der Beiträge.
- Der Newsletter-Kasten in Beiträgen ist ein Formular für die Anmeldung ohne Konto (Abschnitt 15b). Nur wenn du dort deine E-Mail-Adresse absendest, verarbeiten wir sie.

%% LEGAL REVIEW REQUIRED: Dass der Blog selbst kein Cookie setzt, ist im Code belegt und
%% durch einen Test gesichert. Er liest ein bereits vorhandenes Sprach-Cookie (Abschnitt
%% 21), um die Standardsprache der Übersicht zu wählen, schreibt aber keines.

## 16 · Technische Produktanalyse

Wenn du angemeldet bist, erfassen wir bei Fragebögen minimale Nutzungsereignisse: z. B. Ereignistyp, Modul, Fragebogenversion, Frage-Nummer, Bearbeitungsdauer und Pausen, Fortschritt, Geräteklasse (Mobil, Desktop, Tablet), App-Version und die aufgerufene Seite.

- Diese Ereignisse speichern wir ohne deinen Namen, ohne E-Mail-Adresse und ohne Nutzerkennung.
- Sie enthalten keine ausgewählten Antworten, keine Freitexte und keine Auswertungen.
- Die aufgerufene Seite speichern wir ohne Kennungen: Statt der Adresse deines Teams steht dort zum Beispiel „/teams/:id“. Adressen mit unbekanntem Anfang speichern wir nicht.
- Sie werden automatisch gelöscht (Abschnitt 23).

Rechtsgrundlage ist unser berechtigtes Interesse an einem fehlerfreien und verständlichen Produkt (Art. 6 Abs. 1 lit. f DSGVO). Diese Produktanalyse ist von der freiwilligen Forschung (Abschnitt 17) getrennt.

%% LEGAL REVIEW REQUIRED: product_analytics_events wird für alle angemeldeten Personen
%% ohne Einwilligung geschrieben (web/src/features/research/server.ts, Insert vor der
%% Consent-Prüfung). page_path ist der rohe Pfad; ob einzelne Pfade Kennungen enthalten
%% und die Daten damit personenbeziehbar sind, ist nicht für jede Aufrufstelle geprüft.

## 17 · Freiwillige Forschung

Du kannst freiwillig an der Forschung zu Made2Found teilnehmen. Ohne deine Teilnahme funktioniert das Produkt genauso; nichts wird dafür vorausgesetzt.

### Forschungsteilnahme allgemein

- Nur nach deiner ausdrücklichen Einwilligung werden ausgewählte strukturierte Antwortwerte zusammen mit Fragebogenversion, Frage, Dimension und Zeitangaben in einem getrennten Forschungsdatensatz gespeichert.
- Die Einträge tragen statt deines Namens eine zufällige, pseudonyme Kennung. Pseudonymisierte Daten sind nicht anonym.
- Gespeichert wird nur, was in einer festen Liste erlaubt ist; Namen, E-Mail-Adressen und Teamnamen gehören nicht dazu.
- Welche Fassung der Einwilligung du gegeben hast, speichern wir mit.

### Forschung zum Fragebogen zur Arbeitsweise

Für zusätzliche Forschungsfragen zur Arbeitsweise gibt es eine eigene, getrennte Einwilligung. Nur damit speichern wir Antworten auf diese zusätzlichen Fragen, Angaben zum Ausfüllkontext, Antwortzeiten und deine freiwilligen Rückmeldungen. Diese Daten fließen nicht in dein Arbeitsprofil und werden niemandem freigegeben; die Auswertung für die Forschung erfolgt durch uns.

### Widerruf

Du kannst deine Einwilligung jederzeit in deinem Konto widerrufen. Danach werden keine neuen Forschungsdaten gespeichert, und die noch dir zuordenbaren Forschungsrohdaten werden gelöscht. Bereits zusammengefasste statistische Auswertungen, die keiner Person mehr zugeordnet werden können, bleiben bestehen.

Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).

%% Technischer Beleg: research_consent_preferences / set_my_research_consent
%% (research_consent_v1, Migration 20260830160000), Workstyle-Forschung mit
%% consent_version workstyle_research_v3 (Migration 20261118140000), Löschung bei
%% Widerruf über Trigger bzw. erase_workstyle_research.

## 18 · Event-Check

Bei Veranstaltungen kann man ohne Konto am Event-Check teilnehmen. Dabei verarbeiten wir:

- deinen Namen und deine E-Mail-Adresse
- deine Antworten auf die Event-Fragen und ein daraus berechnetes Kurzprofil
- einen Teilnahme-Code, der in einem Cookie gespeichert wird, damit du während des Events angemeldet bleibst
- deine Zustimmung zum Vergleich und zur Sichtbarkeit gegenüber anderen Teilnehmenden

Andere Teilnehmende sehen dein Kurzprofil nur über den Vergleich, dem du zugestimmt hast. Deine Teilnahme- und Antwortdaten werden automatisch innerhalb von rund zwei Tagen nach Ende des Events gelöscht (Abschnitt 23). Das Event selbst (Name, Zeitraum) bleibt bestehen; es enthält keine Angaben über Teilnehmende.

%% LEGAL REVIEW REQUIRED: Rechtsgrundlage des Event-Checks (lit. b für die Teilnahme
%% oder lit. a, da consent_compare und consent_visibility Pflicht-Zustimmungen sind).

## 19 · Feedback

Wenn du uns über das Produkt Feedback gibst, speichern wir deine Antworten zusammen mit deinem Konto. Zusätzlich erhalten wir eine interne Benachrichtigung per E-Mail (über Resend) mit deinen Antworten, damit wir sie lesen und beantworten können. Rechtsgrundlage ist unser berechtigtes Interesse an der Verbesserung des Produkts (Art. 6 Abs. 1 lit. f DSGVO).

## 20 · Kontakt per E-Mail

Wenn du uns per E-Mail schreibst, verarbeiten wir deine Nachricht und deine Angaben, um dein Anliegen zu bearbeiten. Für unser E-Mail-Postfach nutzen wir IONOS (Rechenzentren in Deutschland). Deine Nachricht und die Antwort liegen dort, bis wir sie löschen.

%% LEGAL REVIEW REQUIRED: Betriebsangabe, im Repo nicht belegbar (Anbieter laut Maria seit
%% 18.11.2026 IONOS, vorher stand hier Gmail). Vor Veröffentlichung bestätigen.

## 20b · Zoom (Online-Meetings und Videokonferenzen)

Wir nutzen das Tool „Zoom“, um Online-Meetings und Videokonferenzen durchzuführen (nachfolgend: „Online-Meetings“), zum Beispiel für Gespräche mit Nutzenden, Partnern und Advisors. „Zoom“ ist ein Service der Zoom Communications, Inc., die ihren Sitz in den USA hat.

### Verantwortlicher

Verantwortlich für die Datenverarbeitung, die im unmittelbaren Zusammenhang mit der Durchführung von Online-Meetings steht, sind wir (Abschnitt 1 und Impressum). Soweit du die Internetseite von Zoom aufrufst, ist der Anbieter von Zoom für die Datenverarbeitung verantwortlich. Ein Aufruf der Internetseite ist für die Nutzung von Zoom jedoch nur erforderlich, um dir die Software für die Nutzung von Zoom herunterzuladen.

### Welche Daten werden verarbeitet?

Bei der Nutzung von Zoom werden verschiedene Datenarten verarbeitet. Der Umfang der Daten hängt dabei auch davon ab, welche Angaben du vor oder bei der Teilnahme an einem Online-Meeting machst. Folgende personenbezogene Daten sind Gegenstand der Verarbeitung:

- Angaben zum Benutzer: Vorname, Nachname, Telefon (optional), E-Mail-Adresse, Passwort (wenn „Single-Sign-On“ nicht verwendet wird), Profilbild (optional).
- Meeting-Metadaten: Thema, Beschreibung (optional), Teilnehmer-IP-Adressen, Geräte- und Hardware-Informationen.
- Text-, Audio- und Videodaten: Du hast gegebenenfalls die Möglichkeit, in einem Online-Meeting die Chat-, Fragen- oder Umfragefunktionen zu nutzen. Insoweit werden deine Texteingaben verarbeitet, um sie im Online-Meeting anzuzeigen und gegebenenfalls zu protokollieren. Um die Anzeige von Video und die Wiedergabe von Audio zu ermöglichen, werden während der Dauer des Meetings die Daten vom Mikrofon deines Endgeräts sowie von einer etwaigen Videokamera des Endgeräts verarbeitet. Du kannst die Kamera oder das Mikrofon jederzeit selbst über die Zoom-Anwendungen abschalten bzw. stummstellen.
- Bei Aufzeichnungen (optional): MP4-Datei aller Video-, Audio- und Präsentationsaufnahmen, M4A-Datei aller Audioaufnahmen, Textdatei des Chats.

### Umfang der Verarbeitung und Aufzeichnungen

Wenn wir Online-Meetings aufzeichnen wollen, teilen wir dir das im Vorfeld transparent mit und bitten dich – soweit erforderlich – um deine Zustimmung. Die Tatsache der Aufzeichnung wird dir zudem in der Zoom-Anwendung angezeigt. Aufzeichnungen erfolgen ausschließlich manuell und lokal auf unseren Endgeräten; eine automatische Aufzeichnung oder Speicherung in der Cloud findet nicht statt. Eine automatisierte Entscheidungsfindung im Sinne des Art. 22 DSGVO kommt nicht zum Einsatz.

### Rechtsgrundlagen

Rechtsgrundlage für die Datenverarbeitung bei der Durchführung von Online-Meetings ist Art. 6 Abs. 1 lit. b DSGVO, soweit die Meetings im Rahmen von Vertragsbeziehungen (oder zur Anbahnung eines Vertrags) durchgeführt werden. Besteht keine vertragliche Beziehung, ist die Rechtsgrundlage Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse besteht in diesen Fällen an der effektiven Durchführung von Online-Meetings. Wenn wir im Einzelfall deine Einwilligung einholen (z. B. für die Aufzeichnung eines Meetings), erfolgt die Verarbeitung auf Grundlage von Art. 6 Abs. 1 lit. a DSGVO.

### Empfänger und Weitergabe von Daten

Personenbezogene Daten, die im Zusammenhang mit der Teilnahme an Online-Meetings verarbeitet werden, geben wir grundsätzlich nicht an Dritte weiter, sofern sie nicht gerade zur Weitergabe bestimmt sind. Bitte beachte, dass Inhalte aus Online-Meetings wie auch bei persönlichen Besprechungen häufig gerade dazu dienen, Informationen mit Kundinnen und Kunden, Interessierten oder Dritten zu kommunizieren, und damit zur Weitergabe bestimmt sind.

Weiterer Empfänger: Der Anbieter von Zoom erhält notwendigerweise Kenntnis von den genannten Daten, soweit dies im Rahmen unseres Auftragsverarbeitungsvertrags (Data Processing Addendum) mit Zoom vorgesehen ist.

### Datenverarbeitung außerhalb der EU

Da Zoom ein US-Anbieter ist, erfolgt die Datenverarbeitung teilweise in einem Drittland. Dies ist durch einen Auftragsverarbeitungsvertrag nach Art. 28 DSGVO, die Zertifizierung der Zoom Communications, Inc. unter dem EU-U.S. Data Privacy Framework (DPF) sowie die EU-Standardvertragsklauseln abgesichert.

### Weiterführende Informationen zum Datenschutz bei Zoom

Weitere Einzelheiten zur Erhebung und Verarbeitung deiner Daten durch Zoom sowie zu deinen Rechten und Einstellungsmöglichkeiten zum Schutz deiner Privatsphäre findest du in der Datenschutzerklärung von Zoom unter [https://www.zoom.com/de/trust/privacy/privacy-statement/](https://www.zoom.com/de/trust/privacy/privacy-statement/) sowie in den speziellen DSGVO-Hinweisen von Zoom unter [https://www.zoom.com/de/trust/gdpr/](https://www.zoom.com/de/trust/gdpr/).

%% LEGAL REVIEW REQUIRED: Text von Maria am 23.11.2026 eingefügt und in „du“ umgeschrieben;
%% Betriebsangaben (nur manuelle, lokale Aufzeichnung; Auftragsverarbeitungsvertrag, DPF
%% und Standardvertragsklauseln für ihren Zoom-Tarif) hat sie nach eigener Angabe im
%% Zoom-Konto geprüft. Rechtsgrundlagen und Wortlaut von der Beratung prüfen lassen.
%% Die Telefon-Einwahl ist bewusst gestrichen (wird nicht genutzt).

## 20c · LinkedIn-Unternehmensseite

Wir betreiben eine Unternehmensseite bei LinkedIn. Für Nutzende in der EU ist die LinkedIn Ireland Unlimited Company, Dublin, Irland, Anbieter von LinkedIn. Wenn du die Seite besuchst oder mit ihr interagierst, verarbeitet LinkedIn Daten über dich, auch außerhalb unseres Einflusses.

Für die Auswertungen der Seite (Seiten-Insights) sind wir und LinkedIn gemeinsam verantwortlich (Art. 26 DSGVO). Grundlage ist das „Page Insights Joint Controller Addendum“ von LinkedIn. Wir erhalten nur zusammengefasste Statistiken, keine Daten einzelner Besucherinnen und Besucher. Zweck ist Öffentlichkeitsarbeit und die Messung der Reichweite. Rechtsgrundlage ist unser berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO).

Informationen zur Verarbeitung durch LinkedIn und zu deinen Rechten findest du in der Datenschutzrichtlinie von LinkedIn unter [https://www.linkedin.com/legal/privacy-policy](https://www.linkedin.com/legal/privacy-policy). Der Besuch unserer eigenen Website setzt keine Verbindung zu LinkedIn voraus.

%% LEGAL REVIEW REQUIRED: Entwurf vom 23.11.2026 nach den Pflichtinhalten aus der Praxis
%% (gemeinsame Verantwortlichkeit für Page Insights, Addendum, Zwecke, Rechtsgrundlage,
%% Link zur Datenschutzrichtlinie). Nicht geprüft: genaue Anschrift der LinkedIn Ireland
%% Unlimited Company, Adresse der Datenschutzrichtlinie, Wortlaut des Addendums
%% (legal.linkedin.com leitet auf den Login um), ob die Insights genutzt werden und der
%% Impressumslink auf der Unternehmensseite. Instagram erst nach Anlage eintragen.

## 21 · Cookies und Speicherung im Browser

Wir verwenden nur Speicherungen, die für die Funktionen nötig sind, die du nutzt. Werbe-, Analyse- oder Tracking-Cookies setzen wir nicht; deshalb gibt es auch keinen Cookie-Banner.

- Anmelde-Cookies von Supabase: halten dich nach der Anmeldung eingeloggt.
- Sprach-Cookie: merkt sich deine gewählte Sprache, gültig ein Jahr.
- Cookie „zuletzt besuchter Bereich“: merkt sich, wo du zuletzt warst, damit du dort weitermachen kannst, gültig 30 Tage.
- Anmelde-Hilfe-Cookie: hält deine E-Mail-Adresse zwischen der Eingabe und dem Code fest, gültig eine Stunde.
- Kalender-Cookie: merkt sich Bundesland und Ferienwahl im Kalender, gültig ein Jahr.
- Oberflächen-Cookies für Advisors: merken das gewählte Programm und eine laufende Einrichtung, nur für die Browsersitzung.
- Lokaler Speicher: merkt sich, welche Kurzanleitung du schon gesehen hast und ob die Seitenleiste offen ist; bleibt, bis du die Browserdaten löschst.
- Arbeitsbereich-Cookie: merkt sich nur nach einem ausdrücklichen Wechsel, ob du gerade als Founder oder Advisor arbeitest; endet mit der Browsersitzung.
- Einladungs-Cookies: halten den Einladungscode während der Anmeldung fest, gültig 15 Minuten.
- Event-Cookie: hält deine Event-Teilnahme fest, gültig 7 Tage.
- Anmeldung (Sitzungsspeicher): Nach dem Klick auf einen Anmeldelink werden die Anmeldedaten kurz im Sitzungsspeicher des Browsers abgelegt und gleich danach entfernt.
- Interview-Entwürfe (lokaler Speicher): Was du in einem Interview tippst, wird bis zum Speichern im Browser zwischengespeichert und nach dem Speichern, beim Absenden, beim Abmelden und bei der Kontolöschung entfernt.
- Forschungs-Ablaufkennung (Sitzungsspeicher): nur bei aktiver Forschungsteilnahme eine zufällige Kennung für einen Ablauf; ohne Teilnahme wird sie entfernt.
- Service Worker: nur wenn du Push-Mitteilungen einschaltest, um sie anzuzeigen; er speichert keine Seiten zwischen.
- Blog und Newsletter-Anmeldung ohne Konto setzen keine Cookies und keinen Browserspeicher (Abschnitte 15b und 15c).

Rechtsgrundlage ist § 25 Abs. 2 Nr. 2 TDDDG, soweit die Speicherung für einen von dir ausdrücklich gewünschten Dienst unbedingt erforderlich ist, und für die anschließende Verarbeitung Art. 6 Abs. 1 lit. b DSGVO.

%% LEGAL REVIEW REQUIRED: Einordnung des Sprach-Cookies (ein Jahr) und des Service
%% Workers für Push nach § 25 TDDDG. Name und Laufzeit der Supabase-Anmelde-Cookies
%% sind Bibliotheksstandard und im Repo nicht festgelegt.

## 22 · Server-Protokolle

Beim Aufruf der Website und bei der Nutzung der Serverfunktionen verarbeiten unsere Hosting- und Datenbankdienstleister technisch notwendige Verbindungsdaten, z. B. IP-Adresse, Zeitpunkt, aufgerufene Adresse und Browserangaben. Unsere Serverfunktionen protokollieren Fehler; diese Einträge können technische Kennungen und in Einzelfällen eine E-Mail-Adresse enthalten. Wir nutzen Protokolle nur für Betrieb, Fehlersuche und Sicherheit (Art. 6 Abs. 1 lit. f DSGVO). Das gilt auch für den öffentlichen Blog. Die Protokolle bei Vercel werden nach kurzer Zeit gelöscht (nach Angaben von Vercel im von uns genutzten Tarif derzeit nach etwa einer Stunde).

%% LEGAL REVIEW REQUIRED: Aufbewahrungsdauer der Protokolle bei Vercel und Supabase ist
%% im Repo nicht konfiguriert; ohne Beleg keine Frist nennen. Die bekannte Stelle mit
%% E-Mail im Protokoll (dashboard/actions.ts) ist am 14.10.2026 entfernt; die
%% Formulierung „in Einzelfällen“ bleibt, weil nicht jeder Protokollaufruf im Repo
%% geprüft ist.

## 23 · Speicherdauer

Wir speichern personenbezogene Daten nicht länger als nötig. Konkrete automatische Fristen gibt es dort, wo sie technisch umgesetzt sind:

- Nutzungs- und Forschungsereignisse (Abschnitte 16 und 17) werden automatisiert gelöscht. Maßgeblich ist der Zeitpunkt, zu dem sie bei uns eingegangen sind. Die Aufbewahrungsdauer beträgt rund 30 Tage; weil der Löschlauf einmal täglich stattfindet, können es technisch bis zu etwa 32 Tage sein.
- Personenbezogene Teilnahme- und Antwortdaten zum Event-Check werden automatisiert innerhalb von rund zwei Tagen nach Ende des jeweiligen Events gelöscht.
- Abgeschlossene Aufgaben der KI-Warteschlange (nur Verweise und technische Angaben, keine Inhalte) löschen wir automatisch nach 90 Tagen, Hinweise in der Anwendung nach 180 Tagen.
- Erinnerungs-Vermerke (Check-in) löschen wir nach 365 Tagen. Deine Zustimmung zu den Erinnerungen nach dem Einstieg und deine Werte speichern wir, bis du sie änderst, widerrufst oder dein Konto löschst.
- Newsletter ohne Konto: Nie bestätigte Anmeldungen werden nach 14 Tagen automatisch gelöscht. Bestätigte Anmeldungen bleiben bis zu deiner Abmeldung; danach bleibt die Adresse als Sperre gespeichert, bis du uns bittest, sie zu löschen (Abschnitt 15b).
- Push-Zustelladressen speichern wir, bis du Push ausschaltest, der Push-Dienst sie als ungültig meldet oder du dein Konto löschst.
- Einladungen laufen nach 14 bzw. 30 Tagen ab. Abgelaufene Einladungen werden derzeit nicht automatisch gelöscht, sondern spätestens mit dem Konto der einladenden Person.
- Die Laufzeiten von Cookies und Browserspeicher stehen in Abschnitt 21.

Alle übrigen Konto-, Profil-, Fragebogen-, Team- und Netzwerkdaten speichern wir grundsätzlich so lange, wie du dein Konto nutzt, bzw. bis du sie selbst löschst oder dein Konto löschst. Der Ausfüllverlauf (Abschnitt 6b) hängt am jeweiligen Fragebogen und wird zusammen mit ihm gelöscht.

Zusammengefasste Statistiken ohne Personenbezug können länger bestehen; dafür gibt es keine automatische Frist. Gesetzliche Aufbewahrungspflichten, z. B. für Rechnungen, bleiben unberührt.

## 24 · Konto löschen und gemeinsame Daten

Du kannst dein Konto jederzeit in deinen Kontoeinstellungen löschen. Die Löschung erfolgt sofort und kann nicht rückgängig gemacht werden.

### Was gelöscht wird

- dein Konto mit Anmeldedaten, dein Profil, deine Fotos und deine Fragebogen-Antworten mit ihren Auswertungen
- deine Fähigkeiten, Belege und Interview-Antworten
- dein FIND-Profil, deine Suchkriterien und gespeicherten Suchen
- dein CONNECT-Profil, deine Anzeigen, Blockierungen und Meldungen, Vorschläge und Benachrichtigungseinstellungen
- deine Forschungsdaten, soweit sie dir noch zugeordnet werden können
- deine Werte und Freigaben, deine Zustimmung zu Erinnerungen und Danksagungen, die du gegeben oder bekommen hast (auch für die andere Person, denn ein Dank gehört beiden)
- deine Newsletter-Anmeldung als Mitglied (die Anmeldung ohne Konto ist davon getrennt, Abschnitt 15b)
- Einladungen, die du verschickt hast oder die an deine E-Mail-Adresse gingen
- Event-Teilnahmen mit deiner E-Mail-Adresse
- gemeinsame Formate zu zweit (z. B. Commitment Lab) – vollständig, also auch mit den Antworten der anderen Person

### Was ohne Bezug zu dir bestehen bleiben kann

- Nachrichten, die du in CONNECT geschrieben hast, bleiben für die Empfangenden sichtbar; der Bezug zu deinem Konto wird entfernt.
- Probleme, die du in CONNECT eingestellt hast, werden je nach deiner Wahl gelöscht oder ohne Bezug zu dir weitergeführt.
- Absprachen und Beiträge im Founder Setup eines Teams bleiben für die übrigen Mitglieder erhalten; der Bezug zu deinem Konto wird entfernt.
- Nutzungsereignisse ohne Nutzerkennung (Abschnitt 16) werden nicht gesondert gelöscht, sondern nach der dort genannten Frist.

### Teams

Bleibt mindestens ein weiteres Mitglied, besteht das Team weiter. Löscht die letzte Person ihr Konto, wird das Team gelöscht bzw. archiviert; offene Einladungen und Freigaben werden beendet. Personen, mit denen du in Align verbunden warst, und Advisors dieser Verbindung erhalten einen Hinweis ohne Namen, dass die Verbindung beendet ist.

## 25 · Deine Rechte

Du hast das Recht auf:

- Auskunft über deine Daten (Art. 15 DSGVO)
- Berichtigung unrichtiger Daten (Art. 16 DSGVO) – die meisten Angaben kannst du direkt im Produkt ändern
- Löschung (Art. 17 DSGVO) – dein Konto kannst du selbst löschen (Abschnitt 24)
- Einschränkung der Verarbeitung (Art. 18 DSGVO)
- Datenübertragbarkeit (Art. 20 DSGVO) – einen Export wesentlicher Kontodaten kannst du in deinen Kontoeinstellungen herunterladen; eine vollständige Auskunft erhältst du auf Anfrage
- Widerspruch gegen Verarbeitungen auf Grundlage unseres berechtigten Interesses (Art. 21 DSGVO)
- Widerruf einer Einwilligung mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO), z. B. der Forschungsteilnahme in deinem Konto

Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel bei der Berliner Beauftragten für Datenschutz und Informationsfreiheit.

Für alle Anliegen genügt eine E-Mail an hello@cofoundery.de.

## 26 · Kontakt

Bei Fragen zum Datenschutz:

Maria Schulz
hello@cofoundery.de
$privacy$, 'Übernommen von der bisherigen Seite (Stand 19.12.2026)', pg_catalog.now());
