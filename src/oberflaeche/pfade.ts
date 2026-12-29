// Lesen und Setzen über Pfade wie „H.ich.inflation“, „A.post.d1.sparrate“, „P.1.bis“.
// H ist „Aktuell“, A bis J sind Simulationen (nur Abweichungen), P die Entnahme-Szenarien.
import { istLeer, type Plan, type Simulation, type SimId, type Vorsorge, type Welt } from '../daten/modell';
import { lage } from '../daten/welt';

export const weltVon = (z: string): Welt => (z === 'H' ? 'aktuell' : (z as SimId));
type Objekt = Record<string, unknown>;
const hole = (o: unknown, weg: string[]) => weg.reduce<unknown>((x, k) => (x as Objekt | undefined)?.[k], o);

export function lies(plan: Plan, pfad: string): unknown {
  const [z, a, b, ...f] = pfad.split('.') as [string, string, string, ...string[]];
  if (z === 'P')
    return hole(
      plan.entnahmen.find(e => e.id === +a),
      [b],
    );
  const l = lage(plan, weltVon(z));
  if (a === 'ich') return hole(l.ich, [b]);
  const v = l.vorsorgen.find(x => x.id === b) ?? alleVon(plan, z).find(x => x.id === b);
  if (f[0] === 'aus') return !!(v as Objekt | undefined)?.aus;
  return hole(v, f);
}

export function alleVon(plan: Plan, z: string): Vorsorge[] {
  const s = z === 'H' ? undefined : plan.simulationen.find(x => x.id === z);
  if (!s) return plan.vorsorgen;
  return [...plan.vorsorgen, ...s.dazu].map(v => ({ ...v, ...s.vorsorgen[v.id] }) as Vorsorge);
}

const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// Ändert den Entwurf „plan“ an Ort und Stelle
export function setze(plan: Plan, pfad: string, wert: unknown): void {
  const [z, a, b, ...f] = pfad.split('.') as [string, string, string, ...string[]];
  if (z === 'P') {
    (plan.entnahmen.find(e => e.id === +a) as unknown as Objekt)[b] = wert;
    return;
  }
  if (z === 'H') {
    if (a === 'ich') {
      (plan.ich as unknown as Objekt)[b] = wert;
      return;
    }
    const v = plan.vorsorgen.find(x => x.id === b) as unknown as Objekt & Vorsorge;
    setzeFeld(v, v, f, wert);
    v.geschaetzt = v.geschaetzt.filter(g => g !== f[0]);
    return;
  }
  const s = plan.simulationen.find(x => x.id === z) as Simulation;
  if (a === 'ich') {
    if (gleich((plan.ich as unknown as Objekt)[b], wert)) delete (s.ich as Objekt)[b];
    else (s.ich as Objekt)[b] = wert;
    return;
  }
  const neu = s.dazu.find(x => x.id === b);
  if (neu) {
    setzeFeld(neu as unknown as Objekt, neu, f, wert);
    return;
  }
  const echt = plan.vorsorgen.find(x => x.id === b) as unknown as Objekt & Vorsorge;
  const o = (s.vorsorgen[b] ??= {});
  const feld = f[0]!;
  const voll = { ...echt, ...o } as Objekt;
  const ziel = f.length > 1 ? { ...((voll[feld] as Objekt) ?? leerePause(echt)), [f[1]!]: wert } : wert;
  if (gleich(echt[feld] ?? (feld === 'aus' ? false : null), ziel ?? null)) delete o[feld];
  else o[feld] = ziel;
  if (!Object.keys(o).length) delete s.vorsorgen[b];
}

const leerePause = (v: Vorsorge) => ({ ab: 40, jahre: 0, beitrag: 0, ...v.pause });
function setzeFeld(ziel: Objekt, v: Vorsorge, f: string[], wert: unknown) {
  if (f.length > 1) ziel[f[0]!] = { ...leerePause(v), [f[1]!]: wert };
  else ziel[f[0]!] = wert;
}

export const simLeer = (plan: Plan, id: string) => {
  const s = plan.simulationen.find(x => x.id === id);
  return !s || istLeer(s);
};
