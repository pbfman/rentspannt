# Rentspannt

Dein Rentenplaner: Was habe ich im Alter netto im Monat, und wie schließe ich die Lücke?

Rentspannt rechnet gesetzliche Rente, betriebliche Altersvorsorge, Altersvorsorgedepot und eigenes Depot zusammen, dazu Riester und weitere Einnahmen. Die App ist Open Source, braucht kein Konto und speichert alle Zahlen nur auf dem Gerät.

## Was sie kann

- Netto im Alter in heutiger Kaufkraft, nach Steuern und Krankenkasse, mit Lücke zum Wunschbetrag
- Jeder Betrag mit Formel und Herkunft, Gesetzeswerte mit amtlicher Quelle
- Simulationen neben den echten Daten, Entnahmearten, Crash und schwache Jahre, 500 Börsenverläufe
- Läuft ohne Internet, hell und dunkel, am Handy und am Desktop

## Selbst betreiben

```bash
docker compose up -d          # http://localhost:8080
```

Ohne Docker (Node.js ab Version 22):

```bash
npm ci
npm run dev                   # Entwicklung
npm run build                 # fertige Dateien in dist/
```

## Prüfen

```bash
npx playwright install chromium   # einmalig
npm run test:alle
```

Die Rechnung wird gegen das Original von Vorsorgeplan und gegen Rechner von Finanzfluss geprüft, siehe [docs/vergleich.md](docs/vergleich.md).

## Inhalt

| Ordner | Was darin liegt |
| --- | --- |
| `src/rechnung/` | eigene Jahresschleife, Entnahme, Börsenverläufe |
| `src/gesetz/`, `werte/` | Gesetzeswerte mit Quelle, Prüfung, Signatur |
| `src/daten/` | Datenmodell, Speicher, Export und Import |
| `src/oberflaeche/` | Seiten, Bausteine, Diagramme, Texte |
| `android/` | Android-Projekt, siehe [docs/android.md](docs/android.md) |
| `tools/` | wöchentliche Wertesuche und Signatur |
| `kern/vorsorgeplan/` | Rechenkern von Stephan Ohm, unverändert |
| `docs/` | Bauplan, Konzept, [Entscheidungen](docs/entscheidungen.md), [offene Punkte](docs/offene-punkte.md) |
| `prototyp/` | ursprünglicher Klick-Prototyp |

## Lizenz

MIT. Der Rechenkern stammt aus [Vorsorgeplan](https://github.com/inazr/vorsorgeplan), Copyright (c) 2026 Stephan Ohm, ebenfalls MIT.

Rentspannt ist keine Finanz-, Steuer- oder Rechtsberatung. Alle Ergebnisse sind Schätzungen ohne Gewähr.
