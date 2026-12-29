# Entscheidungen

Was Bauplan und Konzept nicht regeln, ist hier festgehalten.

## Rechnung

- **Rentenbrief:** Er unterstellt gleiche Punkte bis zum regulären Rentenalter. Die angenommene Entwicklung des eigenen Gehalts verschiebt die Punkte deshalb nicht; Ereignisse, Teilzeit und Simulationen tun es.
- **Netto je Posten:** Monatsbetrag = Jahresbetrag ÷ Monate mit Zahlung. „Alles läuft“ ist das erste volle Kalenderjahr nach dem letzten Beginn und nach dem Arbeitsende.
- **Aufbrauchen:** Die Rate steigt jedes Jahr mit der Inflation und ist so berechnet, dass die Jahresschritte genau bis zum gewählten Alter reichen (Verkauf zur Mitte der Zahlungsmonate). Die Monatsformel aus den Referenzfällen (wie Finanzfluss) gilt für die reine Zinsrechnung.
- **AVD-Auszahlplan:** Guthaben geteilt durch die restlichen Monate, wie im Original. Die Raten steigen dadurch mit der Rendite. So steht es auch im Gesetz (§ 1 Abs. 1 Satz 1 Nr. 4 Buchst. b AltZertG, [BGBl. 2026 I Nr. 156](https://www.recht.bund.de/bgbl/1/2026/156/VO.html)): neu berechnet spätestens alle drei Jahre, mindestens 80 % des Restkapitals geteilt durch die restlichen Monate. Weil das erste Jahr damit kein fairer Vergleich ist, zeigt der Simulationsvergleich zusätzlich den gleichmäßig verteilten Betrag. Neue Auszahlpläne reichen so weit wie das Entnahme-Szenario (95 bis 105), endet einer früher, sagt es die App.
- **Simulationsvergleich ohne Zahlentabelle** (Patrick, 29.12.2026): Jede Zahl steht nur noch dort, wo sie erklärt wird. Der Unterschied steht bei den Abzügen, der sichere Teil bei den Börsenbalken, das Guthaben in der Legende. „Schlecht“ ist die Grenze zu den schlechtesten 10 von 100 Verläufen, deshalb kann sie über dem Wunsch liegen, obwohl ihn nicht alle Verläufe erreichen. Das steht jetzt dabei.
- **Kinderzulage:** je Kind 100 % der Beiträge bis höchstens 300 € (§ 85 Abs. 1 EStG, BGBl. 2026 I Nr. 156). Das Original deckelt die Summe aller Kinder auf den Beitrag; wir folgen dem Gesetzestext. Alle Kinder werden so lange gezählt wie das jüngste.
- **Einmalbeträge:** Steuer als Differenz im selben Jahr. Mit Depot wird der Betrag nach Abzügen dort weitergerechnet.
- **Ausschüttende Fonds:** angenommene Ausschüttung 2 % im Jahr.
- **Barreserve:** Bargeld ohne Zins. Sie wird in Jahren mit Verlust zuerst verbraucht und zahlt sonst die letzten Raten. Die Rate ist so berechnet, dass Depot und Reserve zusammen bis zum gewählten Alter reichen.
- **Szenario:** Rendite im Alter, schwache Jahre und Crash gelten ab dem Beginn der Entnahme. Ein Crash trifft auch in einem angebrochenen Jahr ganz.
- **Riester:** Steht kein AVD daneben, legt der Übertrag eines mit Startwerten an. Wechselkosten und Zulage trägt der Nutzer ein.
- **Entnahme und Auszahlplan mitten im Jahr:** Es zählt das Guthaben am Tag des Beginns, mit Beiträgen und Wachstum bis dahin.
- **AVD über 1.800 € im Jahr:** Für Beiträge ohne Förderung ist beim Auszahlplan nach zwölf Jahren und ab 62 nur der halbe Gewinn steuerpflichtig, bei lebenslanger Rente nur der Ertragsanteil (§ 22 Nr. 5 Satz 2 EStG).
- **AVD vor 65:** nur zusammen mit einer früher beginnenden gesetzlichen Rente. Sonst rechnet die App ab 65 und sagt das.
- **Vertrag oder Depot, Beste Aufteilung:** Verglichen wird der gleich bleibende Monatsbetrag mit demselben Barwert bis 95, abgezinst mit der Rendite des Depots. Nur das erste Rentenjahr zu vergleichen, benachteiligt das AVD, weil sein Plan niedrig beginnt und steigt. Alle Beiträge steigen im Vergleich gleich schnell, die Börse läuft ohne Crash.
- **Rentenbrief:** Der Rentenwert gilt von Juli bis Juni. Deshalb fragt die App neben dem Jahr auch nach dem Halbjahr.
- **Kindererziehungszeiten:** nur für das jüngste Kind und ab heute, höchstens bis zur Beitragsgrenze. Frühere Zeiten stecken im Rentenbrief.
- **Beitragssätze:** Beschlossene Jahre gelten genau. Danach steigt der Zusatzbeitrag um 0,03 und die Pflege um 0,02 Punkte im Jahr. Den zweiten Wert nennt der Bauplan nicht, er stammt wie der erste aus Vorsorgeplan.
- **Heutiges Netto:** Lohnsteuer nach § 39b EStG für alle sechs Klassen.
- **Verheiratet:** Steuer im Alter wie alleinstehend (eher vorsichtig). Die Steuerklasse wirkt nur auf das heutige Netto.

## Gesetzeswerte

- **Quellen:** nur amtliche Seiten. Die SV-Rechengrößen 2027 stehen mit dem Zitat aus der Bundesratsdrucksache 576/26 als „beschlossen“ drin.
- **Rentenwert ab 2027:** noch offen, deshalb Annahme (2,8 % bis 2040, danach 2,6 %).
- **Rentenreform-Entwurf:** zuschaltbar. Der Abschlag stammt aus dem Referentenentwurf vom 27.11.2026, das Rentenalter aus dem Bericht der Rentenkommission. Für Entwürfe ist auch portal-sozialpolitik.de als Quelle erlaubt, für geltendes Recht nie.
- **Geladene Werte** gelten erst nach dem Haken, auch wenn sie einen bekannten Wert nur ändern. Ein abgelehnter Rentenwert ändert nichts am Rentenbrief, denn der ist mit dem echten geschrieben.
- **Veröffentlichen prüft sich selbst:** Der Ordner für das Webhosting muss dem Bau Datei für Datei gleichen, und jede Datei aus dem Vorrat des Service Workers muss da sein. Fehlt eine, läuft die App nicht ohne Netz.
- **Live-Prüfung läuft auf GitHub** und ruft jede Datei nur einmal ab. Die Browsertests laufen nie gegen den echten Server: Er sperrt Anschlüsse, von denen zu viele Abrufe kommen.
- **Automatik:** Bestätigt die KI-Gegenprobe einen Wert und bestehen alle Tests, trägt die Aktion ihn ein und baut die Webversion neu. Alles andere wird als Issue gemeldet.
- **Steuerentwurf 2027:** zuschaltbar (BT-Drs. 21/8235).

## Oberfläche und Technik

- **Ein Pull Request für die Pakete 6 bis 10**, mit je einem Commit: Die Seiten hängen voneinander ab.
- **Vorschläge und Beste Aufteilung** rechnen im Web Worker. Es läuft immer nur eine Rechnung; was beim Umschalten oder Ziehen überholt ist, wird gestrichen statt gerechnet (`src/rechnung/hintergrund.ts`).
- **Digitale Rentenübersicht:** gelesen wird die amtliche CSV-Datei. Fehlt bei einem betrieblichen Vertrag das Guthaben, wird es aus der erreichten Rente geschätzt und so gekennzeichnet. Unbekannte Arten landen als weitere Einnahme mit Hinweis.
- **Börse je Szenario:** normal, Crash oder schwache Jahre, wie im Bauplan. Die weiteren fertigen Verläufe aus dem Konzept (guter Start, hohe Inflation, selbst gebaut) sind nicht dabei.
- **Alte Android-WebView (vor Version 111):** statt einer leeren Seite erscheint die Bitte um ein Update.
- **Kein Plus mehr, dafür eine Bezahl-App** (Patrick, 29.12.2026): Webseite und Docker sind kostenlos mit allen Funktionen, die Android-App kostet einmalig 6,99 €. Gründe: Niemand zahlt in der App für etwas, das nebenan gratis ist, Google erledigt Verkauf und Mehrwertsteuer, und von bezahlt auf kostenlos lässt sich später wechseln, umgekehrt nicht.
- **Verkaufsfassung:** GitHub baut sie ohne Unterschrift, unterschrieben wird auf dem eigenen Rechner. Im Emulator läuft auch diese verkleinerte Fassung, bedient nur über den Bildschirm (`tests-android/verkauf.mjs`).
- **Impressum-Links** zeigt die App erst, wenn beim Bauen `VITE_WEBSITE` gesetzt ist. Die Anschrift steht nicht im öffentlichen Repo.
- **Website-Repo** ist privat, bis die Texte freigegeben sind.
- **Hinweis „Deine Zahlen bleiben auf diesem Gerät“** steht als ruhiger Text am Rand: am Desktop in der Seitenleiste, am Handy am Ende von „Aktuell“ und „Mehr“, dazu auf der Startseite und in jedem Schritt des Assistenten. Dahinter steht eine Probe zum Selbermachen (offline weiterrechnen) und die Liste der geladenen Dateien.
- **Lizenz AGPL 3.0 statt MIT** (Patrick, 29.12.2026): Die App bleibt Open Source, aber wer eine veränderte Fassung anbietet, muss sie offenlegen. Name und Logo sind ausgenommen (`LIZENZHINWEISE.md`). Der Rechenkern bleibt MIT.
- **Logo:** die Landschaft der Website im Kleinen, ohne Hängematte (Wunsch von Patrick), nachts mit Mond. `tools/zeichen.mjs` erzeugt alle Fassungen, auch die einfarbige für Android 13. App, Favicon, Android-Symbol und Website nutzen dasselbe Zeichen.
- **Balken in der Übersicht** lässt rechts immer etwas Luft, damit der Wunschstrich frei steht. Ganz gefüllt war er kurz ausprobiert und wieder verworfen.
- **„Kranken/Pflege“ statt „Kasse“** in den Abzugstabellen.
- **Verbindungssperre:** Außer ihren eigenen Dateien darf die Seite nur die signierte Wertedatei laden. Anfragen aus dem Programm heraus (fetch, XHR) sperrt der Browser sonst auch zum eigenen Server. Nur der Service Worker holt dort die Dateien der App für den Betrieb ohne Netz. Formulare lassen sich nirgendwohin senden.
- **Sichern und laden:** als Datei, freiwillig mit Passwort. Laden geht schon auf der Startseite, weil dort landet, wer den Browser wechselt. Der Knopf unter „Aktuell“ zeigt, ob seit der letzten Sicherung etwas geändert wurde. Datum und Kennung dafür liegen im Browser, nicht in der Sicherung. Safari löscht Daten nach sieben Nutzungstagen ohne Besuch ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)), darauf weist die App hin.
- **Ereignisse bleiben in „Aktuell“ und gibt es zusätzlich je Simulation.** „Aktuell“ ist der Plan, wie er ohne weitere Änderung weiterläuft, dazu gehört, was schon feststeht (Teilzeit ab nächstem Jahr). Das „Was wäre, wenn“ steht in der Simulation: Sie schaltet Ereignisse aus „Aktuell“ für sich ein oder aus und hat eigene. Gespeichert werden nur die Abweichungen, spätere Änderungen in „Aktuell“ kommen also an.
- **Ereignisse in der Rechnung:** Von mehreren gleicher Art gilt das nach Alter letzte, egal in welcher Reihenfolge eingetragen. Ein Alter zählt ab Januar des Jahres, in dem man so alt wird. Was in einem früheren Alter lag, zählt nicht mehr, denn Gehalt, Sparrate und Stand von heute enthalten es schon. Beim Riester-Vertrag ändert „Sparrate“ den eigenen Beitrag, die Zulage bleibt. Wird ein Vertrag gelöscht, gehen seine Ereignisse mit.
- **Entnahme je Simulation:** Eine Simulation rechnet mit dem Entnahme-Szenario von „Aktuell“, bis man ihr ein eigenes gibt. Auf der Seite „Entnahme“ gilt immer das dort gewählte Szenario. Welches Szenario „Aktuell“ nutzt, wird gespeichert.
- **Hinweis auf nicht gesicherte Änderungen:** am Desktop in der Seitenleiste, am Handy als Punkt an „Mehr“. Reine Beispieldaten zählen nicht. Gemeint ist die Sicherung als Datei, der Browser speichert ohnehin von selbst.
- **Fangnetz:** Ein Fehler beim Anzeigen führt zu einer Hinweisseite mit Rückweg und Sicherung statt zu einer leeren Seite.
- **Aufbau der Detailseiten** (weicht vom Prototyp ab, Wunsch von Patrick, 29.12.2026): Jede Sorte Inhalt sieht anders aus. Eingaben stehen offen und in Gruppen, Summen unter einem Summenstrich, Tipps getönt direkt bei der Angabe, „Weitere Angaben“ als umrandeter Knopf mit Vorschau, Fragen als eigener Bereich „Was lohnt sich mehr?“. Der Rechenweg ist ein Zettel in drei Schritten, die Erklärung steckt hinter jeder Zeile. Im Expertenmodus ist alles offen.
- **Entnahme rechnet immer mit der gewählten Simulation.** Hat sie kein Depot, sagt die Seite das und zeigt keine Beträge. Früher wich sie still auf „Aktuell“ aus. Ist das Depot dort gleich wie aktuell, steht das beim Ergebnis.
- **Ansicht:** hell, dunkel oder automatisch wie das Gerät, unter „Mehr“. Die Wahl gilt für dieses Gerät und steckt nicht in der Sicherung. „Alle Daten löschen“ setzt sie zurück.
- **Betrieblicher Vertrag mit laufend wechselndem Fondsanteil:** eine Rendite für den ganzen Vertrag statt Fonds und Rest. Der eingetragene Fondsanteil bestimmt dann nur, wie stark die Beispielverläufe schwanken.
- **Jahresbrief abgleichen:** Aus einer Zeile der Modellrechnung (Entwicklung, Monatsrente, Kapital) folgen Rentenfaktor und Kosten. Geprüft an einem echten Jahresbrief: Mit den so gefundenen Werten lagen alle sechs Zeilen unter 1 % daneben. Die Daten des Briefs stehen nicht im Repository.
- **Garantierte Mindestrente** und Garantiekapital aus dem Vertrag zählen, wenn sie mehr ergeben als Garantiekapital × garantierter Rentenfaktor. Bei anderen Beiträgen ändern sie sich im gleichen Verhältnis. Die Rente fällt nie unter die garantierte.
- **Einmal oder monatlich** nennt die Jahre, ab denen die Rente mehr bringt: einmal ohne Zinsen, einmal angelegt wie das Depot nach Steuern.
- **Mehr oder weniger einzahlen** nennt die Depot-Rendite, bei der Vertrag und Depot gleichauf liegen.
- **Kindererziehungszeiten** stehen als eigener Anteil an den drei Jahren je Kind (0 bis 3), denn Eltern können sie aufteilen ([§ 56 Abs. 2 SGB VI](https://www.gesetze-im-internet.de/sgb_6/__56.html)). Der Anteil verteilt sich gleichmäßig auf die Zeit bis zum dritten Geburtstag.
- **Beitragspause bei Riester** gibt es nur bei „weiter einzahlen“. In der Pause fließen weder Beitrag noch Zulage.
- **Android-Paketname:** `dev.broesamle.rentspannt`.
- **Steuer, die die Auszahlung übersteigt** (große ausschüttende Depots), wird aus dem Depot bezahlt.

## Vereinfachungen

- **Krankenkassenbeitrag auf eine Kapitalauszahlung** (10 Jahre je 1/120) wird in einer Summe vom Einmalbetrag abgezogen.
- **Günstigerprüfung und Kinder:** Bei der Steuer im Arbeitsleben (für den AVD-Vorteil) bleiben Kinderfreibetrag und Kindergeld außen vor.
