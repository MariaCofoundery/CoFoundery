# Prüfliste: Freigabe- und Einwilligungstexte (Stand 30.11.2026)

Zusammengestellt aus den deutschen Textdateien der App. Zu jedem Text steht der Schlüssel (Datei und Pfad), damit Änderungen genau dort gemacht werden können. Die englischen Fassungen liegen unter `web/messages/en/`. Die Texte sind noch nicht juristisch geprüft.

## 1. Forschungseinwilligung

**researchConsent.json › notice**

- `eyebrow`: Forschung & Produktentwicklung
- `title`: Hilf uns, Zusammenarbeit in Founder-Teams besser zu verstehen.
- `body`: Wenn du möchtest, dürfen wir ausgewählte Antworten aus deinen Fragebögen und Angaben dazu, wie du sie ausfüllst (etwa Bearbeitungszeiten), pseudonymisiert für wissenschaftliche Forschung zur Zusammenarbeit in Gründerteams verwenden — auch außerhalb von Made2Found, etwa in einer Veröffentlichung. Freitexte, Namen und E-Mail-Adressen gehören nicht dazu.

Deine Teilnahme ist freiwillig. Du kannst Made2Found genauso nutzen, wenn du nicht teilnimmst, und du kannst sie jederzeit im Account beenden.
- `error`: Deine Auswahl konnte gerade nicht gespeichert werden. Bitte versuche es erneut.
- `later`: Später im Account entscheiden

**researchConsent.json › settings**

- `description`: Du entscheidest freiwillig, ob ausgewählte Antworten aus deinen Fragebögen und Angaben dazu, wie du sie ausfüllst, pseudonymisiert für wissenschaftliche Forschung verwendet werden dürfen — auch in Veröffentlichungen. Freitexte gehören nicht dazu.
- `withdrawal`: Nach dem Beenden speichern wir keine neuen Forschungsdaten mehr, und die noch dir zuordenbaren löschen wir.

Was sich nicht rückgängig machen lässt: Auswertungen, in denen deine Angaben bereits mit denen anderer zusammengefasst wurden. Aus einer Häufigkeit über hundert Menschen lässt sich dein Anteil nicht wieder herausrechnen, und was veröffentlicht wurde, bleibt veröffentlicht.
- `error`: Die Einstellung konnte gerade nicht geändert werden. Bitte versuche es erneut.
- `unreadable`: Wir konnten deinen gespeicherten Stand gerade nicht lesen. Hier steht deshalb „nicht aktiv“ — deine frühere Entscheidung ist davon nicht betroffen. Schau später noch einmal nach.
- `workstylePretest`: Forschung zum Arbeitsprofil: teilnehmen oder Einwilligung verwalten

## 2. Teamfreigabe der Arbeitsweise und Beitritt

**teams.json › teamShare**

- `body`: Damit ihr euren gemeinsamen Bericht nutzen könnt, sehen die Mitglieder dieses Teams deine Arbeitsweise und deine Angaben zu Fähigkeiten und Verantwortung. Das gilt auch für Personen, die später zu diesem Team dazukommen. Forschungsantworten, FIND und Advisor-Zugänge sind davon nicht betroffen.
- `activeTitle`: Für dieses Team freigegeben
- `activeBody`: Die Mitglieder dieses Teams – auch Personen, die später dazukommen – sehen deine Arbeitsweise und deine Angaben zu Fähigkeiten und Verantwortung, bis du die Freigabe zurücknimmst. Forschungsantworten, FIND und Advisor-Zugänge sind davon nicht betroffen.
- `ventureNote`: Deine Antworten zum Vorhaben sehen die Mitglieder, sobald du sie abgibst – dafür braucht es keine eigene Freigabe.
- `legacy`: Du hast deine Arbeitsweise bisher einzeln mit allen Mitgliedern geteilt. Mit der Teamfreigabe gilt das auch für deine Angaben zu Fähigkeiten und Verantwortung und für Personen, die später dazukommen.
- `revokeExplain`: Wenn du die Freigabe zurücknimmst, ist euer aktueller Teambericht für alle nicht mehr verfügbar, bis du wieder teilst. Was die anderen schon gesehen haben, lässt sich nicht zurückholen.
- `savedOn`: Gespeichert: Du teilst jetzt mit diesem Team.
- `savedOff`: Gespeichert: Die Freigabe für dieses Team ist zurückgenommen.
- `error`: Das hat nicht geklappt. Bitte versuch es noch einmal.

**invite.json › join**

- `revokedDescription`: Diese Einladung wurde widerrufen.

## 3. Freigabe von Stärken und Antrieb ans Team

**teams.json › strengthsShare**

- `pageText`: Persönliches im Team: was jede Person von sich freigegeben hat. Nebeneinander, nicht gegeneinander. Keine Wertung und keine Zahl.
- `title`: Meine Stärken und mein Antrieb im Team
- `onText`: Dein Team sieht deine bestätigten Stärken und Aussagen zum Antrieb. Das gilt auch für Personen, die später ins Team kommen, bis du es ausschaltest.
- `offText`: Nur du siehst deine Stärken und deinen Antrieb. Schalte es ein, wenn dein Team sie sehen soll.
- `separate`: Das ist eine eigene Freigabe. Arbeitsweise, Fähigkeiten, Find, Advisor und Forschung bleiben davon unberührt. Du kannst sie jederzeit ausschalten, sofort.
- `savedOn`: Geteilt. Dein Team sieht jetzt deine Stärken und deinen Antrieb.
- `savedOff`: Nicht mehr geteilt. Dein Team sieht nichts mehr davon.
- `error`: Das hat gerade nicht geklappt. Bitte versuche es gleich noch einmal.
- `noContent`: Du hast noch nichts bestätigt, deshalb gäbe es noch nichts zu sehen.
- `startInterview`: Stärken-Gespräch starten →
- `emptyTitle`: Noch hat niemand etwas geteilt
- `emptyText`: Das ist in Ordnung. Teilen ist freiwillig, und jede Person entscheidet selbst. Wer teilt, erscheint hier.
- `cardText`: Was jede Person freigibt, nebeneinander.

**capability.json › freigaben**

- `text`: So ist es gerade eingestellt. Jede Freigabe gilt nur für sich, keine zieht eine andere nach. Nichts davon ist zu Beginn an.
- `rows.photo.title`: Dein Bild für eingeloggte Mitglieder
- `rows.photo.on`: Mitglieder sehen dein Foto
- `rows.photo.off`: Nicht sichtbar, andere sehen deine Initialen
- `rows.linkedin.contacts`: Nur Kontakte, mit denen du schon im Gespräch bist
- `rows.capability.private`: Privat: niemand sieht deine Bereiche
- `rows.capability.areas_depth_on_contact`: Bereiche sichtbar, Tiefe auf Kontakt
- `rows.matching.title`: Fähigkeiten für Find-Vorschläge nutzen
- `rows.align.title`: Arbeitsweise mit einem Team teilen
- `rows.align.text`: Du entscheidest pro Team, nie vorab.
- `rows.find.active`: Veröffentlicht für angemeldete Founder
- `rows.workstyle.title`: Arbeitsweise im Find-Profil zeigen
- `rows.workstyle.on`: Andere sehen Hinweise zu deiner Arbeitsweise
- `rows.connect.members`: Für Connect-Mitglieder sichtbar
- `rows.suggest.title`: Anderen vorgeschlagen werden
- `rows.suggest.on`: Du wirst in „Für dich“ vorgeschlagen
- `rows.suggest.off`: Du wirst nicht vorgeschlagen
- `never`: Nie sichtbar: deine private Suche, deine einzelnen Antworten, Team-, Advisor- und Forschungsdaten.

## 4. Vorhaben-Abgleich (Teamvergleich)

**ventureBeta.json › share**

- `shared`: Für den Teamvergleich freigegeben
- `explain.p1`: Dein freigegebener Durchlauf kann erst im gemeinsamen Vergleich erscheinen, wenn alle aktuellen Teammitglieder ihren Durchlauf ebenfalls abgegeben und freigegeben haben.
- `explain.p2`: Vorher sieht niemand deine Antworten im Teamvergleich.
- `explain.p3`: Du kannst die Freigabe jederzeit zurücknehmen.
- `explain.p4`: Die Freigabe gilt nur für diesen Durchlauf. Wenn du später neu antwortest, entscheidest du neu. Betragsfelder „nur für dich“ erscheinen nie im Teamvergleich.
- `action`: Für den Teamvergleich freigeben
- `revokeConfirm`: Wenn du die Freigabe zurücknimmst, kann der gemeinsame Vergleich für das Team vorübergehend nicht mehr angezeigt werden. Deine eigenen Antworten bleiben für dich sichtbar.
- `on`: Du hast diesen Durchlauf für den Teamvergleich freigegeben.
- `off`: Die Freigabe ist zurückgenommen. Dein Durchlauf ist wieder nur für dich.
- `missing`: Für den gemeinsamen Vergleich fehlen noch Voraussetzungen.
- `ready`: Der gemeinsame Vergleich ist bereit.
- `openCompare`: Gemeinsamen Vergleich ansehen
- `olderActive`: Eine frühere Fassung von dir ist weiterhin für den Teamvergleich freigegeben. Diese neuere Fassung ist nur für dich, bis du sie ausdrücklich freigibst.

**ventureTradeoffs.json**

- `flow.privacyNote`: Nur für dich. Beim Abgeben wird nichts geteilt. Erst danach entscheidest du, ob dein Team diesen Durchlauf im Vergleich sehen darf.
- `share.revokeConfirm`: Wenn du die Freigabe zurücknimmst, kann der gemeinsame Vergleich für das Team vorübergehend nicht mehr angezeigt werden. Deine eigenen Antworten bleiben für dich sichtbar.
- `share.off`: Die Freigabe ist zurückgenommen. Dein Durchlauf ist wieder nur für dich.
- `share.explain.p3`: Du kannst die Freigabe jederzeit zurücknehmen.
- `share.explain.p4`: Die Freigabe gilt nur für diesen Durchlauf. Wenn du später neu antwortest, entscheidest du neu.
- `share.olderActive`: Eine frühere Fassung von dir ist weiterhin für den Teamvergleich freigegeben. Diese neuere Fassung ist nur für dich, bis du sie ausdrücklich freigibst.
- `team.completed`: Du hast abgeschlossen. Dein Durchlauf ist nur für dich sichtbar.

## 5. FIND / Entdecken

**find.json › workstyle**

- `SIMILAR_PATTERN`: In den vergleichbaren Situationen beschreibt ihr ähnliche Vorgehensweisen. Welche Erfahrungen stehen dahinter?
- `DISCUSSION_POINT`: In den vergleichbaren Situationen setzt ihr unterschiedliche Schwerpunkte. Sprecht darüber, wann welches Vorgehen hilfreich ist.
- `unavailable`: Hier gibt es noch keine freigegebenen, ausreichend vergleichbaren Angaben zur Arbeitsweise. Das ist keine Bewertung dieser Person.
- `consentTitle`: Meine Arbeitsweise für FIND verwenden
- `consentText`: Wenn du zustimmst, verwendet FIND deine aktuellen produktfähigen Workstyle-Antworten für beschreibende Gesprächsimpulse. Andere Founder sehen nur diese abgeleiteten Hinweise, keine Rohantworten. Es gibt keine Kompatibilitätszahl und kein Ranking nach Arbeitsweise. Beide Personen müssen diese Nutzung erlauben.
- `separate`: Diese freiwillige Freigabe gilt nur für FIND. Sie ist unabhängig von Teamfreigaben, Advisor-Zugriff und Forschungseinwilligung. Forschungs- und Candidate-Antworten bleiben ausgeschlossen. Du kannst jederzeit widerrufen; danach werden keine neuen Hinweise ausgeliefert.
- `disabled`: FIND-Nutzung nicht erlaubt
- `loadError`: Freigabestatus konnte nicht geladen werden.
- `saved`: FIND-Freigabe gespeichert.
- `error`: Die Änderung konnte nicht gespeichert werden. Bitte erneut versuchen.
- `profile`: Meine Arbeitsweise ansehen

**discovery.json**

- `detail.intro.acceptedText`: Ihr habt beide Interesse an einem Kennenlernen. Ihr könnt jetzt ein Gespräch beginnen. Wenn ihr gemeinsam weitergehen möchtet, öffnet ihr – nach Zustimmung von euch beiden – einen gemeinsamen Teambereich.
- `matchingPreparation.feedback.matchingStartRequested`: Anfrage gesendet. Die andere Person muss noch zustimmen.
- `matchingPreparation.feedback.otherParticipantRequested`: Die andere Person hat bereits angefragt. Du kannst jetzt zustimmen.
- `matchingPreparation.feedback.selfConfirmationForbidden`: Die andere Person muss noch zustimmen.
- `matchingPreparation.feedback.confirmationNotAllowed`: Du kannst diesem gemeinsamen Schritt aktuell nicht zustimmen.
- `matchingPreparation.feedback.confirmationFailed`: Deine Zustimmung konnte gerade nicht gespeichert werden.
- `matchingPreparation.feedback.confirmationIncomplete`: Ihr müsst beide zustimmen, bevor es weitergeht.
- `matchingPreparation.states.confirmationRequestedText`: {name} muss noch zustimmen.
- `matchingPreparation.states.confirmText`: Wenn du zustimmst, könnt ihr euren gemeinsamen Teambereich öffnen.
- `matchingPreparation.states.startedText`: Mit deiner Anfrage stimmst du zu, gemeinsam weiterzugehen. Die andere Person muss ebenfalls zustimmen.
- `matchingPreparation.states.startText`: Wenn ihr beide möchtet, öffnet ihr einen gemeinsamen Teambereich. Dafür müsst ihr beide zustimmen.
- `matchingPreparation.steps.awaitingSecondConfirmation`: Die Zustimmung der anderen Person fehlt noch

## 6. Fähigkeiten (Capability) für Matching

**capability.json › matchingPermission**

- `title`: Fähigkeiten für Vorschläge verwenden
- `body`: Made2Found darf deine Angaben zu Fähigkeiten, Erfahrung und gewünschter Verantwortung nutzen, um relevantere Founder vorzuschlagen. Das ändert nicht, wer deine Fähigkeiten sehen kann.
- `revocable`: Du kannst diese Freigabe jederzeit wieder ausschalten.
- `emptyNotice`: Vorschläge nutzen bisher deine FIND-Angaben. Du kannst Fähigkeiten ergänzen – freiwillig.
- `error`: Die Einstellung konnte gerade nicht gespeichert werden. Bitte versuche es erneut.

## 7. Advisor: Person, Team-Review, Programm, Organisation

**account.json › teamReview**

- `title`: Gemeinsam angesehen werden
- `text`: Manchmal möchte jemand nicht nur dich ansehen, sondern dich zusammen mit anderen — wie ihr zueinander steht. Das ist eine Aussage über euch alle, deshalb wird jede und jeder einzeln gefragt, und sie entsteht erst, wenn alle zugestimmt haben.
- `whatItMeans`: Zu sehen wäre, wie eure Angaben nebeneinander aussehen — wer welche Bereiche verantworten möchte und wo ihr euch überschneidet. Deine Antworten aus dem Fragebogen bleiben dabei bei dir.
- `revokeMeaning`: Aussteigen kannst du jederzeit, auch nach deiner Zustimmung. Es beendet die gemeinsame Auswertung für alle — sie besteht ja gerade darin, dass eure Angaben zusammenkommen. Du nimmst damit niemandem etwas weg, worauf er ein Anrecht hätte.

**advisor.json › org**

- `membershipMeaning`: Wer hier Mitglied ist, sieht alles, was der Organisation freigegeben wurde. Endet die Mitgliedschaft, endet dieser Zugriff sofort — die Zustimmung der begleiteten Person bleibt aber bestehen, damit deine Nachfolge nicht neu fragen muss. Die begleiteten Personen können jederzeit sehen, wer hier Mitglied ist.
- `inviteNote`: Die Person bekommt eine Einladung per E-Mail und gehört erst dazu, wenn sie zustimmt. Die Rolle kannst du später ändern.{admin}

**advisor.json › teamProgram**

- `statusWaiting`: wartet auf Zustimmung ({approved} von {total})
- `pageNew`: Du bist beigetreten. Alle anderen im Team müssen hier ebenfalls zustimmen, erst dann ist das Programm aktiv. Sag ihnen Bescheid.
- `meaning`: Zustimmen heißt: Die Organisation (Inhaber und Bezugspersonen) sieht, was dein Team ins Programm einträgt, und die gemeinsam bestätigten Vereinbarungen im Founder Setup, nur lesend. Arbeitsweisen und Team-Review bleiben getrennte Freigaben und werden dadurch nicht geöffnet. Die Organisation trägt außerdem ein, ob euer Team an Programmveranstaltungen teilgenommen hat; ihr seht euren Eintrag. Eure Zusagen zu Veranstaltungen sieht sie mit Namen. Nutzt die Organisation Erfolge, tragen beide Seiten Sterne, Belohnungen und ein Gespräch zum Stand ein; du siehst alles zu deinem Team.
- `inviteJoin`: Zustimmen und Team anmelden
- `teamPageInactive`: Dieses Programm ist gerade nicht aktiv: Es fehlt die Zustimmung von jemandem im Team.
- `accessRequested`: angefragt, wartet auf Zustimmung
- `codesText`: Ein Team kann mit einem Code selbst beitreten. Jeder Code gilt für eine begrenzte Zahl Teams und läuft ab; du kannst ihn jederzeit sperren. Auch hier müssen alle im Team zustimmen.
- `soloText`: In diesem Team ist nur eine Person. Wenn das so gewollt ist, kannst du das Team als vollständig markieren. Es zählt dann für dich als aktiv. Die Zustimmung der Person bleibt Voraussetzung.
- `soloMarkedForTeam`: Dein Team ist als Ein-Personen-Team markiert. Kommt eine zweite Person dazu, müssen beide zustimmen.
- `setupNotIncluded`: Dieses Programm begann, bevor das Founder Setup Teil der Zustimmung war. Es ist hier deshalb nicht sichtbar.
- `meaningWithoutSetup`: Zustimmen hieß: Die Organisation sieht, was dein Team ins Programm einträgt. Arbeitsweisen, Founder Setup und Team-Review bleiben getrennte Freigaben und werden dadurch nicht geöffnet.
- `learningAudienceNote`: Ohne Haken ist das Modul ein Entwurf. Personen stehen nur hier, solange sie euch ihr Profil freigegeben haben. Nehmen sie die Freigabe zurück, ist das Modul für sie sofort weg. Wer es sieht, sieht nicht, wer sonst noch Zugang hat.
- `programsWaiting`: {count, plural, one {eins wartet auf Zustimmung} other {# warten auf Zustimmung}}
- `meaningWithReport`: Zustimmen heißt: Die Organisation (Inhaber und Bezugspersonen) sieht, was dein Team ins Programm einträgt, und die gemeinsam bestätigten Vereinbarungen im Founder Setup, nur lesend. Dazu gehört euer Teambericht zur Arbeitsweise, den die Organisation lesen kann, sobald alle im Team ihn mit dem Team teilen. Der Zugriff endet mit dem Programm, wenn sich euer Team ändert oder wenn jemand ihn beendet. Weitere Berichte und Einzelantworten bleiben getrennte Freigaben. Die Organisation trägt außerdem ein, ob euer Team an Programmveranstaltungen teilgenommen hat; ihr seht euren Eintrag. Eure Zusagen zu Veranstaltungen sieht sie mit Namen. Nutzt die Organisation Erfolge, tragen beide Seiten Sterne, Belohnungen und ein Gespräch zum Stand ein; du siehst alles zu deinem Team.
- `meaningReportOnly`: Zustimmen heißt: Die Organisation (Inhaber und Bezugspersonen) sieht, was dein Team ins Programm einträgt, und euren Teambericht zur Arbeitsweise, nur lesend. Sie liest ihn, sobald alle im Team ihn mit dem Team teilen. Der Zugriff endet mit dem Programm, wenn sich euer Team ändert oder wenn jemand ihn beendet. Das Founder Setup und weitere Berichte bleiben getrennte Freigaben.
- `includesTeamReportHint`: Die Teams sehen das vorher ausdrücklich im Zustimmungstext. Wer nicht zustimmt, ist nicht dabei. Ohne Haken bleibt der Teambericht eine eigene Team-Review.

**teams.json › setup**

- `advisorAccess.description`: Der Advisor kann ausschließlich eure gemeinsam bestätigten Founder-Setup-Inhalte lesen. Arbeitsnotizen, Gespräche, offene Vorschläge, Alignment-Vertiefungen und das Commitment Lab bleiben privat. Die Freigabe ist jederzeit widerrufbar.
- `advisorAccess.pending`: Die Zustimmung aller aktuellen Founder ist noch nicht vollständig.
- `advisorView.accessStatuses.pending`: Freigabe wartet auf Zustimmung
- `items.company_sale.orientation`: Käufer wollen oft alles oder nichts. Dann stellt sich die Frage, ob eine Person gegen den Willen der anderen verkaufen darf, ab welchem Preis ihr zustimmt und wie der Erlös verteilt wird. Verträge regeln das häufig über eine Mitverkaufspflicht (Drag-along) und ein Mitverkaufsrecht (Tag-along). Redet darüber, bevor ein Angebot da ist, und lasst die Formulierung prüfen.

## 8. Connect / Sichtbarkeit

**connect.json › highlightPrompt**

- `body`: Ganz oben in Connect zeigen wir drei Highlights. Sie werden zufällig gezogen, von uns empfohlen oder sind bezahlt, und jede Karte sagt dazu, warum sie dort steht. Darf dein Profil oder dein Projekt dabei sein?
- `label`: Ja, ich bin dafür offen, als Highlight gezeigt zu werden.
- `hint`: Wenn du das nicht möchtest, nimm das Häkchen raus. Du kannst es jederzeit in deinem Connect-Profil ändern.

**connect.json**

- `problems.visibilityPreviewItems`: Dein Titel, deine Beschreibung, Themen, Orte und dein Name. Nicht draußen: die Ansätze anderer Menschen, die Bestätigungen und wer sich gemeldet hat – dafür liegt uns keine Einwilligung der jeweiligen Personen vor.
- `resources.text`: Aus Einträgen, die du ausdrücklich hast lesen lassen, schlägt ein KI-Modell vor, welche Zugänge du mitbringst – Menschen, die du kennst, Orte, an die du herankommst, Dinge, die du anbieten kannst. Jeder Vorschlag zeigt die Stelle, auf die er sich stützt, und kann falsch oder unvollständig sein. Nichts davon gilt, bevor du zustimmst.
- `resources.privateNote`: Sichtbar ist das bisher nur für dich. Ob und wo diese Angaben einmal in deinem Profil erscheinen, entscheidest du später ausdrücklich.
- `lifecycle.leaveConsequences`: Dein CONNECT-Profil verschwindet aus der Suche. Aktive Listings werden zurückgezogen, Probleme zurückgezogen und Venture-Darstellungen verborgen. Eigene Arbeitsräume werden archiviert; aus fremden Arbeitsräumen trittst du aus. Ausstehende Workspace-Einladungen an dich und zu deinen Räumen werden widerrufen, offene Kontaktanfragen beendet und CONNECT-Suchbenachrichtigungen ausgeschaltet. Bestehende Gespräche bleiben als Verlauf erhalten; neue CONNECT-Kommunikation ist bis zur Rückkehr gesperrt. Founder-, ALIGN- und FIND-Daten sowie dein Account bleiben erhalten. Eine Rückkehr veröffentlicht nichts automatisch. Eigene Lösungsansätze werden zurückgezogen und eigene Interessen entfernt.
- `highlightAdmin.noConsentHint`: Die Person hat das Highlight-Häkchen nicht gesetzt. Der Platz wird erst gezeigt, wenn sie zustimmt. Frag sie am besten vorher.
- `recommendations.mine.previewNote`: Angezeigt werden nur dein Name, deine Kurzzeile aus Connect und der Kommentar. Erst nach deiner Zustimmung und der Prüfung durch das Team ist es zu sehen.
- `recommendations.mine.createdConsent`: Abgeschickt. Die Person wird gefragt. Bis zur Zustimmung ist die Empfehlung nirgends sichtbar.
- `recommendations.give.afterPerson`: Bis zur Zustimmung ist die Empfehlung nirgends sichtbar.
- `thanks.privateNote`: Dieser Dank ist nur für dich geschrieben.

## 9. Konto und Dashboard

**dashboard.json**

- `tasks.items.relationshipAdvisor.text`: Für {context} wartet eine Advisor-Freigabe auf deine Zustimmung.
- `tasks.items.setupAdvisor.text`: Deine Zustimmung zur Freigabe ausschließlich bestätigter Founder-Setup-Inhalte fehlt noch.
- `account.delete.outlivesIrreversible`: Anonym heißt: Dein Name wird unwiderruflich vom Text getrennt. Wir können ihn danach nicht mehr dir zuordnen – und du kannst ihn nicht mehr ändern oder zurückholen.
- `participantInvite.validation.consent`: Bitte bestätige die Einwilligung zur Nutzung der E-Mail-Adresse.
- `sentInvitationLink.status.revoked`: Link nicht mehr verfügbar: Einladung widerrufen.

**account.json**

- `personAccess.invitePage.whatHappens`: Wenn du annimmst, entsteht in deinem Konto eine Anfrage je Bereich. Sichtbar wird erst etwas, wenn du dort einzeln zustimmst – und du kannst jeden Zugang jederzeit zurücknehmen.
- `teamReview.revokeMeaning`: Aussteigen kannst du jederzeit, auch nach deiner Zustimmung. Es beendet die gemeinsame Auswertung für alle — sie besteht ja gerade darin, dass eure Angaben zusammenkommen. Du nimmst damit niemandem etwas weg, worauf er ein Anrecht hätte.

