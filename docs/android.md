# Android

Die App ist dieselbe Oberfläche wie im Browser, verpackt mit [Capacitor](https://capacitorjs.com), dazu Schutz auf dem Gerät.

## Selbst bauen

Du brauchst Node.js ab Version 22, Java 21 und das Android-SDK (am einfachsten mit [Android Studio](https://developer.android.com/studio)).

```bash
npm ci
npm run build:android         # baut die Oberfläche und überträgt sie nach android/
cd android
./gradlew assembleDebug       # app/build/outputs/apk/debug/app-debug.apk
```

Wer nicht bauen möchte: Zu jedem [Testlauf auf main](https://github.com/pbfman/rentspannt/actions/workflows/tests.yml?query=branch%3Amain) liegt unter „Artifacts“ eine Testfassung (`rentspannt-debug-apk`). Zum Herunterladen brauchst du ein GitHub-Konto.

Voraussetzung auf dem Handy: Android 8 oder neuer und Android System WebView ab Version 111.

## Was anders ist als im Browser

- **Speicher:** SQLCipher (AES-256). Der Schlüssel entsteht zufällig auf dem Gerät und liegt mit dem Android Keystore verschlüsselt ab.
- **App-Sperre:** Fingerabdruck, Gesicht oder Geräte-PIN, beim Öffnen und nach einstellbarer Zeit.
- **Vorschau und Screenshots:** ausgeblendet, abschaltbar.
- **Keine Cloud-Sicherung** des App-Speichers (`allowBackup="false"`). Gesichert wird bewusst als Datei.
- **Keine Emoji-Schrift von Google:** AppCompat fragt sonst beim Start die Google-Dienste danach, das ist im Manifest abgeschaltet. Die WebView selbst holt sich bei ihnen in jeder App Schriften, auch auf einer leeren Seite. Das lässt sich nicht abstellen, Eingaben gehen dabei nirgendwohin.

## Prüfen

Im Emulator (Android 14 und 16) bedient ein Skript die App: Start, Speicher, Neustart, Zurück-Taste, Sperre mit PIN, Bildschirmschutz und Teilen (`tests-android/geraet.mjs`). `verkauf.mjs` bedient die verkleinerte Verkaufsfassung nur über den Bildschirm. Unter Android 11 mit alter WebView wird der Hinweis auf das Update geprüft. Fingerabdruck und Gesicht gehen im Emulator nicht.

## Verkaufsfassung

Die Aktion „Android-Verkaufsfassung“ baut `app-release.aab` mit einer neuen Nummer, noch ohne Unterschrift. Unterschrieben wird mit `tools/unterschreiben.sh` und einem eigenen Schlüssel. Texte und Bilder für den Play Store liegen in `play-store/`, `node tools/store-bilder.mjs` erzeugt die Bilder neu. Wer eine veränderte Fassung veröffentlicht, braucht einen eigenen Namen, ein eigenes Logo und einen eigenen Paketnamen, siehe [Lizenzhinweise](../LIZENZHINWEISE.md).
