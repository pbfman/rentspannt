// Überträgt die Werte auf eine frische Kopie des Kerns: Die Tabellen LAW und SV werden ersetzt,
// bevor das erste Mal gerechnet wird. Entwürfe bleiben aus, bis sie zugeschaltet werden.
import basis from '../../werte/2027-01.json';
import type { Kern } from '../rechnung/kern';
import { schluessel, type Wert, type Wertedatei } from './format';

export const MITGELIEFERT = basis as unknown as Wertedatei;

export interface Wahl { abgelehnt: string[]; entwuerfe: string[]; nachgeladen: Wertedatei[] }
export const KEINE_WAHL: Wahl = { abgelehnt: [], entwuerfe: [], nachgeladen: [] };

// Alle gültigen Werte: später geladene Dateien ersetzen frühere, Abgelehntes und nicht zugeschaltete Entwürfe fehlen.
export function gueltigeWerte(wahl: Wahl = KEINE_WAHL): Map<string, Wert> {
  const m = new Map<string, Wert>();
  for (const d of [MITGELIEFERT, ...wahl.nachgeladen]) for (const w of d.werte) {
    const k = schluessel(w);
    if (wahl.abgelehnt.includes(k) || (w.status === 'entwurf' && !wahl.entwuerfe.includes(k))) continue;
    m.set(k, w);
  }
  // Ohne jeden Wert lässt sich nicht rechnen: Wurde alles abgelehnt, gilt der älteste mitgelieferte weiter
  const da = new Set([...m.values()].map(w => w.id));
  for (const w of [...MITGELIEFERT.werte].sort((a, b) => a.jahr - b.jahr)) if (!da.has(w.id) && w.status !== 'entwurf') { da.add(w.id); m.set(schluessel(w), w); }
  return m;
}

// Jahrestabelle eines Werts, zum Beispiel { 2026: 101400, 2027: 106200 }
export function tabelle(werte: Map<string, Wert>, id: string): Record<number, number> {
  const t: Record<number, number> = {};
  for (const w of werte.values()) if (w.id === id) t[w.jahr] = w.wert as number;
  if (!Object.keys(t).length) throw new Error(`Gesetzeswert fehlt: ${id}`);
  return t;
}

// Wert für ein Jahr: der letzte Eintrag bis zu diesem Jahr, davor der erste
export function wertFuer(werte: Map<string, Wert>, id: string, jahr: number): number {
  const t = tabelle(werte, id), jahre = Object.keys(t).map(Number).sort((a, b) => a - b);
  let j = jahre[0]!;
  for (const x of jahre) if (x <= jahr) j = x;
  return t[j]!;
}

export function uebertrage(K: Kern, werte: Map<string, Wert>): Kern {
  const t = (id: string) => tabelle(werte, id), neuester = (id: string) => wertFuer(werte, id, 9999);
  Object.assign(K.SV, {
    bbgRV: t('rv.beitragsgrenze'), bbgKn: t('rv.beitragsgrenze.knappschaft'), bbgKV: t('kv.beitragsgrenze'), de: t('entgelt.durchschnitt'),
    bez: t('bezugsgroesse'), rw: t('rentenwert'), rvSatz: beitragssaetze(t('rv.beitragssatz')),
    kvGen: neuester('kv.allgemein'), pv: neuester('pv.beitragssatz'), pvKinderlos: neuester('pv.kinderlos'),
  });
  const tarif: Record<number, object> = {};
  for (const w of werte.values()) if (w.id === 'est.tarif') tarif[w.jahr] = { st: 'G', e5: null, d6: null, ...(w.wert as object) };
  K.LAW.tariff = tarif;
  K.LAW.basiszins = Object.fromEntries(Object.entries(t('basiszins')));
  K.LAW.sparerPB = 2 * neuester('sparer.pauschbetrag');
  Object.assign(K.AVD, {
    g1: neuester('avd.zulage1'), g1Cap: neuester('avd.zulage1Bis'), g2: neuester('avd.zulage2'), fMax: neuester('avd.foerderBis'),
    minEigen: neuester('avd.mindestbeitrag'), kindMax: neuester('avd.kinderzulage'), einMax: neuester('avd.hoechstbeitrag'),
    payMin: neuester('avd.auszahlungAb'), payMax: neuester('avd.auszahlungBis'), planEndMin: neuester('avd.planMindestens'), teilMax: neuester('avd.teilauszahlung'),
  });
  return K;
}

// Zwischen den Stützjahren der Vorausberechnung wird gleichmäßig ergänzt.
function beitragssaetze(t: Record<number, number>): Record<number, number> {
  const jahre = Object.keys(t).map(Number).sort((a, b) => a - b), r: Record<number, number> = {};
  jahre.forEach((j, i) => {
    r[j] = t[j]!;
    const n = jahre[i + 1];
    if (n !== undefined) for (let x = j + 1; x < n; x++) r[x] = x <= 2029 ? t[j]! : t[j]! + (t[n]! - t[j]!) * (x - j) / (n - j);
  });
  return r;
}
