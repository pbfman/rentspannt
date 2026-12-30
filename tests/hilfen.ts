import { neueGesetzliche, neuerPlan, neuesIch, neuesDepot, type Plan } from '../src/daten/modell';

export const HEUTE = '2026-12-27';
export const stand = (betrag: number) => [{ betrag, am: HEUTE }];
export const planMit = (t: Partial<Plan> = {}): Plan =>
  neuerPlan({
    ich: neuesIch({ geburtsdatum: '1992-03-14', brutto: 4200, wunsch: 2500 }),
    vorsorgen: [
      neueGesetzliche({ id: 'g', rente: 1670, versicherungsjahre: 14 }),
      neuesDepot({ id: 'd', sparrate: 300, staende: stand(25000), einstand: 19000 }),
    ],
    ...t,
  });
