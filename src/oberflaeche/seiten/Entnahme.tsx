import { MAX_PLAENE, MAX_ZEIGEN, type Entnahme as Szenario, type SimId, type Welt } from '../../daten/modell';
import type { Ergebnis, Spanne } from '../../rechnung';
import { neuerPosten } from '../aktionen';
import { Abschnitt, InfoKnopf, Klappe, Muster, Segment } from '../bausteine/Basis';
import { Diagramm, Legende } from '../bausteine/Diagramm';
import { Feld } from '../bausteine/Feld';
import { e10, e1k, eur, jm, nf, r10 } from '../format';
import { entnahmeName, simName, stilP } from '../namen';
import { useApp, useErgebnisse, useKk, useSpannen } from '../zustand';
import { DepotDiagramm } from './gemeinsam';
import { Waehler } from './Waehler';

export function reichtText(E: Szenario, e: Ergebnis, v: Spanne | undefined) {
  if (E.art === 'prozent') return 'Die Rate schwankt, dafür wird das Depot nie leer.';
  if (e.entnahme!.leerAlter != null) return `Das Geld ist mit ${e.entnahme!.leerAlter} aufgebraucht.`;
  return `Das reicht bis ${E.bis}${v ? `, und zwar in ${v.reicht} von 100 Verläufen` : ''}.`;
}

function BasisWahl() {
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
function SimOhneDepot() {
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

export function EntVergleich({ breit }: { breit: boolean }) {
  const { plan, ui, zeige, setBlatt, melde } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const id = ui.basis;
  const zs = ui.zeigP.filter(i => plan.entnahmen.some(e => e.id === i)).slice(0, MAX_ZEIGEN);
  const L = plan.entnahmen.filter(e => zs.includes(e.id));
  const C = (e: Szenario) => ergebnis(id, e.id);
  const spannen = useVerlaeufeJe(id, L);
  if (!ergebnis(id).entnahme)
    return breit ? null : (
      <>
        <BasisWahl />
        <section className="ab">
          <SimOhneDepot />
        </section>
      </>
    );
  if (plan.entnahmen.length < 2)
    return (
      <section className="ab oz">
        <h2>Mehrere Szenarien nebeneinander</h2>
        <p>
          Lege zum Beispiel „Aufbrauchen“ neben „Aufbrauchen mit Crash“ und sieh beide im selben Diagramm und in einer
          Tabelle.
        </p>
        <button type="button" className="bt h v" onClick={() => setBlatt({ t: 'planneu' })}>
          Weiteres Szenario anlegen
        </button>
      </section>
    );
  const umschalten = (i: number) => {
    if (zs.includes(i)) return zeige({ zeigP: zs.filter(x => x !== i) });
    if (zs.length >= MAX_ZEIGEN) return melde(`Bis zu ${MAX_ZEIGEN} nebeneinander. Blende zuerst eine Linie aus.`);
    zeige({ zeigP: [...zs, i].sort((a, b) => a - b) });
  };
  const legende = L.map(e => ({ n: `Szenario ${e.id}`, ...stilP(e.id), linie: true }));
  const zeile = (t: string, f: (s: Szenario, e: Ergebnis) => React.ReactNode) => (
    <tr>
      <td>{t}</td>
      {L.map(s => (
        <td key={s.id}>{f(s, C(s))}</td>
      ))}
    </tr>
  );
  const mit = L.filter(s => C(s).entnahme);
  return (
    <>
      <section className="ab oz">
        {breit && <h2>Alle Szenarien im Vergleich</h2>}
        <div className="lg">
          {plan.entnahmen.map(s => {
            const e = C(s).entnahme;
            return (
              <button
                type="button"
                role="checkbox"
                key={s.id}
                aria-checked={zs.includes(s.id)}
                onClick={() => umschalten(s.id)}
              >
                <Muster s={stilP(s.id)} />
                <span>
                  {s.id}: {entnahmeName(s)}
                </span>
                <b>{e ? e10(kk(e.monatNetto, e.preisindex)) : '–'}</b>
              </button>
            );
          })}
        </div>
        <p className="s">
          {plan.entnahmen.length} von {MAX_PLAENE} Szenarien angelegt, bis zu {MAX_ZEIGEN} zeigen wir nebeneinander.
        </p>
        {!breit && <BasisWahl />}
      </section>
      {mit.length ? (
        <>
          <Abschnitt titel="So lange reicht dein Depot">
            <Diagramm
              id="va"
              o={(() => {
                const x0 = Math.min(...mit.map(s => C(s).entnahme!.ab));
                return {
                  titel: 'Depot je Szenario',
                  rechts: true,
                  x0,
                  x1: Math.max(...mit.map(s => s.bis), x0 + 1),
                  serien: mit.map(s => {
                    const e = C(s).entnahme!;
                    return {
                      x0: e.ab,
                      y: [
                        kk(e.kapital, e.preisindex),
                        ...e.verlauf
                          .filter(q => q.alter >= e.ab && q.alter < s.bis)
                          .map(q => kk(q.stand, q.preisindex)),
                      ],
                      ...stilP(s.id),
                      n: `Szenario ${s.id}`,
                    };
                  }),
                };
              })()}
            />
            <Legende liste={legende} />
          </Abschnitt>
          <Abschnitt titel="Zahlen nebeneinander">
            <div className="sc">
              <table>
                <thead>
                  <tr>
                    <th />
                    {L.map(s => (
                      <th key={s.id}>
                        <Muster s={stilP(s.id)} />
                        {s.id}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {zeile('Netto aus dem Depot, €', (_, e) =>
                    e.entnahme ? nf(r10(kk(e.entnahme.monatNetto, e.entnahme.preisindex))) : '–',
                  )}
                  {zeile('Alles zusammen, €', (_, e) => nf(r10(kk(e.nettoImMonat, e.preisindex))))}
                  {zeile('Beginnt mit', (_, e) => (e.entnahme ? nf(Math.floor(e.entnahme.ab)) : '–'))}
                  {zeile('Reicht bis', (s, e) => (s.art === 'prozent' ? 'immer' : (e.entnahme?.leerAlter ?? s.bis)))}
                  {zeile('Übrig am Ende, T€', (s, e) => {
                    const q = e.entnahme?.verlauf.find(x => x.alter === s.bis - 1);
                    return q ? nf(kk(q.stand, q.preisindex) / 1000) : '–';
                  })}
                  {zeile('Volle Rate', s =>
                    s.art === 'prozent' ? 'schwankt' : spannen[s.id] ? `${spannen[s.id]!.reicht} %` : '…',
                  )}
                </tbody>
              </table>
            </div>
          </Abschnitt>
          <Abschnitt titel="Dein Einkommen im Alter" info="einkommen">
            <Diagramm
              id="vb"
              o={(() => {
                const reihe = (s: Szenario) =>
                  C(s).jahre.filter(j => j.alter >= Math.min(...mit.map(x => C(x).vollAlter)) - 8);
                return {
                  titel: 'Einkommen je Szenario',
                  monat: true,
                  stufen: true,
                  rechts: true,
                  wunsch: plan.einstellungen.kaufkraft ? plan.ich.wunsch : 0,
                  x0: reihe(mit[0]!)[0]!.alter,
                  x1: reihe(mit[0]!).at(-1)!.alter + 1,
                  serien: mit.map(s => ({
                    x0: reihe(s)[0]!.alter,
                    y: reihe(s).map(j => kk(j.netto, j.preisindex)),
                    ...stilP(s.id),
                    n: `Szenario ${s.id}`,
                  })),
                };
              })()}
            />
            <Legende liste={legende} />
          </Abschnitt>
        </>
      ) : (
        <section className="ab">
          <p>Wähle oben mindestens ein Szenario aus.</p>
        </section>
      )}
    </>
  );
}

function useVerlaeufeJe(id: Welt, L: Szenario[]): Record<number, Spanne | undefined> {
  // React erlaubt Haken nicht in Schleifen. Mehr als fünf Szenarien zeigen wir nie nebeneinander (MAX_ZEIGEN)
  const werte = [
    useSpannen(L[0] ? [id] : [], L[0]?.id ?? 1)[id],
    useSpannen(L[1] ? [id] : [], L[1]?.id ?? 1)[id],
    useSpannen(L[2] ? [id] : [], L[2]?.id ?? 1)[id],
    useSpannen(L[3] ? [id] : [], L[3]?.id ?? 1)[id],
    useSpannen(L[4] ? [id] : [], L[4]?.id ?? 1)[id],
  ];
  return Object.fromEntries(L.map((e, i) => [e.id, werte[i]]));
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
