// Die asynchronen Teile der Tür: verlaeufe, vorschlaege und beste Aufteilung. Ergebnisse werden zwischengespeichert.
import type { Plan, Welt } from '../daten/modell';
import type { Spanne } from './ergebnis';
import type { Lohnt } from './entscheidung';
import type { BesteAufteilung, Vorschlag } from './heute';
import { entnahmeVon } from './auftrag';

export type Anfrage =
  | { was: 'spanne'; plan: Plan; welt: Welt; entnahme: number; heute: string }
  | { was: 'vorschlaege'; plan: Plan; entnahme: number; heute: string }
  | { was: 'lohnt'; plan: Plan; id: string; entnahme: number; heute: string }
  | { was: 'beste'; plan: Plan; entnahme: number; heute: string };

// Es läuft immer nur eine Rechnung. Der Rest wartet hier und nicht im Arbeiter, denn nur hier lässt er sich noch streichen.
interface Auftrag {
  id: number;
  anfrage: Anfrage;
  interesse: number;
  ok: (w: unknown) => void;
  nein: (e: Error) => void;
  p: Promise<unknown>;
}
let arbeiter: Worker | null = null;
let laeuft: Auftrag | null = null;
let nummer = 0;
const schlange: Auftrag[] = [];
const speicher = new Map<string, Auftrag>();

function starte(): Worker {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (ev: MessageEvent<{ id: number; wert?: unknown; fehler?: string }>) => {
    if (laeuft?.id !== ev.data.id) return;
    const a = laeuft;
    laeuft = null;
    if (ev.data.fehler) a.nein(new Error(ev.data.fehler));
    else a.ok(ev.data.wert);
    weiter();
  };
  // Fällt der Arbeiter aus, darf niemand ewig warten: die laufende Frage scheitert, die nächste startet einen neuen
  w.onerror = () => {
    const a = laeuft;
    laeuft = null;
    arbeiter = null;
    w.terminate();
    a?.nein(new Error('Die Rechnung im Hintergrund ist ausgefallen.'));
    weiter();
  };
  return w;
}
function weiter() {
  if (laeuft || !schlange.length) return;
  laeuft = schlange.shift()!;
  arbeiter ??= starte();
  arbeiter.postMessage({ id: laeuft.id, anfrage: laeuft.anfrage });
}

// Mit `weg` sagt die Seite, dass sie das Ergebnis nicht mehr braucht. Wartet sonst niemand darauf, wird es gar nicht erst gerechnet.
function frage<T>(anfrage: Anfrage, weg?: AbortSignal): Promise<T> {
  // Anzeige-Einstellungen, andere Szenarien und Simulationen, die nicht gerechnet werden, ändern das Ergebnis nicht
  const { was, plan } = anfrage;
  const k = JSON.stringify([
    was,
    anfrage.heute,
    anfrage.entnahme,
    plan.ich,
    plan.vorsorgen,
    plan.gesetz,
    was === 'spanne' ? entnahmeVon(plan, anfrage.entnahme) : plan.entnahmen,
    was === 'spanne'
      ? (plan.simulationen.find(s => s.id === anfrage.welt) ?? 'aktuell')
      : was === 'lohnt'
        ? anfrage.id
        : null,
  ]);
  let a = speicher.get(k);
  if (!a) {
    if (speicher.size > 80) speicher.clear();
    let ok!: Auftrag['ok'];
    let nein!: Auftrag['nein'];
    const p = new Promise<unknown>((o, n) => {
      ok = o;
      nein = n;
    });
    a = { id: ++nummer, anfrage, interesse: 0, ok, nein, p };
    const neu = a;
    const vergiss = () => {
      if (speicher.get(k) === neu) speicher.delete(k);
    };
    p.catch(vergiss);
    speicher.set(k, a);
    schlange.push(a);
    weiter();
  }
  const auftrag = a;
  auftrag.interesse++;
  weg?.addEventListener(
    'abort',
    () => {
      const i = schlange.indexOf(auftrag);
      if (--auftrag.interesse || i < 0) return;
      schlange.splice(i, 1);
      if (speicher.get(k) === auftrag) speicher.delete(k);
    },
    { once: true },
  );
  return auftrag.p as Promise<T>;
}

export const verlaeufe = (plan: Plan, welt: Welt, entnahme: number, heute: string, weg?: AbortSignal) =>
  frage<Spanne>({ was: 'spanne', plan, welt, entnahme, heute }, weg);
export const vorschlaegeImHintergrund = (plan: Plan, entnahme: number, heute: string, weg?: AbortSignal) =>
  frage<Vorschlag[]>({ was: 'vorschlaege', plan, entnahme, heute }, weg);
export const besteImHintergrund = (plan: Plan, entnahme: number, heute: string, weg?: AbortSignal) =>
  frage<BesteAufteilung | null>({ was: 'beste', plan, entnahme, heute }, weg);
export const lohntImHintergrund = (plan: Plan, id: string, entnahme: number, heute: string, weg?: AbortSignal) =>
  frage<Lohnt | null>({ was: 'lohnt', plan, id, entnahme, heute }, weg);
