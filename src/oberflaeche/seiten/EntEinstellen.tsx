// Ein Entnahme-Szenario einstellen und sehen, was herauskommt
import type { Entnahme as Szenario } from '../../daten/modell';
import type { Ergebnis } from '../../rechnung';
import { InfoKnopf, Klappe, Segment } from '../bausteine/Basis';
import { Feld } from '../bausteine/Feld';
import { e10, e1k, eur, jm, nf } from '../format';
import { entnahmeName, simName, stilP } from '../namen';
import { useApp, useErgebnisse, useKk, useSpannen } from '../zustand';
import { BasisWahl, SimOhneDepot } from './Entnahme';
import { Waehler } from './Waehler';
import { DepotDiagramm } from './gemeinsam';

// Sagt, womit gerechnet wird, und warum sich vielleicht nichts ändert
function Grundlage({ e }: { e: Ergebnis }) {
  const { plan, ui } = useApp();
  const ergebnis = useErgebnisse();
  const s = plan.simulationen.find(x => x.id === ui.basis);
  if (!s) return null;
  const a = e.entnahme!;
  const h = ergebnis('aktuell', ui.entnahme).entnahme;
  const gleich =
    h && Math.abs(a.kapital - h.kapital) < 0.5 && Math.abs(a.monatNetto - h.monatNetto) < 0.5 && a.ab === h.ab;
  return (
    <p className="s">
      Gerechnet mit Simulation {s.id}: {simName(plan, s)}.{' '}
      {gleich && <span>Dein Depot ist dort genau wie aktuell.</span>}
    </p>
  );
}

export function EntEinstellen({ teil }: { teil?: 'l' | 'r' }) {
  const { plan, ui, aendere } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const basis = ui.basis;
  const E = plan.entnahmen.find(x => x.id === ui.entnahme)!;
  const e = ergebnis(basis, E.id);
  const P = `P.${E.id}.`;
  const v = useSpannen(teil === 'l' ? [] : [basis], E.id)[basis];
  const kopf = <Waehler k="P" stil={stilP(E.id)} titel={`Szenario ${E.id}`} name={entnahmeName(E)} />;
  const ent = e.entnahme;
  if (!ent)
    return teil === 'r' ? (
      <section className="ab oz">
        <SimOhneDepot />
      </section>
    ) : (
      <>
        {kopf}
        <BasisWahl />
        {!teil && (
          <section className="ab">
            <SimOhneDepot />
          </section>
        )}
      </>
    );
  const ende = E.bis;
  const stuetzen = [ent.ab, ...[65, 70, 75, 80, 85, 90, 95].filter(a => a > ent.ab + 1 && a < ende), ende].map(
    Math.floor,
  );
  const setzeE = (f: (s: Szenario) => void) => aendere(p => f(p.entnahmen.find(x => x.id === E.id)!));
  const preisBei = (a: number) => e.jahre.find(j => j.alter === a)?.preisindex ?? ent.preisindex;
  const standBei = (a: number) =>
    a <= Math.floor(ent.ab)
      ? kk(ent.kapital, ent.preisindex)
      : kk(ent.verlauf.find(q => q.alter === a - 1)?.stand ?? 0, preisBei(a - 1));
  const einstellungen = (
    <Klappe k="es" titel="Einstellungen">
      <p>
        {e1k(kk(ent.kapital, ent.preisindex))} liegen mit {jm(ent.ab)} im Depot. Wie möchtest du sie nutzen?
      </p>
      <div className="g2">
        {(
          [
            ['aufbrauchen', 'Aufbrauchen'],
            ['erhalten', 'Kapital erhalten'],
            ['fest', 'Fester Betrag'],
            ['prozent', 'Fester Prozentsatz'],
            ['leitplanken', 'Leitplanken'],
          ] as const
        ).map(([k, t]) => (
          <button
            type="button"
            className="bt"
            key={k}
            aria-pressed={E.art === k}
            onClick={() =>
              setzeE(s => {
                s.art = k;
              })
            }
          >
            {t}
          </button>
        ))}
      </div>
      {E.art === 'leitplanken' && (
        <p className="s">
          In schlechten Jahren etwas weniger, in guten etwas mehr. <InfoKnopf k="leitplanken" />
        </p>
      )}
      <div>
        {(E.art === 'fest' || E.art === 'leitplanken') && (
          <Feld pfad={`${P}betrag`} label={E.art === 'leitplanken' ? 'Startbetrag im Monat' : undefined} />
        )}
        {E.art === 'leitplanken' && (
          <>
            <Feld pfad={`${P}untergrenze`} />
            <Feld pfad={`${P}obergrenze`} />
          </>
        )}
        {E.art === 'prozent' && <Feld pfad={`${P}prozent`} />}
        <Feld pfad={`${P}ab`} />
        <Feld pfad={`${P}bis`} />
        <Feld pfad={`${P}einmal`} />
        <Feld pfad={`${P}rendite`} />
        <Feld pfad={`${P}barreserve`} hinweis={E.barreserve ? undefined : 'keine'} />
      </div>
      <div className="ti">
        <h3>Börse in diesem Szenario</h3>
        <InfoKnopf k="crash" />
      </div>
      <Segment
        label="Börse"
        liste={
          [
            ['normal', 'Normal'],
            ['crash', 'Crash'],
            ['schwach', 'Schwache Jahre'],
          ] as const
        }
        wert={E.boerse}
        wahl={k =>
          setzeE(s => {
            s.boerse = k;
            if (k === 'crash' && s.crashAlter <= ent.ab) s.crashAlter = Math.floor(ent.ab) + 1;
          })
        }
      />
      <div>
        {E.boerse === 'crash' ? (
          <>
            <Feld pfad={`${P}crash`} />
            <Feld pfad={`${P}crashAlter`} />
          </>
        ) : E.boerse === 'schwach' ? (
          <>
            <Feld pfad={`${P}schwachJahre`} />
            <Feld pfad={`${P}schwachRendite`} />
          </>
        ) : (
          <p className="s">Durchschnittliche Rendite über die ganze Zeit.</p>
        )}
      </div>
      <BasisWahl />
    </Klappe>
  );
  const tragbar = v ? Math.floor(v.tragbar / 10) * 10 : 0;
  const erg = (
    <Klappe k="ee" titel={teil ? `Szenario ${E.id}: ${entnahmeName(E)}` : 'Das kommt heraus'}>
      <Grundlage e={e} />
      <div className="g3">
        <div>
          <span className="s">Im Monat</span>
          <b>{e10(kk(ent.monatBrutto, ent.preisindex))}</b>
        </div>
        <div>
          <span className="s">Davon netto</span>
          <b>{e10(kk(ent.monatNetto, ent.preisindex))}</b>
        </div>
        <div>
          <span className="s">{E.art === 'prozent' ? `Rest mit ${ende}` : 'Reicht bis'}</span>
          <b>{E.art === 'prozent' ? `${nf(standBei(ende) / 1000)} T€` : (ent.leerAlter ?? ende)}</b>
        </div>
      </div>
      {e10(ent.niedrigste) !== e10(ent.hoechste) && (
        <p>
          Netto im Monat zwischen <b>{e10(ent.niedrigste)}</b> und <b>{e10(ent.hoechste)}</b>
          {plan.einstellungen.kaufkraft ? '' : ' in heutiger Kaufkraft'}, je nach Jahr.
        </p>
      )}
      <p className="s">Alles auf einmal wären {e1k(kk(ent.aufEinmal.netto, ent.preisindex))} nach Steuern.</p>
      <DepotDiagramm e={e} v={v} E={E} id="ep" />
      <p className="s">
        {E.art === 'prozent'
          ? 'Die Rate schwankt, dafür wird das Depot nie leer.'
          : v
            ? `Volle Rate bis ${ende} in ${v.reicht} von 100 Verläufen.`
            : 'Börsenverläufe werden gerechnet …'}
      </p>
      <div className="sc">
        <table>
          <thead>
            <tr>
              <th>Noch da mit</th>
              <th>Schlecht</th>
              <th>Erwartet</th>
              <th>Gut</th>
            </tr>
          </thead>
          <tbody>
            {[...new Set(stuetzen)].map(a => {
              const d = v?.depot.find(q => q.alter === a - 1);
              const erst = a <= Math.floor(ent.ab);
              const g = (x: number | undefined) =>
                erst ? e1k(standBei(a)) : x == null ? '…' : e1k(kk(x, preisBei(a - 1)));
              return (
                <tr key={a}>
                  <td>{a}</td>
                  <td>{g(d?.unten)}</td>
                  <td>
                    <b>{e1k(standBei(a))}</b>
                  </td>
                  <td>{g(d?.oben)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {ent.leerAlter != null && E.art !== 'prozent' && tragbar > 0 && (
        <div className="kl">
          <p>
            <b>
              Mit {eur(tragbar)} im Monat vor Abzügen reicht es trotzdem bis {ende}.
            </b>
          </p>
          <button
            type="button"
            className="tx"
            onClick={() =>
              setzeE(s => {
                s.art = 'fest';
                s.betrag = tragbar;
              })
            }
          >
            Rate so einstellen
          </button>
        </div>
      )}
    </Klappe>
  );
  return teil === 'l' ? (
    <>
      {kopf}
      {einstellungen}
    </>
  ) : teil === 'r' ? (
    erg
  ) : (
    <>
      {kopf}
      {einstellungen}
      {erg}
    </>
  );
}
