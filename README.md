# Rentspannt

Dein Rentenplaner: Was habe ich im Alter netto im Monat, und wie schließe ich die Lücke?

Rentspannt rechnet gesetzliche Rente, betriebliche Altersvorsorge, Altersvorsorgedepot und eigenes Depot zusammen, dazu Riester und weitere Einnahmen. Die App ist Open Source, braucht kein Konto und speichert alle Zahlen nur auf dem Gerät.

**[App öffnen](https://app.rentspannt.pbfman.de)** · [Website](https://rentspannt.pbfman.de)

## Was sie kann

- Netto im Alter in heutiger Kaufkraft, nach Steuern und Krankenkasse, mit Lücke zum Wunschbetrag
- Jeder Betrag mit Formel und Herkunft, Gesetzeswerte mit amtlicher Quelle
- Übernimmt die CSV-Datei der Digitalen Rentenübersicht
- Zeigt, ob sich ein Beitrag im Vertrag oder im Depot mehr lohnt, und rechnet geplante Reformen auf Wunsch mit
- Simulationen neben den echten Daten, Entnahmearten, Crash und schwache Jahre, 500 Börsenverläufe
- Sichern und laden als Datei, auf Wunsch mit Passwort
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

Die Rechnung wird gegen eine zweite, unabhängig geschriebene Rechnung geprüft, dazu gegen Vorsorgeplan, die Lohnsteuer des Finanzministeriums und Rechner von Finanzfluss, siehe [docs/vergleich.md](docs/vergleich.md).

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

[GNU AGPL 3.0](LICENSE) oder neuer, Copyright (C) 2026 Patrick Brösamle. Nutzen, selbst hosten und verändern ist erlaubt. Wer eine veränderte Fassung anbietet, muss deren Quelltext offenlegen. Name und Logo sind davon ausgenommen, siehe [LIZENZHINWEISE.md](LIZENZHINWEISE.md). Stände bis zum 29. Dezember 2026 bleiben unter MIT.

Der Rechenkern stammt aus [Vorsorgeplan](https://github.com/inazr/vorsorgeplan), Copyright (c) 2026 Stephan Ohm, MIT-Lizenz.

Rentspannt ist keine Finanz-, Steuer- oder Rechtsberatung. Alle Ergebnisse sind Schätzungen ohne Gewähr.
