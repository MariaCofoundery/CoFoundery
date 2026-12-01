# Accelerator-Programm: To-do-Liste

Stand: 1. Dezember 2026. Anlass: Ein Accelerator möchte mit seinen Teams im Programm arbeiten. Er will die Ergebnisse jeder Person und des Teams sehen und damit weiterarbeiten, zum Beispiel im Founder Setup, beim Finanzierungs-Check, beim Testprojekt und beim Check-in.

## Ziel

Für den Accelerator gibt es einen **Bereich „Teams“**. Dort sieht er jedes Team im Programm: wer was erledigt hat, die Übersicht „Das bist du“ jeder Person mit Auswertung, den Teamvergleich und die Werkzeuge des Teams. Was er sieht, legt er beim Einrichten fest. Jede Person sieht vor dem Beitritt genau diese Liste und stimmt ihr zu.

Die Teilnehmenden sehen „Für euer Programm noch zu tun“: welche Schritte noch fehlen und wer was sieht, ohne Druck.

## Festgelegt (Maria, 01.12.2026)

- Der Accelerator kreuzt vorher an, was er sehen will. Zur Auswahl stehen Arbeitsweise mit Auswertung, Fähigkeiten, Stärken, Antrieb, Werte, Hintergrund, Vorhaben, Teamvergleich, Founder Setup, Finanzierungs-Check, Testprojekt und Check-in.
- Sehen dürfen die Leute beim Accelerator, die für das Programm freigeschaltet sind.
- Von der Ansicht aus kann man weitergehen: Founder Setup aufsetzen und die anderen Werkzeuge nutzen.

## Grundsätze, die gelten bleiben

- Eine Zustimmung pro Person gilt für die angekreuzte Liste, bis zum Programmende oder zum Austritt. Neue Mitglieder stimmen selbst zu. Ohne Zustimmung aller ist der Zugang zum Team zu.
- Gezeigt wird nur Abgegebenes und Geteiltes. Entwürfe und Forschungsdaten werden nie gezeigt.
- Die Checklisten zeigen je Punkt „erledigt“ oder „offen“. Prozent, „4 von 7“, Ranking und Ampel gibt es nicht.
- Das Testprojekt gehört zu einem Paar und nicht zum ganzen Team. In Teams mit drei oder vier Personen zeigen wir es je Paar.
- Die Daten der Personen bleiben getrennte Verträge. Das Programm bekommt nur, was auf der Liste steht.

## Offen, braucht Marias Entscheidung

- [x] Wer beim Accelerator sieht ein Team? Entschieden (01.12.): Programmleitung und die dem Team zugeordneten Coaches.
- [x] Eintragen oder nur lesen? Entschieden (01.12.): zuerst nur lesen, Kommentare später.
- [x] Erst Entwurf, dann bauen. Entschieden (01.12.).

## Schritte

### 0. Entwurf
- [x] Klickbarer Entwurf: https://claude.ai/artifact/C3Rr7ERaNnvosPPHfApupE (sechs Ansichten). Wartet auf Marias Abnahme.

### 1. Datenbank (neue Migrationen, danach `db push`)
- [x] Ankreuzliste speichern: an Code, Einladung und laufendem Programm. Alte Programme behalten, was sie heute haben. (Migration 20270525120000)
- [x] Zustimmung pro Person mit genau dieser Liste und Textfassung ins Zustimmungsprotokoll schreiben.
- [x] Leserechte für Arbeitsweise, Fähigkeiten, Stärken, Antrieb und Hintergrund (zweiter Weg in die bestehenden Lesefunktionen).
- [x] Leserechte für Werte und Sicht aufs Vorhaben (eigene Lesefunktionen, Migration 20270526120000), Vorhaben-Vergleich für Programme.
- [x] Teamvergleich für Programme repariert: Er wird ohne zusätzliches Teilen an den Coach bereit, wenn Arbeitsweise und Teamvergleich auf der Liste stehen.
- [x] Stand je Person für die Checkliste (`get_program_team_checklist`): erledigt oder offen, ohne Inhalte. Vor der Zustimmung aller werden nur Personen genannt, die schon zugestimmt haben.
- [x] Stand fürs Team in der Checkliste: Vorhaben-Vergleich, Finanzierungs-Check, Check-in, Testprojekt.
- [x] Werkzeuge des Teams lesbar: Founder Setup (gab es schon), Finanzierungs-Check, Check-in (zusammengefasst, ohne Einzelantworten und Rückblick), Testprojekt je Paar. Nur Abgeschlossenes.
- [x] Datenbanktests für Schritt 1a (`supabase/tests/program_views.sql`, 22 Prüfungen): ohne Zustimmung aller nichts, nur angekreuzte Bereiche, fremde Organisation nichts, nicht zugeordnete Mitglieder nichts, neues Mitglied schließt wieder, nach Programmende nichts, alter Bericht nie.
- [x] Datenbanktests für Werte, Vorhaben und Werkzeuge (`supabase/tests/program_views_tools.sql`, 19 Prüfungen).

### 2. Einrichten (Accelerator)
- [x] Ankreuzliste im Formular für Code und Einladung (`ProgramViewsPicker`), alles vorbelegt und einzeln abwählbar, mindestens ein Bereich.
- [x] Die Liste ist in der Code-Liste der Datenbank sichtbar (`list_team_program_codes`); eine Anzeige je Code in der Oberfläche fehlt noch.

### 3. Beitritt (Teilnehmende)
- [x] Das Bauteil „Das sieht …“ (`ProgramViewsNotice`) zeigt die genaue Liste, wer, bis wann und was nie dabei ist. Es steht beim Code, bei der Einladung (auch für die startende Person) und auf /programm (Migration 20270527120000).
- [ ] Rechtliche Prüfung des neuen Zustimmungstexts (Maria).

### 4. Accelerator-Bereich „Teams“
- [x] Liste aller Teams im Programm mit Klartext-Chips und Filtern (`/advisor/teams`), Menüpunkt „Teams“ in der Seitenleiste.
- [x] Teamseite mit Checkliste je Person (Tabelle Schritt × Person) und Stand der Werkzeuge (`/advisor/teams/[programId]`, Migration 20270528120000).
- [x] Person: „Das bist du“-Übersicht nur mit den angekreuzten Bereichen (`…/person/[userId]`).
- [x] Teamvergleich (bestehender Teambericht), Vorhaben-Vergleich (`…/vorhaben`, ohne Wege ins Founder Setup), Founder Setup (bestehende Programmseite).
- [x] Finanzierungs-Check, Check-in, Testprojekt je Paar (`…/werkzeuge`).
- [x] Im Browser gesehen (Desktop und Handy) mit Beispielprogramm.
- [x] Englisch im Browser gesehen (Teamliste, Teamseite, Beitritt am Handy, Programmseite): vollständig übersetzt.
- [ ] „Das bist du“ der Person: die Arbeitsweise-Sätze sind in der Advisor-Ansicht bewusst „an die Person gerichtet“ (du-Form); für den Accelerator evtl. neutral umformulieren.

### 5. „Für euer Programm noch zu tun“ (Teilnehmende)
- [x] Kasten auf /programm (nach der Zustimmung) und Kurzfassung auf der Startseite (nur solange etwas offen ist): nur die gewählten Schritte, Häkchen, direkter Weg zum offenen Schritt (Migration 20270529120000, `get_my_program_todo`, nur die eigenen Daten).
- [x] Schritte: Arbeitsweise, Teilen mit dem Team, Fähigkeiten, Stärken, Antrieb, Werte, Hintergrund, Sicht aufs Vorhaben, Freigeben für den Vorhaben-Vergleich. Fürs Team: Teamvergleich, Vorhaben-Vergleich, Founder Setup.
- [x] Hinweis „Das sieht euer Programm“ steht darunter (Bauteil aus Schritt 3), Programm verlassen bleibt auf der Seite.
- [x] Im Browser gesehen (Desktop, Handy, Startseite).
- [x] Englisch im Browser gesehen (Teamliste, Teamseite, Beitritt am Handy, Programmseite): vollständig übersetzt.

### 6. Prüfen
- [x] Sicherheitsdurchsicht (01.12.2026, Opus): zwei unabhängige Prüfungen (Datenbank, Seiten). Behoben in Migration 20270530120000 und den Seiten; jeder Fund hat einen Rückfall-Test (`supabase/tests/program_views_hardening.sql`, 16 Prüfungen):
  - ehemalige Mitglieder in Finanzierung/Check-in, Wiedereintritt mit alter Zustimmung, ungeteilte Vorhaben-Sicht, Coaches einer gesperrten Organisation, fremde Freigaben im Zugangszustand, Checkliste nach Programmende, Testprojekte aus anderem Zusammenhang, Hintergrund/Stärken weiter als zugesagt, Teamvergleich ohne Arbeitsweise, Neues-Team-Weg ohne Liste, stumme Fehlermeldung beim Einrichten, Protokoll mit Textfassung, Texte ("Das bist du", "sie").
- [x] Englisch im Browser gesehen (Teamliste, Teamseite, Beitritt am Handy, Programmseite): vollständig übersetzt.
- [ ] Rechtliche Prüfung der Zustimmungstexte (Maria).
- [ ] Durchgang mit dem echten Accelerator.
