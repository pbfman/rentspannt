// Eine Welt ist „Aktuell“ oder eine Simulation. Simulationen speichern nur Abweichungen.
import { ereignisseVon } from './ereignisse';
import type { Ich, Plan, Vorsorge, Welt } from './modell';

export interface Lage {
  ich: Ich;
  vorsorgen: Vorsorge[];
}

export function lage(plan: Plan, welt: Welt): Lage {
  const s = welt === 'aktuell' ? undefined : plan.simulationen.find(x => x.id === welt);
  if (!s) return { ich: plan.ich, vorsorgen: plan.vorsorgen.filter(v => !v.aus) };
  const vorsorgen = [
    ...plan.vorsorgen.map(v => ({ ...v, ...s.vorsorgen[v.id] }) as Vorsorge),
    ...s.dazu.map(v => ({ ...v, ...s.vorsorgen[v.id] }) as Vorsorge),
  ];
  return {
    ich: { ...plan.ich, ...s.ich, ereignisse: ereignisseVon(plan, s) },
    vorsorgen: vorsorgen.filter(v => !v.aus),
  };
}
