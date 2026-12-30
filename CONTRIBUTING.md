# Mitmachen

Schön, dass du helfen möchtest. Auch ohne zu programmieren geht viel: Fehler melden, Texte verständlicher machen, eine Rechnung mit deinem Rentenbescheid vergleichen.

## Fehler und Ideen

Am besten als [Issue](https://github.com/pbfman/rentspannt/issues/new/choose). Bei falschen Beträgen helfen die Eingaben, das Ergebnis der App und was du erwartet hättest, möglichst mit Quelle.

**Bitte keine echten persönlichen Zahlen und keine Sicherungsdatei hochladen.** Issues sind öffentlich. Ändere Beträge und Geburtsdatum so, dass der Fehler noch zu sehen ist.

Sicherheitslücken bitte nicht als Issue, siehe [SECURITY.md](SECURITY.md).

## Einrichten

Du brauchst [Node.js](https://nodejs.org) ab Version 22.

```bash
git clone https://github.com/pbfman/rentspannt
cd rentspannt
npm ci
npm run dev                      # App unter http://localhost:5173, lädt Änderungen sofort
npx playwright install chromium  # einmalig, für die Browsertests
```

| Befehl | Was er tut |
| --- | --- |
| `npm test` | Rechnung, Gesetzeswerte und Daten (Vitest) |
| `npm run build && npm run test:e2e` | Bedienung im Browser, am Handy- und Desktop-Format (Playwright) |
| `npm run stil` | Regeln und Formatierung prüfen (ESLint, Prettier) |
| `npm run formatieren` | beides in Ordnung bringen |
| `npm run test:original` | Rechenkern: Prüfsummen und seine 263 eigenen Prüfungen |
| `npm run test:alle` | alles nacheinander, wie vor einem Pull Request |

Android braucht mehr, siehe [docs/android.md](docs/android.md).

## Regeln

**Rechnen**

- Eine Rechenregel bekommt zuerst einen Test mit bekanntem Ergebnis, dann den Code. Kein Test wird gelockert, damit er besteht.
- Ein Gesetzeswert kommt nur mit amtlicher Quelle und wörtlichem Zitat in `werte/`, nie aus dem Gedächtnis.
- `kern/vorsorgeplan` ist fremder Code und bleibt unverändert. Neue Versionen kommen als Ganzes, siehe [kern/HERKUNFT.md](kern/HERKUNFT.md).
- Die Oberfläche ruft nur `src/rechnung` auf, nie den Kern.
- Was die App vereinfacht, steht in [docs/rechnung.md](docs/rechnung.md).

**Daten**

- Die App lädt im Betrieb nichts von fremden Servern, auch keine Schriften. Einzige Ausnahme ist die signierte Datei mit Gesetzeswerten, wenn man danach sucht.
- Persönliche Angaben verlassen das Gerät nie.
- Keine Zugangsdaten und keine echten Vertragsdaten ins Repository.

**Oberfläche**

- Einfache Sprache. Fachbegriffe bekommen ein „i“ mit zwei Erklärungen, einfach und genauer (`src/oberflaeche/texte.ts`).
- „Aktuell“ statt „Heute“, „betriebliche Altersvorsorge“ statt „Betriebsrente“, „in heutiger Kaufkraft“ statt „real“.
- Keine Empfehlung für einzelne Produkte oder Anbieter.
- Jede Seite funktioniert bei 390 × 844 und 1440 × 900 Pixeln, hell und dunkel, mit Tastatur und Screenreader. Bei 320 Pixeln steht nichts über.

## Pull Requests

1. Vor größeren Änderungen bitte erst ein Issue, damit niemand umsonst arbeitet.
2. Ein Thema je Pull Request, mit einem Satz, was sich für wen ändert.
3. `npm run test:alle` läuft durch. Die Prüfung auf GitHub baut zusätzlich Docker-Container und Android-App und lässt die App bei Änderungen am Android-Teil in Emulatoren laufen.
4. Wenn etwas anders entschieden wurde als bisher, kurz in [docs/entscheidungen.md](docs/entscheidungen.md) festhalten.
5. Die Version zählt GitHub nach dem Mergen selbst weiter, wenn sich an der App etwas geändert hat: ohne Marke 1.2.3 → 1.2.4, mit `[minor]` in einer Commit-Nachricht 1.2.3 → 1.3.0 (neue Funktion), mit `[major]` 1.2.3 → 2.0.0 (großer Umbau).

Beiträge stehen unter derselben Lizenz wie das Projekt, der [GNU AGPL 3.0 oder neuer](LICENSE).
