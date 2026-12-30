# Rentspannt

**Dein Rentenplaner für Deutschland: Was habe ich im Alter netto im Monat, und wie schließe ich die Lücke?**

[App öffnen](https://app.rentspannt.pbfman.de) · [Website](https://rentspannt.pbfman.de) · [Mitmachen](CONTRIBUTING.md)

<p>
  <img src="docs/bilder/uebersicht-hell.webp" width="240" alt="Übersicht: Netto im Monat, Wunschbetrag und woher das Geld kommt">
  <img src="docs/bilder/vergleich-hell.webp" width="240" alt="Vergleich: aktuell gegen eine Simulation mit Altersvorsorgedepot">
  <img src="docs/bilder/entnahme-hell.webp" width="240" alt="Entnahme: wie lange das Depot im Alter reicht">
</p>

Rentspannt rechnet gesetzliche Rente, betriebliche Altersvorsorge, das neue Altersvorsorgedepot, Riester, eigene Depots und weitere Einnahmen zusammen. Heraus kommt ein Betrag: das Netto im Monat, nach Steuern, Kranken- und Pflegeversicherung, in heutiger Kaufkraft.

Die App braucht kein Konto. Alle Angaben bleiben auf deinem Gerät, dort wird auch gerechnet. Es gibt keine Werbung und keine Messung deines Verhaltens.

## Was sie kann

- **Ergebnis:** Netto im Alter, Lücke zum Wunschbetrag und Vorschläge, wie sie sich schließen lässt
- **Ausprobieren:** bis zu zehn Simulationen neben den echten Daten, zum Beispiel früher in Rente, Teilzeit oder mehr sparen
- **Entscheiden:** Vertrag oder Depot, Rente oder alles auf einmal, die beste Aufteilung bei gleichem Aufwand
- **Depot im Alter:** fünf Arten der Entnahme, auch mit Börsencrash, schwachen Jahren und 500 zufälligen Börsenverläufen
- **Nachrechnen:** jeder Betrag Schritt für Schritt, Gesetzeswerte mit Link zur amtlichen Quelle, geplante Reformen zum Zuschalten
- **Übernehmen:** CSV-Datei der [Digitalen Rentenübersicht](https://www.rentenuebersicht.de), Abgleich mit dem Jahresbrief der betrieblichen Altersvorsorge
- **Sichern:** als Datei, auf Wunsch mit Passwort

Sie läuft ohne Internet, hell und dunkel, am Handy und am Desktop.

## Was sie nicht ist

Rentspannt ist keine Finanz-, Steuer- oder Rechtsberatung und empfiehlt keine Produkte oder Anbieter. Alle Ergebnisse sind Schätzungen ohne Gewähr. Wo die App vereinfacht, steht in [So wird gerechnet](docs/rechnung.md#vereinfachungen). Beamtenversorgung, Rürup, private Rentenversicherungen und die gemeinsame Steuer von Paaren im Alter fehlen noch.

## Benutzen

| Weg | Kosten | Besonderheit |
| --- | --- | --- |
| [Im Browser](https://app.rentspannt.pbfman.de) | kostenlos | lässt sich zum Startbildschirm hinzufügen |
| Selbst betreiben | kostenlos | mit Docker oder als fertige Dateien auf jedem Webserver |
| Android-App | einmalig 6,99 €, in Vorbereitung | verschlüsselter Speicher, App-Sperre, Schutz vor Screenshots |

Alle Funktionen sind überall dieselben. Mit dem Kauf der Android-App unterstützt du die Entwicklung. Wer möchte, [baut sie sich selbst](docs/android.md).

### Mit Docker

```bash
git clone https://github.com/pbfman/rentspannt
cd rentspannt
docker compose up -d
```

Danach läuft die App unter <http://localhost:8080>. Der Container liefert nur fertige Dateien aus, ohne Datenbank, ohne Verbindung nach außen. Soll sie im eigenen Netz auch ohne Internet als App funktionieren, braucht der Browser HTTPS.

### Ohne Docker

Mit [Node.js](https://nodejs.org) ab Version 22:

```bash
npm ci
npm run build                 # fertige Dateien in dist/
```

Den Inhalt von `dist/` kannst du auf jeden Webserver legen.

## Entwickeln

```bash
npm ci
npm run dev                   # http://localhost:5173
npm test                      # Rechnung, Gesetzeswerte, Daten
```

TypeScript, React und Vite, ohne fertige UI-Bibliothek. Code, Texte und Fachbegriffe sind auf Deutsch, weil sich Begriffe wie Rentenfaktor oder Zugangsfaktor schlecht übersetzen lassen.

| Ordner | Was darin liegt |
| --- | --- |
| `src/rechnung/` | die Rechnung: Jahr für Jahr, Entnahme, Börsenverläufe, Rechenweg |
| `src/gesetz/`, `werte/` | Gesetzeswerte mit Quelle, ihre Prüfung und die signierte Aktualisierung |
| `src/daten/` | Datenmodell, Speicher, Sicherung, Import |
| `src/oberflaeche/` | Seiten, Bausteine, Diagramme, Texte |
| `kern/vorsorgeplan/` | Rechenkern von Stephan Ohm, unverändert |
| `tests/`, `e2e/`, `tests-android/` | Tests der Rechnung, der Bedienung und der Android-App |
| `android/`, `docker/`, `tools/` | Android-Projekt, Webserver, Werkzeuge zum Bauen und Prüfen |

Mehr dazu:

- [Mitmachen](CONTRIBUTING.md): Fehler melden, einrichten, Regeln
- [Aufbau](docs/aufbau.md): wie der Code zusammenhängt
- [So wird gerechnet](docs/rechnung.md): Regeln, Annahmen, Vereinfachungen
- [Eingaben](docs/eingaben.md): alle Felder mit Startwert und Grenzen
- [Geprüft gegen](docs/vergleich.md): zweite Rechnung, Finanzministerium, andere Rechner
- [Entscheidungen](docs/entscheidungen.md): warum etwas so ist, wie es ist

## Lizenz

[GNU AGPL 3.0](LICENSE) oder neuer, Copyright (C) 2026 Patrick Brösamle. Nutzen, selbst betreiben und verändern ist erlaubt. Wer eine veränderte Fassung anbietet, muss deren Quelltext offenlegen und ihr einen eigenen Namen geben, siehe [Lizenzhinweise](LIZENZHINWEISE.md).

Der Rechenkern stammt aus [Vorsorgeplan](https://github.com/inazr/vorsorgeplan), Copyright (c) 2026 Stephan Ohm, MIT-Lizenz. Danke dafür!

---

**In English:** Rentspannt is a retirement planner for Germany. It estimates your monthly net income in old age from statutory pension, occupational pension, the new subsidised pension account (Altersvorsorgedepot), Riester contracts and private investments, after tax and social security, in today's money. Everything is calculated and stored on your device. The interface, code and documentation are in German because the subject is German law.
