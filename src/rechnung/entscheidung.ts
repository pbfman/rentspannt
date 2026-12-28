// Entscheidungshilfen: Lohnt sich ein weiterer Euro im Vertrag oder im Depot? Einmal oder monatlich? Was kostet die bAV wirklich?
import { neuesDepot, type Avd, type Betrieblich, type Depot, type Plan } from '../daten/modell';
import type { Aenderung } from './heute';
import { nettoHeute, nettoKostenBav, simulationAus } from './heute';
import { gleichwert } from './vorschlaege';
import { rechne } from './index';
import { gueltigeWerte, wertFuer } from '../gesetz';

export interface LohntZeile { beitrag: number; kostet: number; imVertrag: number; imDepot: number }   // alles im Monat; Netto im Alter gegenüber „nichts einzahlen“
export interface Lohnt { zeilen: LohntZeile[]; bis: number | null }                                   // bis: höchster Beitrag, bei dem der letzte Schritt im Vertrag mehr bringt

// Derselbe Nettobetrag fließt einmal in den Vertrag und einmal in ein Depot mit gleicher Steigerung (Vergleich über die ganze Rentenzeit, siehe gleichwert)
export function lohntSich(plan: Plan, id: string, entnahme: number, heute: string): Lohnt | null {
  const v = plan.vorsorgen.find((x): x is Avd | Betrieblich => x.id === id && !x.aus && (x.art === 'avd' || x.art === 'betrieblich'));
  if (!v) return null;
  const muster = plan.vorsorgen.find((x): x is Depot => x.art === 'depot' && !x.aus);
  const depot = (sparrate: number) => neuesDepot({ ...(muster ?? { beginn: v.beginn }), id: 'vergleich-depot', staende: [], einstand: 0, einmalig: 0, pause: undefined, sparplaene: [], sparBis: null, freistellung: muster ? 0 : 1000, dynamik: v.dynamik, sparrate });
  const netto = gleichwert(plan, entnahme, heute), jahr = Number(heute.slice(0, 4)), werte = gueltigeWerte(plan.gesetz);
  const mit = (vertrag: Record<string, unknown>, insDepot: number): Aenderung => ({ ich: {}, dazu: [depot(insDepot)], vorsorgen: { [v.id]: vertrag } });
  const quote = v.art === 'betrieblich' ? (v.eigen ? v.zuschuss / v.eigen : wertFuer(werte, 'bav.zuschuss', 9999)) : 0;
  const beitraege = v.art === 'avd' ? [10, 30, 60, 100, 150, 200, 300] : [25, 50, 100, 150, 200, 300];
  const eigenes = v.art === 'avd' ? v.beitrag : v.eigen;
  if (eigenes > 0 && !beitraege.includes(eigenes)) { beitraege.push(eigenes); beitraege.sort((a, b) => a - b); }
  const felder = (x: number): Record<string, unknown> => (v.art === 'avd' ? { beitrag: x, erstattung: 'depot' } : { eigen: x, zuschuss: x * quote });
  const null0 = netto(mit(felder(0), 0));
  const zeilen = beitraege.map(x => {
    const kostet = v.art === 'avd' ? x : x * nettoKostenBav(plan, x, jahr);
    return { beitrag: x, kostet, imVertrag: netto(mit(felder(x), 0)) - null0, imDepot: netto(mit(felder(0), kostet)) - null0 };
  });
  let bis: number | null = null, vor = { imVertrag: 0, imDepot: 0 };
  for (const z of zeilen) { if (z.imVertrag - vor.imVertrag >= z.imDepot - vor.imDepot) bis = z.beitrag; else break; vor = z; }
  return { zeilen, bis };
}

export interface Auszahlweg { monatlich: number; einmalBrutto: number; einmalNetto: number }          // in heutiger Kaufkraft
// Rente oder Einmalbetrag (bAV) bzw. ohne oder mit dem höchsten Teilbetrag (AVD), nebeneinander. Ein Einmalbetrag bleibt hier außerhalb des Depots.
export function auszahlwege(plan: Plan, id: string, entnahme: number, heute: string): { rente: Auszahlweg; einmal: Auszahlweg; teil: number } | null {
  const v = plan.vorsorgen.find((x): x is Avd | Betrieblich => x.id === id && !x.aus && (x.art === 'avd' || x.art === 'betrieblich'));
  if (!v) return null;
  const teil = v.art === 'avd' ? wertFuer(gueltigeWerte(plan.gesetz), 'avd.teilauszahlung', 9999) * 100 : 100;
  const weg = (a: Record<string, unknown>): Auszahlweg => {
    const p: Plan = { ...plan, simulationen: [simulationAus({ ich: {}, dazu: [], vorsorgen: { [id]: a } })] }, e = rechne(p, 'J', entnahme, heute);
    const l = e.einmalig.find(x => x.id === id);
    return { monatlich: (e.posten.find(x => x.id === id)?.netto ?? 0) / e.preisindex, einmalBrutto: l ? l.brutto / l.preisindex : 0, einmalNetto: l ? l.netto / l.preisindex : 0 };
  };
  return { rente: weg(v.art === 'avd' ? { teil: 0 } : { auszahlung: 'rente' }), einmal: weg(v.art === 'avd' ? { teil } : { auszahlung: 'kapital' }), teil };
}

// Gegeneffekt der Entgeltumwandlung: spart heute Abgaben, senkt aber die gesetzliche Rente
export function wirkungBav(plan: Plan, id: string, heute: string): { eigen: number; kostetNetto: number; renteWeniger: number } | null {
  const v = plan.vorsorgen.find((x): x is Betrieblich => x.id === id && x.art === 'betrieblich');
  if (!v || !v.eigen) return null;
  const jahr = Number(heute.slice(0, 4)), rente = (a: Aenderung | null) => {
    const p = a ? { ...plan, simulationen: [simulationAus(a)] } : plan, e = rechne(p, a ? 'J' : 'aktuell', plan.entnahmen[0]!.id, heute);
    return (e.posten.find(x => x.art === 'gesetzlich')?.brutto ?? 0) / e.preisindex;
  };
  const andere = plan.vorsorgen.reduce((s, x) => s + (x.art === 'betrieblich' && x.id !== id && !x.aus ? x.eigen : 0), 0);
  return {
    eigen: v.eigen, kostetNetto: nettoHeute(plan.ich, plan, andere, jahr) - nettoHeute(plan.ich, plan, andere + v.eigen, jahr),
    renteWeniger: Math.max(0, rente({ ich: {}, dazu: [], vorsorgen: { [id]: { eigen: 0, zuschuss: v.eigen + v.zuschuss } } }) - rente(null)),
  };
}
