// Die Übersicht zeigt nur „Aktuell“.
import { useState } from 'react';
import type { Ergebnis } from '../../rechnung';
import { Abschnitt, InfoKnopf, Mehr } from '../bausteine/Basis';
import { Diagramm, Legende } from '../bausteine/Diagramm';
import { FARBE, KURZ, LANG } from '../felder';
import { e10, e1k, eur, jm, r10 } from '../format';
import { entnahmeName, erreichteEreignisse } from '../namen';
import { useApp, useErgebnisse, useKk, useSpannen } from '../zustand';
import { useGeschaetzt } from './Geschaetzt';
import { Balken, Saeulen } from './Balken';
import { neuerungen } from '../../gesetz';
import {
  ABZUG_TEXT,
  AbzugTabelle,
  DepotDiagramm,
  EinkommenDiagramm,
  PlanEnde,
  SzenarioWahl,
  Vorschlaege,
} from './gemeinsam';
import { reichtText } from './Entnahme';
import { Leer } from './Leer';

// Lebensphasen mit unterschiedlichem Einkommen
function phasen(e: Ergebnis) {
  const liste: { k: string; von: number; bis: number; netto: number; preis: number }[] = [];
  for (const j of e.jahre) {
    if (j.netto <= 0) continue;
    const k = j.posten
      .filter(p => p.brutto > 0.5)
      .map(p => p.id)
      .join();
    const l = liste.at(-1);
    if (!l || l.k !== k) liste.push({ k, von: j.alter, bis: j.alter, netto: j.netto, preis: j.preisindex });
    else {
      l.bis = j.alter;
      l.netto = j.netto;
      l.preis = j.preisindex;
    }
  }
  // Anlaufjahre mit nur einem Jahr zählen nicht als eigene Phase
  return liste.filter((p, i) => p.bis > p.von || i === liste.length - 1);
}

export function useUebersicht() {
  const { plan, heute, ui, zeige } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const e = ergebnis('aktuell');
  const v = useSpannen(plan.vorsorgen.length ? ['aktuell'] : []).aktuell;
  const E = plan.entnahmen.find(x => x.id === ui.entnahme)!;
  const schaetz = useGeschaetzt();
  const alt = neuerungen(plan.gesetz, heute).filter(x => !x.an).length;
  const [alleJahre, setAlle] = useState(false);
  if (!e.posten.length) return null;
  const bisVon = (id: string) => {
    const v = plan.vorsorgen.find(x => x.id === id);
    return v?.art === 'einnahme' && v.bis != null ? `bis ${v.bis}` : 'lebenslang';
  };
  const N = (x: number) => e10(kk(x, e.preisindex));
  const wu = e.wunsch;
  const fehlt = r10(kk(wu, e.preisindex)) - r10(kk(e.nettoImMonat, e.preisindex));
  const mx = Math.max(e.nettoImMonat, wu, 1) * 1.04;
  const ph = phasen(e);
  const boerse = e.posten.some(p => p.art !== 'gesetzlich' && p.art !== 'einnahme');
  const kap = e.posten.filter(p => ['betrieblich', 'avd', 'depot', 'riester'].includes(p.art));
  const gehe = (p: string, x?: string) =>
    zeige(u => ({ tab: 'vor', stack: [...(window.innerWidth >= 820 ? [] : u.stack), { p, x }] }));
  // Stand am Jahresende; die letzte Zeile ist das Guthaben beim Beginn der Auszahlungen
  const bisEnde = e.jahre.filter(j => j.alter <= e.vollAlter);
  const waechst = bisEnde.length > 1;
  const stuetzen = [
    ...new Set([e.alterHeute, ...[40, 50, 60].filter(a => a > e.alterHeute + 2 && a < e.vollAlter - 2), e.vollAlter]),
  ];
  const standBei = (id: string, a: number) => {
    if (a >= e.vollAlter) {
      const p = e.posten.find(x => x.id === id)!;
      return kk(p.kapital, p.kapitalIndex);
    }
    const j = e.jahre.find(x => x.alter === a) ?? e.jahre[0]!;
    return kk(j.posten.find(p => p.id === id)?.stand ?? 0, j.preisindex);
  };
  // Am Ende zählen wie bei der Linie die Guthaben zum Beginn, nicht der Rest am Jahresende
  const bandBei = (j: Ergebnis['jahre'][number], i: number, f: 'unten' | 'oben') =>
    j.alter >= e.vollAlter
      ? v!.kapitalBeginn[f] * (plan.einstellungen.kaufkraft ? 1 : e.preisindex)
      : kk(v!.kapital[i]![f], j.preisindex);
  const summeBei = (a: number) => kap.reduce((s, p) => s + standBei(p.id, a), 0);

  return {
    kopf: (
      <>
        <div className="row" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div>
            <p>Ab {e.vollAlter} netto im Monat</p>
            <p className="big">
              {N(e.nettoImMonat)}
              <InfoKnopf k="betrag" />
            </p>
          </div>
          <p style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
            Wunsch {N(wu)}
            <br />
            <b className="or">
              {fehlt > 0 ? `Es fehlen ${eur(fehlt)}` : fehlt < 0 ? `Reserve ${eur(-fehlt)}` : 'Genau erreicht'}
            </b>
          </p>
        </div>
        <div className="sp">
          <Balken posten={e.posten} mx={mx} wunsch={wu} />
          <p className="s">
            Der orange Strich ist dein Wunsch.{' '}
            {plan.einstellungen.kaufkraft ? 'In heutiger Kaufkraft.' : 'Wie später auf dem Konto.'}
          </p>
          {ph.length > 1 && (
            <div className="kl">
              {ph.map((q, i) => (
                <div className="row" key={q.von}>
                  <span>
                    {i === ph.length - 1
                      ? `Ab ${q.von}`
                      : q.von === q.bis
                        ? `Mit ${q.von}`
                        : `Von ${q.von} bis ${q.bis}`}
                  </span>
                  <b>{e10(kk(q.netto, q.preis))}</b>
                </div>
              ))}
            </div>
          )}
          {alt > 0 && (
            <button type="button" className="lk" onClick={() => gehe('neu')}>
              <span>
                Rechnet mit altem Recht
                <br />
                <span className="s">
                  {alt === 1 ? 'Ein neuer Wert ist' : `${alt} neue Werte sind`} noch nicht übernommen.
                </span>
              </span>
            </button>
          )}
          {erreichteEreignisse(plan, heute).map((x, i) => (
            <button type="button" className="lk" key={i} onClick={() => gehe('annahmen')}>
              <span>
                {x.text} {x.vorbei ? 'zählt nicht mehr mit' : 'gilt jetzt'}
                <br />
                <span className="s">
                  {x.vorbei
                    ? 'Das Alter ist vorbei. Pass Gehalt, Beiträge oder Stand an und lösch dann das Ereignis.'
                    : 'Steckt es schon in deinen Angaben? Dann schalte es aus, sonst zählt es doppelt.'}
                </span>
              </span>
            </button>
          ))}
          {e.entnahme && <SzenarioWahl id="szov" />}
          {e.hinweise.map(h => (
            <p className="s" key={h}>
              <b className="or">{h}</b>
            </p>
          ))}
          {e.einmalig
            .filter(l => !l.insDepot)
            .map(l => (
              <p className="s" key={l.id}>
                Dazu einmalig {e1k(kk(l.netto, l.preisindex))} mit {l.alter} aus: {l.name}.
              </p>
            ))}
        </div>
      </>
    ),
    herkunft: (
      <Abschnitt titel="Woher das Geld kommt" info="herkunft">
        <div>
          {e.posten.map(p => (
            <button type="button" className="po" key={p.id} onClick={() => gehe('detail', p.id)}>
              <i style={{ background: `var(${FARBE[p.art]})` }} />
              <span>
                {p.name}
                <span className="s">
                  {p.art === 'gesetzlich'
                    ? `ab ${jm(p.beginn)}, lebenslang`
                    : p.art === 'einnahme'
                      ? `ab ${jm(p.beginn)}, ${bisVon(p.id)}`
                      : `ab ${jm(p.beginn)}${p.kapital > 0 ? `, angespart ${e1k(kk(p.kapital, p.kapitalIndex))}` : ''}`}
                </span>
              </span>
              <b>{N(p.netto)}</b>
            </button>
          ))}
        </div>
        <div className="kl">
          <div className="row">
            <span>Vor Abzügen</span>
            <b>{N(e.bruttoImMonat)}</b>
          </div>
          <div className="row">
            <span>Steuern</span>
            <b>{N(-e.steuer)}</b>
          </div>
          <div className="row">
            <span>Kranken- und Pflegekasse</span>
            <b>{N(-e.krankenkasse)}</b>
          </div>
        </div>
        <Mehr k="abz" titel="Abzüge je Vorsorge">
          {() => (
            <>
              <AbzugTabelle e={e} />
              <p className="s">{ABZUG_TEXT}</p>
            </>
          )}
        </Mehr>
      </Abschnitt>
    ),
    boerse: (
      <Abschnitt titel="Wenn die Börse schwankt" info="boerse">
        {!boerse ? (
          <p>Dein Einkommen hängt nicht an der Börse. Die gesetzliche Rente schwankt in dieser Rechnung nicht.</p>
        ) : !v ? (
          <p className="s" role="status">
            500 Börsenverläufe werden gerechnet …
          </p>
        ) : (
          <>
            <p>{N(e.sicher)} sind dein sicherer Grundstock. Alles über der gestrichelten Linie hängt an der Börse.</p>
            <Saeulen e={e} v={v} />
            <Legende
              liste={[...e.posten.map(p => ({ n: LANG[p.art]!, f: FARBE[p.art]! })), { n: 'Wunsch', f: '--ab' }]}
            />
            <div className="tr">
              <i style={{ width: `${v.treffer}%` }} />
            </div>
            <p className="s">In {v.treffer} von 100 Verläufen erreichst du deinen Wunsch.</p>
          </>
        )}
      </Abschnitt>
    ),
    luecke: (
      <Abschnitt titel={fehlt > 0 ? 'So schließt du die Lücke' : 'Was noch mehr bringt'}>
        <Vorschlaege />
        <p className="s">
          Antippen legt den Vorschlag als Simulation an. Beträge netto im Monat in heutiger Kaufkraft.
        </p>
      </Abschnitt>
    ),
    eink: (
      <Abschnitt titel="Dein Einkommen im Alter" info="einkommen">
        <EinkommenDiagramm e={e} v={v} />
        <PlanEnde z="aktuell" />
      </Abschnitt>
    ),
    kapital:
      kap.length && waechst ? (
        <Abschnitt titel="So wächst dein Kapital" info="kapital">
          <Diagramm
            id="kap"
            o={{
              titel: 'Kapital bis zum Beginn der Auszahlungen',
              x0: e.alterHeute,
              x1: bisEnde.at(-1)!.alter,
              lagen: kap.map(p => ({
                n: KURZ[p.art]!,
                f: FARBE[p.art]!,
                y: bisEnde.map(j => standBei(p.id, j.alter)),
              })),
              band: v
                ? {
                    unten: bisEnde.map((j, i) => bandBei(j, i, 'unten')),
                    oben: bisEnde.map((j, i) => bandBei(j, i, 'oben')),
                  }
                : null,
            }}
          />
          <Legende liste={kap.map(p => ({ n: KURZ[p.art]!, f: FARBE[p.art]! }))} />
          <p className="s">Stand jeweils am Jahresende. Wird aus einem Vertrag eine Rente, fehlt sein Guthaben hier.</p>
          <div className="sc">
            <table>
              <thead>
                <tr>
                  <th>Alter</th>
                  {kap.map(p => (
                    <th key={p.id}>{KURZ[p.art]}</th>
                  ))}
                  <th>Summe</th>
                </tr>
              </thead>
              <tbody>
                {(alleJahre ? bisEnde.map(j => j.alter) : stuetzen).map(a => (
                  <tr key={a}>
                    <td>{a}</td>
                    {kap.map(p => (
                      <td key={p.id}>{e1k(standBei(p.id, a))}</td>
                    ))}
                    <td>
                      <b>{e1k(summeBei(a))}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="kt z" aria-expanded={alleJahre} onClick={() => setAlle(!alleJahre)}>
            <b>{alleJahre ? 'Weniger Jahre zeigen' : 'Alle Jahre zeigen'}</b>
          </button>
        </Abschnitt>
      ) : null,
    entnahme: e.entnahme ? (
      <Abschnitt titel="Entnahme aus dem Depot" info="entnahme">
        <p>
          <b>{entnahmeName(E)}</b>
          <br />
          {e10(kk(e.entnahme.monatNetto, e.entnahme.preisindex))} netto im Monat ab {jm(e.entnahme.ab)}.{' '}
          {reichtText(E, e, v)}
          <br />
          <span className="s">
            Alles auf einmal wären {e1k(kk(e.entnahme.aufEinmal.netto, e.entnahme.preisindex))} nach Steuern.
          </span>
        </p>
        <DepotDiagramm e={e} v={v} E={E} id="ent" />
        <button type="button" className="lk" onClick={() => zeige({ tab: 'ent', stack: [] })}>
          Entnahme einstellen
        </button>
      </Abschnitt>
    ) : null,
    est: schaetz.length ? (
      <section className="ab">
        <button type="button" className="lk" onClick={() => gehe('est')}>
          {schaetz.length} Werte sind geschätzt
        </button>
      </section>
    ) : null,
  };
}

export function Uebersicht() {
  const t = useUebersicht();
  if (!t) return <Leer />;
  return (
    <>
      {t.kopf}
      {t.herkunft}
      {t.boerse}
      {t.luecke}
      {t.eink}
      {t.kapital}
      {t.entnahme}
      {t.est}
    </>
  );
}
