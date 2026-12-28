// App-Sperre für Android: beim Öffnen und nach der eingestellten Zeit im Hintergrund.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ANDROID } from './umgebung';

export const lies = (k: string, sonst: string) => { try { return localStorage.getItem(k) ?? sonst; } catch { return sonst; } };
export const merke = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* dann gilt der Standard */ } };
export const etwasOffen = { jetzt: false };   // für die Zurück-Taste auf Android
export const SPERRE = 'rentspannt-sperre', SCHUTZ = 'rentspannt-sichtschutz';   // Einstellungen dieses Geräts, nicht Teil des Plans

export function Sperre({ children }: { children: ReactNode }) {
  const [zu, setZu] = useState(ANDROID && lies(SPERRE, '0') !== 'aus');
  const weg = useRef(0), laeuft = useRef(false);
  const oeffnen = async () => {
    if (laeuft.current) return;
    laeuft.current = true;
    const g = await import('./geraet');
    if (await g.entsperre()) setZu(false);
    laeuft.current = false;
  };
  useEffect(() => {
    if (!ANDROID) return;
    void import('./geraet').then(async g => {
      await g.sichtschutz(lies(SCHUTZ, 'an') === 'an').catch(() => undefined);
      await g.beiWechsel(aktiv => {
        const minuten = lies(SPERRE, '0');
        if (!aktiv) { weg.current = Date.now(); return; }
        if (minuten !== 'aus' && weg.current && !laeuft.current && Date.now() - weg.current >= Number(minuten) * 60_000) setZu(true);
        weg.current = 0;
      });
      await g.beiZurueck(() => etwasOffen.jetzt);
    });
  }, []);
  useEffect(() => { if (zu) void oeffnen(); }, [zu]);
  // Der Inhalt bleibt geladen, ist aber nicht zu sehen und nicht erreichbar
  return <>
    <div style={{ display: zu ? 'none' : 'contents' }}>{children}</div>
    {zu && <div className="start" style={{ margin: 0, minHeight: '100%' }}><p className="mk">Rentspannt</p><h1>Gesperrt</h1><button type="button" className="bt h v" onClick={() => void oeffnen()}>Entsperren</button></div>}
  </>;
}
