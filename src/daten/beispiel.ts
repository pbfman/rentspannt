// Erfundene Beispieldaten, wie im Prototyp.
import { neueBetriebliche, neueGesetzliche, neuerPlan, neuesDepot, neuesIch, type Plan } from './modell';

export function beispielPlan(heute: string): Plan {
  return neuerPlan({
    ich: neuesIch({ geburtsdatum: '1992-03-14', brutto: 4200, kinder: 1, alterJuengstes: 2, wunsch: 3000 }),
    vorsorgen: [
      neueGesetzliche({ id: 'g', rente: 1670, versicherungsjahre: 14 }),
      neueBetriebliche({
        id: 'b',
        eigen: 160,
        zuschuss: 40,
        staende: [{ betrag: 9000, am: heute }],
        seit: '2023-06-01',
        geschaetzt: ['rentenfaktor', 'kosten'],
      }),
      neuesDepot({
        id: 'd',
        sparrate: 300,
        staende: [{ betrag: 25000, am: heute }],
        einstand: 19000,
        seit: '2020-12-01',
        geschaetzt: ['einstand'],
        sparplaene: [
          { name: 'Welt-ETF', rate: 200, ter: 0.22 },
          { name: 'Europa-ETF', rate: 60, ter: 0.12 },
          { name: 'Schwellenländer-ETF', rate: 40, ter: 0.2 },
        ],
      }),
    ],
  });
}
