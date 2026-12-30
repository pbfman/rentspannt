// Ereignisse in „Aktuell“ und in Simulationen. Eine Simulation speichert nur, was bei ihr anders ist:
// welche Ereignisse aus „Aktuell“ sie ein- oder ausschaltet, und ihre eigenen.
import type { Ereignis, Plan, Simulation, Vorsorge } from './modell';

export const ereignisseVon = (plan: Pick<Plan, 'ich'>, s: Simulation | undefined): Ereignis[] =>
  !s
    ? plan.ich.ereignisse
    : [
        ...plan.ich.ereignisse.map(e => (s.ereignisAn?.[e.id] === undefined ? e : { ...e, an: s.ereignisAn[e.id]! })),
        ...(s.ereignisseDazu ?? []),
      ];

// In welche Verträge ein Ereignis dieser Art wirken kann. Ein Riester-Vertrag im Übertrag geht im AVD auf.
export const passendeVertraege = (art: Ereignis['art'], vertraege: Vorsorge[]): Vorsorge[] =>
  vertraege.filter(
    v =>
      v.art === 'betrieblich' ||
      v.art === 'avd' ||
      v.art === 'depot' ||
      (v.art === 'riester' && (v.verwendung === 'behalten' || (art === 'einmalzahlung' && v.verwendung === 'ruhen'))),
  );
export const brauchtVertrag = (art: Ereignis['art']) =>
  art === 'sparrate' || art === 'einmalzahlung' || art === 'ruhen';

// Gesetzliche Rente und AVD gibt es nur einmal. Kommt eine davon in „Aktuell“ dazu, ersetzt sie die nur simulierte.
export function raeumeSimulationen(plan: Plan): void {
  const einmalig: string[] = plan.vorsorgen.filter(v => v.art === 'gesetzlich' || v.art === 'avd').map(v => v.art);
  for (const s of plan.simulationen) s.dazu = s.dazu.filter(v => !einmalig.includes(v.art));
  raeumeEreignisse(plan);
}

// Entfernt, was auf gelöschte Verträge oder Ereignisse zeigt. Ändert den Entwurf an Ort und Stelle.
export function raeumeEreignisse(plan: Plan): void {
  const bleibt = (e: Ereignis, ids: Set<string>) =>
    brauchtVertrag(e.art) ? e.vorsorge !== undefined && ids.has(e.vorsorge) : true;
  const hier = new Set(plan.vorsorgen.map(v => v.id));
  plan.ich.ereignisse = plan.ich.ereignisse.filter(e => bleibt(e, hier));
  for (const s of plan.simulationen) {
    const alle = new Set([...hier, ...s.dazu.map(v => v.id)]);
    const an = Object.entries(s.ereignisAn ?? {}).filter(([id, x]) =>
      plan.ich.ereignisse.some(e => e.id === id && e.an !== x),
    );
    const dazu = (s.ereignisseDazu ?? []).filter(e => bleibt(e, alle));
    if (an.length) s.ereignisAn = Object.fromEntries(an);
    else delete s.ereignisAn;
    if (dazu.length) s.ereignisseDazu = dazu;
    else delete s.ereignisseDazu;
  }
}
