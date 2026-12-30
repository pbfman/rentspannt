// Derselbe Plan, einen Tag später geöffnet, darf nicht plötzlich etwas anderes ergeben. Geprüft an Monatswechseln, Neujahr und
// Geburtstagen. Ausgenommen ist, was wirklich an einem Tag umspringt: Dynamik ab dem neuen Jahr, Ereignisse und die Stufen der Leitplanken.
import { expect, it } from 'vitest';
import type { Plan } from '../src/daten/modell';
import { rechne } from '../src/rechnung';
import { zufallsplan } from './zufallsplan';

const tagDavor = (tag: string) => new Date(Date.parse(tag) - 864e5).toISOString().slice(0, 10);
const plan = (nr: number): Plan => {
  const p = zufallsplan(nr);
  p.ich.ereignisse = [];
  for (const v of p.vorsorgen) if ('dynamik' in v) v.dynamik = 0;
  if (p.entnahmen[0]!.art === 'leitplanken') p.entnahmen[0]!.art = 'fest';
  return p;
};

it('60 zufällige Pläne: von einem Tag zum nächsten höchstens 1,2 % Unterschied', { timeout: 60_000 }, () => {
  const spruenge: string[] = [];
  for (let k = 1; k <= 60; k++) {
    const p = plan(4 * k); // Stände vom 27. Dezember 2026
    const geburtstag = p.ich.geburtsdatum.slice(4);
    for (const tag of [
      '2027-01-01',
      '2027-02-01',
      '2027-07-01',
      '2028-01-01',
      '2029-01-01',
      `2027${geburtstag}`,
      `2028${geburtstag}`,
    ]) {
      const [a, b] = [tagDavor(tag), tag].map(h => rechne(p, 'aktuell', 1, h));
      if (a!.vollJahr !== b!.vollJahr) continue; // ein anderes Jahr wird angezeigt
      const real = [a!, b!].map(e => e.nettoImMonat / e.preisindex);
      if (Math.abs(real[1]! / real[0]! - 1) > 0.012 && Math.abs(real[1]! - real[0]!) > 5)
        spruenge.push(`Plan ${4 * k} am ${tag}: ${real.map(x => x.toFixed(0)).join(' → ')}`);
    }
  }
  expect(spruenge).toEqual([]);
});
