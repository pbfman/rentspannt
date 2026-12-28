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
- [ ] **Kauf von Plus.** Es gibt noch keine Play-Abrechnung; die App zeigt das an. Dafür braucht es das Entwicklerkonto und ein Produkt im Play Store.
- [ ] Paketname `dev.broesamle.rentspannt` bestätigen. Nach der Veröffentlichung lässt er sich nicht mehr ändern.
- [ ] Icon und Startbild (aus `public/icon.svg`) auf dem Gerät ansehen.
- [ ] Signierschlüssel und Release-Build.
- [ ] Die Play-Store-Seite braucht die Datenschutzerklärung unter einer erreichbaren Adresse.
