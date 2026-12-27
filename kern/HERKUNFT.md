# Herkunft des Rechenkerns

- Projekt: [Vorsorgeplan](https://github.com/inazr/vorsorgeplan) von Stephan Ohm, MIT-Lizenz
- Version: 1.6.0, Commit `a109f6811c67869bc13d09069b86423563ab0327` vom 29. Oktober 2026
- Weggelassen: Schriften, Diagrammbibliothek, Bildschirmfotos und GitHub-Abläufe. `scripts/build.mjs` läuft deshalb hier nicht, die Prüfungen laufen.
- Alle übrigen Dateien sind unverändert. `pruefsummen.txt` enthält ihre SHA-256-Werte.

Prüfen:

```bash
cd kern/vorsorgeplan
sha256sum -c ../pruefsummen.txt
node test/run-tests.mjs
```

Eine neue Version kommt als Ganzes hinein, danach werden Prüfsummen, Commit und Datum hier erneuert.
