# Offene Punkte

Stand 28. Dezember 2026. Alles, was ohne Zugänge, Freigaben oder ein echtes Handy ging, ist erledigt.

## Was nur du tun kannst

1. **Rechtstexte lesen und freigeben.** Repo `rentspannt-website`: `httpdocs/impressum/`, `httpdocs/datenschutz-web/`, `httpdocs/datenschutz-app/`. Sie lehnen sich an CouponTresor an und sind nicht anwaltlich geprüft.
2. **Namen prüfen, Domain registrieren.** „Rentspannt“ im [Play Store](https://play.google.com/store/search?q=Rentspannt&c=apps) und beim [DPMA](https://register.dpma.de/DPMAregister/marke/basis) suchen, dann rentspannt.de registrieren. Bei einer anderen Domain `web.json` anpassen.
3. **Signierschlüssel hinterlegen.** Er liegt fertig in `~/workspace/rentspannt-zugang/WERTE_SIGNIER_SCHLUESSEL.txt` (nicht im Repo). Inhalt als [neues Geheimnis](https://github.com/pbfman/rentspannt/settings/secrets/actions/new) `WERTE_SIGNIER_SCHLUESSEL` einfügen. Danach die Datei sicher aufbewahren.
4. **Webseite anschalten.**
   - Auf GitHub die Aktion [Veröffentlichen](https://github.com/pbfman/rentspannt/actions/workflows/veroeffentlichen.yml) einmal starten. Sie legt die fertige App in den Zweig `webversion`.
   - Im Webhosting die Subdomain app.rentspannt.de anlegen und über Git mit `pbfman/rentspannt`, Zweig `webversion`, verbinden.
   - rentspannt.de genauso mit `pbfman/rentspannt-website` verbinden, Dokumentenstamm `httpdocs`.
5. **Wertesuche auf dem elitedesk einrichten** (GitHub erreicht gesetze-im-internet.de nicht zuverlässig). Ein Befehl:
   ```bash
   (crontab -l 2>/dev/null; echo "23 6 * * 1 $HOME/workspace/rentspannt/tools/wertesuche-cron.sh") | crontab -
   ```
6. **App auf dem Handy ansehen.** Die APK liegt beim neuesten [Testlauf auf main](https://github.com/pbfman/rentspannt/actions/workflows/tests.yml?query=branch%3Amain) unter „Artifacts“, `rentspannt-debug-apk`.
7. **Play Store:** Entwicklerkonto anlegen und das Produkt „Plus“ für 6,99 €. Danach lässt sich der Kauf einbauen.

Freiwillig: das Geheimnis `ANTHROPIC_API_KEY` für die KI-Gegenprobe. Ohne sie meldet die Wertesuche Funde nur als Issue, mit ihr trägt sie bestätigte Werte selbst ein.

## Wissenswert

- **Rentenreform:** Der Entwurf stammt aus einer Kopie auf portal-sozialpolitik.de, das Ministerium hat ihn nicht dauerhaft veröffentlicht. Das spätere Rentenalter („etwa sechs Monate alle zehn Jahre“) stammt aus dem Bericht der Rentenkommission. Beides ist aus, bis man es zuschaltet.
- **SV-Rechengrößen 2027** stehen mit der Bundesratsdrucksache 576/26 als „beschlossen“ drin. Die Verkündung im Bundesgesetzblatt habe ich nicht gefunden.
- **Paket 12** ist gebaut, ohne dass du den Entwurf vorher gesehen hast: [paket-12.md](paket-12.md).
