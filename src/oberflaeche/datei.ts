import { ANDROID } from './umgebung';

// Wahr, wenn die Datei gespeichert oder weitergegeben wurde
export async function herunterladen(name: string, typ: string, inhalt: string): Promise<boolean> {
  // In der Android-Ansicht gibt es keinen Download, dort wird die Datei geteilt
  if (ANDROID)
    return import('./geraet')
      .then(g => g.teile(name, inhalt))
      .then(
        () => true,
        () => false,
      );
  const url = URL.createObjectURL(new Blob([inhalt], { type: `${typ};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

// Tabelle als CSV, wie Excel sie auf Deutsch erwartet: Semikolon, Komma in Zahlen und eine Marke für UTF-8 am Anfang
const zelle = (x: string | number) => {
  const s = typeof x === 'number' && !Number.isInteger(x) ? x.toFixed(2).replace('.', ',') : String(x);
  return /[";\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export const csv = (zeilen: (string | number)[][]) => `\uFEFF${zeilen.map(z => z.map(zelle).join(';')).join('\r\n')}`;
