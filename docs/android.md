# Android

Die App ist mit Capacitor verpackt. Die CI baut bei jedem Pull Request eine Debug-APK (Artefakt `rentspannt-debug-apk`).

```bash
npm run build:android          # baut die Weboberfläche und überträgt sie nach android/
cd android && ./gradlew assembleDebug     # braucht Java 21 und das Android-SDK
```

## Was eingebaut ist

- **Speicher:** SQLCipher (AES-256). Der Schlüssel entsteht zufällig auf dem Gerät und liegt mit dem Android Keystore verschlüsselt ab.
- **App-Sperre:** Fingerabdruck, Gesicht oder Geräte-PIN, beim Öffnen und nach einstellbarer Zeit.
- **Vorschau und Screenshots:** ausgeblendet, abschaltbar.
- **Keine Cloud-Sicherung** des App-Speichers (`allowBackup="false"`). Gesichert wird bewusst als Datei.

## Noch nicht erledigt

- [ ] **Test auf einem echten Gerät.** Im Emulator (Android 14 und 16) bedient ein Skript die App bei jeder Änderung am Android-Teil: Start, Speicher, Neustart, Zurück-Taste, Sperre mit PIN, Bildschirmschutz und Teilen (`tests-android/geraet.mjs`). Fingerabdruck und Gesicht gehen dort nicht. Unter Android 11 mit alter WebView prüft es nur den Hinweis auf das Update.
- [ ] Paketname `dev.broesamle.rentspannt` bestätigen. Nach der Veröffentlichung lässt er sich nicht mehr ändern.
- [ ] Icon und Startbild (aus `public/icon.svg`) auf dem Gerät ansehen.
- [ ] In den Play Store laden, siehe [play-store.md](play-store.md).

## Verkaufsfassung

1. Auf GitHub die Aktion [Android-Verkaufsfassung](https://github.com/pbfman/rentspannt/actions/workflows/android-verkauf.yml) starten. Sie baut `app-release.aab` mit einer neuen Nummer, noch ohne Unterschrift.
2. Mit `tools/unterschreiben.sh` unterschreiben. Der Hochlade-Schlüssel liegt außerhalb des Repositorys. Geht er verloren, lässt er sich bei Google zurücksetzen, denn den eigentlichen App-Schlüssel verwahrt Google.
