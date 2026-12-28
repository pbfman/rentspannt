import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.broesamle.rentspannt',
  appName: 'Rentspannt',
  webDir: 'dist',
  // Ältere Geräte ohne aktuelle WebView sehen eine Erklärung statt einer leeren Seite
  android: { minWebViewVersion: 111 },
  server: { errorPath: 'aktualisieren.html' },
  plugins: {
    CapacitorSQLite: { androidIsEncryption: true, androidBiometric: { biometricAuth: false } },
  },
};
export default config;
