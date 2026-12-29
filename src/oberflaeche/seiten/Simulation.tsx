import { istLeer, MAX_PLAENE, MAX_ZEIGEN, type SimId, type Vorsorge, type Welt } from '../../daten/modell';
import { Abschnitt, Icon, InfoKnopf, Klappe, Mehr, Muster } from '../bausteine/Basis';
import { Diagramm, Legende } from '../bausteine/Diagramm';
import { Feld } from '../bausteine/Feld';
import { FARBE, LANG } from '../felder';
import { e1k, eur, jm, nf, r10 } from '../format';
import { beitragVon, entnahmeName, simName, stilS } from '../namen';
import { alleVon, setze } from '../pfade';
import { szenarioVon, useApp, useErgebnisse, useKk, useSpannen } from '../zustand';
import { Balken } from './Balken';
import { ABZUG_TEXT, AbzugTabelle, PlanEnde, SzenarioWahl, Vorschlaege } from './gemeinsam';
import { gleichmaessig, type Ergebnis } from '../../rechnung';
import { Leer } from './Leer';
import { Felder } from './Posten';
import { Ereignisse } from './Ereignisse';
import { Waehler } from './Waehler';
import { raeumeEreignisse } from '../../daten/ereignisse';

function Karte({ z, v }: { z: Welt; v: Vorsorge }) {
  const { plan, ui, zeige, aendere, melde } = useApp();
  const s = plan.simulationen.find(x => x.id === z)!;
  const offen = !!ui.offen[`p${v.id}`];
  const nurSim = s.dazu.some(x => x.id === v.id);
  const an = !v.aus;
  const neu = nurSim || !!s.vorsorgen[v.id];
  const kurz =
    v.art === 'gesetzlich'
      ? `${eur(v.rente)} laut Rentenbrief, ab ${jm(v.beginn)}`
      : `${eur(beitragVon(v))} im Monat, ab ${jm(v.beginn)}`;
  const auf = () => zeige(u => ({ offen: { ...u.offen, [`p${v.id}`]: !offen } }));
  return (
    <div className={`ka${neu ? ' neu' : ''}`}>
      <div className="kh">
        <button type="button" aria-expanded={offen} onClick={auf}>
          <b>{v.name}</b>
          <br />
          <span className="s">
            {nurSim ? 'nur simuliert, ' : ''}
            {an ? kurz : 'ausgeblendet'}
          </span>
        </button>
        <button
          type="button"
          className="sc2"
          role="switch"
          aria-checked={an}
          aria-label={`${v.name} mitrechnen`}
          onClick={() => aendere(p => setze(p, `${z}.post.${v.id}.aus`, an))}
        />
        <button type="button" className="pf" aria-label={`Details ${v.name}`} aria-expanded={offen} onClick={auf}>
          {offen ? '▴' : '▾'}
        </button>
      </div>
      {offen && (
        <div className="in">
          <div className="ang">
            <Felder z={z} v={v} />
          </div>
          {nurSim && (
            <button
              type="button"
              className="tx"
              onClick={() => {
                const alt = structuredClone(s);
                aendere(p => {
                  const x = p.simulationen.find(q => q.id === z)!;
                  x.dazu = x.dazu.filter(q => q.id !== v.id);
                  delete x.vorsorgen[v.id];
                  raeumeEreignisse(p);
                });
                melde('Aus der Simulation genommen.', 'Rückgängig', () =>
                  aendere(p => {
                    p.simulationen = p.simulationen.map(q => (q.id === z ? alt : q));
                  }),
                );
              }}
            >
              <Icon name="weg" />
              Aus der Simulation nehmen
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Welches Entnahme-Szenario diese Simulation rechnet. Wie überall in der Simulation: „wie Aktuell“, bis man etwas ändert.
function EntnahmeWahl({ z }: { z: Welt }) {
  const { plan, ui, aendere, zeige } = useApp();
  const s = plan.simulationen.find(x => x.id === z)!;
  const hier = plan.entnahmen.find(e => e.id === ui.entnahme)!;
  const id = `sz-${z}`;
  if (!alleVon(plan, z).some(v => v.art === 'depot' && !v.aus)) return null;
  return (
    <Klappe k="se" titel="Entnahme aus dem Depot">
      {plan.entnahmen.length > 1 ? (
        <div className={`fe breitwahl${s.entnahme !== undefined ? ' neu' : ''}`}>
          <span className="la">
            <label htmlFor={id}>Szenario</label>
          </span>
          <select
            id={id}
            value={s.entnahme ?? ''}
            onChange={e => {
              const v = e.target.value;
              aendere(p => {
                const q = p.simulationen.find(x => x.id === z)!;
                if (v) q.entnahme = +v;
                else delete q.entnahme;
              });
            }}
          >
            <option value="">
              wie Aktuell ({hier.id}: {entnahmeName(hier)})
            </option>
            {plan.entnahmen.map(e => (
              <option key={e.id} value={e.id}>
                {e.id}: {entnahmeName(e)}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="s">
          Rechnet wie „Aktuell“: {entnahmeName(hier)}. Ein zweites Szenario legst du unter „Entnahme“ an, dann kannst du
          es hier auswählen.
        </p>
      )}
      <button
        type="button"
        className="tx"
        onClick={() => zeige({ tab: 'ent', stack: [], entT: 'e', basis: z, entnahme: ui.entnahme })}
      >
        Szenarien ansehen und ändern
      </button>
    </Klappe>
  );
}

export function SimEinstellen({ breit }: { breit: boolean }) {
  const { plan, ui, setBlatt, zeige } = useApp();
  const z = ui.sim;
  const s = plan.simulationen.find(x => x.id === z)!;
  return (
    <>
      <Waehler k="S" stil={stilS(z)} titel={`Simulation ${z}`} name={simName(plan, s)} />
      {istLeer(s) && !breit && (
        <Abschnitt titel="Womit möchtest du anfangen?">
          <p className="s">Netto im Monat, wenn du nur das änderst.</p>
          <Vorschlaege />
        </Abschnitt>
      )}
      <Klappe k="sp" titel="Deine Vorsorge">
        <p className="s">
          Aufklappen und ändern. Gestrichelt heißt: anders als aktuell. <InfoKnopf k="sim" />
        </p>
        {alleVon(plan, z).map(v => (
          <Karte key={v.id} z={z} v={v} />
        ))}
        <button type="button" className="bt v d" onClick={() => setBlatt({ t: 'posten', k: z })}>
          + Vorsorge dazustellen
        </button>
      </Klappe>
      <Klappe k="sa" titel="Arbeit und Annahmen">
        <Feld pfad={`${z}.ich.arbeitBis`} />
        <Feld pfad={`${z}.ich.brutto`} />
        <Feld pfad={`${z}.ich.inflation`} />
      </Klappe>
      <Klappe k="sv" titel="Ereignisse">
        <Ereignisse z={z} />
      </Klappe>
      <EntnahmeWahl z={z} />
      <section className="ab">
        <button type="button" className="lk" onClick={() => zeige(u => ({ stack: [...u.stack, { p: 'best' }] }))}>
          <span>
            Beste Aufteilung finden
            <br />
            <span className="s">Depot, AVD und betriebliche Altersvorsorge automatisch verteilen</span>
          </span>
        </button>
      </section>
    </>
  );
}

export function SimVergleich({ breit }: { breit: boolean }) {
  const { plan, ui, zeige, melde, heute } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const belegt = plan.simulationen.filter(s => !istLeer(s));
  const zs = (ui.zeigS.length ? ui.zeigS : belegt.map(s => s.id))
    .filter(i => belegt.some(s => s.id === i))
    .slice(0, MAX_ZEIGEN);
  const ids: Welt[] = ['aktuell', ...zs];
  const spannen = useSpannen(ids);
  if (!belegt.length)
    return (
      <>
        <section className="ab oz">
          <h2>Noch nichts zu vergleichen</h2>
          <p>
            {breit
              ? 'Ändere links etwas oder nimm einen Vorschlag. Das Ergebnis erscheint sofort hier.'
              : 'Lege eine Simulation an. Dann siehst du sie hier neben deinem aktuellen Stand.'}
          </p>
        </section>
        <Abschnitt titel="Zum Beispiel">
          <Vorschlaege />
        </Abschnitt>
      </>
    );
  const C = Object.fromEntries(ids.map(i => [i, ergebnis(i)])) as Record<Welt, Ergebnis>;
  const H = C.aktuell;
  const nm = (i: Welt) => (i === 'aktuell' ? 'Aktuell' : i);
  const real = (i: Welt, x: number) => kk(x, C[i].preisindex);
  const z = (i: Welt, x: number) => nf(r10(real(i, x)));
  const ganz = (i: Welt, x: number) => nf(Math.round(real(i, x)));
  const mx = Math.max(H.wunsch / H.preisindex, ...ids.map(i => C[i].nettoImMonat / C[i].preisindex)) * 1.03;
  const gm =
    Math.max(H.wunsch / H.preisindex, ...ids.map(i => (spannen[i]?.gut ?? C[i].nettoImMonat) / C[i].preisindex)) * 1.03;
  const pc = (i: Welt, x: number) => (x / C[i].preisindex / gm) * 100;
  const zeile = (t: string, f: (i: Welt) => React.ReactNode) => (
    <tr>
      <td>{t}</td>
      {ids.map(i => (
        <td key={i}>{f(i)}</td>
      ))}
    </tr>
  );
  const legende = ids.map(i => ({ n: nm(i), ...stilS(i), linie: true }));
  const da = ids.filter(i => C[i].posten.length);
  const mitDepot = ids.filter(i => C[i].entnahme);
  const jahre = (i: Welt) => C[i].jahre.filter(j => j.alter >= C[i].vollAlter - 8);
  const E = (i: Welt) => plan.entnahmen.find(e => e.id === szenarioVon(plan, i, ui.entnahme))!;
  const gleich = new Set(mitDepot.map(i => E(i).id)).size < 2;
  const ab = new Set(ids.map(i => C[i].vollAlter));
  // Ein Auszahlplan beginnt niedrig und steigt. Dann ist das erste Jahr allein kein fairer Vergleich.
  const steigt = ids.some(i =>
    alleVon(plan, i).some(
      v =>
        !v.aus &&
        ((v.art === 'avd' && v.auszahlung === 'plan') || (v.art === 'riester' && v.verwendung === 'uebertragen')),
    ),
  );
  const G = steigt ? ids.map(i => gleichmaessig(plan, i, ui.entnahme, heute)) : [];
  const umschalten = (id: SimId) => {
    if (zs.includes(id)) return zeige({ zeigS: zs.filter(x => x !== id) });
    if (zs.length >= MAX_ZEIGEN) return melde(`Bis zu ${MAX_ZEIGEN} nebeneinander. Blende zuerst eine Linie aus.`);
    zeige({ zeigS: [...zs, id].sort() });
  };
  return (
    <>
      <section className="ab oz">
        {breit && <h2>Aktuell und Simulationen im Vergleich</h2>}
        <div className="lg">
          <button type="button" role="checkbox" aria-checked="true" disabled>
            <Muster s={stilS('aktuell')} />
            <span>Aktuell</span>
            <b>{z('aktuell', H.nettoImMonat)} €</b>
          </button>
          {belegt.map(s => (
            <button
              type="button"
              role="checkbox"
              key={s.id}
              aria-checked={zs.includes(s.id)}
              onClick={() => umschalten(s.id)}
            >
              <Muster s={stilS(s.id)} />
              <span>
                {s.id}: {simName(plan, s)}
              </span>
              <b>{nf(r10(kk(ergebnis(s.id).nettoImMonat, ergebnis(s.id).preisindex)))} €</b>
            </button>
          ))}
        </div>
        <SzenarioWahl id="szsim" />
        <p className="s">
          {plan.simulationen.length} von {MAX_PLAENE} Simulationen angelegt, bis zu {MAX_ZEIGEN} zeigen wir
          nebeneinander.
        </p>
      </section>
      <Abschnitt titel="Netto im Monat">
        <p className="s">
          {ab.size < 2
            ? `Im ersten Jahr, in dem alles läuft: mit ${H.vollAlter}.`
            : `Im ersten Jahr, in dem alles läuft: ${ids.map(i => `${nm(i)} mit ${C[i].vollAlter}`).join(', ')}.`}
        </p>
        {ids.map(i => (
          <div className="vb" key={i}>
            <span>
              <Muster s={stilS(i)} />
              <span className="s">{nm(i)}</span>
            </span>
            <Balken
              posten={C[i].posten.map(p => ({ ...p, netto: p.netto / C[i].preisindex }))}
              mx={mx}
              wunsch={C[i].wunsch / C[i].preisindex}
            />
            <b>{z(i, C[i].nettoImMonat)} €</b>
          </div>
        ))}
        <Legende
          liste={[...new Set(ids.flatMap(i => C[i].posten.map(p => p.art)))].map(a => ({ n: LANG[a]!, f: FARBE[a]! }))}
        />
        {steigt && (
          <div className="kl">
            <div className="ti">
              <b>Gleichmäßig verteilt bis {G[0]!.bis}</b>
              <InfoKnopf k="gleich" />
            </div>
            <p className="s">
              Oben steht das erste Jahr. Das Altersvorsorgedepot zahlt anfangs wenig und jedes Jahr mehr. Fairer
              vergleichst du so, in heutiger Kaufkraft:
            </p>
            {ids.map((i, n) => (
              <div className="row" key={i}>
                <span className="ti">
                  <Muster s={stilS(i)} />
                  {nm(i)}
                </span>
                <b>{nf(r10(G[n]!.netto))} €</b>
              </div>
            ))}
          </div>
        )}
      </Abschnitt>
      <Abschnitt titel="Was davon abgeht">
        <div className="sc">
          <table>
            <thead>
              <tr>
                <th>€ im Monat</th>
                {ids.map(i => (
                  <th key={i}>
                    <Muster s={stilS(i)} />
                    {nm(i)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {zeile('Vor Abzügen', i => ganz(i, C[i].bruttoImMonat))}
              {zeile('Steuern', i => ganz(i, -C[i].steuer))}
              {zeile('Kranken- und Pflegekasse', i => ganz(i, -C[i].krankenkasse))}
              <tr className="su">
                <td>Netto</td>
                {ids.map(i => (
                  <td key={i}>{ganz(i, C[i].nettoImMonat)}</td>
                ))}
              </tr>
              {ids.length > 1 &&
                zeile('Gegenüber aktuell', i => {
                  if (i === 'aktuell') return '–';
                  const d = Math.round(real(i, C[i].nettoImMonat)) - Math.round(real('aktuell', H.nettoImMonat));
                  return (d > 0 ? '+' : '') + nf(d);
                })}
            </tbody>
          </table>
        </div>
        <Mehr k="abzs" titel="Abzüge je Vorsorge">
          {() => (
            <>
              {ids.map(i => (
                <div className="sp" key={i}>
                  <p className="ti">
                    <Muster s={stilS(i)} />
                    <b>
                      {i === 'aktuell'
                        ? 'Aktuell'
                        : `${i}: ${simName(
                            plan,
                            plan.simulationen.find(s => s.id === i)!,
                          )}`}
                    </b>
                  </p>
                  <AbzugTabelle e={C[i]} />
                </div>
              ))}
              <p className="s">{ABZUG_TEXT}</p>
            </>
          )}
        </Mehr>
      </Abschnitt>
      <Abschnitt titel="Wenn die Börse schwankt" info="boerse">
        <p className="s">
          Netto in € im Monat. Der farbige Balken umfasst 80 von 100 Börsenverläufen. Je 10 laufen noch schlechter oder
          noch besser, auch sie zählen beim Wunsch mit.
        </p>
        {ids.map(i => {
          const v = spannen[i];
          const c = C[i];
          if (!v)
            return (
              <p className="s" key={i} role="status">
                {nm(i)}: wird gerechnet …
              </p>
            );
          return (
            <div className="bo" key={i} style={{ ['--f' as string]: `var(${stilS(i).f})` }}>
              <div className="row">
                <span className="ti">
                  <Muster s={stilS(i)} />
                  <b>{nm(i)}</b>
                </span>
                <span className="s">Wunsch erreicht in {v.treffer} von 100</span>
              </div>
              <div
                className="bb"
                role="img"
                aria-label={`Sicher ${z(i, c.sicher)}, schlecht ${z(i, v.schlecht)}, erwartet ${z(i, c.nettoImMonat)}, gut ${z(i, v.gut)} Euro`}
              >
                <i className="si" style={{ width: `${pc(i, c.sicher)}%` }} />
                <i className="sp" style={{ left: `${pc(i, v.schlecht)}%`, width: `${pc(i, v.gut - v.schlecht)}%` }} />
                <i className="er" style={{ left: `${pc(i, c.nettoImMonat)}%` }} />
                <i className="wu" style={{ left: `${pc(i, c.wunsch)}%` }} />
              </div>
              <div className="bz">
                <span>
                  sicher <b>{z(i, c.sicher)}</b>
                </span>
                <span>
                  schlecht <b>{z(i, v.schlecht)}</b>
                </span>
                <span>
                  erwartet <b>{z(i, c.nettoImMonat)}</b>
                </span>
                <span>
                  gut <b>{z(i, v.gut)}</b>
                </span>
              </div>
            </div>
          );
        })}
        <div className="ml">
          <span>
            <i style={{ background: 'var(--edge)' }} />
            sicher
          </span>
          <span>
            <i style={{ background: 'var(--s1)', width: 22 }} />
            schlecht bis gut
          </span>
          <span>
            <i className="ek" />
            erwartet
          </span>
          <span>
            <i style={{ background: 'var(--ab)', width: 4 }} />
            Wunsch
          </span>
        </div>
      </Abschnitt>
      {!!da.length && (
        <>
          <Abschnitt titel="Einkommen im Alter" info="einkommen">
            <Diagramm
              id="veink"
              o={(() => {
                const x0 = Math.min(...da.map(i => jahre(i)[0]!.alter));
                const x1 = Math.max(...da.map(i => jahre(i).at(-1)!.alter + 1));
                return {
                  titel: 'Einkommen im Vergleich',
                  monat: true,
                  stufen: true,
                  rechts: true,
                  wunsch: plan.einstellungen.kaufkraft ? plan.ich.wunsch : 0,
                  x0,
                  x1,
                  serien: da.map(i => ({
                    x0: jahre(i)[0]!.alter,
                    y: jahre(i).map(j => kk(j.netto, j.preisindex)),
                    ...stilS(i),
                    n: nm(i),
                  })),
                };
              })()}
            />
            <Legende liste={legende} />
            {da.map(i => (
              <PlanEnde key={i} z={i} />
            ))}
          </Abschnitt>
          {Math.max(...da.map(i => C[i].vollAlter)) > H.jahre[0]!.alter && (
            <Abschnitt titel="So wächst dein Kapital">
              <p className="s">Bis zum Beginn aller Auszahlungen, darunter das Guthaben zu diesem Zeitpunkt.</p>
              <Diagramm
                id="vkap"
                o={{
                  titel: 'Kapital im Vergleich',
                  x0: H.alterHeute,
                  x1: Math.max(...da.map(i => C[i].vollAlter)),
                  serien: da.map(i => ({
                    x0: C[i].alterHeute,
                    y: C[i].jahre
                      .filter(j => j.alter <= Math.max(...da.map(k => C[k].vollAlter)))
                      .map(j =>
                        kk(
                          j.posten.reduce((s, p) => s + p.stand, 0),
                          j.preisindex,
                        ),
                      ),
                    ...stilS(i),
                    n: nm(i),
                  })),
                }}
              />
              <Legende
                liste={legende.map((l, n) => ({ ...l, n: `${l.n} ${e1k(real(ids[n]!, C[ids[n]!].kapital))}` }))}
              />
            </Abschnitt>
          )}
        </>
      )}
      {!!mitDepot.length && (
        <Abschnitt titel="Entnahme aus dem Depot">
          {gleich ? (
            <p className="s">
              Alle mit Szenario {E(mitDepot[0]!).id}: {entnahmeName(E(mitDepot[0]!))}
            </p>
          ) : (
            mitDepot.map(i => (
              <p className="s" key={i}>
                <Muster s={stilS(i)} /> {nm(i)}: Szenario {E(i).id}, {entnahmeName(E(i))}
              </p>
            ))
          )}
          <Diagramm
            id="vent"
            o={(() => {
              const von = (i: Welt) => C[i].entnahme!.ab;
              const x0 = Math.min(...mitDepot.map(von));
              return {
                titel: 'Depot in der Rente im Vergleich',
                rechts: true,
                x0,
                x1: Math.max(...mitDepot.map(i => E(i).bis), x0 + 1),
                serien: mitDepot.map(i => ({
                  x0: von(i),
                  y: [
                    kk(C[i].entnahme!.kapital, C[i].entnahme!.preisindex),
                    ...C[i]
                      .entnahme!.verlauf.filter(q => q.alter >= von(i) && q.alter < E(i).bis)
                      .map(q => kk(q.stand, q.preisindex)),
                  ],
                  ...stilS(i),
                  n: nm(i),
                })),
              };
            })()}
          />
          <Legende liste={legende} />
          <button type="button" className="lk" onClick={() => zeige({ tab: 'ent', stack: [] })}>
            Entnahme einstellen
          </button>
        </Abschnitt>
      )}
    </>
  );
}

export function Simulation() {
  const { plan, ui, zeige } = useApp();
  if (!plan.vorsorgen.length && plan.simulationen.every(istLeer)) return <Leer />;
  return (
    <>
      <div className="seg">
        {(
          [
            ['e', 'Einstellen'],
            ['v', 'Vergleichen'],
          ] as const
        ).map(([k, t]) => (
          <button type="button" key={k} aria-pressed={ui.simT === k} onClick={() => zeige({ simT: k })}>
            {t}
          </button>
        ))}
      </div>
      {ui.simT === 'v' ? <SimVergleich breit={false} /> : <SimEinstellen breit={false} />}
    </>
  );
}
