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
