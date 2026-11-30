# Arbeitsliste Align-Bereich (Stand 30.11.2026)

Ich habe 59 geprüfte Funde zu 38 Einträgen zusammengelegt. Wo die Prüfung einen Fund abgeschwächt oder korrigiert hat, steht das beim Eintrag. Alle Pfade beziehen sich auf `web/`.

---

## A) Aufräumen, Streichen, Zusammenlegen

**A1. Die Team-Startseite zeigt Werte, Stärken, Fähigkeiten und das Vorhaben doppelt** (mittel)
- **Seite:** /teams/[teamId]
- **Was auffällt:** Ganz oben stehen unter „Wir auf einen Blick“ schon Karten zu Fähigkeiten & Verantwortung, Unser Vorhaben, Eure Werte und Stärken. Darunter folgt „Wenn ihr mögt – Ergänzungen, ihr müsst sie nicht machen“ mit Werten, Stärken und Fähigkeiten noch einmal. Das Vorhaben steht dort außerdem eingeklappt als „Venture Alignment (Beta)“. Es gilt damit auf derselben Seite einmal als Kern und einmal als freiwillige Ergänzung, und die Seite wird lang.
- **Vorschlag:** Aus „Wenn ihr mögt“ die Karten Werte, Stärken, Fähigkeiten & Verantwortung und BetaTeamCard entfernen. Übrig bleiben Zielkonflikte, Finanzierung, Founder Library, KI-Start und Programm. Aus moreHint „Venture Alignment“ streichen. Vorher prüfen, ob man über die Karte „Unser Vorhaben“ wirklich beantworten und freigeben kann. Ein Fund sagt, der Einstieg dazu stecke bisher nur bei den Extras.
- **Korrektur aus der Prüfung:** „Werte & Zielkonflikte“ in moreHint ist der Name der eingeklappten Zielkonflikt-Karte. Es ist kein Verweis auf die Wertekarten.
- **Fundstelle:** app/(product)/teams/[teamId]/page.tsx:277-301 (TeamGlance), :354-384 („Wenn ihr mögt“, BetaTeamCard); messages/de/teams.json:116-121 homebase.groups.extras.text/moreHint
- **Aufwand:** mittel. Mehrere Tests lesen den Seitenaufbau als Text und müssen angepasst werden.

**A2. Im Ich-Profil gibt es zwei Einstiege zum Vorhaben, einer davon noch als Probelauf** (mittel)
- **Seite:** /me/profile, Abschnitt „So willst du gründen“
- **Was auffällt:** Ohne Antworten erscheinen „Deine Sicht beschreiben“ und darunter die Karte „Venture Alignment (Beta)“. Die Karte sagt „Zum Ausprobieren: Die Beta ersetzt deine bisherigen Antworten nicht.“ und hat den Knopf „Beta ansehen“. Beide führen zum selben Ziel. Bei einem alten v1-Entwurf steht „das sind deine bisherigen Angaben“ mit „Weiter ausfüllen“. Der Link führt aber in die Beta und nicht in den Entwurf.
- **Vorschlag:** Die BetaProfileCard auf /me/profile streichen, die MissingSection bleibt der einzige Einstieg. Beim v1-Entwurf „Weiter ausfüllen“ durch „Neu beantworten (frühere Antworten können übernommen werden)“ ersetzen. Zusammen mit D2 erledigen, also mit dem Fall ohne Team.
- **Fundstelle:** app/me/profile/page.tsx:571-585; messages/de/ventureBeta.json:267-270; profile.json venture.draft/venture.continue
- **Aufwand:** klein

**A3. Zu viele „ausführliche“ Fassungen und PDF-Wege** (mittel)
- **Seite:** /teams/[teamId]/workstyle, /me/profile
- **Was auffällt:**
  - Im Team stehen nebeneinander „Ausführlichen Bericht öffnen“ (der Langbericht), „Ausführliche Fassung mit allen Antworten“ (dieselbe Seite aufgeklappt) und „Drucken / als PDF“ (druckt nur die aktuelle Seite). Am Handy liegen zwei davon hinter „Mehr“.
  - Im Profil steht „PDF erstellen: Kurzprofil / Ausführliches Profil“ (/me/profile/print) direkt neben „Ausführlicher Bericht“ (/me/profile/langbericht).
  - „Kurzprofil“ heißt zugleich die Netzwerk-Karte „Dein Kurzprofil“.
  - Die Arbeitsweise erscheint im Profil viermal: als Karte, auf /me/profile/workstyle, im Langbericht Kap. 3 und noch einmal eingebettet unter details.workstyle.
- **Vorschlag:** Pro Ebene ein Dokument zum Weitergeben festlegen, vorgeschlagen ist jeweils der Langbericht. „Ausführliche Fassung mit allen Antworten“ umbenennen in „Alle Einzelantworten zeigen“. Die Druckfassung im Profil „Kurzfassung zum Weitergeben“ nennen oder als Druckoption in den Langbericht aufnehmen. „Kurzprofil“ nur noch für die Netzwerk-Karte verwenden. Den eingebetteten Block details.workstyle streichen.
- **Einschränkung aus der Prüfung:** Dass Teambericht und Langbericht dieselben Kapitel haben, ist gewollt (Kurz- und Langfassung). Ob auf /workstyle Reiter wegfallen, ist eine Produktentscheidung. Der Kasten „Ausführlicher Bericht“ im Profil hat selbst keinen PDF-Knopf, das PDF gibt es nur auf der Langbericht-Seite.
- **Fundstelle:** app/(product)/teams/[teamId]/workstyle/page.tsx:72-104; report.json:121 fullVersion, :186 longReport; app/me/profile/page.tsx:426-461, :618-626; profile.json:417-418 print.badgeShort/badgeFull, :645 report.longTitle, :1086 cards.short.title
- **Aufwand:** mittel. Vorher entscheiden, welches Dokument das eine zum Weitergeben ist.

**A4. Das alte Gesamtbild ist toter Code** (niedrig)
- **Seite:** /teams/[teamId]/gesamtbild, das nur noch auf #blick umleitet
- **Was auffällt:** Die Komponente, ihr Datenlader und rund 115 Textzeilen je Sprache (align.report.*) werden nirgends mehr angezeigt, aber weiter gepflegt und geprüft. Die Texte benennen die Ebenen noch alt („Ich, Du, Unser Startup“) und haben eigene Fassungen von Aussagen, die heute woanders anders lauten. Unbenutzt ist auch founderProfile.missingWorkProfile, das noch „Sechzehn Fragen“ statt 29 sagt.
- **Vorschlag:** In einem eigenen Aufräum-Commit features/gesamtbild/* samt Test und align.report.* (de/en) entfernen und missingWorkProfile löschen. Die Umleitung bleibt für gespeicherte Links. Den Sonderfall in alignModel.ts:87-88 nur streichen, wenn die Umleitung vorher greift.
- **Achtung, Korrektur aus der Prüfung:** founderProfile.atAGlance nicht löschen. Es wird auf /me/profile angezeigt (ProfileShareOverview, page.tsx:604), und der Text stimmt.
- **Fundstelle:** features/gesamtbild/Gesamtbild.tsx, gesamtbildData.ts, gesamtbildModel.ts; messages/de/align.json:157-272 (und en); features/align/alignModel.ts:87-88
- **Aufwand:** klein bis mittel, weil die Tests mit angepasst werden müssen

**A5. Die Komponenten-Aufstellung ist zweimal gebaut, als Karten und als Tabelle** (niedrig)
- **Seite:** /teams/[teamId]/workstyle, /teams/[teamId]/langbericht, /teams/[teamId]/roles
- **Was auffällt:** Dieselben Inhalte erscheinen im Teambericht als Kartenraster mit der Überschrift „Fähigkeiten & Verantwortung“ und im Langbericht als Tabelle unter „Euer Team als Komponenten“. Die Legenden und der KI-Hinweis stehen wortgleich zweimal im Code. Der Reitername „Fähigkeiten & Verantwortung“ führt zu einer dritten Ansicht (/roles).
- **Vorschlag:** Eine Darstellung wählen. Die Tabelle ist für Handy und Druck schon fertig durchgeplant. Der Abschnitt im Teambericht verlinkt dann auf /roles, statt den Reiternamen zu tragen.
- **Einschränkung:** Unterschiedliche Aufbereitung in Kurz- und Langbericht kann gewollt sein. Siehe auch C4 zum Wort „Komponenten“.
- **Fundstelle:** features/reporting/workstyle/ComponentMatrix.tsx:114-160, 209-212; features/reporting/langbericht/ComponentTable.tsx; TeamLangbericht.tsx:271-275
- **Aufwand:** groß

---

## B) Darstellung

**B1. Drei „Als Nächstes“-Kästen mit verschiedener Logik, und Align übersieht die Vorhaben-Antworten** (mittel)
- **Seite:** /align, /me/profile, /teams/[teamId]
- **Was auffällt:**
  - Auf /align führt „Unser Vorhaben“ immer zum Founder Setup. Ob die Person ihre Vorhaben-Fragen beantwortet hat, wird nicht geladen, und die Zeile „Vorhaben“ zeigt keinen Stand.
  - Die Team-Startseite sagt derselben Person zur selben Zeit „Deine Angaben zum Vorhaben machen“.
  - Im Profil gilt das Vorhaben als erledigt, sobald ein Team existiert, auch ohne Antworten.
  - Align zählt im Ich-Raum 4 Teile, das Profil 5 Stationen, und die Namen der Teile weichen voneinander ab.
- **Vorschlag:** Eine gemeinsame Reihenfolge für den nächsten Schritt festlegen und an allen drei Stellen nutzen: Arbeitsweise, Fähigkeiten, Stärken, Antrieb, Vorhaben-Fragen, Teamfreigabe, Setup. Den Stand der Vorhaben-Fragen in getAlignOverview laden (wie loadTeamJourneyStatus) und als Badge zeigen. Im Profil das Vorhaben erst nach dem Abgeben als erledigt zählen. Die Teilnamen angleichen, siehe C4.
- **Fundstelle:** features/align/alignOverviewData.ts:120 (venture: "open" fest gesetzt); AlignOverview.tsx:88-116; features/teams/TeamOverview.tsx:60-69; features/reporting/ProfileOverview.tsx:88, :111; app/me/profile/page.tsx:341
- **Aufwand:** mittel

**B2. Die Karte „Stärken und Antrieb“ zeigt keinen Antrieb und sagt fälschlich „noch nichts geteilt“** (mittel)
- **Seite:** /teams/[teamId], Wir auf einen Blick
- **Was auffällt:**
  - Die Karte übernimmt nur Stärken, der Antrieb fällt weg.
  - Wer geteilt hat, aber nur Antrieb und keine Stärken eingetragen hat, steht mit „noch nichts geteilt“ da. Das stimmt nicht und wirkt wie ein Vorwurf.
  - Hat niemand geteilt, bleibt die Karte ohne jeden Satz leer.
  - ownShared wird geladen, aber nicht genutzt. Die anderen Karten zeigen dagegen einen eigenen Schritt, etwa „Meine Arbeitsweise teilen →“.
- **Vorschlag:** Je Person auch eine Antrieb-Aussage übernehmen und zeigen. Personen ohne beides weglassen, wie es der Team-Langbericht tut (TeamLangbericht.tsx:287-291). Bei leerer Liste den Satz aus teams.strengthsShare.emptyText zeigen. Wenn man selbst noch nicht geteilt hat, lautet der Fußlink „Meine Stärken teilen →“ (/staerken#freigabe).
- **Fundstelle:** features/teams/TeamGlance.tsx:236-258 (bes. :247); features/teams/teamGlanceData.ts:130-139
- **Aufwand:** klein bis mittel

**B3. Im Team-Langbericht fehlen die Werte** (mittel)
- **Seite:** /teams/[teamId]/langbericht und /align/beispiel/team
- **Was auffällt:** Der Bericht gilt als Grundlage für Gespräch und Founder Setup, hat aber kein Werte-Kapitel. Die Startseite, der Ich-Langbericht („Werte und Antrieb“) und /teams/[id]/werte führen die Werte dagegen. Kapitel 2 heißt „Auf einen Blick“ wie die Startseite, zeigt aber nur 4 der 6 Themen. Werte und Stärken fehlen.
- **Vorschlag:** Ein Kapitel „Eure Werte“ zwischen „Stärken und Antrieb“ und „Euer Vorhaben“ einfügen. Quelle wie getTeamValues: Werte je Person, gemeinsame Nennungen und 2–3 Fragen aus teams.values. In Kapitel 2 Zeilen für Werte und Stärken ergänzen.
- **Fundstelle:** features/reporting/langbericht/TeamLangbericht.tsx:84-91, :172-201; zum Vergleich TeamGlance.tsx:210-233, Langbericht.tsx:99, :331-384
- **Aufwand:** mittel

**B4. Die Beispielberichte zeigen leere Kapitel, und Anna widerspricht sich** (mittel)
- **Seite:** /align/beispiel/ich, /align/beispiel/team
- **Was auffällt:**
  - Im Ich-Beispiel zeigt Kapitel 7 nur „Noch keine Sicht auf ein Vorhaben beschrieben“.
  - Im Team-Beispiel stehen „Noch nichts ist von allen bestätigt“ und „Es gibt noch keine Vereinbarungen…“. Damit sind gerade Vorhaben und Founder Setup leer, also die dritte Ebene.
  - Anna hat im Team-Beispiel 30 Std./Woche und bis 2.000 € eingetragen, im Ich-Beispiel kein Vorhaben. Ihre Stärken heißen anders, und ihren Antrieb hat im Team-Beispiel Carla.
  - Den Weg vom Ich- zum Teambericht kann man so nicht nachvollziehen.
- **Vorschlag:** Für Anna ein ventureBeta-Objekt aus ihren Teamwerten ergänzen und an den Langbericht übergeben. Fürs Team 2–3 bestätigte Setup-Themen mit Datum ergänzen. Die Daten aus exampleVenturePeople lassen sich wiederverwenden. Annas Stärken und Antrieb im Team-Beispiel aus exampleOwn ableiten.
- **Fundstelle:** app/(product)/align/beispiel/ich/page.tsx:25-40; features/examples/exampleReport.ts:120-121, :126-145, :161, :176, :222; Langbericht.tsx:444-446; TeamLangbericht.tsx:197-199, :419-421
- **Aufwand:** mittel

**B5. Die Align-Übersicht am Handy: Raumkarten zu breit, Inhalt weit unten** (mittel)
- **Seite:** /align
- **Was auffällt:** Das Raster verlangt mindestens 320px je Karte. Bei px-6 bleiben auf einem 360px-Gerät aber nur 312px, die Karte ist also mindestens 8px zu breit. Das kann waagerechtes Scrollen oder Abschneiden auslösen. Der 16px-Seitenrand wird nicht eingehalten. Vor der ersten Raumkarte stehen eine große Überschrift, Pillen und ein bis zu 440px breites Ringbild. Das Gesamtbild-Band hat 44px Innenabstand und einen 280px hohen Dekoblock.
- **Korrektur aus der Prüfung:** Der Abstand nach dem Ringbild beträgt netto etwa 40px, nicht 150px.
- **Vorschlag:** Im Raster `minmax(min(320px,100%),1fr)` verwenden und am Handy px-4. Das Ringbild unter sm ausblenden oder auf etwa 180px begrenzen und pb/-mt verkleinern. Im Band den Dekoblock mit `hidden sm:block` ausblenden und `p-6 sm:p-11` setzen.
- **Fundstelle:** features/align/AlignOverview.tsx:127, :129, :150-151, :156-157; GesamtbildBand
- **Aufwand:** klein

**B6. Reiterstruktur: Testprojekt und Check-in im falschen Raum, Vorhaben-Raum ohne Übersicht** (mittel)
- **Seite:** /teams/[teamId]/*
- **Was auffällt:** Testprojekt und Check-in sind Reiter im Vorhaben-Raum, stehen aber auf der Wir-Startseite unter „Im Alltag“. Der Vorhaben-Raum hat keinen Reiter „Übersicht“, sein erster Reiter ist „Euer Vorhaben“.
- **Korrektur aus der Prüfung:** Einen Rückweg gibt es über die Seitenleiste.
- **Vorschlag:** In VORHABEN_TABS „Übersicht“ (/teams/[id]) als ersten Reiter ergänzen. Testprojekt und Check-in entweder in den Wir-Reitern führen oder auf der Startseite als Vorhaben-Abschnitt kennzeichnen. Die Benennung „Werte“ gegenüber „Werte & Zielkonflikte“ steht unter C3.
- **Fundstelle:** features/teams/FounderTeamNavigation.tsx:41-42; app/(product)/teams/[teamId]/page.tsx:303-351
- **Aufwand:** klein

**B7. „Noch nicht bereit“ sieht je nach Seite anders aus und klingt beim Vorhaben wie ein Fehler** (niedrig)
- **Seite:** /teams/[teamId]/vorhaben-beta, /teams/[teamId]/workstyle, /teams/[teamId]
- **Was auffällt:** Der Wartezustand des Vorhaben-Vergleichs heißt „Der gemeinsame Vergleich ist gerade nicht verfügbar“. Dieselben Worte nutzt TeamGlance für echte Ladefehler. Für denselben Zustand gibt es drei Muster: einen umrandeten Kasten mit Umriss-Knopf, eine Überschrift mit unterstrichenem Link und die Glance-Variante.
- **Vorschlag:** Den Titel ändern in „Euer Vorhaben-Vergleich wartet noch“. Für alle Wartezustände ein gemeinsames Bauteil nutzen: ein Satz, „Dein Teil: …“, ein gefüllter Hauptknopf und optional der Beispiel-Link. „Gerade nicht verfügbar“ nur noch für Fehler verwenden.
- **Fundstelle:** ventureBeta.json report.notReadyTitle; vorhaben-beta/page.tsx:76-77; TeamGlance.tsx:108, :159, :198, :226, :252; workstyle/page.tsx:171-178
- **Aufwand:** Titel klein, gemeinsames Bauteil mittel

**B8. Offene Verantwortung: Startseite, Langbericht und Klärblatt zeigen verschiedene Listen** (niedrig)
- **Seite:** /teams/[teamId], /teams/[teamId]/langbericht, /teams/[teamId]/klaeren
- **Was auffällt:** Derselbe Satz „Hier ist die Verantwortung noch zu klären“ steht auf verschiedenen Quellen. Die Startseite zeigt offene Bereiche schon bei Teilfreigabe. Klärblatt und Langbericht brauchen den vollständigen Teambericht. Die Startseite zeigt 6 Einträge, der Langbericht 5 und nach Startup-Art gefiltert. Das Klärblatt lässt den Abschnitt ganz weg, während die Startseite offene Bereiche nennt.
- **Einschränkung:** Dahinter stehen unterschiedliche Freigaben, das ist also fachlich erklärbar.
- **Vorschlag:** Eine gemeinsame Funktion mit fester Quelle und fester Anzahl nutzen. Bei Teilfreigabe zeigt die Startseite entweder nur „x von y haben geteilt“, oder alle drei nutzen dieselbe Quelle mit Hinweis auf fehlende Angaben. Einen Filter nach Startup-Art im Text nennen.
- **Fundstelle:** features/teams/teamGlanceData.ts:59, :96-98; TeamLangbericht.tsx:96, :184; features/teams/KlaerBlatt.tsx:55-72
- **Aufwand:** mittel

**B9. „Zeit im Team“ fehlt in der Komponenten-Tabelle, wenn sich alle einig sind** (niedrig)
- **Seite:** /teams/[teamId]/langbericht, Kapitel 4
- **Was auffällt:** Die Stundenzeile (C01) kommt nur aus den Klärpunkten. Wer sich bei der Zeit einig ist, sieht die Zeile nicht, und ein abgestimmtes Team sieht dadurch weniger.
- **Vorschlag:** C01 für die Tabelle aus dem vollständigen Vergleich holen (loadBetaComparison/compareBeta). Nur Kapitel 6 bleibt auf Klärpunkte beschränkt.
- **Fundstelle:** TeamLangbericht.tsx:274; app/(product)/teams/[teamId]/langbericht/page.tsx:50-60; features/modules/ventureBeta/clarify.ts:38-41; ComponentTable.tsx:86
- **Aufwand:** klein bis mittel

**B10. Align zählt die Werte nicht zum Ich, obwohl sie im Ich-Profil stehen** (niedrig, Entscheidung nötig)
- **Seite:** /align
- **Was auffällt:** Die Werte erscheinen nur unter „Wir“ und führen auf die Teamseite, ohne Team also nirgends. Wer die vier Ich-Teile fertig hat, liest „Dein Profil ist vollständig“, obwohl die Werte fehlen. Die Zuordnung zum Wir war im Entwurf vom 12.11. gewollt. Seitdem sind die Werte als Ich-Karte und als Kapitel im Ich-Langbericht dazugekommen.
- **Vorschlag, falls gewünscht:** „Werte“ als fünften Teil in ALIGN_PART_KEYS aufnehmen (Ziel /me/profile/werte), rooms.ich.text ergänzen und unter „Wir“ den Teil „Werte im Team“ nennen.
- **Fundstelle:** features/align/alignModel.ts:17-20; AlignOverview.tsx:56-62, :77; align.json:12-14, :84-87
- **Aufwand:** klein

**B11. Leere Profilkarten haben zwei Knöpfe zum selben Ziel** (niedrig)
- **Seite:** /me/profile, Auf einen Blick
- **Was auffällt:** Eine leere Karte zeigt „Angeben“ im Kasten und im Fuß zusätzlich „Bearbeiten“ zum selben Ziel. In TeamGlance passt sich der Fußlink dagegen dem Zustand an.
- **Vorschlag:** Bei leerer Karte keinen Fuß oder nur den Hinweistext zeigen. „Bearbeiten“ nur, wenn Inhalt da ist.
- **Fundstelle:** features/profile/ProfileCards.tsx:224-251, :278-306, :471-473, :515-517, :555-557
- **Aufwand:** klein

**B12. Beim Drucken verschwinden die „mehr“-Inhalte der Karten wohl ganz** (niedrig)
- **Seite:** /me/profile, /teams/[teamId], nur beim Drucken über den Browser
- **Was auffällt:** Die Druckregel blendet die Zusammenfassung aus und will den Inhalt zeigen. Ein geschlossenes `<details>` zeigt seinen Inhalt aber gar nicht. Gedruckt würde dann weder der Inhalt noch der Hinweis, dass es mehr gibt.
- **Einschränkung:** Keine der beiden Seiten hat einen Druckknopf. Das Profil-PDF läuft über /me/profile/print ohne diese Karten.
- **Vorschlag:** In der Druckvorschau prüfen. Bestätigt sich der Befund, alle .pc-more vor dem Druck öffnen (beforeprint/afterprint, wie ExpandAllButton) oder die Zusammenfassung im Druck stehen lassen.
- **Fundstelle:** features/profile/profile-cards.css:70-75
- **Aufwand:** klein

---

## C) Text

**C1. „Beta“ und „wird erprobt“ stehen überall, obwohl es die einzige Fassung ist** (hoch)
- **Seite:** /teams/[teamId] (Karte unter den Extras), /teams/[teamId]/vorhaben-beta (Badge im Kopf), /founder-alignment/vorhaben/beta, /me/profile
- **Was auffällt:** Es steht dort zum Beispiel:
  - „Venture Alignment (Beta)“, „Venture Alignment · Beta“
  - „Beta beginnen“, „Beta ansehen“, „Du hast die Beta noch nicht begonnen.“
  - „die neue Fassung, die live erprobt wird“
  - „Zum Ausprobieren: Die Beta ersetzt deine bisherigen Antworten nicht.“
  - „Die Beta bestätigst und gibst du ganz neu selbst ab“
  - „Das Instrument ist hier noch nicht eingerichtet“

  Seit dem 12.11. ist das die einzige Fassung und seit dem 30.11. die Quelle für Profilkarte, Langberichte, Teamreise und Klärblatt. Der Satz „ersetzt deine bisherigen Antworten nicht“ ist damit inhaltlich falsch geworden.
- **Vorschlag:**
  - summary: „19 kurze Fragen dazu, wie du dieses Vorhaben aufbauen möchtest.“
  - Knöpfe: „Fragen beantworten“ bzw. „Beginnen / Weitermachen“
  - team.not_started: „Du hast noch nicht angefangen.“
  - profile.not_started streichen (siehe A2)
  - takeover.text: „Du kannst sie prüfen und ändern. Abgeben musst du selbst.“
  - errors.setup_missing: „Die Fragen sind hier noch nicht verfügbar.“
  - points.beta streichen oder ändern in „Wir verbessern Fragen und Auswertung laufend.“
  - Technische Schlüssel (venture_core_beta, Routen) bleiben.
- **Entscheidung der Inhaberin:** Bleibt das Wort „Beta“ als kleiner Hinweis im Fragebogen oder dort, wo die ganze App als Beta gekennzeichnet ist (dashboard.betaNote)? Ein „Beta“-Badge in Knöpfen und Kartentiteln empfehlen die Funde in keinem Fall.
- **Fundstelle:** messages/de/ventureBeta.json Z.2, 4, 11, 17, 138-144, 152, 267-272, 277; messages/de/modules.json:27-28 venture_core_beta; features/modules/ui/BetaTeamCard.tsx:44; vorhaben-beta/page.tsx:69 (badge); jeweils EN
- **Aufwand:** klein bis mittel, viele Stellen in zwei Sprachen

**C2. Das Vorhaben hat bis zu sieben Namen** (mittel)
- **Seite:** /align, /teams/[teamId], Team-Reiter, /teams/[teamId]/vorhaben-beta, Fragebogen, /me/profile, Langberichte
- **Was auffällt:** Derselbe Teil heißt „Unser Vorhaben“, „Euer Vorhaben“, „Vorhaben“, „So willst du gründen“, „Venture Alignment (Beta)“, „Vorhaben-Vergleich“ und bei der Freigabe „Teamvergleich“. Die Reiterleiste mischt Englisch und Deutsch („Venture Alignment | Arbeitsweise | Werte & Zielkonflikte | Founder Setup“). Wer auf „Unser Vorhaben“ klickt, landet bei „Venture Alignment · Beta“. „Teamvergleich“ ist zugleich der Oberbegriff für Arbeitsweise, Zielkonflikte und Setup.
- **Vorschlag:** Ein Begriffspaar festlegen und durchziehen. Der Raum heißt „Euer Vorhaben“ oder „Unser Vorhaben“, die eigene Sicht „So willst du gründen“ (alternativ „Dein Blick aufs Vorhaben“), der gemeinsame Bericht „Vorhaben-Vergleich“ und die Freigabe „Für den Vorhaben-Vergleich freigeben“. comparison.tabs.venture wird „Vorhaben“ / EN „Venture“. „Venture Alignment“ aus moreHint, modules.json, Eyebrows und Überschriften entfernen.
- **Hinweis:** align.report.startup.ventureTitle zählt nicht, das ist toter Text (A4).
- **Fundstelle:** align.json:23, :39 rooms.vorhaben.title/parts.venture; teams.json:249 teamNavigation.venture, :1208 comparison.tabs.venture, :120 moreHint; ventureBeta.json:4, :138, :144, :152, share.title, backToProfile; profile.json cards.venture.title; modules.json:27; TeamGlance.tsx:173; TeamLangbericht.tsx:89, :349
- **Aufwand:** mittel

**C3. „Werte“ und „Werte & Zielkonflikte“ sind zwei Module mit fast gleichem Namen** (mittel)
- **Seite:** Team-Reiter, /teams/[teamId], /align
- **Was auffällt:** In derselben Teamnavigation stehen „Werte“ (Wertekarten, /werte) und „Werte & Zielkonflikte“ (vier Dilemma-Situationen zum Vorhaben, /zielkonflikte). Auf /align heißt dasselbe Modul nur „Zielkonflikte“. Wer seine Werte sucht, landet leicht im falschen Modul.
- **Vorschlag:** Das Zielkonflikt-Modul überall „Zielkonflikte“ nennen: Navigation, comparison.tabs.tradeoffs, modules.venture_tradeoffs.title, moreHint. „Werte“ bleibt allein für die Wertekarten.
- **Fundstelle:** teams.json:250 teamNavigation.tradeoffs, :255 teamNavigation.values, :1210 comparison.tabs.tradeoffs; modules.json venture_tradeoffs.title; align.json:35, :42
- **Aufwand:** klein

**C4. Die übrigen Teile heißen je nach Seite anders** (mittel)
- **Seite:** /align, /me/profile, /me/profile/langbericht, /profile/direction, /teams/[teamId] mit Reitern und Berichten
- **Was auffällt:**
  - **Ich-Seite:** Sie heißt „Ich“, „Das bist du“, „Dein Profil ansehen“ und „Dein Gründerprofil“. „Dein Profil“ heißt in der Navigation zugleich das Connect-Profil, eine andere Seite mit anderer Sichtbarkeit.
  - **Antrieb:** Es heißt „Richtung“ (Align, Editor „Meine Richtung“), „Was dich antreibt“ (Profilkarte, deren Knopf aber „Richtung festhalten“ sagt), „Antrieb“ (Langbericht, alle Teamseiten) und „Wohin du willst“.
  - **Fähigkeiten:** Es heißt „Können“ (Align), „Deine Fähigkeiten“ (Profilkarte), „Hard Skills und Soft Skills“ (Ich-Langbericht), „Rollen“ und „Zu den Rollen“ (Align), „Teamkarte“, „Fähigkeiten & Verantwortung“ (Reiter, /roles), „Aufstellung ansehen →“ (Glance), „Verantwortung“ (Reiter im Teambericht) und „Euer Team als Komponenten“ (Team-Langbericht). „Rollen“ kollidiert mit dem Setup-Thema „Rollen & Verantwortlichkeiten“.
  - **Team-Teile:** In Align heißt es „Arbeitsweise im Team“ und „Stärken im Team“, in den Reitern „Zusammenspiel“ und „Stärken & Antrieb“.
- **Vorschlag:** Die Team-Reiter sind die neueste Fassung und geben die Namen vor.
  - Ich-Seite: „Das bist du“, Align-Footer „Zu „Das bist du““. „Dein Profil“ nur fürs Connect-Profil.
  - Antrieb: überall „Antrieb“, also parts.direction, nextStep.direction.title, direction.eyebrow, statements.title („Mein Antrieb“) und cards.direction.cta („Antrieb festhalten“). „Was dich immer wieder anzieht“ bleibt als Erklärzeile.
  - Fähigkeiten: Ich-Seite „Fähigkeiten“ (parts.can), Team-Seite „Fähigkeiten & Verantwortung“ (parts.roles, teamMap.emptyLink, Glance-Link „Ansehen →“). „Hard Skills und Soft Skills“ bleibt, die Inhaberin hat den Begriff bewusst gewählt. Dazu gehört der Untertitel auf Profilkarte und Align.
  - Team-Teile: parts.workstyleTeam = „Zusammenspiel“, parts.strengthsTeam = „Stärken & Antrieb“.
  - „Komponenten“: Die Funde schlagen das Wort einmal als einheitliche Überschrift vor (A5), einmal nur als Unterüberschrift im Langbericht. Das ist bei A5 mit zu entscheiden.
- **Korrektur aus der Prüfung:** Der Einwand, „Rollen“ klinge nach Typologie, ist überzogen.
- **Fundstelle:** navigation.json:50 alignOwnProfile, :57 connectProfile; align.json:31-42 overview.parts.*, :79-82, :126, :132, rooms.ich.title/footer; profile.json:476, :566, :1026, :1065-1068; direction.json eyebrow/statements.title; teams.json:248 teamNavigation.*, strengthsShare; Langbericht.tsx:97, :99, :129, :206, :276, :362; TeamGlance.tsx:164, :240; TeamWorkstyleReport.tsx:174; TeamLangbericht.tsx:87-88, :273
- **Aufwand:** mittel. Am besten vorher eine Begriffsliste festlegen, dann in einem Durchgang ändern.

**C5. Klärblatt: falscher Satz „nur das Founder Setup“ und Pluralfehler** (mittel)
- **Seite:** /teams/[teamId]/klaeren, außerdem TeamGlance auf /teams/[teamId]
- **Was auffällt:** Ist der Arbeitsweise-Bericht nicht bereit, steht dort „Hier steht deshalb nur das Founder Setup.“ Der Vorhaben-Abschnitt erscheint aber darunter trotzdem, und das gedruckte Blatt widerspricht sich auf Seite 1. Außerdem ergibt sich „1 Themen“, und TeamGlance schreibt „1 von 3 haben Angaben geteilt“.
- **Vorschlag:** Den Satz abhängig vom Inhalt bauen, etwa „Der Vergleich eurer Arbeitsweise und Fähigkeiten ist noch nicht verfügbar, weil noch nicht alle geteilt haben. Hier stehen deshalb nur Vorhaben und Founder Setup.“ (je nach venture.length). Plural: „Ein Thema ist im Founder Setup schon abgeschlossen.“ / „{n} Themen sind …“. TeamGlance: „1 von 3 hat geteilt“ / „{n} von {m} haben geteilt“.
- **Fundstelle:** features/teams/KlaerBlatt.tsx:73-74, :109-113; TeamGlance.tsx:139
- **Aufwand:** klein

**C6. Der englische Align-Einstieg sagt „the two of you“, Teams haben aber 2–4 Personen** (mittel)
- **Seite:** /align (EN)
- **Was auffällt:** „first you, then the two of you, then your venture“ widerspricht der Teamgröße. „We starts with a second person.“ liest sich wie ein Grammatikfehler.
- **Vorschlag:** „first you, then your team, then your venture“ und „The We space starts once a second person joins. You invite them with a link.“
- **Fundstelle:** messages/en/align.json:6 overview.text, :91 overview.nextStep.invite.text
- **Aufwand:** klein

**C7. Die KI-Einstufung im Ich-Langbericht nennt auf Englisch „version 1“, auf Deutsch „Fassung 2“** (mittel)
- **Seite:** /me/profile/langbericht Kap. 8 (EN), auch /align/beispiel/ich (EN)
- **Was auffällt:** Deutsch steht dort „Fassung 2, Stand 30. November 2026“, Englisch „version 1, November 2026“. Team-Langbericht und Teambericht sagen auf Englisch richtig „version 2“.
- **Vorschlag:** EN ändern in „(version 2, 30 November 2026, not yet reviewed by experts)“. Die Angabe an einer zentralen Stelle ablegen (vorgeschlagen sind capability.json oder areaAssessments.ts), die alle drei Stellen nutzen.
- **Fundstelle:** features/reporting/langbericht/Langbericht.tsx:485-486; ComponentTable.tsx:217-218; ComponentMatrix.tsx:233-234
- **Aufwand:** klein

**C8. „Wir auf einen Blick“: „Er“ ohne Bezug und das doppelte „Wichtigste“** (niedrig)
- **Seite:** /align (Band), /teams/[teamId] (Abschnitt „Wir auf einen Blick“)
- **Was auffällt:** Auf /align steht „…eures Teams als Kartenübersicht. Er beschreibt, er bewertet nicht.“ Das „Er“ ist ein Rest vom früheren Gesamtbild. Die Eyebrow „Überblick“ passt nicht mehr zur Überschrift. EN „Your team's working together…“ ist holprig. Auf der Teamseite steht „Das Wichtigste aus allem … Jede Karte zeigt ihr Wichtigstes …“.
- **Vorschlag:** align: „Wie ihr zusammenarbeitet, was ihr könnt, was ihr vorhabt und was ihr schon vereinbart habt, auf einer Seite. Beschreibend, ohne Bewertung.“ EN: „How you work together, your skills, venture, values, strengths and agreements on one page. It describes, it does not grade.“ teams: „Alles, was ihr geteilt habt, kurz zusammengefasst. Details klappt ihr bei jeder Karte auf.“ Die Eyebrow anpassen.
- **Fundstelle:** messages/de/align.json:150-152 overview.gesamtbild.eyebrow/text (gerendert in AlignOverview.tsx:420); messages/de/teams.json:238 homebase.glance.text (page.tsx:279)
- **Aufwand:** klein

**C9. Die Anrede wechselt zwischen du und ihr** (niedrig)
- **Seite:** /teams/[teamId]/langbericht Kap. 4, /me/profile/langbericht Kap. 8
- **Was auffällt:** Im selben Kasten stehen „So liest du die Tabelle“ und „seht ihr“. Der Ich-Bericht sagt in Kap. 8 „Ihr prüft…“, „Ihr entscheidet…“ und „Was davon wollt ihr…“.
- **Vorschlag:** Im Team-Langbericht „So lest ihr die Tabelle“. Im Ich-Bericht auf du umstellen: „Du prüfst Stichproben und entscheidest über Ausnahmen.“, „Du entscheidest und verantwortest das Ergebnis.“, „Was davon willst du früh an Werkzeuge geben, und wo bleibst du bewusst selbst dran?“
- **Fundstelle:** features/reporting/langbericht/ComponentTable.tsx:206-209; Langbericht.tsx:85-86, :485
- **Aufwand:** klein

**C10. Im Vorhaben-Vergleich steht derselbe Hinweis mehrfach** (niedrig)
- **Seite:** /teams/[teamId]/vorhaben-beta, /align/beispiel/vorhaben
- **Was auffällt:** „Alle sehen denselben Bericht“ steht zweimal, „keine Bewertung“ dreimal. Das wirkt defensiv und schiebt die Ergebnisse nach unten.
- **Korrektur aus der Prüfung:** Es ist dreimal, nicht viermal.
- **Vorschlag:** report.intro: „So haben alle angegeben, wie sie dieses Vorhaben aufbauen möchten.“ map.lead: „Jeder Punkt ist eine Frage. Farbig heißt: Hier lohnt ein Gespräch.“ Die Aussage „bewertet nicht“ nur einmal im closing.
- **Fundstelle:** teams.json comparison.intro.venture, comparison.sameReport; ventureBeta.json:154 report.intro, :159 report.closing, :241 report.map.lead; BetaTeamReport.tsx:186, :207, :296; TeamComparisonHeader.tsx:92
- **Aufwand:** klein

**C11. „Aus dem Vergleich wird eine Verabredung“** (niedrig)
- **Seite:** /teams/[teamId]/vorhaben-beta, Block „Als Nächstes“
- **Was auffällt:** Der Satz wechselt von du zu ihr. Das zitierte „abstimmen“ steht so nirgends, die Marke heißt „Bitte abstimmen“.
- **Korrektur aus der Prüfung:** „Irreführend“ ist übertrieben.
- **Vorschlag:** „Eine Vereinbarung entsteht erst im Founder Setup. Fangt bei den Punkten an, die mit „Bitte abstimmen“ markiert sind.“ EN: „An agreement only exists once you make it in Founder Setup. Start with the points marked “Please agree”.“
- **Fundstelle:** messages/de/ventureBeta.json:248 report.next.lead (EN ebenso); BetaTeamReport.tsx:275
- **Aufwand:** klein

**C12. Langbericht: „Wir leben in 2026“ und „Das Instrument“** (niedrig)
- **Seite:** /me/profile/langbericht, Kap. 8 und Anhang „Methodik“
- **Was auffällt:** „Wir leben in 2026:“ ist ein Anglizismus und veraltet zum Jahreswechsel in vier Wochen. „Das Instrument ist in Entwicklung und nicht validiert.“ ist interner Jargon.
- **Vorschlag:** „Immer mehr Abläufe lassen sich mit KI übernehmen oder gestalten. Das verändert, was du selbst können musst. Hier siehst du deine Bereiche danach, was Maschinen heute übernehmen können.“ Und: „Die Fragen sind noch in Entwicklung und nicht wissenschaftlich geprüft. Sie zeigen, wie du dich selbst einschätzt, nicht, wie du dich verhältst.“ EN entsprechend.
- **Fundstelle:** features/reporting/langbericht/Langbericht.tsx:455, :539
- **Aufwand:** klein

**C13. Abgehackte Kurzformen und holprige Sätze** (niedrig)
- **Seite:** /teams/[teamId]/langbericht, /teams/[teamId]/klaeren, /teams/[teamId]
- **Was auffällt:** EN „What you do not“ bricht ab. Bei „…bei dem es auftreten kann“ ist unklar, was „es“ ist. EN „where it is still open who takes care“ ist kein Englisch. Der Chip „mehrere möchten“ / „several would like to“ endet ohne Objekt.
- **Einschränkung:** Das deutsche „Was nicht“ ist eher Geschmackssache.
- **Vorschlag:** „Was ihr hier nicht seht“ / „What you won't find here“. „Sprecht darüber, bevor ihr etwas entscheidet, das diese Bereiche berührt.“ / „Talk about these before you decide anything that touches them.“ EN-Titel: „Responsibility: where nobody has taken it on yet“. Chip: „mehrere möchten das übernehmen“ / „several want to own it“.
- **Fundstelle:** TeamLangbericht.tsx:160; KlaerBlatt.tsx:85-86; TeamGlance.tsx:147
- **Aufwand:** klein

**C14. „Die Forschung stützt, dass …“** (niedrig)
- **Seite:** /teams/[teamId]/langbericht Kap. 5, /me/profile/langbericht Anhang
- **Was auffällt:** Der Satz ist papiernes Deutsch, das Englische („Research supports that distribution … matter“) ist grammatisch schief.
- **Vorschlag:** „Aus der Forschung wissen wir: Es kommt weniger auf die perfekte Mischung an als darauf, dass ihr euer Wissen zusammenbringt.“ EN: „Research suggests the perfect mix matters less than how well you pool what you know.“ Im Ich-Anhang gleich formulieren.
- **Fundstelle:** TeamLangbericht.tsx:332-333; Langbericht.tsx:553-554
- **Aufwand:** klein

**C15. „Was jeder Bereich heißt“ öffnet keine Erklärung, sondern Aussagen über euer Team** (niedrig)
- **Seite:** /teams/[teamId], Karte „Euer Zusammenspiel“
- **Was auffällt:** Die Zeile verspricht Begriffserklärungen. Darin stehen aber Sätze über das eigene Team.
- **Vorschlag:** Die Zeile umbenennen in „Was das bei euch heißt“ / „What this looks like for you“.
- **Fundstelle:** features/teams/TeamGlance.tsx:112 (Inhalt aus teamGlanceData.ts:75)
- **Aufwand:** klein

**C16. Englisch: dieselben Begriffe sind verschieden übersetzt** (niedrig)
- **Seite:** EN-Fassung von /align, /me/profile, /teams/[teamId] und den Langberichten
- **Was auffällt:** Die Arbeitsweise heißt „Work style“, „Working style“, „workstyle“ und „Way of working“. Die Profilüberschrift erscheint als „How you want to build“ (navigation.profileVenture, modules.json, ventureTradeoffs.backToProfile) und als „How you want to found“ (cards.venture.title, ventureBeta.backToProfile). „AI takes over much“ und „Your working together“ sind kein natürliches Englisch.
- **Korrektur aus der Prüfung:** ventureBeta.backToProfile passt zur Profilkarte. Uneinheitlich ist der Rest.
- **Vorschlag:** Durchgehend „work style“ und durchgehend „How you want to build“ verwenden. Außerdem „AI can take over a lot“ und „How you work together“.
- **Fundstelle:** en/align.json parts.work; en/teams.json:1209; TeamGlance.tsx:86, :98, :124; KlaerBlatt.tsx:85; Langbericht.tsx:85, :182; ComponentMatrix.tsx:69; TeamLangbericht.tsx:120; TeamWorkstyleReport.tsx:93; en/profile.json
- **Aufwand:** klein bis mittel

---

## D) Grundsätze und Links

**D1. Zwei Freigabe-Texte sagen, die Vorhaben-Antworten seien ohne eigene Freigabe sichtbar** (hoch)
- **Seite:** /teams/[teamId] (Teamfreigabe, „Wartet auf euch“), /teams/[teamId]/workstyle (TeamReadinessPanel), /align (Leiste „Wer sieht was“)
- **Was auffällt:**
  - Unter der Teamfreigabe steht immer „Deine Antworten zum Vorhaben sehen die Mitglieder, sobald du sie abgibst – dafür braucht es keine eigene Freigabe.“ Die einzige Fassung sagt das Gegenteil: „Abgeben teilt nichts“. Es gibt dort einen eigenen Schritt „Für den Teamvergleich freigeben“, und der Vergleich erscheint erst, wenn alle freigegeben haben. Wer dem Satz glaubt, gibt nie frei, und der Vergleich bleibt für alle gesperrt. Die Beitrittsfreigabe deckt das Vorhaben auch nicht ab.
  - Auf /align steht bei „Unser Vorhaben“: „Alle im Team. Advisor nur mit eigener Freigabe.“ Automatisch teamsichtbar ist aber nur das Founder Setup. Vorhaben-Antworten und Zielkonflikte brauchen eine eigene Freigabe. Das verwischt getrennte Freigaben.
- **Vorschlag:**
  - ventureNote: „Deine Antworten zum Vorhaben gehören nicht dazu. Die gibst du nach dem Abgeben eigens für den Teamvergleich frei.“ EN entsprechend, z. B. „You share your venture answers separately there. Submitting alone shares nothing.“
  - seen.vorhaben: „Founder Setup sieht das ganze Team. Deine Antworten zum Vorhaben und zu Zielkonflikten sieht das Team erst, wenn du sie freigibst. Advisor nur mit eigener Freigabe.“
- **Fundstelle:** messages/de/teams.json:1176 teamShare.ventureNote (en ebenso), gerendert in features/teams/TeamShareCard.tsx:48; messages/de/align.json:144-146 overview.seen.vorhaben (en ebenso), gerendert in AlignOverview.tsx:232-250
- **Aufwand:** klein

**D2. Ohne Team führt „Deine Sicht beschreiben“ im Kreis** (hoch)
- **Seite:** /me/profile (Karte „So willst du gründen“ und Abschnitt Vorhaben)
- **Was auffällt:** Ohne Team zeigt der Knopf auf den Fragebogen ohne Vorhaben. Die Seite findet keins und leitet sofort zurück auf /me/profile#vorhaben, es passiert also nichts. Der Text spricht dazu von „diesem Vorhaben“, das es nicht gibt. Die einzige Fassung legt bewusst kein Solo-Vorhaben an. Ohne Team ist das ein häufiger Fall.
- **Vorschlag:** Ohne Vorhaben keinen Fragebogen-Knopf zeigen. Stattdessen den Hinweis aus Align („Vorhaben und Vereinbarungen entstehen mit deinem Team“, align.overview.rooms.vorhaben.noTeam) mit Link auf /invite/new oder /connections. Das betrifft ProfileCards (hrefs.venture), MissingSection, ProfileOverview hrefs.venture und founderProfile.venture.empty.
- **Fundstelle:** app/me/profile/page.tsx:193, :236-238, :573-578; features/profile/ProfileCards.tsx:362-363, :387; app/(product)/founder-alignment/vorhaben/beta/page.tsx:58-65
- **Aufwand:** klein bis mittel

**D3. „2 von 4 fertig“ im Ich-Raum ist eine Fortschrittsanzeige** (mittel)
- **Seite:** /align, Karte „Ich“
- **Was auffällt:** Neben „Ich“ steht „{done} von {total} fertig“. Fortschrittsanzeigen sind als Produktgrundsatz ausgeschlossen (Festlegung vom 30.11., phase-9.4b: „keine ‚3 von 4‘“). Ein nicht lesbares Arbeitsprofil zählt außerdem als „fertig“, die Zahl kann also falsch sein.
- **Einschränkung:** „9 von 23 Themen“ im Startup-Bericht ist erlaubt.
- **Vorschlag:** Die Zahl streichen. Die Badges je Teil reichen. Ist alles erledigt, steht nur das schon vorhandene „Dein Profil ist vollständig“ (nextStep.allDone).
- **Fundstelle:** messages/de/align.json overview.rooms.ich.progress; features/align/AlignOverview.tsx:119, :173; alignOverviewData.ts:104
- **Aufwand:** klein

**D4. Rot, Grün und Gelb für die Komponenten wirken wie eine Ampel** (mittel)
- **Seite:** /teams/[teamId]/workstyle (#komponenten), /teams/[teamId]/langbericht Kap. 4, /align/beispiel/team
- **Was auffällt:** „Muss im Team sein“ ist rot, „lässt sich zukaufen“ grün, „kommt aufs Vorhaben an“ bernsteinfarben. Das liest sich als Ampel, obwohl der Kommentar im CSS sagt „Kein Ampelsystem“. Rot neben einem Bereich wirkt wie ein Mangel. Die Farben werden auch gedruckt.
- **Vorschlag:** Neutrale Töne wie bei den KI-Chips, etwa Violett für Kern, Blau/Türkis für Zukaufen und Schiefergrau für offen. Nur die Variablen an den beiden Stellen ändern, der Text bleibt.
- **Fundstelle:** features/reporting/langbericht/langbericht.css:84-94, :143; features/reporting/workstyle/report.css:399, :404; ComponentTable.tsx:120-123; ComponentMatrix.tsx:219-222
- **Aufwand:** klein

**D5. Das Beispiel „Vorhaben-Vergleich“ enthält tote Links** (mittel)
- **Seite:** /align/beispiel/vorhaben
- **Was auffällt:** Bei jedem Unterschied führt „Im Founder Setup festhalten“ auf /teams/example/setup/…, und dort steht „Team nicht verfügbar“. Die drei Knöpfe unter „Als Nächstes“ führen alle nur zurück auf /align. Der Team-Langbericht blendet solche Wege im Beispiel aus, der Vorhaben-Bericht nicht.
- **Vorschlag:** BetaTeamReport bekommt ein `example`-Flag wie TeamLangbericht. Damit entfallen topicLink und „Als Nächstes“, oder dort steht stattdessen „Im echten Bericht führt das in euer Founder Setup“. Dazu ein Test, dass die Beispielseite keinen Link auf /teams/ enthält.
- **Fundstelle:** app/(product)/align/beispiel/vorhaben/page.tsx:24; features/modules/ui/BetaTeamReport.tsx:74-84, :155, :276-291
- **Aufwand:** klein bis mittel

---

## Reihenfolge: drei Pakete

**Paket 1: Falsche Aussagen und Sackgassen (zuerst)**
D1, D2, A2, C1, D3, D5, C7, C5, C6.
Hier geht es um falsche Aussagen über Freigaben, eine echte Schleife, veraltete „Probelauf“-Texte, die Fortschrittszahl und falsche Stand-Angaben. Fast alles sind Texte in den Sprachdateien und kleine Codeänderungen. Vorher muss nur die Inhaberin entscheiden, ob der Beta-Hinweis bleibt (C1).

**Paket 2: Namen festlegen, Doppeltes streichen, Textschliff**
Zuerst eine Begriffsliste festlegen (C2, C3, C4). Dann in einem Durchgang anwenden, zusammen mit C16 und den kleinen Textfunden C8 bis C15, die dieselben Dateien betreffen. Danach folgen A1 (Team-Startseite entdoppeln), A3 (ein Dokument zum Weitergeben), D4 (Farben) und A4 (toten Gesamtbild-Code entfernen, ohne atAGlance). A1 und A3 ändern den Seitenaufbau, deshalb müssen die Tests nachgezogen werden, die Seiten als Text prüfen.

**Paket 3: Inhalte ergänzen und Darstellung angleichen**
B1 (gemeinsame „Als Nächstes“-Logik, Vorhaben-Stand in Align), B2 (Karte Stärken und Antrieb), B3 (Werte im Team-Langbericht), B4 (Beispiele füllen und Anna stimmig machen), B5 (Align am Handy), B6 (Reiterstruktur), danach B7 bis B12 und A5 (Karten oder Tabelle, großer Aufwand und möglicherweise gewollt).

## Was die Inhaberin entscheiden muss
- Bleibt „Beta“ als kleiner Hinweis, und wenn ja, wo? (C1)
- Welche Namen gelten für das Vorhaben und die übrigen Teile? (C2, C4)
- Welches Dokument ist pro Ebene das eine zum Weitergeben, und fallen auf /workstyle Reiter weg? (A3)
- Zählen die Werte zum Ich-Raum? (B10)
- Karten oder Tabelle für die Komponenten, und wie weit wird das Wort „Komponenten“ genutzt? (A5, C4)

## Nur im Browser oder mit echten Daten zu klären
- **B5:** Wo die erste Raumkarte am Handy wirklich beginnt und ob es bei 360px Breite waagerecht scrollt. Die 8px Überbreite stehen schon im Code fest.
- **B12:** Ob die „mehr“-Inhalte in der Druckvorschau von Chrome und Safari tatsächlich fehlen.
- **A1:** Ob die Karte „Unser Vorhaben“ in „Wir auf einen Blick“ in allen Zuständen Beantworten und Freigeben anbietet, bevor die BetaTeamCard bei den Extras wegfällt.
- **B2:** Ein Team, in dem jemand geteilt, aber nur Antrieb und keine Stärken eingetragen hat.
- **B8:** Ein Team mit Teilfreigabe bei den Fähigkeiten, um Startseite und Klärblatt nebeneinander zu vergleichen.
- **B9:** Ein Team, das sich bei der Zeit (C01) einig ist.
