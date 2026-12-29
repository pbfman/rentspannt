// Bausteine, die Übersicht, Simulation und Entnahme teilen.
import { planBisZu, type Entnahme, type Welt } from '../../daten/modell';
import type { Ergebnis, Spanne } from '../../rechnung';
import { Diagramm, Legende } from '../bausteine/Diagramm';
import { FARBE, KURZ, LANG } from '../felder';
import { e10, nf } from '../format';
import { alleVon, setze } from '../pfade';
import { entnahmeName, stilP } from '../namen';
import { szenarioVon, useApp, useKk, useVorschlaege } from '../zustand';
import { legeSimAn, platzFuerSim, merkeZeig } from '../aktionen';
import type { Aenderung } from '../../rechnung';

// Mit mehreren Szenarien muss klar sein, welches gerade gerechnet wird
export function SzenarioWahl({ id }: { id: string }) {
  const { plan, ui, zeige } = useApp();
  if (plan.entnahmen.length < 2) return null;
  return (
    <div className="sp">
      <label className="s" htmlFor={id}>
        {plan.simulationen.some(s => s.entnahme !== undefined) && id === 'szsim'
          ? 'Entnahme-Szenario für „Aktuell“ und alle ohne eigenes'
          : 'Depot nach Entnahme-Szenario'}
      </label>
      <select id={id} value={ui.entnahme} onChange={e => zeige({ entnahme: +e.target.value })}>
        {plan.entnahmen.map(e => (
          <option key={e.id} value={e.id}>
            {e.id}: {entnahmeName(e)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function EinkommenDiagramm({ e, v }: { e: Ergebnis; v: Spanne | undefined }) {
  const { plan } = useApp();
  const kk = useKk();
  const zeilen = e.jahre.filter(
    j => j.alter >= Math.min(...e.jahre.filter(x => x.netto > 0).map(x => x.alter), e.vollAlter),
  );
  if (!zeilen.length) return null;
  const x0 = zeilen[0]!.alter;
  const lagen = e.posten
    .map(p => ({
      n: KURZ[p.art]!,
      f: FARBE[p.art]!,
      y: zeilen.map(j => kk(j.posten.find(q => q.id === p.id)?.netto ?? 0, j.preisindex)),
    }))
    .filter(l => l.y.some(y => y > 0.5));
  const schwankt = e.posten.some(p => p.art !== 'gesetzlich' && p.art !== 'einnahme');
  const von = v ? v.jahre.findIndex(j => j.alter === x0) : -1;
  const band =
    v && von >= 0 && schwankt
      ? {
          unten: v.jahre.slice(von).map((j, i) => kk(j.unten, zeilen[i]!.preisindex)),
          oben: v.jahre.slice(von).map((j, i) => kk(j.oben, zeilen[i]!.preisindex)),
        }
      : null;
  return (
    <>
      <Diagramm
        id="eink"
        o={{
          titel: 'Netto im Monat in jedem Alter',
          monat: true,
          stufen: true,
          x0,
          x1: x0 + zeilen.length,
          lagen,
          wunsch: plan.einstellungen.kaufkraft ? plan.ich.wunsch : 0,
          rechts: true,
          band,
          bandText: 0.3,
        }}
      />
      <Legende liste={[...new Map(e.posten.map(p => [p.art, { n: LANG[p.art]!, f: FARBE[p.art]! }])).values()]} />
    </>
  );
}

// Was von jeder Vorsorge abgeht, im Jahr „alles läuft“
export function AbzugTabelle({ e }: { e: Ergebnis }) {
  const kk = useKk();
  const zelle = (x: number, i: number) => <td key={i}>{nf(Math.round(kk(x, e.preisindex)))}</td>;
  return (
    <div className="sc">
      <table>
        <thead>
          <tr>
            <th>€ im Monat</th>
            <th>Brutto</th>
            <th>Kranken/Pflege</th>
            <th>Steuer</th>
            <th>Netto</th>
          </tr>
        </thead>
        <tbody>
          {e.posten.map(p => (
            <tr key={p.id}>
              <td>{KURZ[p.art]}</td>
              {[p.brutto, -p.krankenkasse, -p.steuer, p.netto].map(zelle)}
            </tr>
          ))}
          <tr className="su">
            <td>Zusammen</td>
            {[e.bruttoImMonat, -e.krankenkasse, -e.steuer, e.nettoImMonat].map(zelle)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
export const ABZUG_TEXT =
  'Kranken/Pflege sind die Beiträge zur Kranken- und Pflegeversicherung. Beiträge zur Renten- und Arbeitslosenversicherung fallen auf Renten nicht an.';

// Endet der Auszahlplan vor dem Entnahmeplan, knickt das Einkommen ab. Das soll niemand für einen Rechenfehler halten.
export function PlanEnde({ z }: { z: Welt }) {
  const { plan, ui, aendere } = useApp();
  const E = plan.entnahmen.find(e => e.id === szenarioVon(plan, z, ui.entnahme))!;
  const alle = alleVon(plan, z).filter(v => !v.aus);
  const v = alle.find(x => x.art === 'avd');
  const bis = planBisZu(E.bis);
  if (v?.art !== 'avd' || v.auszahlung !== 'plan' || v.planBis >= bis || !alle.some(x => x.art === 'depot'))
    return null;
  return (
    <div className="sp">
      <p>
        {z === 'aktuell' ? '' : `${z}: `}Das Altersvorsorgedepot zahlt nur bis {v.planBis}, danach fehlt dieses Geld.
      </p>
      <button type="button" className="tx" onClick={() => aendere(p => setze(p, `${z}.post.${v.id}.planBis`, bis))}>
        Auszahlplan {z === 'aktuell' ? '' : `von ${z} `}bis {bis} verlängern
      </button>
    </div>
  );
}

export function DepotDiagramm({ e, v, E, id }: { e: Ergebnis; v: Spanne | undefined; E: Entnahme; id: string }) {
  const kk = useKk();
  const ent = e.entnahme;
  if (!ent) return null;
  const x0 = ent.ab;
  const x1 = Math.max(x0 + 1, E.bis);
  const stand = [
    { alter: x0, v: kk(ent.kapital, ent.preisindex) },
    ...ent.verlauf
      .filter(q => q.alter >= x0 && q.alter < x1)
      .map(q => ({ alter: q.alter + 1, v: kk(q.stand, q.preisindex) })),
  ];
  const s = stilP(E.id);
  const preis = new Map(e.jahre.map(j => [j.alter, j.preisindex]));
  const reihe = (f: 'unten' | 'oben') => [
    kk(ent.kapital, ent.preisindex),
    ...stand.slice(1).map(q => kk(v!.depot.find(d => d.alter === q.alter - 1)?.[f] ?? 0, preis.get(q.alter - 1) ?? 1)),
  ];
  return (
    <Diagramm
      id={id}
      o={{
        titel: 'Depot in der Rente',
        rechts: true,
        x0,
        x1,
        serien: [{ y: stand.map(q => q.v), f: s.f, d: s.d, w: 3.2, n: 'erwartet' }],
        band: v ? { unten: reihe('unten'), oben: reihe('oben') } : null,
        marken: E.boerse === 'crash' ? [{ x: E.crashAlter, t: 'Crash' }] : [],
      }}
    />
  );
}

// Legt eine Simulation an, ohne eine vorhandene zu überschreiben
export function useSimAnlegen() {
  const { plan, aendere, zeige, melde, ui } = useApp();
  return (aenderung: Aenderung) => {
    if (!platzFuerSim(plan)) return melde('Mehr als 10 Simulationen gehen nicht. Lösche zuerst eine.');
    const probe = structuredClone(plan);
    const id = legeSimAn(probe, aenderung)!;
    aendere(p => {
      p.simulationen = probe.simulationen;
    });
    zeige({ tab: 'sim', stack: [], sim: id, simT: 'v', zeigS: merkeZeig(ui.zeigS, id) });
    melde(`Simulation ${id} angelegt.`);
  };
}

export function Vorschlaege() {
  const liste = useVorschlaege();
  const anlegen = useSimAnlegen();
  if (!liste)
    return (
      <p className="s" role="status">
        Vorschläge werden gerechnet …
      </p>
    );
  return (
    <div>
      {liste.map(v => (
        <button
          type="button"
          className="po"
          key={v.id}
          style={{ gridTemplateColumns: 'minmax(0,1fr) auto 10px' }}
          onClick={() => anlegen(v.aenderung)}
        >
          <span>{v.text}</span>
          <b>{e10(v.netto)}</b>
        </button>
      ))}
    </div>
  );
}
