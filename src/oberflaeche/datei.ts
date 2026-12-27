import { ANDROID } from './umgebung';

export function herunterladen(name: string, typ: string, inhalt: string) {
  // In der Android-Ansicht gibt es keinen Download, dort wird die Datei geteilt
  if (ANDROID) { void import('./geraet').then(g => g.teile(name, inhalt)).catch(() => undefined); return; }
  const url = URL.createObjectURL(new Blob([inhalt], { type: `${typ};charset=utf-8` }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
