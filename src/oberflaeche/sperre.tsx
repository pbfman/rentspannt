// App-Sperre für Android: beim Öffnen und nach der eingestellten Zeit im Hintergrund.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Sperrlogik } from './sperrlogik';
import { Logo } from './bausteine/Logo';
import { ANDROID } from './umgebung';

export const lies = (k: string, sonst: string) => {
  try {
    return localStorage.getItem(k) ?? sonst;
  } catch {
    return sonst;
  }
};
export const merke = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* dann gilt der Standard */
  }
};
export const etwasOffen = { jetzt: false }; // für die Zurück-Taste auf Android
export const SPERRE = 'rentspannt-sperre';
export const SCHUTZ = 'rentspannt-sichtschutz'; // Einstellungen dieses Geräts, nicht Teil des Plans

export function Sperre({ children }: { children: ReactNode }) {
  const [zu, setZu] = useState(ANDROID && lies(SPERRE, '0') !== 'aus');
  const logik = useRef<Sperrlogik | null>(null);
  if (ANDROID) logik.current ??= new Sperrlogik(() => lies(SPERRE, '0'), setZu);
  const oeffnen = () => logik.current?.oeffne(async () => (await import('./geraet')).entsperre());
  useEffect(() => {
    if (!ANDROID) return;
    void import('./geraet').then(async g => {
      void g.raeumeAuf();
      await g.sichtschutz(lies(SCHUTZ, 'an') === 'an').catch(() => undefined);
      await g.beiWechsel(aktiv => logik.current?.wechsel(aktiv));
      await g.beiZurueck(() => etwasOffen.jetzt);
    });
  }, []);
  useEffect(() => {
    if (zu) void oeffnen();
  }, [zu]);
  // Der Inhalt bleibt geladen, ist aber nicht zu sehen und nicht erreichbar
  return (
    <>
      <div style={{ display: zu ? 'none' : 'contents' }}>{children}</div>
      {zu && (
        <div className="start" style={{ margin: 0, minHeight: '100%' }}>
          <p className="mk">
            <Logo />
            Rentspannt
          </p>
          <h1>Gesperrt</h1>
          <button type="button" className="bt h v" onClick={() => void oeffnen()}>
            Entsperren
          </button>
        </div>
      )}
    </>
  );
}
