// Neue Simulation und neues Entnahme-Szenario, leer, als Kopie oder mit einer typischen Änderung
import { istLeer, MAX_PLAENE, type Simulation } from '../../daten/modell';
import { mitBeginn, type Aenderung } from '../../rechnung';
import { legeEntnahmeAn, legeSimAn, merkeZeig, type NeuesSzenario } from '../aktionen';
import { Blatt } from '../bausteine/Basis';
import type { BlattProps } from '../Blaetter';
import { useApp, useErgebnisse } from '../zustand';

export function useNeueSimulation(zu: () => void) {
  const { plan, ui, aendere, zeige, melde } = useApp();
  return (inhalt: Aenderung | Simulation) => {
    const probe = structuredClone(plan);
    const id = legeSimAn(probe, inhalt);
    if (!id) return melde(`Mehr als ${MAX_PLAENE} Simulationen gehen nicht. Lösche zuerst eine.`);
    aendere(p => {
      p.simulationen = probe.simulationen;
    });
    zeige({ tab: 'sim', stack: [], sim: id, simT: 'e', zeigS: merkeZeig(ui.zeigS, id) });
    zu();
  };
}

export function useNeuesSzenario(zu: () => void) {
  const { plan, ui, aendere, zeige, melde } = useApp();
  const ergebnis = useErgebnisse();
  return (art: NeuesSzenario) => {
    const probe = structuredClone(plan);
    const ab = Math.floor(ergebnis(ui.basis, ui.entnahme).entnahme?.ab ?? 67);
    const id = legeEntnahmeAn(probe, art, ab, ui.entnahme);
    if (!id) return melde(`Mehr als ${MAX_PLAENE} Szenarien gehen nicht. Lösche zuerst eins.`);
    aendere(p => {
      p.entnahmen = probe.entnahmen;
    });
    zeige({ entnahme: id, entT: 'e', zeigP: merkeZeig(ui.zeigP, id) });
    zu();
  };
}

export function NeueSimulationBlatt({ zu }: BlattProps) {
  const { plan, ui } = useApp();
  const anlegen = useNeueSimulation(zu);
  const e = useErgebnisse()('aktuell');
  const depot = plan.vorsorgen.find(v => v.art === 'depot');
  const offen = plan.simulationen.find(x => x.id === ui.sim)!;
  const nur = (vorsorgen: Aenderung['vorsorgen']): Aenderung => ({ ich: {}, vorsorgen, dazu: [] });

  const auswahl: [string, Aenderung | Simulation][] = [['Leer beginnen, wie aktuell', nur({})]];
  if (!istLeer(offen)) auswahl.push([`Kopie von ${offen.id}`, { ...offen, name: undefined }]);
  if (depot?.art === 'depot') {
    auswahl.push(['Depot: 110 € mehr im Monat', nur({ [depot.id]: { sparrate: depot.sparrate + 110 } })]);
    const spaeter = Math.min(90, Math.floor(e.entnahme?.ab ?? depot.beginn) + 3);
    if (spaeter > e.alterHeute)
      auswahl.push([`Depot erst ab ${spaeter} nutzen`, nur({ [depot.id]: { beginn: spaeter } })]);
    auswahl.push([
      'Depot: 5 Jahre Sparpause',
      nur({ [depot.id]: { pause: { ab: e.alterHeute + 1, jahre: 5, beitrag: 0 } } }),
    ]);
  }
  for (const a of new Set([Math.min(70, e.vollAlter + 3), Math.max(63, e.vollAlter - 4)]))
    if (a !== e.vollAlter && a > e.alterHeute)
      auswahl.push([`Alles ${a > e.vollAlter ? 'erst' : 'schon'} ab ${a}`, nur(mitBeginn(plan.vorsorgen, a))]);
  return (
    <Blatt titel="Neue Simulation" zu={zu}>
      {auswahl.map(([name, inhalt]) => (
        <button type="button" className="lk" key={name} onClick={() => anlegen(inhalt)}>
          {name}
        </button>
      ))}
    </Blatt>
  );
}

export function NeuesSzenarioBlatt({ zu }: BlattProps) {
  const { ui } = useApp();
  const anlegen = useNeuesSzenario(zu);
  const auswahl: [NeuesSzenario, string][] = [
    ['kopie', `Kopie von Szenario ${ui.entnahme}`],
    ['crash', 'Aufbrauchen, Crash zu Beginn'],
    ['spaeter', 'Aufbrauchen, aber 3 Jahre später beginnen'],
    ['erhalten', 'Kapital erhalten'],
    ['fest', 'Fester Betrag'],
    ['prozent', 'Fester Prozentsatz'],
  ];
  return (
    <Blatt titel="Neues Szenario" zu={zu}>
      {auswahl.map(([art, name]) => (
        <button type="button" className="lk" key={art} onClick={() => anlegen(art)}>
          {name}
        </button>
      ))}
    </Blatt>
  );
}
