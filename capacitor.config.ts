import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.broesamle.rentspannt',
  appName: 'Rentspannt',
  webDir: 'dist',
  plugins: {
    CapacitorSQLite: { androidIsEncryption: true, androidBiometric: { biometricAuth: false } },
  },
};
export default config;
