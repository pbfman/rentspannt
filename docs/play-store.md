# In den Play Store

Stand 29. Dezember 2026. Texte und Bilder liegen fertig in [`play-store/`](../play-store/). Neue Bilder macht `npm run build && node tools/store-bilder.mjs`.

## Neue App anlegen

| Frage in der Play Console | Antwort |
| --- | --- |
| Name | siehe `titel.txt` |
| Standardsprache | Deutsch |
| App oder Spiel | App |
| Kostenlos oder kostenpflichtig | **Kostenpflichtig.** Einmal kostenlos veröffentlicht, lässt sie sich [nie mehr auf kostenpflichtig stellen](https://support.google.com/googleplay/android-developer/answer/6334373?hl=de) |
| Preis | 6,99 € |
| Kategorie | Finanzen |
| Paketname | `dev.broesamle.rentspannt`, danach nicht mehr änderbar |

## App-Inhalte

| Formular | Antwort |
| --- | --- |
| Datenschutzerklärung | https://rentspannt.pbfman.de/datenschutz-app/ |
| Werbung | Nein |
| App-Zugriff | Alles ohne Anmeldung nutzbar. Die App-Sperre nutzt nur die Gerätesperre |
| Datensicherheit | Erhebt oder teilt die App Nutzerdaten? **Nein.** Alles bleibt auf dem Gerät. Beim Abruf der Datei mit Gesetzeswerten werden keine Eingaben gesendet, der Server sieht nur wie bei jeder Webseite die IP-Adresse. Google verlangt eine Angabe [je nachdem, wofür sie genutzt wird](https://support.google.com/googleplay/android-developer/answer/10787469), zum Beispiel für den Standort. Das passiert hier nicht. Das Formular ist trotzdem Pflicht |
| Finanzfunktionen | „My app doesn't provide any financial features“. Die App rechnet nur, sie vermittelt, verwaltet und berät nicht. Google beschreibt Rechner dort nicht ausdrücklich; fragt die Prüfung nach, so erklären |
| Zielgruppe | ab 18 |
| Altersfreigabe | alle Fragen mit Nein, Kategorie Dienstprogramm |
| Behörden-App | Nein |

## Hochladen

1. Verkaufsfassung bauen und unterschreiben, siehe [android.md](android.md).
2. Zuerst als **interner Test** hochladen und auf dem eigenen Handy ansehen. Persönliche Entwicklerkonten, die nach dem 13. November 2023 angelegt wurden, brauchen vor der Veröffentlichung [zwölf Tester über 14 Tage](https://support.google.com/googleplay/android-developer/answer/14151465?hl=de).
3. App-Signatur durch Google aktiviert lassen.
4. Vor dem Preis braucht das Konto ein [Zahlungsprofil](https://support.google.com/googleplay/android-developer/answer/6334373).
5. Ist die App veröffentlicht, auf der Website den Hinweis auf die Android-App einschalten.

## Geprüfte Regeln

- Neue Apps müssen auf Android 16 (API 36) oder neuer zielen, die App zielt auf API 37.
- In Titel, Symbol und Entwicklername darf nichts über Preis oder Angebote stehen. Die Beschreibung darf die Webversion nennen, ein Verbot steht in den [Regeln für Metadaten](https://support.google.com/googleplay/android-developer/answer/9898842) und [Zahlungen](https://support.google.com/googleplay/android-developer/answer/9858738) nicht.
