-- Workshop-Portfolio 2027: acht Themenwelten statt fuenf (Redaktionsfassung vom 28.12.2026, von Maria).
--
-- - Bereiche: identity, courage (vorher visibility), action, cofounder, team, decision, resilience, leadership -
--   in dieser Reihenfolge zeigt die Seite sie.
-- - Alle 41 Workshops mit Marias Texten: Titel, Schwerpunkt, Uebung (summary), "Darum geht es" (body, drei Absaetze).
--   Die Nummern folgen dem neuen Katalog, die Kurznamen bleiben, damit gespeicherte Links weiter gehen. Zwei neue
--   Workshops (11, 13). Die fruehere Nr. 30 ist in "Preisgespraech ohne Entschuldigung" aufgegangen: archiviert, nicht
--   geloescht (Anfragen koennten an ihr haengen; next.config.mjs leitet den alten Link um).
-- - Die Ablaufkarte je Workshop steht nur in internal_note - nie oeffentlich, nie an Mitglieder.
-- - Einstiege (featured): je Welt zwei, wie in der Fassung markiert.
-- - Veroeffentlicht werden nur sechs (Maria: "wirklich nur ein paar"); alle anderen sind Entwurf. Ob sie draussen zu
--   sehen sind, entscheiden weiter die Schalter offers_visible (App) und offers_public (Website) im Admin.

alter table public.m2f_offers drop constraint m2f_offers_area_check;

create or replace function public.m2f_offer_area_keys()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['identity', 'courage', 'action', 'cofounder', 'team', 'decision', 'resilience', 'leadership']::text[] $$;

update public.m2f_offers set area = 'courage' where area = 'visibility';

alter table public.m2f_offers add constraint m2f_offers_area_check
  check (area is null or area = any (public.m2f_offer_area_keys()));

insert into public.m2f_offers (number, slug, area, title, focus, summary, body, audience, internal_note, featured)
values
  (1, 'wuerdest-du-mit-dir-selbst-gruenden', 'identity', 'Würdest du mit dir selbst gründen?', 'Selbstbild, Erwartungen und Selbstwirksamkeit',
   'Schreib eine Suchanzeige für eine Person, mit der du gründen möchtest, und bewirb dich anschließend selbst. Halte in deinem Founder Manual fest, was du mitbringst, brauchst und wie andere gut mit dir arbeiten können.',
   'Du hast vielleicht eine ziemlich genaue Vorstellung davon, wie dein idealer Co-Founder sein sollte. Verlässlich, mutig, empathisch und bitte auch noch gut organisiert. Aber was würde eigentlich in einer Suchanzeige stehen, wenn du selbst die Person wärst, die gesucht wird?

In der Gründung treffen unser Selbstbild, unsere Erwartungen an andere und unsere tatsächlichen Verhaltensweisen aufeinander. Gerade unter Druck kann sich zeigen, dass Dinge, die uns wichtig sind, im Alltag gar nicht so leicht umzusetzen sind. Das macht uns nicht ungeeignet, aber es lohnt sich, genauer hinzuschauen.

Du lernst, deine Ressourcen und Bedürfnisse differenziert einzuordnen. In deinem persönlichen Founder Manual hältst du fest, wie du arbeitest, was dich unterstützt und welche Absprachen du von Anfang an treffen möchtest.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 1): Eigene Stärken, Grenzen und beobachtbare Arbeitsgewohnheiten konkretisieren. Material: Bewerbungsbogen, Founder Manual. 90: Suchanzeige + Selbstabgleich. 240: Beispiele, Fremdperspektive freiwillig, Manual und Gesprächsprobe. Begleitung: zwei echte Absprachen testen und nachbesprechen; kein Persönlichkeitsprofil/Matching-Score.', true),
  (2, 'wessen-stimme-pitcht-da-eigentlich-mit', 'identity', 'Wessen Stimme pitcht da eigentlich mit?', 'Impostor-Erleben und innere Ansprüche',
   'Notiere einen Anspruch, den du vor einem wichtigen Gespräch an dich stellst. Prüfe, welche Belege und Fähigkeiten du tatsächlich mitbringst, und übersetze den Anspruch in eine hilfreiche Vorbereitung auf eine kritische Frage.',
   'Du bereitest dich gut vor, hast Erfahrung und kannst erklären, was du tust. Trotzdem kommt vor dem nächsten Pitch dieser kleine Gedanke: Hoffentlich merkt niemand, dass ich vielleicht doch nicht so kompetent bin, wie alle denken.

Impostor-Erleben beschreibt unter anderem die Schwierigkeit, eigene Leistungen als solche anzuerkennen. Es ist keine Diagnose und kann auch durch abwertende Erfahrungen oder unfaire Erwartungen im Umfeld beeinflusst werden. Wir schauen deshalb nicht nur auf deine Gedanken, sondern auch auf die Situation, in der sie entstehen.

Du entwickelst eine ehrliche, belastbare Grundlage für deinen Auftritt: Was kannst du belegen, was weißt du noch nicht und wie möchtest du damit umgehen? So kannst du kompetent auftreten, ohne dir Perfektion abzuverlangen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 24): Anspruch vs. Beleg vs. reale Hürde unterscheiden. Material: Evidenzblatt, Fragenkarten. 90: eine kritische Frage. 240: Stärkenbelege, Rollenspiel, hilfreiche Alternativen. Begleitung: drei Gesprächserfahrungen reflektieren. Diskriminierung nicht individualisieren.', true),
  (3, 'wir-gruenden-nicht-alle-aus-demselben-grund', 'identity', 'Wir gründen nicht alle aus demselben Grund', 'Gründungsmotive und Zielkonflikte',
   'Verteile zehn Punkte auf deine aktuellen Gründungsmotive und ergänze eigene. Wähle eine Entscheidung, bei der zwei deiner wichtigsten Motive miteinander kollidieren, und formuliere eine Priorität für diese Situation.',
   'Mehr Freiheit, finanzielle Sicherheit, etwas Sinnvolles aufbauen und endlich selbst entscheiden. Klingt alles wunderbar, bis ein Auftrag genau die Freiheit kostet, wegen der du eigentlich gegründet hast.

Unsere Motive müssen nicht widerspruchsfrei sein. Schwierig wird es, wenn wir sie nicht kennen und gleichzeitig versuchen, allen gerecht zu werden. Auch in einem Team kann dieselbe Entscheidung ganz unterschiedliche Ziele berühren.

Du machst sichtbar, was dich antreibt und wo du gerade Abstriche akzeptieren möchtest. Daraus entwickelst du Kriterien, an denen du deine nächsten Entscheidungen messen kannst, statt erst hinterher zu merken, dass du eigentlich etwas ganz anderes wolltest.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 5): Motivkonflikt erkennen und Ausnahmen explizit machen. Material: Motivkarten, Entscheidungsmatrix ohne Bewertung. 90: eine Priorität. 240: zwei Szenarien und Teamvergleich. Begleitung: Entscheidung dokumentieren und Motive bei Review neu gewichten.', false),
  (4, 'the-founder-within', 'identity', 'The Founder Within – Wer bist du jenseits deiner Rolle?', 'Unternehmerische Identität und Selbstwert',
   'Stell dich vor, ohne deinen Job, deinen Umsatz oder dein Unternehmen zu erwähnen. Zeichne anschließend eine persönliche Rollenlandkarte und halte fest, welcher Teil deines Lebens auch in einer intensiven Gründungsphase Raum behalten soll.',
   'Wenn du dich seit Monaten vor allem mit deinem Unternehmen beschäftigst, kann es passieren, dass die Frage nach deinem Wohlbefinden plötzlich dieselbe ist wie die nach deinen Geschäftszahlen. Ein guter Monat fühlt sich dann persönlich gut an. Ein schlechter Monat leider auch ziemlich persönlich schlecht.

Dein Unternehmen kann ein wichtiger Teil deiner Identität sein, ohne alles über dich aussagen zu müssen. In diesem Workshop geht es darum, Unterschiedliches nebeneinander stehen zu lassen: dein Engagement, deinen Ehrgeiz, deine Beziehungen und das, was dir unabhängig vom Erfolg wichtig ist.

Du erarbeitest eine Rollenlandkarte und eine konkrete Vereinbarung mit dir selbst, wie du neben der Gründung auch andere Bereiche deines Lebens bewusst pflegen kannst.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 18): Identitätsanteile und Quellen von Anerkennung benennen, keine Diagnostik. Material: Rollenlandkarte, Wochenkalender. 90: Map und Zeitanker. 240: Rollenkonflikte, Ressourcen, Kalenderexperiment. Begleitung: Zeitanker prüfen und anpassen.', false),
  (5, 'die-anderen-sind-schon-viel-weiter', 'identity', 'Die anderen sind schon viel weiter', 'Sozialer Vergleich und Erfolgskriterien',
   'Lege eine öffentliche Erfolgsmeldung neben deinen eigenen Wochenbericht. Markiere, welche Informationen dir für einen fairen Vergleich fehlen, und definiere zwei Fortschrittskriterien, die zur aktuellen Phase deiner Gründung passen.',
   'Jemand hat gerade die nächste Finanzierungsrunde verkündet, jemand anderes die ersten hundert Kund:innen, und du sitzt da und feilst zum dritten Mal am selben Angebot. Es ist erstaunlich leicht, sich in diesem Moment plötzlich ziemlich weit hinten zu fühlen.

Was wir von anderen sehen, ist jedoch meist nur ein Ausschnitt. In Vergleichen fehlt häufig der Kontext: Ressourcen, Zeit, Ausgangslage und auch die Versuche, die nicht funktioniert haben. Das heißt nicht, dass du nichts von anderen lernen kannst. Aber du brauchst einen eigenen Maßstab.

Wir sortieren Inspiration, hilfreiche Orientierung und unnötigen Druck auseinander. Du legst fest, woran du deinen tatsächlichen Fortschritt erkennst und was du beim nächsten Vergleich bewusst anders machst.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 31): Vergleichsmaßstab und relevante Benchmarks unterscheiden. Material: anonymisierte Posts, Wochenblatt. 90: zwei Kriterien. 240: unterschiedliche Gründungsphasen und Lernvergleich. Begleitung: wöchentliche Fortschrittsmessung.', false),
  (6, 'preisgespraech-ohne-entschuldigung', 'courage', 'Preisgespräch ohne Entschuldigung', 'Preisangst, Verhandlung und vorweggenommene Ablehnung',
   'Markiere in einer Angebotsmail Zugeständnisse, um die niemand gebeten hat. Nenne in einem Rollenspiel deinen Preis, lass die Pause stehen und reagiere auf eine Budgetgrenze mit einer passenden Veränderung des Leistungsumfangs.',
   'Manchmal sinkt der Preis schon, bevor überhaupt jemand danach gefragt hat. Du schickst ein Angebot ab und bietest vorsichtshalber noch einen Rabatt an, legst etwas obendrauf oder erklärst ausführlich, warum du so viel verlangst. Schon interessant, wie viel eine mögliche Absage kosten kann.

Die Angst, einen Auftrag zu verlieren oder unverschämt zu wirken, kann unsere Verhandlungsentscheidungen beeinflussen. Wir schauen uns an, wo du bewusst entgegenkommst und wo du eigentlich versuchst, eine unangenehme Reaktion vorwegzunehmen.

Du formulierst deinen Preis verständlich, entwickelst Alternativen für unterschiedliche Budgets und übst, freundlich und klar bei deinem Angebot zu bleiben. Du gehst mit einem Gesprächsleitfaden und deinen eigenen Verhandlungsgrenzen nach Hause.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 27): Vorauseilende Rabatte, Wertargument und Umfangsvariation getrennt trainieren. Material: Musterangebote, Preisuntergrenze aus eigener Kalkulation. 90: zwei Verhandlungsrunden. 240: Angebot, Rolle, Einwände, Ergebnis. Begleitung: echte Verhandlungen anonymisiert auswerten. Keine Umsatzgarantie. (Vereint die frühere Nr. 30 „Wie viel Rabatt kostet dich die Angst vor einem Nein?“.)', true),
  (7, 'der-pitch-der-sich-nach-dir-anhoert', 'courage', 'Der Pitch, der sich nach dir anhört', 'Authentische Kommunikation und Selbstwirksamkeit',
   'Teste drei unterschiedliche Einstiege für dein Angebot. Lass Zuhörende anschließend ohne Stichworte wiedergeben, was sie verstanden haben und worauf sie neugierig geworden sind. Wähle die Version, die verständlich ist und sich für dich stimmig anfühlt.',
   'Du kennst die typische Pitch-Dramaturgie, vielleicht hast du schon hundert Varianten davon gehört. Aber sobald du selbst vorne stehst, klingt das Ganze plötzlich ein bisschen wie jemand anderes. Und so überzeugend, wie es sein sollte, fühlt es sich auch nicht an.

Ein überzeugender Auftritt muss keine Show sein. Wenn du gleichzeitig verständlich sein, eine bestimmte Rolle erfüllen und keine Unsicherheit zeigen möchtest, kann das ganz schön viel Aufmerksamkeit binden. Deshalb arbeiten wir an dem, was du wirklich sagen möchtest, und testen, was bei anderen ankommt.

Du entwickelst einen Einstieg, eine klare Botschaft und eine Antwort auf eine kritische Frage, die du auch außerhalb eines Proberaums verwenden kannst. Feedback bezieht sich auf Verständlichkeit, nicht auf deinen Wert als Person.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 28): Verständlichkeit durch Wiedergabe prüfen. Material: 3 Einstiege, Feedbackbogen. 90: 3×60 Sekunden; 240: Storyline, Einwände, Zweitversuch; Begleitung: überarbeitete Pitches. Keine Aufzeichnung ohne separates Okay; Annett Möller nur nach Zusage.', true),
  (8, 'wenn-das-nein-haengen-bleibt', 'courage', 'Wenn das Nein hängen bleibt', 'Ablehnung und Emotionsregulation',
   'Markiere in einer beispielhaften Absage, was wirklich gesagt wurde und was du selbst ergänzt hast. Entscheide, ob Nachfragen, Nachbessern oder Abschließen sinnvoll ist, und formuliere deine nächste Antwort.',
   'Du bekommst eine Absage und liest sie noch dreimal. Eigentlich steht da nur, dass gerade kein Budget da ist. In deinem Kopf ist daraus vielleicht schon geworden, dass dein Angebot nicht gut genug ist.

Ablehnung kann uns treffen, gerade wenn wir selbst so viel in das stecken, was wir anbieten. Trotzdem sind eine Absage, die Bewertung deines Angebots und die Bewertung deiner Person nicht dasselbe. Wir nehmen uns Zeit, die tatsächlichen Informationen von unseren Interpretationen zu trennen.

Du entwickelst einen Umgang mit Absagen, der Raum für Enttäuschung lässt und zugleich dabei hilft, sinnvolle nächste Schritte zu wählen. Dazu gehört auch, ein Nein stehen lassen zu können.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 19): Fakten, Interpretation, Handlung trennen. Material: fiktive Absagemails, Antwortbogen. 90: ein Fall; 240: eigene optionale Fälle, drei Antwortstrategien; Begleitung: Feedback aus sicheren realen Gesprächen prüfen.', false),
  (9, 'mikro-an-ausrede-aus', 'courage', 'Mikro an, Ausrede aus', 'Öffentlichkeit und Umgang mit kritischen Fragen',
   'Übe ein kurzes Interview mit einer fairen, unangenehmen Rückfrage. Antworte einmal in 20 Sekunden und einmal ausführlicher. Entscheide, welche Botschaft du behalten möchtest und welche Frage du nicht beantworten musst.',
   'Ein Podcast, ein Panel oder ein Interview wäre eigentlich eine tolle Gelegenheit. Und dann kommt dieses Gefühl, dass du erst noch mehr wissen, mehr üben oder endlich die perfekte Antwort auf jede mögliche Frage haben müsstest.

Öffentliche Gespräche bringen eine gewisse Unvorhersehbarkeit mit. Wir lassen diese Unsicherheit bewusst in einem geschützten Rahmen zu, statt dir ein Skript für jede denkbare Situation zu schreiben. Dazu gehört auch, Fragen abzugrenzen oder ehrlich zu sagen, was du noch nicht weißt.

Du übst Antworten, Übergänge und Grenzen in einem kleinen Interviewsetting und nimmst eine persönliche Vorbereitung für deinen nächsten Auftritt mit.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 29): Übung: Antwort, Pause, Brückensatz, Grenze. Material: Interviewkarten. 90: zwei Interviews; 240: Publikumssituationen und Rückfragen; Begleitung: konkrete Auftritte vorbereiten/nachbesprechen. Kamera und Aufnahme optional mit Zustimmung.', false),
  (10, 'muss-ich-meine-geschichte-erzaehlen-damit-ihr-kauft', 'courage', 'Muss ich meine Geschichte erzählen, damit ihr kauft?', 'Selbstoffenbarung und Grenzen der Sichtbarkeit',
   'Erzähle deine Gründungsgeschichte in zwei Fassungen: einmal mit einem privaten Detail deiner Wahl und einmal ohne. Oder arbeite mit einer fiktiven Geschichte. Wähle die Version, die du auch morgen noch guten Gewissens teilen möchtest.',
   'Persönliche Geschichten können Menschen berühren. Aber muss deine schwierigste Erfahrung wirklich in einen LinkedIn-Post, nur weil du damit vielleicht mehr Aufmerksamkeit bekommst? Und möchtest du auch noch in drei Jahren, dass diese Geschichte öffentlich zu finden ist?

Es gibt einen Unterschied zwischen Nähe und unfreiwilliger Selbstoffenbarung. Wir betrachten, was eine Geschichte für deine Zielgruppe verständlich macht, welche Rolle Privatsphäre dabei spielt und wo deine eigenen Grenzen liegen.

Du entwickelst eine stimmige Gründungsgeschichte und klare Kriterien dafür, was du öffentlich teilen möchtest. Auch die Menschen, die Teil deiner Geschichte sind, behalten dabei ihre eigenen Grenzen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 32): Narrative Relevanz vs. Privatsphäre klären. Material: Story-Canvas, Grenzen-Ampel ohne Bewertung. 90: zwei Fassungen; 240: Einwilligung, Beispiele, redaktioneller Test; Begleitung: Empfehlungen für 3 Inhalte. Kein Zwang zur Offenlegung.', false),
  (11, 'viel-gemacht-nichts-bewegt', 'action', 'Viel gemacht. Nichts bewegt.', 'Prokrastination, Vermeidung und Selbstregulation',
   'Schau dir deine letzte Arbeitswoche an und unterscheide zwischen Aufgaben, die dich beschäftigt haben, und solchen, die dein Unternehmen tatsächlich weitergebracht haben. Wähle eine aufgeschobene Aufgabe und entwickle einen ersten Schritt, der realistisch in deinen Alltag passt.',
   'Du hast dein Pitchdeck noch einmal überarbeitet, ein paar unglaublich wichtige Dinge auf deiner Website geändert und dich durch zahlreiche Tools geklickt. Und der Anruf bei deiner potenziellen ersten Kundin? Na ja, den machst du dann morgen …

Manchmal steckt hinter unserer Produktivität auch ein ziemlich geschicktes Ausweichmanöver. Gerade Aufgaben, bei denen wir mit Unsicherheit, Ablehnung oder unangenehmen Entscheidungen konfrontiert werden, schieben wir gerne vor uns her. Das hat nicht zwangsläufig etwas mit mangelnder Disziplin zu tun. Auch fehlende Ressourcen oder unklare Prioritäten können dahinterstecken.

Wir schauen gemeinsam darauf, welche Situationen dich ins Ausweichen bringen und was dir dabei hilft, ins Handeln zu kommen. Du entwickelst einen konkreten Plan für eine Aufgabe, die wirklich etwas bewegen kann, ohne dich dafür ständig selbst unter Druck setzen zu müssen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, neu): Verhalten, kurzfristige Erleichterung und reale Hürden unterscheiden. Material: Wochenrückblick, Wenn-dann-Karte. 90: einen 15-Minuten-Schritt planen. 240: Vermeidungsschleife, Hindernisprobe, Kalender. Begleitung: Umsetzung und Anpassung nach sieben Tagen prüfen.', true),
  (12, 'der-anruf-den-du-seit-drei-wochen-aufschiebst', 'action', 'Der Anruf, den du seit drei Wochen aufschiebst', 'Vermeidung und Kundenkontakt',
   'Übe den Einstieg in ein Kundengespräch in zwei Durchgängen mit einer skeptischen, aber fairen Person. Formuliere eine offene Frage, eine klare Absicht und einen nächsten Schritt. Entscheide, wen du wann tatsächlich kontaktieren möchtest.',
   'Es ist nur ein Anruf. Zumindest theoretisch. Praktisch hast du vielleicht schon alles vorbereitet, die Website geöffnet, drei E-Mails entworfen und dann doch noch kurz etwas anderes erledigt. Dass du weißt, wie Vertrieb funktioniert, hilft in diesem Moment leider nicht immer.

Der Workshop setzt genau da an, wo Ratschläge wie „Einfach machen!“ aufhören, hilfreich zu sein. Wir schauen, was diesen konkreten Kontakt schwierig macht, und üben eine Gesprächsform, bei der du neugierig statt verkäuferisch auftreten kannst. Du entscheidest selbst, wie weit du gehen möchtest.

Am Ende hast du deinen eigenen Gesprächseinstieg, eine Frage, mit der du etwas über dein Gegenüber lernst, und einen überschaubaren Plan für den nächsten Kontakt. Kein Kaltanruf-Zwang und kein Verkaufstrick.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 25): Spezifische Kontaktbarriere identifizieren und Einstieg wiederholbar üben; kein therapeutisches Verfahren. Material: Kundenszenario, Anrufkarte. 90: zwei Proben; 240: Einwände, Auswahl von Kontaktkanal und Einwilligung; Begleitung: selbst gewählte Kontakte reflektieren.', true),
  (13, 'wann-ist-gut-genug-wirklich-gut-genug', 'action', 'Wann ist gut genug wirklich gut genug?', 'Perfektionismus und produktive Qualitätsstandards',
   'Wähle ein Angebot, einen Prototyp oder einen Text, den du immer weiter bearbeitest. Definiere vor dem nächsten Überarbeiten drei überprüfbare Mindestkriterien und entscheide, wann und mit wem du eine sichere erste Version testen kannst.',
   'Du möchtest gute Arbeit abliefern. Völlig verständlich. Nur irgendwann wird aus dem letzten Feinschliff plötzlich der siebte letzte Feinschliff, und niemand außer dir weiß überhaupt, dass dieses Angebot existiert.

Hohe Qualitätsansprüche können wertvoll sein. Wenn jede Unsicherheit aber erst verschwinden soll, bevor du etwas zeigen darfst, fehlt dir möglicherweise genau das Feedback, das dein Produkt verbessern würde. Wir unterscheiden sinnvolle Qualitätsstandards von Anforderungen, die sich immer weiter verschieben.

Du legst fest, was für einen begrenzten Test wirklich fertig sein muss und was noch wachsen darf. Damit gehst du einen Schritt Richtung Markt, ohne wichtige Sicherheits-, Rechts- oder Qualitätsanforderungen zu übergehen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, neu): Mindeststandard, Risikogrenze und Lernfrage unterscheiden. Material: Definition-of-done-Karte. 90: ein Test; 240: Qualitätskriterien auf reale Arbeit anwenden und Feedbackprobe; Begleitung: Testresultat prüfen, Kriterien anpassen.', false),
  (14, 'wir-muessen-reden-am-besten-vor-der-gruendung', 'cofounder', 'Wir müssen reden. Am besten vor der Gründung.', 'Unausgesprochene Erwartungen und Vertrauen',
   'Vervollständigt getrennt den Satz „Ich bin davon ausgegangen, dass du …“ für Zeit, Aufgaben und Entscheidungen. Vergleicht eure Antworten und macht aus einer Überraschung eine konkrete Abmachung. Ohne Co-Founder arbeitest du mit einem Musterfall.',
   'Vielleicht seid ihr euch einig, dass ihr gemeinsam etwas Großes aufbauen wollt. Aber wer arbeitet eigentlich an den Wochenenden? Wer entscheidet über die erste Einstellung? Und was passiert, wenn eine Person weniger Zeit investieren kann, als ursprünglich gedacht?

Viele Erwartungen bleiben unausgesprochen, weil sie sich für uns selbst so selbstverständlich anfühlen. Erst wenn etwas anders läuft, merken wir, dass die andere Person von ganz anderen Voraussetzungen ausgegangen ist. Das kann Vertrauen kosten, obwohl niemand bewusst eine Absprache gebrochen hat.

In diesem Workshop bekommt ihr Raum für die Gespräche, die im Alltag oft zu kurz kommen. Ihr macht eine konkrete Erwartung sichtbar, verhandelt eine klare Abmachung und legt fest, wann ihr sie wieder überprüft.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 3): Erwartung vs. Zusage schriftlich klären. Material: individuelle Erwartungsblätter, Deal-Karte. 90: eine Vereinbarung; 240: Zeit, Risiken, Rollen, Entscheidungsrechte; Begleitung: nach 14 Tagen testen, gemeinsam nachschärfen.', true),
  (15, 'freundschaft-ist-kein-organigramm', 'cofounder', 'Freundschaft ist kein Organigramm', 'Rollenkonflikte und professionelle Zusammenarbeit',
   'Spielt eine verpasste Frist einmal als Freund:innen und einmal als Geschäftspartner:innen durch. Findet einen Satz, der den Rollenwechsel deutlich macht, und verabredet, wann und wie ihr berufliche Anliegen besprecht.',
   'Ihr kennt euch seit Jahren, habt schon ganz andere Sachen zusammen überstanden und seid euch sicher, dass ihr auch im Business miteinander klarkommt. Und dann sitzt ihr da und merkt, dass es sich plötzlich persönlich anfühlt, eine verpasste Frist anzusprechen.

Wenn Freundschaft und unternehmerische Verantwortung ineinanderlaufen, können Erwartungen aus der einen Beziehung in die andere hineinwirken. Nähe ist eine Ressource, aber sie ersetzt nicht unbedingt eine klare Aufgabenverteilung oder ehrliches Feedback.

Ihr übt, berufliche Themen anzusprechen, ohne eure Freundschaft dabei ständig mitverhandeln zu müssen. Am Ende steht eine Abmachung, die sowohl eurer Beziehung als auch eurer Zusammenarbeit Platz lässt.',
   '{teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 6): Rollen und Anliegen konkret trennen; private Konflikte müssen nicht offengelegt werden. Material: Fristszenario, Rollenwechselkarte. 90: Dialogprobe; 240: Aufgaben, Feedback, Grenze, Wiedereinstieg; Begleitung: Gesprächsritual prüfen.', true),
  (16, 'ist-es-ein-match-oder-nur-projektion', 'cofounder', 'Ist es ein Match oder nur Projektion?', 'Erster Eindruck und ungeprüfte Annahmen',
   'Übersetzt zwei Aussagen wie „Wir ticken gleich“ in beobachtbare Vermutungen und verabredet einen kleinen, freiwilligen Zusammenarbeitstest für sieben Tage. Solo-Gründende planen ihn anhand eines fiktiven Profils.',
   'Ihr habt euch kennengelernt, drei Stunden gequatscht und seid euch in fast allem einig. Eine richtig gute Basis, oder? Vielleicht. Wie ihr miteinander Entscheidungen trefft, wenn die erste Sache nicht so läuft wie geplant, wisst ihr dadurch allerdings noch nicht.

Sympathie und das Gefühl von Ähnlichkeit können uns dazu verleiten, fehlende Informationen mit eigenen Erwartungen zu ergänzen. Das ist ganz menschlich. Gleichzeitig verdient eine Entscheidung wie die gemeinsame Gründung ein bisschen mehr als ein gutes Bauchgefühl.

Wir übersetzen erste Eindrücke in konkrete Fragen und eine kleine, überschaubare gemeinsame Aufgabe. So könnt ihr eure Zusammenarbeit ausprobieren und das nächste Gespräch auf einer greifbareren Grundlage führen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 2): Zwischen Eindruck, Annahme und Verhalten unterscheiden. Material: Vermutung/Test-Karte. 90: zwei Hypothesen und ein Test; 240: Beobachtungskriterien, Grenzen, Auswertungssimulation; Begleitung: Rückblick, beide entscheiden frei. Keine Passungsbewertung und keine unbezahlte Kundenarbeit.', false),
  (17, 'alle-wollen-erfolg-aber-meinen-wir-dasselbe', 'cofounder', 'Alle wollen Erfolg. Aber meinen wir dasselbe?', 'Werte, Lebensentwürfe und gemeinsame Ausrichtung',
   'Beschreibt einen ganz normalen Dienstag in drei Jahren: Arbeitszeit, Verantwortung, finanzielle Ziele und Freizeit. Vergleicht eure Vorstellungen, benennt zwei Gemeinsamkeiten und entscheidet, über welchen Unterschied ihr sprechen müsst.',
   '„Wir wollen wachsen.“ Schön. Aber bedeutet das für euch beide dasselbe? Eine Person träumt vielleicht von einem großen Team und internationaler Expansion, die andere von einem profitablen Unternehmen, das ihr Platz für ein Leben außerhalb der Arbeit lässt.

Werte und Lebensentwürfe beeinflussen, welche Entscheidungen sich für uns sinnvoll anfühlen. Unterschiedliche Vorstellungen müssen kein Problem sein; sie können aber zu Zielkonflikten werden, wenn beide dieselben Worte verwenden und etwas anderes damit meinen.

Ihr entwickelt ein gemeinsames Zukunftsbild, das Unterschiede zulässt, und übersetzt es in eine Frage, die für eure nächste unternehmerische Entscheidung relevant ist.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 4): Vision operationalisieren ohne Wertetest. Material: Zukunftstag, Entscheidungspaar. 90: zwei Unterschiede; 240: Szenarien zu Wachstum, Zeit, Exit; Begleitung: konkrete Wahl auf gemeinsamem Zukunftsbild prüfen.', false),
  (18, 'die-person-die-im-caf-gefehlt-hat', 'cofounder', 'Die Person, die im Café gefehlt hat', 'Ähnlichkeitspräferenz, Auswahlverzerrungen und Diversity',
   'Vergleiche bei zwei fiktiven Founder-Profilen zuerst arbeitsrelevante Kriterien und anschließend zusätzliche persönliche Details. Prüfe, welche Informationen deine Bewertung verändert haben, und lege vor dem nächsten Auswahlgespräch einheitliche Fragen fest.',
   'Ein gutes Gespräch, dieselben Hobbys und ein ähnlicher beruflicher Hintergrund können sich vertraut anfühlen. Aber wer könnte noch gut zu deinem Vorhaben beitragen, obwohl du mit dieser Person vielleicht nicht sofort über die gleichen Dinge ins Gespräch kommst?

In Auswahlentscheidungen können persönliche Ähnlichkeit, Erwartungen und stereotype Zuschreibungen eine Rolle spielen. Wir betrachten, welche Informationen tatsächlich etwas über die Zusammenarbeit aussagen und welche wir womöglich überbewerten. Unterschiedlichkeit ist dabei weder ein Bonuspunkt noch ein Ausschlusskriterium.

Du entwickelst verständliche, aufgabenbezogene Auswahlkriterien und Fragen, die du vergleichbar stellen kannst. Ziel ist eine fairere, informiertere Entscheidung, keine psychologische Rangliste.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 7): Auswahlkriterien vor Profilen festlegen; fiktive, kontrolliert variierte Profile, keine sensiblen Merkmale echter Menschen sammeln. 90: Vergleich und drei Fragen; 240: strukturiertes Interview und Arbeitsprobe; Begleitung: Prozess prüfen, keine Eignungszertifizierung.', false),
  (19, 'streit-aber-richtig', 'team', 'Streit, aber richtig', 'Konfliktfähigkeit, Perspektivwechsel und Wiederannäherung',
   'Unterbrecht eine fiktive Diskussion beim ersten unterstellten Motiv. Trennt Sachfrage, Entscheidungsprozess und Beziehungsebene. Probiert einen Gesprächseinstieg, der das konkrete Ereignis und das eigene Anliegen benennt.',
   'Die Diskussion beginnt mit einer Kundenanfrage und plötzlich geht es darum, dass die andere Person sowieso nie zuhört. Zack, seid ihr bei einem ganz anderen Thema. Und die Kundenanfrage? Immer noch ungeklärt.

Konflikte haben verschiedene Ebenen. Ihr könnt euch sachlich uneinig sein, unterschiedliche Vorstellungen davon haben, wie entschieden wird, oder euch durch den Umgang miteinander verletzt fühlen. Wenn sich diese Ebenen vermischen, wird es schwerer, eine Lösung zu finden, die wirklich etwas verändert.

Ihr übt, Konflikte zu sortieren, euch verständlich zu machen und nach einem schwierigen Gespräch wieder zu einer konkreten Abmachung zu kommen. Dabei geht es nicht darum, Harmonie herzustellen oder berechtigte Kritik zu unterdrücken.',
   '{teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 10): Fiktiver Fall mit 3 Ebenen; Gesprächsprobe: Beobachtung, Wirkung, Bitte, Abklärung. 90: eine Runde; 240: Unterbrechung, Perspektiven, Wiedereinstieg, Regel; Begleitung: Vereinbarung prüfen. Bei akuter Gewalt/Mobbing keine erzwungene gemeinsame Aussprache, unabhängige Hilfe.', true),
  (20, 'wer-entscheidet-hier-eigentlich', 'team', 'Wer entscheidet hier eigentlich?', 'Macht, Mitsprache und Entscheidungsrechte',
   'Beantwortet unabhängig voneinander, wer einen Auftrag zusagen, Budgets freigeben oder ein Vorhaben stoppen darf. Legt für eine reale Entscheidung fest, wer entscheidet, wer vorher gehört wird und wann ihr gemeinsam entscheiden müsst.',
   'Ihr seid auf Augenhöhe gestartet. Jetzt hat eine Person einem Kunden schon etwas versprochen, bevor die andere überhaupt davon wusste. Die Frage ist gar nicht unbedingt, ob das eine gute Entscheidung war. Sondern auch, wer sie treffen durfte.

Informelle Macht kann entstehen, wenn Verantwortlichkeiten und Mitsprache nicht geklärt sind. Eine klare Kompetenzverteilung kann helfen, Entscheidungen schneller zu treffen, ohne dass relevante Perspektiven verloren gehen. Dabei muss nicht jede Frage gemeinsam entschieden werden.

Ihr entwickelt eine für euer Team passende Entscheidungsregel, übt sie an einem realistischen Fall und legt fest, was passiert, wenn ihr euch nicht einig werdet. Das Ergebnis ist eine schriftliche Vereinbarung, die ihr im Alltag ausprobieren könnt.',
   '{teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 9): Entscheidungsrechte, Konsultation, gemeinsam zu klärende Ausnahmen, Pattregel. Material: Entscheidungsmatrix. 90: ein Fall; 240: mehrere Domänen, Rollenspiel; Begleitung: 2-Wochen-Review. Keine gesellschaftsrechtliche Beratung.', true),
  (21, 'ich-dachte-du-machst-das-gern', 'team', 'Ich dachte, du machst das gern', 'Stille Rollenverteilung und unsichtbare Verantwortung',
   'Sammelt Aufgaben, die fast automatisch bei einer Person landen, einschließlich Koordination und Nachhalten. Wählt eine davon, tauscht oder verteilt sie für eine Woche bewusst neu und plant einen kurzen Rückblick.',
   'Wer erinnert eigentlich an die Fristen, schreibt nach dem Meeting die Zusammenfassung und merkt, dass jemand noch nicht abgeholt wurde? Irgendjemand macht es. Und häufig wird erst dann darüber gesprochen, wenn diese Person damit aufhört.

Aufgabenverteilungen entstehen nicht immer durch bewusste Entscheidungen. Gewohnheiten, Kompetenzen und Erwartungen können dazu beitragen, dass bestimmte Menschen dauerhaft mehr Verantwortung übernehmen, als auf dem Papier steht.

Ihr macht die Arbeit sichtbar, die bisher nebenbei passiert ist, und entscheidet bewusst, wer wofür zuständig sein soll. Eine kleine Veränderung testet ihr im Alltag, bevor ihr daraus eine dauerhafte Regel macht.',
   '{teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 8): Aufgabeninventur inklusive Koordination, tatsächliche Zuständigkeit vs. Fähigkeit. 90: eine Rotation; 240: Workload-Map und Entlastung; Begleitung: Review nach einer Woche. Kein erzwungener Tausch sicherheitskritischer Aufgaben.', false),
  (22, 'trennen-ohne-alles-anzuzuenden', 'team', 'Trennen, ohne alles anzuzünden', 'Ausstieg, Loyalität und Konfliktklärung',
   'Sortiert bei einem fiktiven Co-Founder-Ausstieg die anstehenden Gespräche nach Dringlichkeit. Unterscheidet persönliche Anliegen, betriebliche Übergaben und Themen, für die rechtliche oder finanzielle Fachberatung notwendig ist.',
   'Manchmal kommt ein Team an den Punkt, an dem eine Person nicht mehr weitermachen möchte. Vielleicht hat sich die Lebenssituation geändert, vielleicht passen die Vorstellungen nicht mehr zusammen. Eine Trennung kann gleichzeitig traurig, erleichternd und organisatorisch ziemlich kompliziert sein.

Loyalität und bereits investierte Arbeit können ein offenes Gespräch erschweren. Es lohnt sich, zwischen dem Wunsch nach gegenseitigem Respekt und den Entscheidungen zu unterscheiden, die für das Unternehmen getroffen werden müssen.

Ihr entwickelt einen Gesprächs- und Übergabeplan, der Zuständigkeiten sichtbar macht und offene Fragen bündelt. Das schafft eine Grundlage für weitere fachliche Beratung, anstatt rechtliche oder finanzielle Entscheidungen aus dem Affekt zu treffen.',
   '{teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 11): Ausstiegslandkarte: Kommunikation, Übergabe, Rechte/Beratung, Kontakt. 90: fiktiver Fall; 240: Gespräch und Prioritäten; Begleitung nur bei freiwilliger, sicherer Zusammenarbeit. Keine Rechtsberatung oder Vertragsentwürfe.', false),
  (23, 'alle-nicken-eine-person-schreibt-mir-danach', 'team', 'Alle nicken. Eine Person schreibt mir danach.', 'Psychologische Sicherheit und Mitsprache',
   'Stimmt über eine fiktive Idee erst unabhängig und verdeckt ab, dann diskutiert ihr offen. Vergleicht, welche Bedenken erst später sichtbar werden. Legt eine Gesprächsregel fest, mit der Einwände vor Entscheidungen eingebracht werden können.',
   'Im Meeting waren sich scheinbar alle einig. Eine Stunde später kommen die Nachrichten: Eigentlich finde ich das gar nicht gut. Wie wäre es gewesen, wenn dieser Einwand schon vor der Entscheidung seinen Platz gehabt hätte?

Psychologische Sicherheit beschreibt, ob Menschen im Team das Risiko eingehen können, Fragen zu stellen, Fehler einzugestehen oder zu widersprechen. Das bedeutet nicht, dass alle immer nett zueinander sein oder gleicher Meinung sein müssen. Es geht darum, wie ihr mit unterschiedlichen Stimmen umgeht.

Ihr probiert Gesprächsformen aus, die Bedenken sichtbar machen, bevor die Entscheidung fällt. Daraus entsteht eine kleine Meeting-Regel, die ihr im Team testen könnt.',
   '{teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 14): Unabhängige Stimmen zuerst, anonymes fiktives Votum, gleiche Redezeit, kein Outing. Material: Karten. 90: eine Regel; 240: Meeting-Audit und Moderationsproben; Begleitung: dokumentieren, ob Einwände Platz hatten; keine Sicherheitsdiagnose.', false),
  (24, '50-50-und-trotzdem-fuehlt-es-sich-unfair-an', 'team', '50/50 und trotzdem fühlt es sich unfair an', 'Gerechtigkeit, Arbeitslast und Verantwortung',
   'Betrachtet einen gemeinsamen Beitrag nach Zeit, Risiko, Verantwortung und Entscheidungsbefugnissen. Benennt, welche Art von Fairness euch jeweils wichtig ist, und vereinbart anhand eines Beispiels eine transparentere Regel.',
   'Ihr habt Anteile oder Verantwortung gleich verteilt, und trotzdem hat eine Person das Gefühl, permanent mehr zu tragen. Die andere hält dagegen, dass sie ein höheres finanzielles Risiko übernimmt. Beides kann gleichzeitig nachvollziehbar sein.

Fairness bedeutet nicht automatisch Gleichverteilung. Menschen beurteilen unter anderem Ergebnisse, Abläufe, Informationen und den Umgang miteinander. Wenn ihr verschiedene Maßstäbe verwendet, können Diskussionen über scheinbar simple Zahlen ziemlich persönlich werden.

Ihr macht eure Kriterien und Beiträge sichtbar und verhandelt eine Regel, an der ihr künftig erkennen könnt, ob die Verteilung für euch stimmig ist. Finanzielle oder rechtliche Detailfragen nehmt ihr gezielt mit zu entsprechender Fachberatung.',
   '{teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 15): Gerechtigkeitsdimensionen; Zeit/Risiko/Verantwortung nicht mit Anteilen gleichsetzen. Material: Beitragsmatrix. 90: eine Regel; 240: getrennte Kriterien, Verhandlung, Test; Begleitung: Review nach vier Wochen. Keine Beteiligungsempfehlung.', false),
  (25, 'jetzt-haben-wir-schon-so-viel-reingesteckt', 'decision', 'Jetzt haben wir schon so viel reingesteckt', 'Versunkene Kosten und Eskalation von Commitment',
   'Entscheide anhand zukünftiger Kosten, Nutzen und Risiken, ob ein fiktives Projekt weiterlaufen soll. Decke anschließend die bisherige Investition auf und prüfe, ob sich deine Begründung verändert. Definiere ein überprüfbares Weiter- oder Stop-Kriterium.',
   'Sechs Monate Arbeit, einige tausend Euro und unzählige Gespräche. Und jetzt sollst du ernsthaft darüber nachdenken, das Ganze sein zu lassen? Aufhören fühlt sich in so einem Moment schnell wie Verschwendung an.

Bereits angefallene, nicht rückholbare Kosten können beeinflussen, wie wir eine Entscheidung über die Zukunft bewerten. Zugleich können vergangene Erfahrungen wertvolle Informationen liefern. Wir trennen diese beiden Dinge, statt Weiterzumachen oder Aufhören vorschnell als die richtige Lösung festzulegen.

Du entwickelst Kriterien für die nächste Investition, vergleichst verfügbare Alternativen und setzt eine Grenze, an der du deine Entscheidung neu bewertest. So wird aus dem diffusen Gefühl, noch etwas retten zu müssen, eine konkrete unternehmerische Frage.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 37): Material: zwei Informationsrunden, Alternativenblatt. 90: fiktiver Fall und Stop-Kriterium; 240: Zukunftsnutzen, reversible Schritte, Alternativkosten; Begleitung: geplantes Review. Unwiderrufliche Kosten vs. künftig nutzbare Assets explizit trennen.', true),
  (26, 'tag-43-das-geld-reicht-nicht', 'decision', 'Tag 43: Das Geld reicht nicht', 'Entscheidungen unter Zeitdruck und Risikowahrnehmung',
   'Ein geplanter Auftrag fällt im fiktiven Startup weg. Wähle unter begrenzter Zeit zwischen drei Handlungsoptionen, notiere deine Annahmen und benenne eine Information, die deine Entscheidung verändern würde. Bewerte danach den Prozess unabhängig vom Ausgang.',
   'Ein Auftrag platzt. Das Konto sieht deutlich weniger gemütlich aus als im Finanzplan und jetzt muss eine Entscheidung her. Die Frage ist: Was passiert mit unserem Denken, wenn plötzlich nicht mehr alles theoretisch ist?

Zeitdruck und das Gefühl einer Bedrohung können beeinflussen, welche Informationen wir beachten und wie wir Alternativen abwägen. Wir arbeiten nicht mit echten Kontoständen, sondern mit einer Simulation, in der ihr eure Entscheidungsweise ausprobieren könnt.

Du lernst, zentrale Unbekannte sichtbar zu machen, Handlungsoptionen zu vergleichen und zu entscheiden, wann du fachlichen Rat brauchst. Mit einer einfachen Entscheidungsroutine kannst du auch bei knappen Ressourcen gezielter an das nächste Problem herangehen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 33): Fiktive Liquiditätslage, drei Optionen, Zeitfenster, Entscheidungstagebuch. 90: eine Runde; 240: zweite Runde mit neuen Informationen, Pre-Mortem; Begleitung: reale Kriterien ohne Finanzberatung prüfen. Insolvenzrechtliche Fragen an Fachleute.', true),
  (27, 'kund-innen-sagen-nett-ja-und-kaufen-trotzdem-nicht', 'decision', 'Kund:innen sagen nett Ja und kaufen trotzdem nicht', 'Bestätigungsfehler und Kundenvalidierung',
   'Ersetze in einem Interviewleitfaden „Würdest du das nutzen?“ durch eine Frage nach der letzten konkreten Situation. Vergleiche beide Antworten auf ihren Informationsgehalt und formuliere eine Frage, mit der du deine wichtigste Annahme auch widerlegen könntest.',
   'Deine Idee kommt super an. Zumindest sagen das alle, mit denen du darüber gesprochen hast. Nur wenn du irgendwann fragst, ob sie auch dafür bezahlen würden, wird es plötzlich erstaunlich still.

Wenn uns eine Idee am Herzen liegt, können wir dazu neigen, Hinweise stärker zu beachten, die zu unseren Erwartungen passen. Freundliche Rückmeldungen sind wertvoll, erzählen uns aber nicht unbedingt etwas über tatsächlichen Bedarf oder Kaufverhalten.

Du entwickelst einen Gesprächsleitfaden, der dir hilft, echte Probleme, bisherige Lösungen und konkrete Entscheidungen besser zu verstehen. Du lernst, Interesse, unverbindliche Zusagen und tatsächliche Nachfrage auseinanderzuhalten.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 26): Interviewfragen ohne Suggestion, Verhaltensbeispiele, Gegenevidenz. Material: fiktive Transkripte, Leitfaden. 90: fünf Fragen; 240: Rollenspiele und Testhypothese; Begleitung: freiwillige reale Interviews auswerten, keine Absatzgarantie.', false),
  (28, 'zahlen-die-weh-tun-duerfen', 'decision', 'Zahlen, die weh tun dürfen', 'Optimismus, Planungsfehler und überprüfbare Annahmen',
   'Prüfe die Annahmen eines fiktiven Businessplans. Wähle drei Größen, deren Abweichung die Planung wesentlich verändert, und formuliere für jede einen Warnwert und eine konkrete Reaktion.',
   'Der Finanzplan sieht auf den ersten Blick wunderbar aus. Das Problem ist nur: Was passiert, wenn sich die ersten Kund:innen nicht so schnell gewinnen lassen oder das Produkt doppelt so lange braucht wie geplant?

Optimismus kann antreiben. In der Planung brauchen wir aber auch Raum für Hinweise, die gegen unsere Erwartungen sprechen. Wir betrachten, welche Annahmen besonders folgenreich sind und welche Informationen eine vorsichtige Anpassung rechtfertigen würden.

Du entwickelst ein Frühwarnsystem für deine Planung mit wenigen relevanten Annahmen und einem Termin zur Überprüfung. Ziel ist, gute Nachrichten genießen zu können, ohne schlechte zu spät wahrzunehmen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 34): Annahmen von Beobachtungen trennen, Basis-/Negativszenario, Warnsignale. Material: fiktiver Plan. 90: drei Annahmen; 240: Sensitivität und Gegenmaßnahme; Begleitung: Review mit tatsächlichen Daten. Keine Finanzberatung.', false),
  (29, 'ki-die-wir-morgen-wieder-abschalten-koennen', 'decision', 'KI, die wir morgen wieder abschalten können', 'Vertrauen in Automatisierung, Verantwortung und Kontrolle',
   'Vergleiche bei fiktiven Kundenanfragen eine manuelle Checkliste mit einem KI-gestützten Ablauf. Bestimme, welche Fehler kritisch wären, wer sie bemerkt und welches Ergebnis zur Fortsetzung oder zum Abbruch des Tests führt.',
   'KI kann dir erstaunlich viel Arbeit abnehmen. Schwierig wird es, wenn du irgendwann nicht mehr weißt, was das System eigentlich macht, woran du einen Fehler erkennst oder wem eine falsche Antwort auffällt.

Wir beschäftigen uns damit, wie Vertrauen in automatisierte Systeme entsteht und wie du es an konkreten Anforderungen ausrichten kannst. Statt ein Tool um jeden Preis einzuführen, vergleichen wir zwei mögliche Arbeitsweisen und fragen, welche Kontrolle weiterhin bei Menschen liegen sollte.

Du gehst mit einem begrenzten KI-Test, einem klaren Verantwortungsbereich und einem Abschaltkriterium nach Hause. So kannst du entscheiden, ob dir die Automatisierung wirklich hilft, bevor sie zum Selbstläufer wird.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 35): Synthetische Daten, manuell vs. KI, Fehlerklassen, menschliche Kontrolle, Stop-Regel. 90: Kriterien; 240: Test inkl. Fehlerszenarien; Begleitung: begrenzter Pilot. Markus Begerow vorgemerkt, nur nach Zusage; keine Kundendaten in Tools.', false),
  (30, 'die-zahlen-sehen-super-aus-und-jetzt', 'decision', 'Die Zahlen sehen super aus. Und jetzt?', 'Kennzahlen, selektive Wahrnehmung und Entscheidungsrelevanz',
   'Die Anmeldungen im Beispieldashboard steigen, die tatsächliche Nutzung sinkt. Entscheide, welche Kennzahl deine nächste Handlung bestimmt, welche Information fehlt und wann du deine Entscheidung überprüfst.',
   'Tausend neue Anmeldungen, wie cool! Nur benutzen die Menschen das Produkt anschließend auch? Ohne eine konkrete Frage können uns selbst schöne Dashboards ziemlich gut auf die falsche Fährte führen.

Oft lenken gut sichtbare Zahlen unsere Aufmerksamkeit auf einzelne Aspekte des Geschäfts, während andere Entwicklungen weniger Beachtung finden. Eine Kennzahl ist nicht automatisch nützlich, nur weil sie leicht messbar ist.

Du lernst, eine Messgröße mit einer echten unternehmerischen Entscheidung zu verbinden. Daraus entstehen ein überprüfbarer Schwellenwert, ein möglicher nächster Schritt und ein Termin, an dem du neu entscheidest.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 36): Dashboard mit Signups/aktive Nutzung, Nenner, Entscheidung, Schwelle/Review. 90: eine Kennzahl; 240: Messplan und Gegenindikator; Begleitung: Datenbesprechung. Markus Begerow vorgemerkt, erst nach Zusage öffentlich nennen.', false),
  (31, 'die-lauteste-person-hat-zuerst-eine-zahl-gesagt', 'decision', 'Die lauteste Person hat zuerst eine Zahl gesagt', 'Ankereffekt und unabhängige Schätzungen',
   'Schätze den Aufwand desselben fiktiven Projekts zunächst nach einer vorgegebenen hohen oder niedrigen Zahl. Vergleicht die Antworten und wiederholt die Schätzung mit unabhängigen Begründungen. Lege eine Regel für eure nächste echte Planung fest.',
   'Im Planungsgespräch sagt jemand: Ach, das dauert ungefähr zwei Wochen. Kurz darauf diskutieren alle über anderthalb oder drei Wochen, aber niemand hat eigentlich geprüft, wie die erste Zahl zustande kam.

Erste Zahlen können als Bezugspunkt in unser Urteil einfließen, selbst wenn wir sie nicht bewusst als Maßstab gewählt haben. Gerade in Teams ist deshalb interessant, wann eine Schätzung geteilt wird und wie andere zu ihrer Einschätzung kommen.

Ihr probiert einen Ablauf aus, bei dem Schätzungen zunächst unabhängig entstehen und anschließend begründet verglichen werden. So könnt ihr Unterschiede nutzen, um offene Annahmen zu entdecken, statt euch nur auf einen Kompromisswert zu einigen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 38): Zufällige Zuweisung fiktiver Anker, Auflösung/Erklärung kein individueller Bias-Test. 90: zwei Schätzrunden; 240: eigene Estimation, Spannweiten, Unsicherheit; Begleitung: Planungsschritte beobachten.', false),
  (32, 'wuerden-wir-das-auch-ohne-investor-in-im-raum-tun', 'decision', 'Würden wir das auch ohne Investor:in im Raum tun?', 'Status, Autorität und unabhängiges Urteil',
   'Bewerte denselben Vorschlag aus einem fiktiven Fall, einmal zugeschrieben einer Person im Praktikum und einmal einer investierenden Person. Vergleiche deine Rückfragen und formuliere Kriterien, nach denen du den Vorschlag unabhängig von der Quelle prüfen willst.',
   'Eine Person mit beeindruckendem Titel schlägt im Gespräch eine neue strategische Richtung vor. Plötzlich steht das Thema ganz oben auf der Liste, obwohl eine ähnliche Idee aus dem eigenen Team vor ein paar Wochen kaum beachtet wurde.

Erfahrung, Verantwortung und Expertise sind relevante Informationen. Trotzdem ist die Stellung einer Person nicht automatisch ein Maßstab für die Qualität jedes Vorschlags. Wir üben, Empfehlungen respektvoll zu hinterfragen, ohne ihre Urheber:innen abzuwerten.

Du entwickelst Fragen, mit denen du den Inhalt einer Empfehlung, ihre Belege, mögliche Interessen und Konsequenzen prüfst. Das hilft dir, Orientierung von außen anzunehmen und gleichzeitig die eigene Entscheidungsverantwortung wahrzunehmen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 39): Identische Vorschläge mit fiktiver Statusvariation, Kriterien vor Auflösung. 90: eine Bewertung; 240: Interessen und Gegenevidenz; Begleitung: Empfehlungstagebuch. Kein Untergraben berechtigter Expertise oder formaler Entscheidungsrechte.', false),
  (33, 'die-entscheidung-war-gut-das-ergebnis-war-mies', 'decision', 'Die Entscheidung war gut. Das Ergebnis war mies.', 'Rückschaufehler und Ergebnisverzerrung',
   'Bewerte zwei identische Entscheidungen, die im fiktiven Fall zu unterschiedlichen Ergebnissen geführt haben. Rekonstruiere anschließend, welche Informationen zum Zeitpunkt der Entscheidung vorlagen, und entwickle Fragen für ein faires Review.',
   'Ein Experiment geht schief und plötzlich war angeblich von Anfang an klar, dass das niemals funktionieren konnte. Beim gelungenen Versuch soll dagegen alles strategisch brillant gewesen sein. Waren die Entscheidungen tatsächlich so unterschiedlich?

Im Rückblick kennen wir Informationen, die uns vorher nicht zur Verfügung standen. Das kann unser Urteil über eine frühere Entscheidung verschieben. Auch ein gutes Ergebnis kann aus einem schlechten Entscheidungsprozess entstehen und umgekehrt.

Du entwickelst eine einfache Review-Routine, mit der du ohne Schuldzuweisungen nachvollziehen kannst, was damals bekannt war, welche Annahmen du getroffen hast und was du beim nächsten Mal anders prüfen möchtest.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 40): Entscheidungsjournal, gleiche Ausgangsfakten, verschiedene Outcomes. 90: Vergleich und vier Reviewfragen; 240: eigene freiwillige Entscheidung nach damaligem Informationsstand nachstellen; Begleitung: Journal auswerten. Kein Ergebnis als Freibrief für schlechte Verfahren.', false),
  (34, 'was-wenn-wir-scheitern', 'resilience', 'Was, wenn wir scheitern?', 'Scham, soziale Erwartungen und Umgang mit Rückschlägen',
   'Schreib in einem fiktiven Szenario, in dem ein Projekt endet, zwei kurze Nachrichten an unterschiedliche Adressat:innen. Markiere, wo Rechtfertigung oder Selbstabwertung hineingeraten, und formuliere eine sachliche, respektvolle Alternative.',
   'Eine Gründung nicht weiterzuführen, kann finanziell, organisatorisch und emotional eine Herausforderung sein. Manchmal kommt noch etwas dazu, worüber kaum gesprochen wird: die Sorge, was andere dann von einem denken. Und plötzlich ist da nicht nur ein Projekt, das nicht geklappt hat, sondern das Gefühl, selbst versagt zu haben.

Wir schauen darauf, wie soziale Erwartungen und Scham unsere Entscheidungen mitprägen können, ohne aus einer unternehmerischen Situation eine Bewertung deiner Person zu machen. Du kannst vollständig mit fiktiven Fällen arbeiten und entscheidest selbst, was du teilen möchtest.

Du entwickelst eine Sprache für schwierige Nachrichten und einen nächsten Schritt für den Umgang mit einem Rückschlag. Dazu gehört auch zu erkennen, welche Unterstützung du gerade brauchst und was du nicht alleine tragen musst.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 20): Fiktion, Unterschied Projektresultat/Person, Kommunikationsentwurf, Ressourcenkarte. 90: Beispielnachricht; 240: Ereignis, Bewertung, Optionen, Unterstützung; Begleitung: selbst gewählter Schritt. Kein Aufarbeiten von Trauma, keine Offenlegungspflicht.', true),
  (35, 'der-launch-ist-vorbei-warum-bin-ich-so-leer', 'resilience', 'Der Launch ist vorbei. Warum bin ich so leer?', 'Erwartungen, Erholung und Neuorientierung',
   'Zeichne die Woche nach einem großen Launch, Pitch oder Meilenstein. Überlege, welche Hoffnungen du mit dem Termin verbunden hast und welche Aufgaben, Beziehungen oder Erholungszeiten jetzt bewusst wieder Platz bekommen sollen.',
   'Monatelang dreht sich alles um diesen einen Termin. Dann ist er vorbei. Vielleicht sogar richtig erfolgreich. Und statt riesiger Euphorie sitzt du plötzlich da und fragst dich, warum du eigentlich so müde oder leer bist.

Intensive Arbeitsphasen können viel Aufmerksamkeit binden. Danach fehlt manchmal die Struktur, an der man sich vorher orientiert hat. Es ist möglich, dass Freude, Erschöpfung und neue Unsicherheit gleichzeitig da sind; du musst daraus keinen neuen Leistungsauftrag machen.

Wir geben der Zeit nach einem Meilenstein einen eigenen Platz. Du entwickelst einen realistischen Übergang, mit Raum für Rückblick, Erholung, offene Aufgaben und die Entscheidung, was als Nächstes überhaupt dran ist.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 23): Post-Milestone-Canvas, Erwartung vs. Bedarf, Erholung verbindlich einplanen. 90: Woche strukturieren; 240: Belastungsrückblick und nächste Entscheidung; Begleitung: Review nach zwei Wochen. Anhaltende Beschwerden ärztlich/psychotherapeutisch abklären, keine Diagnose.', true),
  (36, 'dein-nervensystem-gruendet-mit', 'resilience', 'Dein Nervensystem gründet mit.', 'Stresswahrnehmung, Selbstregulation und Handlungsspielraum',
   'Nimm bei einer fiktiven dringenden Entscheidung eine kurze, freiwillige Pause. Beobachte, wenn du möchtest, deine Anspannung und orientiere dich im Raum. Formuliere einen Satz, mit dem du dir im nächsten Gespräch Zeit zum Nachdenken verschaffen kannst.',
   'Es gibt Momente, in denen eine harmlose E-Mail reicht und du merkst, wie angespannt du eigentlich schon bist. Und ausgerechnet dann sollst du konzentriert verhandeln, eine gute Entscheidung treffen oder auf eine Kritik souverän antworten.

Wir betrachten, wie sich Belastung im Arbeitsalltag bemerkbar machen kann und wo es Möglichkeiten gibt, vor einer Reaktion innezuhalten. Du musst dabei keine persönlichen Erlebnisse erzählen und es wird auch nicht darum gehen, deine körperlichen Reaktionen zu bewerten oder zu diagnostizieren.

Du probierst alltagstaugliche, freiwillige Möglichkeiten für eine kurze Unterbrechung aus, erkennst bevorzugte Entlastungsschritte und formulierst eine Grenze, die du im Gründungsalltag verwenden kannst.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 17): Psychoedukation/optionale Orientierungs- und Pausenübung, keine Regulation versprechen. Material: Ampel der eigenen Signale (privat), Stoppsatz. 90: kurze freiwillige Probe, Entlastungsplan; 240: Belastungsfälle, Grenzen und Ressourcen; Begleitung: Arbeitsroutinen. Keine Hypnose, Atemzwänge, TRE, Trauma-Exposition oder Therapie; Weiterverweis bei Bedarf.', false),
  (37, 'alle-wollen-was-ich-entscheide-trotzdem', 'resilience', 'Alle wollen was, ich entscheide trotzdem', 'Überlastung, Grenzen und Ressourcenmanagement',
   'Sortiere einen simulierten Posteingang nach Dringlichkeit, Verantwortung und dem, was wirklich von dir abhängt. Markiere eine Aufgabe, die warten darf, und formuliere eine respektvolle Absage oder Neuverhandlung.',
   'Drei Anfragen, der nächste Termin, ein Kunde braucht noch etwas und eigentlich wolltest du längst konzentriert an deinem Produkt arbeiten. Wenn alles wichtig ist, fühlt es sich irgendwann so an, als könntest du überhaupt nichts mehr in Ruhe erledigen.

Überlastung ist nicht immer eine Frage von mangelndem Zeitmanagement. Manchmal sind Anforderungen tatsächlich zu hoch oder Verantwortlichkeiten unklar. Wir schauen deshalb nicht nur auf deine persönliche Organisation, sondern auch auf die Möglichkeiten, Erwartungen, Umfang und Ressourcen zu verändern.

Du entwickelst eine Prioritäts- und Entlastungsregel, die zu deinem Arbeitstag passt. Du übst einen Satz zum Abgrenzen und planst konkret, welche Aufgabe weniger Raum bekommt oder welche Unterstützung du anfragen möchtest.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 21): Anforderungs-/Ressourcen-Abgleich, Inbox, klare Grenzen. 90: 3 Entscheidungen; 240: reales Arbeitsinventar, Neuverhandlung und Puffer; Begleitung: Belastungssituation nach 1–2 Wochen reflektieren. Keine Therapie/Überlastungsdiagnose.', false),
  (38, 'von-co-foundern-zu-chefs', 'leadership', 'Von Co-Foundern zu Chefs', 'Führung, Autonomie und Delegation',
   'Spiele eine Delegation in zwei Varianten: einmal mit detaillierten Vorgaben, einmal mit einem klaren Ergebnis und Entscheidungsspielraum. Die empfangende Person beschreibt, was sie selbst entscheiden darf. Übertrage das auf eine reale Aufgabe.',
   'Bis vor Kurzem hast du eigentlich alles selbst gemacht. Jetzt gibt es erste Mitarbeitende, und plötzlich sollst du Entscheidungen abgeben, ohne dass dein Qualitätsanspruch auf der Strecke bleibt. Gar nicht so einfach, wenn du das Unternehmen von Grund auf aufgebaut hast.

Der Wechsel von der ausführenden zur führenden Rolle verändert die Art der Verantwortung. Gute Delegation braucht Klarheit über das Ergebnis, Ressourcen, Grenzen und Rückfragen. Dabei muss nicht jede Person gleich viel Autonomie in jeder Situation bekommen.

Du übst eine Delegation, bei der beide Seiten wissen, was erwartet wird und welcher Handlungsspielraum besteht. Am Ende steht ein Auftrag, den du nachvollziehbar übergeben und später anhand vereinbarter Kriterien besprechen kannst.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 12): Delegationskarte mit Ergebnis, Befugnis, Ressourcen, Feedbacktermin. 90: zwei Dialoge; 240: reale Rollen, Rückfragen, Fehlerfall; Begleitung: Übergabe beobachten. Solo: erste Zusammenarbeit mit Freelancer oder fiktiv.', true),
  (39, 'wenn-die-idee-ploetzlich-jemand-anderem-gehoert', 'leadership', 'Wenn die Idee plötzlich jemand anderem gehört', 'Zuschreibung, Macht und inklusive Führung',
   'Beobachte in einem fiktiven Meeting, wie ein Vorschlag zunächst übergangen und kurz darauf von einer anderen Person aufgegriffen wird. Übe als moderierende oder anwesende Person einen Satz, der den Beitrag korrekt zuordnet und zum Gespräch zurückführt.',
   'Eine Person bringt eine Idee ein, niemand reagiert so richtig. Zwei Minuten später sagt jemand anderes fast dasselbe und plötzlich ist es ein richtig guter Vorschlag. Solche Situationen wirken klein, können sich aber im Arbeitsalltag ziemlich summieren.

Wessen Beiträge gehört werden, kann auch mit Status, Redeanteilen und stereotypen Erwartungen zusammenhängen. Inklusive Führung beginnt deshalb nicht erst bei einer Diversity-Strategie, sondern beispielsweise in der Frage, wie du reagierst, wenn jemand übergangen wird.

Wir üben konkrete Möglichkeiten, Beiträge sichtbar zu machen, Gesprächsanteile fair zu gestalten und respektvoll einzugreifen. Du nimmst eine Formulierung sowie eine Moderationsregel mit, die sich direkt in deinem nächsten Meeting ausprobieren lassen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 16): Fiktive Rollen und Zuordnungsprotokoll, Interventionssatz, Perspektiven üben. 90: eine Szene; 240: mehrere Rollen, faire Moderation, Eskalationsweg; Begleitung: Meeting-Review. Keine realen Diskriminierungserfahrungen offenlegen müssen; kein Druck auf Betroffene.', true),
  (40, 'wer-bekommt-eigentlich-das-danke', 'leadership', 'Wer bekommt eigentlich das Danke?', 'Unsichtbare Arbeit, Anerkennung und faire Unternehmenskultur',
   'Rekonstruiert einen fiktiven Teamerfolg rückwärts. Wer hat vorbereitet, vermittelt, dokumentiert oder eine Schwierigkeit verhindert? Formuliert eine konkrete Anerkennung für unterschiedliche Beiträge und entwickelt eine Regel für eure Erfolgskommunikation.',
   'Das Produkt ist live, die ersten Kund:innen sind glücklich und in der Präsentation stehen zwei große Namen. Die Person, die im Hintergrund ständig den Überblick behalten, sich um die Abstimmung gekümmert oder Probleme früh gelöst hat, taucht dabei vielleicht nicht auf.

Wertschätzung wird konkreter, wenn sie sich auf tatsächliche Beiträge bezieht. Nicht jede Arbeit ist gleich sichtbar und nicht jede Person tritt mit ihren Leistungen nach vorne. Deshalb betrachten wir auch, wie Führung und Routinen dazu beitragen können, Beiträge zu übersehen oder anzuerkennen.

Ihr entwickelt eine Form der Anerkennung, die nicht nur den lautesten Auftritt würdigt. Damit entsteht eine einfache Praxis für Meetings, Rückblicke und Erfolgskommunikation.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 13): Retrospektive Beitragslandkarte, konkrete Würdigung statt globale Lobpflicht. 90: eine Fallanalyse; 240: Kommunikationsroutine + Führungsfeedback; Begleitung: prüfen, wen Routine erreicht. Keine öffentliche Nennung ohne Zustimmung.', false),
  (41, 'gebraucht-werden-fuehlt-sich-verdammt-gut-an', 'leadership', 'Gebraucht werden fühlt sich verdammt gut an', 'Kontrollbedürfnis, Zugehörigkeit und Führungsrolle',
   'Wähle eine Aufgabe, von der du glaubst, dass nur du sie gut erledigen kannst. Frage dich, welches Wissen, welche Befugnisse oder welche Sicherheit einer anderen Person fehlen. Entwickle eine kleine, risikoarme Übergabe mit vereinbartem Rückmeldepunkt.',
   'Du bist die Person, die gefragt wird, die letzte Entscheidung trifft und im Zweifel alles noch mal schnell selbst macht. Das kann sich auch gut anfühlen. Nur entsteht dabei irgendwann ein Unternehmen, in dem ohne dich erstaunlich wenig passiert.

Die eigene Rolle und das Gefühl, gebraucht zu werden, können uns beeinflussen, wenn wir Verantwortung abgeben sollen. Manchmal ist Zurückhaltung berechtigt, weil Wissen oder Prozesse fehlen. Wir untersuchen beide Seiten, statt Kontrolle pauschal als Problem darzustellen.

Du identifizierst eine Aufgabe, die du schrittweise übertragen kannst, und einen Rahmen, in dem Fehler besprechbar bleiben. Gleichzeitig überlegst du, welche Verantwortung und welche Form der Anerkennung künftig wirklich zu deiner Führungsrolle passen.',
   '{founders,teams,programs}', 'Ablaufkarte (Fassung 28.12.2026, früher Nr. 22): Rolle, tatsächliches Risiko und Übergabehürden getrennt prüfen. Material: Bottleneck-Map, Übergabeexperiment. 90: eine sichere Aufgabe; 240: Wissenstransfer, Limits, Unterstützungsplan; Begleitung: Messung Rückfragen/Qualität/Arbeitslast. Anders als #38 Fokus auf eigenes Festhalten.', false)
on conflict (slug) do update set
  number = excluded.number, area = excluded.area, title = excluded.title, focus = excluded.focus,
  summary = excluded.summary, body = excluded.body, audience = excluded.audience,
  internal_note = excluded.internal_note, featured = excluded.featured, updated_at = pg_catalog.now();

-- Die fruehere Nr. 30 ist in Nr. 6 aufgegangen.
update public.m2f_offers
set status = 'archived', featured = false, number = null, updated_at = pg_catalog.now(),
    internal_note = 'Aufgegangen in „Preisgespräch ohne Entschuldigung“ (Fassung 28.12.2026). ' || coalesce(internal_note, '')
where slug = 'wie-viel-rabatt-kostet-dich-die-angst-vor-einem-nein';

-- Nur diese sechs sind veroeffentlicht.
update public.m2f_offers
set status = 'published', published_at = coalesce(published_at, pg_catalog.now()), updated_at = pg_catalog.now()
where kind = 'workshop' and slug in ('der-anruf-den-du-seit-drei-wochen-aufschiebst', 'streit-aber-richtig', 'viel-gemacht-nichts-bewegt', 'wer-entscheidet-hier-eigentlich', 'wir-muessen-reden-am-besten-vor-der-gruendung', 'wuerdest-du-mit-dir-selbst-gruenden');

update public.m2f_offers
set status = 'draft', updated_at = pg_catalog.now()
where kind = 'workshop' and status = 'published' and slug not in ('der-anruf-den-du-seit-drei-wochen-aufschiebst', 'streit-aber-richtig', 'viel-gemacht-nichts-bewegt', 'wer-entscheidet-hier-eigentlich', 'wir-muessen-reden-am-besten-vor-der-gruendung', 'wuerdest-du-mit-dir-selbst-gruenden');
