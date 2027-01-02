# Aufbau

Rentspannt ist eine reine Browser-App: fertige Dateien, kein Server, kein Konto. Die Android-App ist dieselbe Oberfläche in einer Hülle ([Capacitor](https://capacitorjs.com)).

```text
Oberfläche  ──►  Rechnung  ──►  Rechenkern
src/oberflaeche  src/rechnung   kern/vorsorgeplan (fremd, unverändert)
     │                │
     ▼                ▼
   Daten           Gesetzeswerte
 src/daten       src/gesetz, werte/
```

Die Pfeile gelten nur in dieser Richtung. Die Oberfläche kennt den Kern nicht, die Rechnung kennt die Oberfläche nicht.

## Daten: `src/daten`

Gespeichert werden nur Eingaben, nie Ergebnisse. Alles steckt in einem `Plan` (`modell.ts`):

| Teil | Inhalt |
| --- | --- |
| `ich` | Angaben zur Person und Annahmen für die Zukunft |
| `vorsorgen` | die echten Verträge und Depots, in der App „Aktuell“ |
| `simulationen` | bis zu zehn, A bis J. Jede speichert nur, was anders ist als in „Aktuell“ |
| `entnahmen` | bis zu zehn Szenarien, wie das Depot im Alter genutzt wird |
| `gesetz` | übernommene, abgelehnte und nachgeladene Gesetzeswerte |
| `einstellungen` | Anzeige und gewähltes Szenario |

- `welt.ts` macht aus „Aktuell“ oder einer Simulation die Angaben, mit denen gerechnet wird.
- `angleichen.ts` prüft alles, was von außen kommt (Sicherung, alter Speicher, anderes Fenster), und übernimmt nur bekannte Felder in erlaubten Grenzen.
- `speicher.ts` legt den Plan im Browser in IndexedDB ab, auf Android in einer verschlüsselten Datenbank (`android.ts`).

## Rechnung: `src/rechnung`

`index.ts` ist die Tür nach außen. Die wichtigsten Funktionen:

| Funktion | Liefert |
| --- | --- |
| `rechne(plan, welt, szenario, heute)` | das Ergebnis Jahr für Jahr, mit Rechenweg |
| `spanne(…)` | schlecht, gut und Trefferquote aus 500 Börsenverläufen |
| `vorschlaege(…)`, `besteAufteilung(…)` | was die Lücke schließt und welche Aufteilung am meisten bringt |
| `lohntSich(…)`, `auszahlwege(…)` | Vertrag oder Depot, einmal oder monatlich |

Im Zentrum steht die Jahresschleife `laufe()` in `schleife.ts`. Sie geht jedes Jahr dieselben Schritte durch und hat für jeden ein Modul:

| Schritt | Datei |
| --- | --- |
| Gesetzeswerte und Annahmen für ein Jahr | `annahmen.ts` |
| Rentenbeginn und Rentenpunkte gegenüber dem Rentenbrief | `rentenpunkte.ts`, `rente.ts` |
| Betriebliche Altersvorsorge und Riester | `vertraege.ts` |
| Altersvorsorgedepot | `avd.ts` |
| Zulagen für alle geförderten Verträge zusammen | `foerderung.ts` |
| Kranken- und Pflegeversicherung | `krankenkasse.ts` |
| Einkommensteuer, Einmalbeträge | `schleife.ts` |
| Depots: sparen, entnehmen, versteuern | `depot.ts` |

`lauf.ts` enthält, was alle brauchen: Zeitrechnung in Monaten, Ereignisse und die Zeilen eines Jahres. Vom Rechenkern kommen einzelne Bausteine wie der Steuertarif oder das Depot mit Kaufjahren. Welche Regeln gelten, steht in [rechnung.md](rechnung.md).

Lange Rechnungen laufen in einem Web Worker (`hintergrund.ts`). Es läuft immer nur eine, und was beim Umschalten überholt ist, wird gestrichen.

## Gesetzeswerte: `src/gesetz` und `werte/`

`werte/2027-01.json` enthält jeden Gesetzeswert mit Jahr, Status, amtlicher Quelle, wörtlichem Zitat und Erklärung. Vor dem Rechnen ersetzen diese Werte die Tabellen des Kerns.

- `pruefen.ts` lässt nur amtliche Seiten als Quelle und plausible Größen zu.
- `suche.ts` lädt auf Wunsch eine neuere Datei und prüft ihre Signatur. Gerechnet wird mit neuen Werten erst, wenn man sie übernimmt.
- Eine Aktion auf GitHub sucht jede Woche auf den amtlichen Seiten nach neuen Werten (`tools/wertesuche.mjs`) und meldet Funde als Issue.

## Oberfläche: `src/oberflaeche`

React mit normalem CSS (`app.css`), ohne UI-Bibliothek. Die Diagramme sind eigene SVG-Bausteine.

| Datei oder Ordner | Aufgabe |
| --- | --- |
| `App.tsx`, `Navigation.tsx`, `Desktop.tsx` | Gerüst, Reiter, Ansicht für breite Fenster ab 820 Pixeln |
| `seiten/` | eine Datei je Seite oder größerem Abschnitt |
| `blaetter/` | Dialoge, die von unten aufgehen |
| `bausteine/` | Eingabefelder, Diagramme, Aufklapper, Symbole |
| `zustand.tsx` | Plan und Bedienzustand, dazu die Haken für Ergebnisse (`useErgebnisse`, `useSpannen`) |
| `pfade.ts` | Lesen und Setzen über Pfade wie `aktuell.ich.brutto` oder `A.post.d1.sparrate` |
| `felder.ts`, `texte.ts` | Beschriftung und Grenzen aller Felder, Erklärungen in zwei Fassungen |

Ein Eingabefeld ist damit eine Zeile: `<Feld pfad="aktuell.ich.brutto" />`. In einer Simulation landet derselbe Pfad mit „A“ vorn als Abweichung.

## Bauen und ausliefern

- `vite-kern.ts` bindet den Rechenkern ein, ohne ihn zu ändern.
- `vite-web.ts` setzt beim Bauen die Sicherheitsregeln (Content-Security-Policy) und erzeugt den Service Worker, mit dem die App ohne Netz läuft.
- `Dockerfile` baut die Dateien und liefert sie mit nginx aus.
- `web.json` enthält die Adressen der gehosteten Version. Die Aktion „Veröffentlichen“ baut sie und prüft danach, ob der Server genau diese Dateien ausliefert.

Einstellungen beim Bauen, alle freiwillig:

| Variable | Wirkung |
| --- | --- |
| `VITE_WEBSITE` | Impressum, Datenschutzerklärung und Nutzungsbedingungen auf der Startseite, unter „Mehr“ und „Über die App“. Ohne Angabe fehlen sie, denn verantwortlich ist, wer selbst betreibt |
| `VITE_WERTE_URL`, `VITE_WERTE_SCHLUESSEL` | Suche nach neuen Gesetzeswerten: Adresse der Datei und öffentlicher Schlüssel |

## Tests

| Wo | Was |
| --- | --- |
| `tests/` | Rechnung, Werte, Daten und Helfer der Oberfläche. `zweitrechnung.ts` rechnet alles ein zweites Mal, unabhängig geschrieben, und wird an 1.000 zufälligen Plänen verglichen |
| `e2e/` | Bedienung im Browser, am Handy- und Desktop-Format, dazu Barrierefreiheit, Betrieb ohne Netz und zufälliges Herumklicken |
| `tests-android/` | bedient die App im Emulator |

Die Browsertests spielen an einem festen Tag, damit Beträge vergleichbar bleiben. `E2E_HEUTE=2027-07-01 npm run test:e2e` prüft einen anderen; Tests mit festen Beträgen schlagen dann fehl.
