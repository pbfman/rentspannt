# Offene Punkte

Stand 27. Dezember 2026.

## Bitte entscheiden oder prüfen

1. **Rentenreform-Entwurf fehlt.** Der Bauplan sieht ihn als zuschaltbar vor. Für die Zahlen des Referentenentwurfs vom November 2026 habe ich keine amtliche Fundstelle gefunden, deshalb sind sie nicht eingebaut. Sobald der Entwurf amtlich vorliegt (Kabinettsfassung als Bundestagsdrucksache), lässt er sich ergänzen.
2. **SV-Rechengrößen 2027:** Sie stehen mit der Bundesratsdrucksache 576/26 als „beschlossen“ drin. Die Verkündung im Bundesgesetzblatt habe ich nicht gefunden.
3. **Arbeitslosenversicherung, Kirchensteuersatz, Pauschbeträge:** Der Beitragssatz steht mit Quelle in der Wertedatei. Kirchensteuer (8 oder 9 %) folgt `docs/eingaben.md`; Werbungskosten- und Sonderausgaben-Pauschbeträge kommen aus dem Original.
4. **Paket 12** ist gebaut, ohne dass du den Entwurf vorher gesehen hast: siehe [paket-12.md](paket-12.md).
5. **Nicht vom Bauplan abgedeckt oder vereinfacht:** die beiden Punkte in [entscheidungen.md](entscheidungen.md) unter „Vereinfachungen“.

6. **Wertesuche erreicht die Quelle nicht zuverlässig.** Am 27.12.2026 kam von vier Läufen bei GitHub nur der erste an gesetze-im-internet.de heran („fetch failed“, Ursache unbekannt). Vom elitedesk aus klappte der Probelauf. Die Suche meldet das als Issue und übernimmt nichts Falsches. Bleibt es so, wäre ein wöchentlicher Cronjob auf dem elitedesk (`node tools/wertesuche.mjs`) der nächste Schritt.

## Was nur du machen kannst

- [ ] „Rentspannt“ im Play Store und beim DPMA prüfen, rentspannt.de registrieren
- [ ] Impressum und Datenschutzerklärungen im Repo `rentspannt-website` freigeben
- [ ] Bei netcup Subdomains einrichten. Für die Veröffentlichung (Aktion „Veröffentlichen“, nur von Hand) in GitHub hinterlegen:
  - Geheimnisse `WEB_HOST`, `WEB_BENUTZER`, `WEB_SSH_SCHLUESSEL`, `WEB_KNOWN_HOSTS`
  - Variablen `WEB_ZIEL_APP`, `WEBSITE_URL`
- [ ] Für die Wertesuche mit KI-Gegenprobe: Geheimnis `ANTHROPIC_API_KEY`
- [ ] Für signierte Werte: `node tools/signieren.mjs schluessel` ausführen, Geheimnis `WERTE_SIGNIER_SCHLUESSEL` und Variablen `WERTE_SCHLUESSEL`, `WERTE_URL` setzen. Die Wertedatei samt `.sig` lädt noch niemand automatisch hoch.
- [ ] Android: Gerätetest, Entwicklerkonto, Plus-Produkt, Icon, Signierschlüssel ([android.md](android.md))
