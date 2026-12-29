// Bis zu fünf Entnahme-Szenarien nebeneinander
import { MAX_PLAENE, MAX_ZEIGEN, type Entnahme as Szenario, type Welt } from '../../daten/modell';
import type { Ergebnis, Spanne } from '../../rechnung';
import { Abschnitt, Muster } from '../bausteine/Basis';
import { Diagramm, Legende } from '../bausteine/Diagramm';
import { e10, nf, r10 } from '../format';
import { entnahmeName, stilP } from '../namen';
import { useApp, useErgebnisse, useKk, useSpannen } from '../zustand';
import { BasisWahl, SimOhneDepot } from './Entnahme';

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
