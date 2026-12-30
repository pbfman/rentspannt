// Neue Gesetzeswerte müssen ankommen: Jeder Wert wird für ein künftiges Jahr verändert. Er darf vorher nichts ändern und muss danach
// eine Wirkung haben. Sonst hakt man einen neuen Wert an, und die Rechnung bleibt beim alten.
import { describe, expect, it } from 'vitest';
import {
  neueBetriebliche,
  neueEntnahme,
  neueGesetzliche,
  neuerPlan,
  neuesAvd,
  neuesDepot,
  neuesIch,
  type Plan,
} from '../src/daten/modell';
import { MITGELIEFERT } from '../src/gesetz';
import { rechne } from '../src/rechnung';
import { stand } from './hilfen';

const HEUTE = '2026-12-27';
const JAHR = 2028; // das erste Jahr nach den mitgelieferten Werten

type Gesetz = Plan['gesetz'];
const GELTENDES = neuerPlan().gesetz;
const plan = (gesetz: Gesetz, ich: object, beginn: number) =>
  neuerPlan({
    gesetz,
    ich: neuesIch({ brutto: 9500, kinder: 0, ...ich }),
    entnahmen: [neueEntnahme(1, { art: 'fest', betrag: 4000 })],
    vorsorgen: [
      neueGesetzliche({ id: 'g', rente: 2000, versicherungsjahre: 40, beginn, erziehungsjahre: 2 }),
      neueBetriebliche({ id: 'b', eigen: 300, zuschuss: 60, staende: stand(90000), beginn }),
      neuesAvd({ id: 'a', beitrag: 550, beginn: 67, teil: 30, auszahlung: 'rente' }),
      neuesDepot({ id: 'd', sparrate: 800, staende: stand(400000), einstand: 90000, beginn, freistellung: 5000 }),
    ],
  });
const PLAENE = (g: Gesetz) => [
  plan(g, { geburtsdatum: '1974-03-14' }, 64),
  plan(g, { geburtsdatum: '1964-03-14' }, 68),
  plan(g, { geburtsdatum: '1974-03-14', kinder: 2, alterJuengstes: 1 }, 67),
];
const jahre = (g: Gesetz) =>
  PLAENE(g).map(
    p =>
      new Map(
        rechne(p, 'aktuell', 1, HEUTE).jahre.map(j => [
          j.jahr,
          JSON.stringify(
            j.posten.map(q => [q.brutto, q.krankenkasse, q.steuer, q.stand, q.zulage].map(x => +x.toFixed(4))),
          ),
        ]),
      ),
  );
const mit = (id: string, jahr: number, faktor: number): Gesetz => {
  const alt = MITGELIEFERT.werte.filter(w => w.id === id && w.status !== 'entwurf').sort((a, b) => b.jahr - a.jahr);
  const vorlage = alt.find(w => w.jahr <= jahr) ?? alt.at(-1)!;
  const datei = structuredClone(MITGELIEFERT);
  datei.stand = '2027-12-01';
  datei.werte = datei.werte.filter(w => !(w.id === id && w.jahr === jahr));
  datei.werte.push({ ...vorlage, jahr, wert: (vorlage.wert as number) * faktor, status: 'geltend' });
  return { ...GELTENDES, nachgeladen: [datei] };
};

describe('Ein neuer Gesetzeswert ab 2028', () => {
  const vorher = jahre(GELTENDES);
  // faktor: in die Richtung, in der der Wert bei diesen Plänen greift
  it.each([
    ['rv.beitragsgrenze', 0.9],
    ['kv.beitragsgrenze', 0.5],
    ['bezugsgroesse', 1.1],
    ['rentenwert', 1.1],
    ['rv.beitragssatz', 1.1],
    ['kv.allgemein', 1.1],
    ['kv.zusatz', 1.1],
    ['pv.beitragssatz', 1.1],
    ['pv.kinderlos', 1.5],
    ['pv.abschlagKind', 1.5],
    ['rente.besteuerungsanteil', 1.1],
    ['basiszins', 0.5],
    ['sparer.pauschbetrag', 2],
    ['avd.zulage1', 0.5],
    ['avd.zulage1Bis', 1.5],
    ['avd.zulage2', 0.5],
    ['avd.foerderBis', 1.2],
    ['avd.kinderzulage', 1.5],
    ['avd.hoechstbeitrag', 0.8],
  ])('%s gilt erst ab dann und wirkt', (id, faktor) => {
    const nachher = jahre(mit(id, JAHR, faktor));
    const anders = vorher.flatMap((m, i) => [...m].filter(([j, x]) => nachher[i]!.get(j) !== x).map(([j]) => j));
    expect(anders.length, 'hat eine Wirkung').toBeGreaterThan(0);
    expect(Math.min(...anders)).toBeGreaterThanOrEqual(JAHR);
  });
});
