// Heutiges Netto und die Fragen „Was schließt die Lücke?“ und „Welche Aufteilung bringt am meisten?“
import { leereSimulation, type Ich, type Plan, type Simulation, type Vorsorge } from '../daten/modell';
import { gueltigeWerte, wertFuer, type Wahl } from '../gesetz';
import { weltAufbauen } from './schleife';

export type Aenderung = Pick<Simulation, 'ich' | 'vorsorgen' | 'dazu'> & { name?: string };
export interface Vorschlag { id: 'sparen' | 'depot' | 'avd' | 'spaeter'; text: string; netto: number; aenderung: Aenderung }
export interface Aufteilung { depot: number; avd: number; bavEigen: number; bavGesamt: number; netto: number }
export interface BesteAufteilung { budget: number; anzahl: number; jetzt: Aufteilung; beste: Aufteilung; nurDepot: Aufteilung; aenderung: Aenderung }

// Netto vom Gehalt heute, im Monatsmittel eines Jahres
export function nettoHeute(ich: Ich, plan: Pick<Plan, 'gesetz'>, bavEigen = 0, jahr = 2027): number {
  const { K, A, werte } = weltAufbauen(ich, plan.gesetz), L = K.lawYear(jahr, A);
  const brutto = Math.max(0, ich.brutto * ich.gehaelter - bavEigen * 12);
  const kinderlos = ich.kinder === 0, sachsen = ich.bundesland === 'Sachsen' ? wertFuer(werte, 'pv.sachsenMehr', jahr) : 0, abschlag = wertFuer(werte, 'pv.abschlagKind', jahr) * Math.min(4, Math.max(0, ich.kinder - 1));
  const kv = (K.SV.kvGen + L.zus) / 2, pv = L.pv / 2 + sachsen + (kinderlos ? K.SV.pvKinderlos : -abschlag);
  const sozial = ich.status === 'selbst' ? 0 : (kv + pv) * Math.min(brutto, L.bbgKV) + L.rvSatz / 2 * Math.min(brutto, L.bbgRV) + wertFuer(werte, 'alv.beitragssatz', jahr) / 2 * Math.min(brutto, L.bbgRV);
  const vorsorge = (kv * (1 - K.SV.kgAbzug) + pv) * Math.min(brutto, L.bbgKV) + L.rvSatz / 2 * Math.min(brutto, L.bbgRV);
  const kist = ich.kirche ? (['Bayern', 'Baden-Württemberg'].includes(ich.bundesland) ? 0.08 : 0.09) : 0;
  const zvE = Math.max(0, brutto - L.anPausch - vorsorge - 36);
  const steuer = K.incomeTax(zvE, L, { split: ich.verheiratet && ich.steuerklasse === 3, nKids: 0, kfbF: 1, kgF: 1, kist, eb24b: 0 }).total;
  return Math.max(0, brutto - sozial - steuer) / 12;
}

// Was kostet ein Euro Entgeltumwandlung netto?
export function nettoKostenBav(plan: Plan, eigen: number): number {
  if (eigen <= 0) return 0.6;
  return Math.min(1, Math.max(0.3, (nettoHeute(plan.ich, plan) - nettoHeute(plan.ich, plan, eigen)) / eigen));
}

export const mitBeginn = (vorsorgen: Vorsorge[], alter: number): Aenderung['vorsorgen'] => Object.fromEntries(vorsorgen.map(v => [v.id, {
  beginn: v.art === 'avd' ? Math.min(70, Math.max(65, alter)) : v.art === 'betrieblich' ? Math.min(75, Math.max(62, alter)) : alter,
}]));

export const simulationAus = (a: Aenderung): Simulation => ({ ...leereSimulation('J'), ...a });

// Schätzung ohne Rentenbrief: heutiges Gehalt über 40,5 Beitragsjahre, mit den Werten der Wertedatei
export function schaetzeRente(bruttoMonat: number, plan: { gesetz: Wahl }, heute: string): number {
  const werte = gueltigeWerte(plan.gesetz), j = Number(heute.slice(0, 4)), w = (id: string) => wertFuer(werte, id, j);
  return Math.round(Math.min(w('rv.beitragsgrenze'), bruttoMonat * 12) / w('entgelt.durchschnitt') * 40.5 * w('rentenwert') / 10) * 10;
}
