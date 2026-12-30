// Bringt einen frischen Emulator zur Ruhe, bevor geraet.mjs und verkauf.mjs die App prüfen. Beides hat Tests umgeworfen, ohne dass
// die App etwas dafür konnte:
// - Die Google-Dienste aktualisieren sich nach dem ersten Start. Jede WebView holt sich beim Öffnen eine Schrift bei ihnen, und
//   Android beendet die App mit, wenn die Dienste in dem Moment neu starten. Deshalb ohne Netz (die App braucht keins) und warten.
// - Der Startbildschirm hängt manchmal. Dann liegt „reagiert nicht“ über der App und bekommt ihre Tasten.
import { execFileSync } from 'node:child_process';

const adb = (...a) => {
  try {
    return execFileSync('adb', ['shell', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return ''; // zum Beispiel pidof, wenn nichts läuft
  }
};
const warte = ms => new Promise(ok => setTimeout(ok, ms));
const meldung = () => /Application Not Responding: ([\w.]+)/.exec(adb('dumpsys', 'input'))?.[1];

adb('svc', 'wifi', 'disable');
adb('svc', 'data', 'disable');
// Fehlermeldungen anderer Apps ausblenden. Android liest die Einstellung erst bei der nächsten Umstellung der Anzeige.
adb('settings', 'put', 'global', 'hide_error_dialogs', '1');
adb('cmd', 'uimode', 'night', 'yes');
await warte(1000);
adb('cmd', 'uimode', 'night', 'no');

const beginn = Date.now();
for (let pid = '', seit = beginn; Date.now() - beginn < 300_000 && Date.now() - seit < 40_000; await warte(1000)) {
  const jetzt = adb('pidof', 'com.google.android.gms.persistent');
  const haengt = meldung();
  if (haengt) {
    console.log(`${haengt} reagiert nicht und wird beendet`);
    adb('am', 'force-stop', haengt);
  }
  if (haengt || !jetzt || jetzt !== pid) [pid, seit] = [jetzt, Date.now()];
}
console.log(`Emulator bereit nach ${Math.round((Date.now() - beginn) / 1000)} s`);
