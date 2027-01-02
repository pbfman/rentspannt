# Entscheidungen

Warum etwas so ist, wie es ist. Regeln und Vereinfachungen der Rechnung stehen in [rechnung.md](rechnung.md).

## Grundsätze

- **Alles bleibt auf dem Gerät.** Keine Anmeldung, kein Server, keine Messung. Was die App speichert, liegt im Browser oder in der Android-App. Wer umziehen will, sichert eine Datei.
- **Nachrechnen können.** Jeder Betrag lässt sich bis zur Formel und jeder Gesetzeswert bis zur amtlichen Quelle zurückverfolgen. Ein Test liest die angezeigten Formeln und rechnet sie nach.
- **Keine Schranken.** Alle Funktionen sind für alle da. Nur die fertige Android-App kostet einmalig Geld, sie finanziert die Entwicklung.
- **AGPL 3.0:** Rentspannt bleibt Open Source, und wer eine veränderte Fassung anbietet, muss sie offenlegen. Name und Logo sind ausgenommen, damit niemand eine fremde Fassung für das Original hält.

## Rechnung

- **Eigene Jahresschleife statt des ganzen Kerns:** Vorsorgeplan kennt weder betriebliche Altersvorsorge noch Pausen, Abschläge nach Versicherungsjahren oder verschiedene Entnahmearten. Genutzt werden deshalb nur einzelne geprüfte Bausteine. Das Original dient als Gegenprobe.
- **Eine zweite Rechnung in den Tests:** Sie ist unabhängig geschrieben und rechnet in Monaten statt Jahren. So fallen Denkfehler auf, die ein Test aus derselben Feder nicht sieht.
- **Kinderzulage** nach dem Gesetzestext, je Kind bis 300 €. Das Original deckelt die Summe aller Kinder auf den Beitrag.
- **Riester-Felder heißen wie in der Jahresmitteilung**, und für den Übertrag reicht eine Zahl. Bei den Wechselkosten steht der gesetzliche Höchstbetrag, damit der Übertrag nie zu gut aussieht. Die App sagt, welche Garantie dabei wegfällt, und empfiehlt nichts.
- **Vergleich über die ganze Rentenzeit** statt nur im ersten Jahr, weil der Auszahlplan des AVD niedrig beginnt und steigt.

## Oberfläche

- **„Aktuell“ und „Simulation“ sind streng getrennt.** In „Aktuell“ steht nur, was wirklich da ist oder schon feststeht. Eine Simulation speichert nur ihre Abweichungen, spätere Änderungen in „Aktuell“ kommen also an. Vorschläge legen immer eine neue Simulation an und überschreiben nichts.
- **Neue Gesetzeswerte gelten erst, wenn man sie übernimmt**, mit Wirkung auf das eigene Ergebnis daneben. Auch ein bekannter Wert ändert sich nie von selbst. Die Liste bleibt kurz: Übernommenes verschwindet mit dem Ende seines Jahres, von nicht Übernommenem steht je Größe nur das neueste da, das schon gilt.
- **Verschiedenes sieht verschieden aus:** Eingaben stehen offen und in Gruppen, Summen unter einem Strich, Tipps getönt direkt bei der Angabe, Fragen als eigener Bereich. Der Rechenweg ist ein Zettel in drei Schritten, die Erklärung steckt hinter jeder Zeile. Im Expertenmodus ist alles offen.
- **Zwei Erklärungen je Begriff**, einfach und genauer. Welche zuerst erscheint, stellt man unter „Mehr“ ein.
- **„Schlecht“ ist nicht der schlimmste Fall**, sondern die Grenze zu den schlechtesten 10 von 100 Verläufen. Deshalb kann sie über dem Wunsch liegen, obwohl ihn nicht alle Verläufe erreichen. Das steht dabei.
- **Die Entnahme rechnet immer mit der gewählten Simulation.** Hat sie kein Depot, sagt die Seite das, statt still auf „Aktuell“ auszuweichen.
- **Löschen lässt sich rückgängig machen.** Nur „Alle Daten löschen“ ist endgültig und bietet vorher eine Sicherung an.
- **Fangnetz:** Ein Fehler beim Anzeigen führt zu einer Hinweisseite mit Rückweg und Sicherung, nie zu einer leeren Seite.
- **Digitale Rentenübersicht:** Gelesen wird die amtliche CSV-Datei, nur auf dem Gerät. Fehlt bei einem betrieblichen Vertrag das Guthaben, wird es aus der erreichten Rente geschätzt und so gekennzeichnet. Unbekannte Arten landen als weitere Einnahme mit Hinweis.

## Technik

- **Verbindungssperre:** Außer ihren eigenen Dateien darf die Seite nur die signierte Wertedatei laden. Anfragen aus dem Programm heraus sperrt der Browser sonst auch zum eigenen Server. Nur der Service Worker holt dort die Dateien der App für den Betrieb ohne Netz.
- **Sicherung:** Datum und Kennung der letzten Sicherung liegen im Browser, nicht in der Datei. Safari löscht Daten nach sieben Nutzungstagen ohne Besuch ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)), darauf weist die App hin.
- **Lange Rechnungen** laufen im Web Worker, immer nur eine. Was beim Umschalten oder Ziehen überholt ist, wird gestrichen statt gerechnet.
- **Eine Version für Web und Android:** Es ist derselbe Code, deshalb steht unter „Mehr“ in beiden dieselbe Nummer. Android zeigt dazu in Klammern die Baunummer, die der Play Store verlangt. Beides zählt GitHub weiter (`tools/version.mjs`, Aktionen „Version“ und „Android-Verkaufsfassung“).
- **Heutige Kaufkraft auf den Monat genau:** Je Kalenderjahr gerechnet sprangen an Neujahr alle Beträge um knapp 2 %, weil ein ganzes Jahr Inflation auf einmal wegfiel.
- **Datenschutzerklärung und Nutzungsbedingungen:** Sie sind fest in der App eingebaut und deshalb auch offline lesbar, auf der Startseite mit einem Tipp, sonst über „Mehr“ mit zwei. Dieselben Texte stehen auf der Webseite, deren Kontrollskript vergleicht beide. Die Bedingungen schränken die Rechte aus der AGPL nicht ein.
- **Suche nach Gesetzeswerten:** Eine Zahl gilt nur als bestätigt, wenn ein fester Ausdruck und eine KI unabhängig voneinander dasselbe lesen, das Zitat wörtlich in der Quelle steht und der Sprung plausibel ist. Alles andere wird als Issue gemeldet.
- **Veröffentlichen prüft sich selbst:** Jede Datei auf dem Server muss dem Bau gleichen. Fehlt eine, läuft die App nicht ohne Netz.
- **Alte Android-WebView** (vor Version 111): Statt einer leeren Seite erscheint die Bitte um ein Update.
- **Statusleiste und Kamera:** Hintergründe reichen bis zum Bildschirmrand, Text und Knöpfe nie. Den Abstand setzt die Seite selbst (`--oben`, `--rechts`, `--unten`, `--links` in `app.css`), denn ab WebView 140 überlässt Capacitor ihn ihr. Ältere rückt Android ein, dort färbt `FensterPlugin.java` den Streifen dahinter wie die App. Der Gerätetest misst beides nach.
- **Die Verkaufsfassung für Android** baut GitHub ohne Unterschrift, unterschrieben wird auf dem eigenen Rechner. So liegt der Schlüssel nie im Netz.
- **Logo:** `tools/zeichen.mjs` erzeugt alle Fassungen aus einer Quelle.
