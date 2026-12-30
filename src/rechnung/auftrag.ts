import type { Entnahme, Plan } from '../daten/modell';
import type { Lage } from '../daten/welt';
import { weltAufbauen, type Grundlage } from './annahmen';
import type { Auftrag } from './lauf';

export const entnahmeVon = (plan: Plan, id: number): Entnahme =>
  plan.entnahmen.find(e => e.id === id) ?? plan.entnahmen[0]!;

export function auftrag(plan: Plan, l: Lage, entnahme: Entnahme, heute: string, welt?: Grundlage): Auftrag {
  const eigen = plan.vorsorgen.reduce((s, v) => s + (v.art === 'betrieblich' && !v.aus ? v.eigen : 0), 0);
  return {
    ich: l.ich,
    vorsorgen: l.vorsorgen,
    entnahme,
    heute,
    welt: welt ?? weltAufbauen(l.ich, plan.gesetz),
    referenz: { brutto: plan.ich.brutto, gehaelter: plan.ich.gehaelter, eigen },
  };
}
