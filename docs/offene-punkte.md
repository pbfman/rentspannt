# Offene Punkte

Stand 29. Dezember 2026. Alles, was ohne Zugänge, Freigaben oder ein echtes Handy ging, ist erledigt.

## Was nur du tun kannst

1. **App auf dem Handy ansehen.** Die APK liegt beim neuesten [Testlauf auf main](https://github.com/pbfman/rentspannt/actions/workflows/tests.yml?query=branch%3Amain) unter „Artifacts“, `rentspannt-debug-apk`.
2. **Android-App in den Play Store laden** (Bezahl-App, 6,99 €). Alles dafür steht in [play-store.md](play-store.md).

Freiwillig: das Geheimnis `ANTHROPIC_API_KEY` für die KI-Gegenprobe. Ohne sie meldet die Wertesuche Funde nur als Issue, mit ihr trägt sie bestätigte Werte selbst ein.

## Wissenswert

- **Neue Gesetzeswerte:** Der elitedesk sucht jeden Montag um 6:23 Uhr (Benutzer `claude`, `tools/wertesuche-cron.sh`, Verlauf in `~/workspace/rentspannt-wertesuche.log`). GitHub sucht zusätzlich, erreicht die amtlichen Seiten aber nicht immer. Funde stehen als [Issue](https://github.com/pbfman/rentspannt/issues) da, übernommen wird nichts von selbst.
- **Signierschlüssel:** Er ist auf GitHub hinterlegt. Die Datei `~/workspace/rentspannt-zugang/WERTE_SIGNIER_SCHLUESSEL.txt` sicher aufbewahren, sie ist die einzige Kopie.
- **Adresse:** Die Website läuft unter [rentspannt.pbfman.de](https://rentspannt.pbfman.de), die App unter [app.rentspannt.pbfman.de](https://app.rentspannt.pbfman.de). Eine neue Version kommt mit der Aktion [Veröffentlichen](https://github.com/pbfman/rentspannt/actions/workflows/veroeffentlichen.yml) in den Zweig `webversion`. Ein Webhook meldet jeden Push an Plesk, wenige Sekunden später ist er online (geprüft am 29.12.2026, ebenso bei der Website). Beides steht in `web.json`. Bei einer eigenen Domain dort ändern und neu veröffentlichen, am besten vor dem Start im Play Store: Installierte Android-Apps kennen bis zu ihrem Update nur die alte Adresse.
- **Rechtstexte:** Impressum und beide Datenschutzerklärungen sind seit dem 28.12.2026 online. Sie lehnen sich an CouponTresor an und sind nicht anwaltlich geprüft.
- **Rentenreform:** Der Entwurf stammt aus einer Kopie auf portal-sozialpolitik.de, das Ministerium hat ihn nicht dauerhaft veröffentlicht. Das spätere Rentenalter („etwa sechs Monate alle zehn Jahre“) stammt aus dem Bericht der Rentenkommission. Beides ist aus, bis man es zuschaltet.
- **SV-Rechengrößen 2027** stehen mit der Bundesratsdrucksache 576/26 als „beschlossen“ drin. Die Verkündung im Bundesgesetzblatt habe ich nicht gefunden.
- **Paket 12** ist gebaut, ohne dass du den Entwurf vorher gesehen hast: [paket-12.md](paket-12.md).
