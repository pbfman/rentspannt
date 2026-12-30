# Sicherheit

Rentspannt rechnet und speichert alles auf dem Gerät. Wichtig sind deshalb vor allem Fehler, durch die Angaben das Gerät verlassen, eine präparierte Sicherungs- oder CSV-Datei Schaden anrichtet, sich die Verschlüsselung einer Sicherung umgehen lässt, gefälschte Gesetzeswerte angenommen werden oder die Sperre der Android-App nicht hält.

**Bitte melde so etwas nicht als öffentliches Issue**, sondern über „Report a vulnerability“ im Reiter [Security](https://github.com/pbfman/rentspannt/security) oder an die Adresse im [Impressum](https://rentspannt.pbfman.de/impressum/). Du bekommst Antwort, sobald es geht. Das ist ein Projekt in der Freizeit, eine Prämie gibt es nicht.

Korrigiert wird immer nur die neueste Version.

## Was schon eingebaut ist

- Strenge Content-Security-Policy: keine fremden Skripte, keine Verbindungen außer zur Datei mit den Gesetzeswerten
- Gesetzeswerte nur mit gültiger Ed25519-Signatur, und auch dann erst nach Zustimmung
- Eingelesene Dateien werden Feld für Feld geprüft, Unbekanntes fällt weg (`src/daten/angleichen.ts`)
- Sicherung mit Passwort: AES-256-GCM, Schlüssel aus PBKDF2 mit 600.000 Runden
- Android: verschlüsselte Datenbank, Schlüssel im Android Keystore, App-Sperre, keine Cloud-Sicherung
