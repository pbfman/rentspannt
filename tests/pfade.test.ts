// Lesen und Setzen über Pfade: Was in einer Simulation geändert wird, darf „Aktuell“ nie berühren
import { describe, expect, it } from 'vitest';
import { beispielPlan } from '../src/daten/beispiel';
import { leereSimulation, neueEntnahme, SIM_IDS } from '../src/daten/modell';
import { alleVon, lies, setze } from '../src/oberflaeche/pfade';
import { HEUTE } from './hilfen';

const plan = () => ({
  ...beispielPlan(HEUTE),
  simulationen: SIM_IDS.map(leereSimulation),
  entnahmen: [neueEntnahme(1)],
});

describe('Pfade', () => {
  it.each(SIM_IDS)('Simulation %s speichert nur die Abweichung', id => {
    const p = plan();
    const echt = structuredClone(p.vorsorgen);
    setze(p, `${id}.post.d.sparrate`, 999);
    setze(p, `${id}.ich.inflation`, 5);
    setze(p, `${id}.post.d.aus`, true);
    expect(p.vorsorgen).toEqual(echt);
    expect(p.ich.inflation).toBe(2);
    expect(lies(p, `${id}.post.d.sparrate`)).toBe(999);
    expect(lies(p, `${id}.post.d.aus`)).toBe(true);
    expect(lies(p, 'aktuell.post.d.sparrate')).toBe(300);
    expect(p.simulationen.filter(s => Object.keys(s.vorsorgen).length).map(s => s.id)).toEqual([id]);
    // Zurück auf den echten Wert: Die Abweichung verschwindet wieder ganz
    setze(p, `${id}.post.d.sparrate`, 300);
    setze(p, `${id}.post.d.aus`, false);
    setze(p, `${id}.ich.inflation`, 2);
    expect(p.simulationen).toEqual(SIM_IDS.map(leereSimulation));
  });
  it('„Aktuell“ ändert die echten Daten und nimmt die Marke „geschätzt“ weg', () => {
    const p = plan();
    expect(p.vorsorgen.find(v => v.id === 'b')!.geschaetzt).toContain('kosten');
    setze(p, 'aktuell.post.b.kosten', 0.5);
    expect(lies(p, 'aktuell.post.b.kosten')).toBe(0.5);
    expect(p.vorsorgen.find(v => v.id === 'b')!.geschaetzt).not.toContain('kosten');
    expect(lies(p, 'A.post.b.kosten')).toBe(0.5);
  });
  it('eine Beitragspause entsteht erst mit der ersten Angabe', () => {
    const p = plan();
    expect(lies(p, 'aktuell.post.d.pause.jahre')).toBeUndefined();
    setze(p, 'aktuell.post.d.pause.jahre', 3);
    expect(p.vorsorgen.find(v => v.id === 'd')!.pause).toEqual({ ab: 40, jahre: 3, beitrag: 0 });
    setze(p, 'A.post.d.pause.beitrag', 50);
    expect(lies(p, 'A.post.d.pause')).toEqual({ ab: 40, jahre: 3, beitrag: 50 });
    expect(lies(p, 'aktuell.post.d.pause.beitrag')).toBe(0);
  });
  it('nur simulierte Vorsorge steht nicht in „Aktuell“', () => {
    const p = plan();
    p.simulationen[7]!.dazu.push({ ...structuredClone(p.vorsorgen[2]!), id: 'neu' });
    setze(p, 'H.post.neu.sparrate', 42);
    expect(alleVon(p, 'H').map(v => v.id)).toEqual(['g', 'b', 'd', 'neu']);
    expect(alleVon(p, 'aktuell').map(v => v.id)).toEqual(['g', 'b', 'd']);
    expect(lies(p, 'H.post.neu.sparrate')).toBe(42);
  });
  it('Entnahme-Szenarien', () => {
    const p = plan();
    setze(p, 'P.1.bis', 88);
    expect(lies(p, 'P.1.bis')).toBe(88);
    expect(p.entnahmen[0]!.bis).toBe(88);
  });
});
