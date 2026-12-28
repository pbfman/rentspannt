// Die asynchronen Teile der Tür: verlaeufe, vorschlaege und beste Aufteilung. Ergebnisse werden zwischengespeichert.
import type { Plan, Welt } from '../daten/modell';
import type { Spanne } from './ergebnis';
import type { Lohnt } from './entscheidung';
import type { BesteAufteilung, Vorschlag } from './heute';

export type Anfrage =
  | { was: 'spanne'; plan: Plan; welt: Welt; entnahme: number; heute: string }
  | { was: 'vorschlaege'; plan: Plan; entnahme: number; heute: string }
  | { was: 'lohnt'; plan: Plan; id: string; entnahme: number; heute: string }
  | { was: 'beste'; plan: Plan; entnahme: number; heute: string };

let arbeiter: Worker | null = null, nummer = 0;
const offen = new Map<number, { ok: (w: unknown) => void; nein: (e: Error) => void }>();
const speicher = new Map<string, Promise<unknown>>();

function starte(): Worker {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (ev: MessageEvent<{ id: number; wert?: unknown; fehler?: string }>) => {
    const o = offen.get(ev.data.id); offen.delete(ev.data.id);
    if (ev.data.fehler) o?.nein(new Error(ev.data.fehler)); else o?.ok(ev.data.wert);
  };
  // Fällt der Arbeiter aus, darf niemand ewig warten: alle offenen Fragen scheitern, die nächste startet einen neuen
  w.onerror = () => { for (const o of offen.values()) o.nein(new Error('Die Rechnung im Hintergrund ist ausgefallen.')); offen.clear(); arbeiter = null; w.terminate(); };
  return w;
}

function frage<T>(anfrage: Anfrage): Promise<T> {
  // Anzeige-Einstellungen und Simulationen, die nicht gerechnet werden, ändern das Ergebnis nicht
  const k = JSON.stringify([anfrage.was, anfrage.heute, anfrage.entnahme, anfrage.plan.ich, anfrage.plan.vorsorgen, anfrage.plan.entnahmen, anfrage.plan.gesetz,
    anfrage.was === 'spanne' ? anfrage.plan.simulationen.find(s => s.id === anfrage.welt) ?? 'aktuell' : anfrage.was === 'lohnt' ? anfrage.id : null]);
  let p = speicher.get(k);
  if (!p) {
    if (speicher.size > 80) speicher.clear();
    arbeiter ??= starte();
    const id = ++nummer;
    p = new Promise((ok, nein) => { offen.set(id, { ok, nein }); arbeiter!.postMessage({ id, anfrage }); });
    p.catch(() => speicher.delete(k));
    speicher.set(k, p);
  }
  return p as Promise<T>;
}

export const verlaeufe = (plan: Plan, welt: Welt, entnahme: number, heute: string) => frage<Spanne>({ was: 'spanne', plan, welt, entnahme, heute });
export const vorschlaegeImHintergrund = (plan: Plan, entnahme: number, heute: string) => frage<Vorschlag[]>({ was: 'vorschlaege', plan, entnahme, heute });
export const besteImHintergrund = (plan: Plan, entnahme: number, heute: string) => frage<BesteAufteilung | null>({ was: 'beste', plan, entnahme, heute });
export const lohntImHintergrund = (plan: Plan, id: string, entnahme: number, heute: string) => frage<Lohnt | null>({ was: 'lohnt', plan, id, entnahme, heute });
