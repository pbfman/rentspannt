# Rentspannt

Rentenplaner für Deutschland. Zeigt das Netto im Alter in heutiger Kaufkraft. Oberfläche, Texte und Fachbegriffe sind auf Deutsch.

## Zuerst lesen

1. `docs/umsetzung.md`: Technik, Rechenregeln, Seiten, Arbeitspakete. Gilt bei Widersprüchen in Rechnung und Technik.
2. `prototyp/`: gilt für Aussehen, Texte und Bedienung. Die Beträge dort sind keine Sollwerte.
3. Bei Bedarf `docs/konzept.md`, `docs/eingaben.md`, `docs/werte-und-tests.md`.

## Regeln

- `kern/vorsorgeplan` nie ändern. Nur einzelne Funktionen daraus nutzen, `simulate` und `maxNet` nur als Gegenprobe in Tests.
- Die Oberfläche spricht nur mit `src/rechnung`, nie direkt mit dem Kern.
- Gesetzeswerte nur mit amtlicher Quelle, nie aus dem Gedächtnis. Fehlt eine Quelle, nachfragen.
- Rechenregeln erst als Test schreiben, dann umsetzen. Keinen Test lockern, damit er besteht.
- Die App lädt im Betrieb nichts von fremden Servern, auch keine Schriften.
- Keine Zugangsdaten im Repository. Keine Empfehlungen für einzelne Produkte.
- „Aktuell“ statt „Heute“, „betriebliche Altersvorsorge“ statt „Betriebsrente“, „in heutiger Kaufkraft“ statt „real“.

## Arbeitsweise

- Ein Arbeitspaket nach dem anderen, je ein Branch und ein Pull Request. Fertig ist es erst, wenn die Bedingung aus der Tabelle erfüllt ist.
- Jede Seite bei 390 × 844 und 1440 × 900 Pixeln mit dem Prototyp vergleichen, hell und dunkel. Bei 320 Pixeln darf nichts überstehen.
- Was nicht geregelt ist, sinnvoll entscheiden und in `docs/entscheidungen.md` notieren.
- Vorher fragen, wenn eine Rechenregel falsch erscheint, etwas Geld kostet, Daten das Gerät verlassen oder etwas öffentlich wird.

## Befehle

- `node beispiele/jahresschleife.mjs`: eigene Schleife gegen das Original, Abweichung unter 1 %
- `node tests/referenz-pruefen.mjs`: Referenzfälle
- `cd kern/vorsorgeplan && node test/run-tests.mjs`: 263 Prüfungen des Originals

- `npm run dev`: App lokal starten
- `npm run build`: Typen prüfen und nach `dist/` bauen, `npm run preview` zeigt das Ergebnis
- `npm test`: Rechnung, Gesetzeswerte und Daten (Vitest)
- `npm run test:original`: Prüfsummen und die 263 Prüfungen des Originals
- `npm run test:e2e`: Bedienung im Browser (Playwright), vorher `npm run build`
- `npm run test:alle`: alles nacheinander

Stand der Arbeitspakete: `docs/stand.md`.
