// Heutiges Netto und die Fragen „Was schließt die Lücke?“ und „Welche Aufteilung bringt am meisten?“
import { leereSimulation, type Ich, type Plan, type Simulation, type Vorsorge } from '../daten/modell';
import { gueltigeWerte, wertFuer, type Wahl } from '../gesetz';
import { lohnsteuer, sozialabgaben } from './abgaben';
import { jahreswerte, weltAufbauen } from './annahmen';

export type Aenderung = Pick<Simulation, 'ich' | 'vorsorgen' | 'dazu'> & { name?: string };
export interface Vorschlag {
  id: 'sparen' | 'weniger' | 'depot' | 'avd' | 'spaeter';
  text: string;
  netto: number;
  aenderung: Aenderung;
}
export interface Aufteilung {
  depot: number;
  avd: number;
  bavEigen: number;
  bavGesamt: number;
  netto: number;
}
export interface BesteAufteilung {
  bis: number;
  budget: number;
  anzahl: number;
  jetzt: Aufteilung;
  beste: Aufteilung;
  nurDepot: Aufteilung;
  aenderung: Aenderung;
}

// Netto vom Gehalt heute, im Monatsmittel eines Jahres
export function nettoHeute(ich: Ich, plan: Pick<Plan, 'gesetz'>, bavEigen: number, jahr: number): number {
  const welt = weltAufbauen(ich, plan.gesetz);
  const { K, werte } = welt;
  const L = jahreswerte(welt, jahr);
  const voll = ich.brutto * ich.gehaelter;
  // Entgeltumwandlung: bis 4 % der Beitragsgrenze ohne Sozialabgaben, bis 8 % ohne Steuer
  const eigen = Math.min(voll, bavEigen * 12);
  const svFrei = Math.min(eigen, L.bbgRV * wertFuer(werte, 'bav.svfrei', jahr));
  const stFrei = Math.min(eigen, L.bbgRV * wertFuer(werte, 'bav.steuerfrei', jahr));
  const s = sozialabgaben(K, L, ich, werte, voll - svFrei);
  return Math.max(0, voll - eigen - s.gesamt - lohnsteuer(K, L, ich, werte, voll - stFrei, s.pauschale)) / 12;
}

// Was kostet ein Euro Entgeltumwandlung netto?
export function nettoKostenBav(plan: Plan, eigen: number, jahr: number): number {
  const x = eigen > 0 ? eigen : 100;
  return Math.min(1, Math.max(0.3, (nettoHeute(plan.ich, plan, 0, jahr) - nettoHeute(plan.ich, plan, x, jahr)) / x));
}

export const mitBeginn = (vorsorgen: Vorsorge[], alter: number): Aenderung['vorsorgen'] =>
  Object.fromEntries(
    vorsorgen.map(v => [
      v.id,
      {
        beginn:
          v.art === 'avd'
            ? Math.min(70, vorsorgen.some(g => g.art === 'gesetzlich') ? alter : Math.max(65, alter))
            : v.art === 'betrieblich'
              ? Math.min(75, Math.max(62, alter))
              : alter,
      },
    ]),
  );

export const simulationAus = (a: Aenderung): Simulation => ({ ...leereSimulation('J'), ...a });

// Schätzung ohne Rentenbrief: heutiges Gehalt über 40,5 Beitragsjahre, mit den Werten der Wertedatei
export function schaetzeRente(bruttoMonat: number, plan: { gesetz: Wahl }, heute: string): number {
  const werte = gueltigeWerte(plan.gesetz);
  const j = Number(heute.slice(0, 4));
  const w = (id: string) => wertFuer(werte, id, j);
  return (
    Math.round(
      ((Math.min(w('rv.beitragsgrenze'), bruttoMonat * 12) / w('entgelt.durchschnitt')) * 40.5 * w('rentenwert')) / 10,
    ) * 10
  );
}
