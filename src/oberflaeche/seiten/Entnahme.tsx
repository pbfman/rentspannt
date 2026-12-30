// Entnahme aus dem Depot: Seite fürs Handy und was beide Hälften brauchen
import type { Entnahme as Szenario, SimId, Welt } from '../../daten/modell';
import type { Ergebnis, Spanne } from '../../rechnung';
import { neuerPosten } from '../aktionen';
import { Segment } from '../bausteine/Basis';
import { e10 } from '../format';
import { simName } from '../namen';
import { useApp, useErgebnisse, useKk } from '../zustand';
import { EntEinstellen } from './EntEinstellen';
import { EntVergleich } from './EntVergleich';

export function reichtText(E: Szenario, e: Ergebnis, v: Spanne | undefined) {
  if (E.art === 'prozent') return 'Die Rate schwankt, dafür wird das Depot nie leer.';
  if (e.entnahme!.leerAlter != null) return `Das Geld ist mit ${e.entnahme!.leerAlter} aufgebraucht.`;
  return `Das reicht bis ${E.bis}${v ? `, und zwar in ${v.reicht} von 100 Verläufen` : ''}.`;
}

export function BasisWahl() {
  const { plan, ui, zeige } = useApp();
  return (
    <div className="sp">
      <label className="s" htmlFor="basis">
        Rechnet mit den Zahlen von
      </label>
      <select id="basis" value={ui.basis} onChange={e => zeige({ basis: e.target.value as Welt })}>
        <option value="aktuell">Aktuell</option>
        {plan.simulationen.map(s => (
          <option key={s.id} value={s.id}>
            Simulation {s.id}: {simName(plan, s)}
          </option>
        ))}
      </select>
    </div>
  );
}

// Nirgends auf „Aktuell“ ausweichen: Gerechnet wird immer mit der gewählten Welt. Hat sie kein Depot, steht das da.
export function SimOhneDepot() {
  const { ui, zeige } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const e = ergebnis(ui.basis, ui.entnahme);
  return (
    <>
      <h2>In Simulation {ui.basis} gibt es kein Depot</h2>
      <p>
        Deshalb gibt es hier nichts zu entnehmen. Netto im Monat hättest du dort{' '}
        <b>{e10(kk(e.nettoImMonat, e.preisindex))}</b> ab {e.vollAlter}.
      </p>
      <button
        type="button"
        className="bt h v"
        onClick={() => zeige({ tab: 'sim', stack: [], sim: ui.basis as SimId, simT: 'e' })}
      >
        Simulation {ui.basis} ansehen
      </button>
      <button type="button" className="bt v" onClick={() => zeige({ basis: 'aktuell' })}>
        Zurück zu „Aktuell“
      </button>
    </>
  );
}

export function KeinDepot() {
  const { plan, heute, aendere, zeige } = useApp();
  const ergebnis = useErgebnisse();
  return (
    <>
      <h2>Hier geht es um dein Depot</h2>
      <p>
        Eine Entnahme planst du nur für Geld, über das du frei verfügst. Gesetzliche Rente und betriebliche
        Altersvorsorge laufen von selbst.
      </p>
      <button
        type="button"
        className="bt h v"
        onClick={() => {
          const d = neuerPosten('depot', plan, heute);
          aendere(p => {
            p.vorsorgen.push(d);
          });
          zeige({ tab: 'vor', stack: [{ p: 'detail', x: d.id }] });
        }}
      >
        Depot hinzufügen
      </button>
      {plan.simulationen.some(s => ergebnis(s.id).entnahme) && <BasisWahl />}
    </>
  );
}

export function Entnahme() {
  const { plan, ui, zeige } = useApp();
  const ergebnis = useErgebnisse();
  if (!ergebnis(ui.basis).entnahme && !plan.vorsorgen.some(v => v.art === 'depot')) return <KeinDepot />;
  return (
    <>
      <Segment
        liste={
          [
            ['e', 'Einstellen'],
            ['v', 'Vergleichen'],
          ] as const
        }
        wert={ui.entT}
        wahl={k => zeige({ entT: k })}
      />
      {ui.entT === 'v' ? <EntVergleich breit={false} /> : <EntEinstellen />}
    </>
  );
}
