# Rentspannt

Dein Rentenplaner: Was habe ich im Alter netto im Monat, und wie schließe ich die Lücke?

Rentspannt rechnet gesetzliche Rente, betriebliche Altersvorsorge, Altersvorsorgedepot und eigenes Depot zusammen. Die App ist Open Source, braucht kein Konto und speichert alle Zahlen nur auf dem Gerät.

**Stand:** Das Projekt startet gerade. Es gibt ein Konzept, einen Klick-Prototyp und eine Machbarkeitsprobe für die Rechnung.

## Inhalt

| Ordner | Was darin liegt |
| --- | --- |
| `docs/umsetzung.md` | Bauplan mit Technik, Rechenregeln und Arbeitspaketen |
| `docs/konzept.md` | Umfang, Gründe und Entscheidungen |
| `docs/eingaben.md` | alle Felder mit Startwert und Grenzen |
| `docs/werte-und-tests.md` | Gesetzeswerte und Testfälle |
| `prototyp/` | Klick-Prototyp, einfach `index.html` im Browser öffnen |
| `kern/vorsorgeplan/` | Rechenkern von Stephan Ohm, unverändert |
| `beispiele/` | Machbarkeitsprobe zur eigenen Jahresschleife |
| `tests/referenzfaelle.json` | nachgerechnete Testfälle |

## Ausprobieren

```bash
node beispiele/jahresschleife.mjs      # Probe gegen das Original
node tests/referenz-pruefen.mjs        # Testfälle nachrechnen
```

Beides braucht nur Node.js ab Version 20.

## Lizenz

MIT. Der Rechenkern stammt aus [Vorsorgeplan](https://github.com/inazr/vorsorgeplan), Copyright (c) 2026 Stephan Ohm, ebenfalls MIT.

Rentspannt ist keine Finanz-, Steuer- oder Rechtsberatung. Alle Ergebnisse sind Schätzungen ohne Gewähr.
