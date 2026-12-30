import { execFileSync } from 'node:child_process';
const APK = process.argv[2], P = 'dev.broesamle.rentspannt';
const adb = (...a) => { try { return execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 2e8, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return `FEHLER ${e.message}`; } };
const warte = ms => new Promise(ok => setTimeout(ok, ms));
const zustand = () => {
  const w = adb('shell', 'dumpsys', 'window'), a = adb('shell', 'dumpsys', 'activity', 'activities'), i = adb('shell', 'dumpsys', 'input');
  const kurz = s => (s ?? '?').replace(/com\.google\.android\.apps\.|dev\.broesamle\./g, '').slice(0, 130);
  return { fenster: kurz(/mCurrentFocus=.*/.exec(w)?.[0]), app: kurz(/mFocusedApp=.*/.exec(w)?.[0]), oben: kurz(/topResumedActivity=.*/.exec(a)?.[0]), eingabe: kurz(/FocusedWindows:[^\n]*\n[^\n]*/.exec(i)?.[0].replace(/\s+/g, ' ')) };
};
adb('install', '-r', APK);
let schlecht = 0;
for (let n = 1; n <= 14; n++) {
  adb('logcat', '-c'); const t = Date.now();
  if (n % 2) adb('shell', 'am', 'start', '-W', '-n', `${P}/.MainActivity`); else adb('shell', 'monkey', '-p', P, '-c', 'android.intent.category.LAUNCHER', '1');
  await warte(n === 1 ? 15000 : 6000);
  const z = zustand(), gut = /rentspannt/.test(z.fenster) && /rentspannt/.test(z.eingabe);
  console.log(`Start ${n} ${gut ? 'gut' : 'SCHLECHT'} ${Date.now() - t} ms ${JSON.stringify(z)}`);
  if (!gut) { schlecht++; console.log(adb('logcat', '-d', '-v', 'time').split('\n').filter(x => /ActivityTaskManager|WindowManager|InputDispatcher|ActivityManager: (Kill|Start|Displ|ANR)|am_|wm_|Launcher|Splash/.test(x)).slice(0, 90).map(x => '   ' + x.slice(0, 260)).join('\n')); await warte(10000); console.log('nach 10 s', JSON.stringify(zustand())); }
  adb('shell', 'am', 'force-stop', P); await warte(1500);
}
console.log(`Ergebnis: ${schlecht} von 14 ohne Fokus`);
