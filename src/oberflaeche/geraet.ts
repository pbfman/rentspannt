// Nur auf Android: App-Sperre, Bildschirmschutz, Teilen von Dateien und die Zurück-Taste.
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';
import { PrivacyScreen } from '@capacitor-community/privacy-screen';
import { App } from '@capacitor/app';
import { registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

// Die Datei bleibt liegen, bis die Ziel-App sie sicher gelesen hat; aufgeräumt wird beim nächsten Start.
const ORDNER = 'teilen';
export async function teile(name: string, inhalt: string) {
  const { uri } = await Filesystem.writeFile({
    path: `${ORDNER}/${name}`,
    data: inhalt,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  await Share.share({ title: name, files: [uri] });
}
export const raeumeAuf = () =>
  Filesystem.rmdir({ path: ORDNER, directory: Directory.Cache, recursive: true }).catch(() => undefined);

// Uhr und Symbole der Statusleiste bleiben lesbar, auch wenn die App anders aussieht als das Gerät
const Fenster = registerPlugin<{ faerbe(o: { farbe: string }): Promise<void> }>('Fenster');
export async function statusleiste(a: 'auto' | 'light' | 'dark', dunkel: boolean) {
  await SystemBars.setStyle({
    style: a === 'dark' ? SystemBarsStyle.Dark : a === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Default,
  });
  await Fenster.faerbe({ farbe: dunkel ? '#0c1826' : '#ffffff' }); // wie --bg in app.css
}

export const sichtschutz = (an: boolean) => (an ? PrivacyScreen.enable() : PrivacyScreen.disable());

// Die laufende Nummer, unter der diese Fassung im Play Store liegt
export const baunummer = async () => (await App.getInfo()).build;

export async function geraetIstGesichert() {
  return (await BiometricAuth.checkBiometry()).deviceIsSecure;
}

// Fingerabdruck oder Gesicht, sonst die Geräte-PIN
export async function entsperre(): Promise<boolean> {
  if (!(await geraetIstGesichert())) return true; // ohne Gerätesperre gibt es nichts zu prüfen
  try {
    await BiometricAuth.authenticate({
      reason: 'Rentspannt entsperren',
      androidTitle: 'Rentspannt entsperren',
      allowDeviceCredential: true,
    });
    return true;
  } catch {
    return false;
  }
}

export const beiWechsel = (aktiv: (an: boolean) => void) => App.addListener('appStateChange', s => aktiv(s.isActive));
export const beiZurueck = (tief: () => boolean) =>
  App.addListener('backButton', () => {
    if (tief()) history.back();
    else void App.minimizeApp();
  });
