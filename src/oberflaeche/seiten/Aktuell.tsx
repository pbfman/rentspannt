import type { Ereignis, Vorsorge } from '../../daten/modell';
import { grenzen, beginnMonat, alterAm, type Schritt } from '../../rechnung';
import { Abschnitt, InfoKnopf, Mehr } from '../bausteine/Basis';
import { Datum, Feld, Schalter, Wahl } from '../bausteine/Feld';
import { BUNDESLAENDER, neueId } from '../../daten/modell';
import { FARBE, FELDER, KURZ, STAND, STATUS } from '../felder';
import { e10, eur, jm, monatName, nf } from '../format';
import { beitragVon } from '../namen';
import { useApp, useErgebnisse, useKk, ergebnisVon, useSpannen } from '../zustand';
import { Felder, hochgerechnetVon } from './Posten';
import { Leer } from './Leer';
import { herunterladen } from '../datei';

export function ListeAktuell({ aktiv }: { aktiv?: string }) {
  const { plan, heute, zeige, setBlatt } = useApp(), schaetz = useGeschaetzt();
  const gehe = (p: string, x?: string) => zeige(u => ({ stack: [...(window.innerWidth >= 820 ? [] : u.stack), { p, x }] }));
  const m = plan.ich;
  return <>
    <p className="s">Deine echte Vorsorge, so wie sie jetzt ist. Ausprobieren kannst du unter „Simulation“.</p>
    {!plan.vorsorgen.length && <Leer />}
    <div>{plan.vorsorgen.map(v => <button type="button" className="po" key={v.id} aria-current={aktiv === v.id || undefined} onClick={() => gehe('detail', v.id)}>
      <i style={{ background: `var(${FARBE[v.art]})` }} />
      <span><b style={{ textAlign: 'left' }}>{v.name}</b><span className="s">{v.art === 'gesetzlich' ? `laut Rentenbrief, ab ${v.beginn}` : `${eur(beitragVon(v))} im Monat, ab ${v.beginn}`}</span></span>
      <b>{v.art === 'gesetzlich' ? eur(v.rente) : v.art === 'einnahme' ? eur(v.betrag) : eur(hochgerechnetVon(v, heute))}</b>
    </button>)}</div>
    {!!plan.vorsorgen.length && <button type="button" className="bt v d" onClick={() => setBlatt({ t: 'posten', k: 'H' })}>+ Vorsorge hinzufügen</button>}
    {plan.vorsorgen.some(v => v.art === 'riester') && plan.vorsorgen.some(v => v.art === 'avd') && <p className="warn">Riester und AVD zusammen: Der Wechsel in die neue Förderung ist endgültig. <InfoKnopf k="riesterWarnung" /></p>}
    <section className="ab">
      <button type="button" className="lk" onClick={() => gehe('ich')}><span>Über mich<br /><span className="s">{alterAm(m.geburtsdatum, heute)} Jahre, {STATUS.find(s => s[0] === m.status)![1]}, {eur(m.brutto)} brutto</span></span></button>
      <button type="button" className="lk" onClick={() => gehe('annahmen')}><span>Wunsch und Annahmen<br /><span className="s">{eur(m.wunsch)} netto, {nf(m.inflation, 1)} % Inflation</span></span></button>
      {!!schaetz.length && <button type="button" className="lk" onClick={() => gehe('est')}>{schaetz.length} Werte sind geschätzt</button>}
    </section>
  </>;
}

const HERKUNFT = { eingabe: 'von dir', geschaetzt: 'geschätzt', gesetz: 'Gesetz', annahme: 'Annahme', gerechnet: 'gerechnet' } as const;

function Rechenweg({ id }: { id: string }) {
  const { plan } = useApp(), e = useErgebnisse()('H'), kk = useKk();
  const zeilen: Schritt[] = e.rechenweg[id] ?? [], v = plan.vorsorgen.find(x => x.id === id)!;
  const jahre = e.jahre.map(j => ({ j, p: j.posten.find(p => p.id === id)! })).filter(x => x.p && (x.p.einzahlung > 0 || x.p.stand > 0 || x.p.brutto > 0));
  const avd = v.art === 'avd', f = (x: number, i: number) => nf(Math.round(kk(x, i)));
  const csv = () => herunterladen(`rentspannt-${KURZ[v.art]}-jahre.csv`, 'text/csv', '﻿' + [
    ['Alter', 'Jahr', 'Einzahlung im Jahr', 'Zulagen im Jahr', 'Stand am Jahresende', 'Brutto im Monat', 'Steuer im Monat', 'Kasse im Monat', 'Netto im Monat'].join(';'),
    ...jahre.map(({ j, p }) => [j.alter, j.jahr, ...[p.einzahlung, p.zulage, p.stand, p.brutto, p.steuer, p.krankenkasse, p.netto].map(x => kk(x, j.preisindex).toFixed(2).replace('.', ','))].join(';'))].join('\r\n'));
  return <>
    <div className="sc"><table className="rw"><thead><tr><th>Schritt</th><th>Wert</th><th>So gerechnet</th></tr></thead><tbody>
      {zeilen.map(r => <tr key={r.label} className={r.summe ? 'su' : ''}><td>{r.label}</td><td>{r.wert}</td><td>{r.formel} <span className="tag">{r.quelle ? <a href={r.quelle} target="_blank" rel="noopener noreferrer">{HERKUNFT[r.herkunft]}</a> : HERKUNFT[r.herkunft]}</span></td></tr>)}
    </tbody></table></div>
    {!!jahre.length && <Mehr k={`jj${id}`} titel="Jahr für Jahr">{() => <>
      <div className="sc"><table><thead><tr><th>Alter</th><th>Einzahlung</th>{avd && <th>Zulagen</th>}<th>Stand</th><th>Netto/Monat</th></tr></thead><tbody>
        {jahre.map(({ j, p }) => <tr key={j.jahr}><td>{j.alter}</td><td>{f(p.einzahlung, j.preisindex)}</td>{avd && <td>{f(p.zulage, j.preisindex)}</td>}<td>{f(p.stand, j.preisindex)}</td><td>{f(p.netto, j.preisindex)}</td></tr>)}
      </tbody></table></div>
      <button type="button" className="tx" onClick={csv}>Als CSV speichern</button>
    </>}</Mehr>}
  </>;
}

export function Detail({ id }: { id: string }) {
  const { plan } = useApp(), e = useErgebnisse()('H'), kk = useKk(), v = plan.vorsorgen.find(x => x.id === id);
  const spanne = useSpannen(v?.art === 'betrieblich' ? ['H'] : [], 1).H;
  if (!v) return null;
  const x = e.posten.find(p => p.id === id), einmal = e.einmalig.filter(l => l.id === id);
  const garantiert = v.art === 'betrieblich' && x && v.auszahlung === 'rente' && x.netto > 0 ? x.brutto * x.sicher / x.netto : 0;
  return <>
    {x && <div className="row" style={{ alignItems: 'flex-end' }}><div><p>Bringt dir netto im Monat</p><p className="big">{e10(kk(x.netto, e.preisindex))}<InfoKnopf k="betrag" /></p></div><span className="tag">ab {nf(x.beginn, 1)}</span></div>}
    {v.art === 'betrieblich' && v.auszahlung === 'rente' && x && <div className="sp"><p className="s">Monatsrente vor Abzügen</p><div className="g3">
      <div><span className="s">Garantiert</span><b>{eur(kk(garantiert, e.preisindex))}</b></div>
      <div><span className="s">Schlecht</span><b>{spanne ? eur(kk(spanne.bruttoSchlecht[id] ?? 0, e.preisindex)) : '…'}</b></div>
      <div><span className="s">Erwartet</span><b>{eur(kk(x.brutto, e.preisindex))}</b></div></div></div>}
    {einmal.map(l => <p className="kl" key={l.alter}>Einmalig {eur(Math.round(kk(l.netto, l.preisindex) / 1000) * 1000)} nach Abzügen mit {l.alter}{l.insDepot ? '. Wir rechnen das Geld in deinem Depot weiter.' : '.'}</p>)}
    <Abschnitt titel="Angaben">{!!v.geschaetzt.length && <p className="s">„geschätzt“ hat die App angenommen. Trägst du deinen Wert ein, verschwindet der Hinweis.</p>}<div><Felder z="H" v={v} /></div></Abschnitt>
    <section className="ab"><Mehr k={`rw${id}`} titel="So gerechnet" linie={false}>{() => <Rechenweg id={id} />}</Mehr></section>
  </>;
}

export function Ich() {
  const { plan, heute, aendere } = useApp(), m = plan.ich, G = grenzen(+m.geburtsdatum.slice(0, 4));
  const grv = plan.vorsorgen.find(v => v.art === 'gesetzlich'), pa = m.status === 'alg' || m.status === 'ohne';
  return <>
    <div><Datum pfad="H.ich.geburtsdatum" label="Geburtsdatum" hinweis={`${alterAm(m.geburtsdatum, heute)} Jahre alt. Reguläre Rente mit ${jm(G.regel)}, ab ${monatName(beginnMonat(m.geburtsdatum, G.regel))}.`} /></div>
    <Abschnitt titel="Arbeit und Einkommen">
      <div className="g2">{STATUS.map(([k, t]) => <button type="button" className="bt" key={k} aria-pressed={m.status === k} onClick={() => aendere(p => {
        p.ich.status = k;
        const g = p.vorsorgen.find(v => v.art === 'gesetzlich');
        if (g?.art !== 'gesetzlich') return;
        if (k === 'alg' || k === 'ohne') { g.pause = { ab: alterAm(p.ich.geburtsdatum, heute), jahre: g.pause?.jahre || 1, beitrag: 0 }; g.pauseAnteil = k === 'alg' ? 80 : 0; }
        else { g.pause = undefined; g.pauseAnteil = 0; }
      })}>{t}</button>)}</div>
      {m.status === 'selbst' && <p className="s">Wir nehmen an, dass du nicht mehr in die gesetzliche Rente einzahlst.</p>}
      <div><Feld pfad="H.ich.brutto" hinweis={pa ? 'dein Gehalt davor oder danach' : m.status === 'selbst' ? 'dein Gewinn vor Steuern' : ''} />
        {pa && grv && <Feld pfad={`H.post.${grv.id}.pause.jahre`} hinweis={m.status === 'alg' ? '80 % der Rentenbeiträge laufen weiter' : 'in dieser Zeit fließen keine Rentenbeiträge'} />}
        <Feld pfad="H.ich.arbeitBis" /><Feld pfad="H.ich.gehaelter" /><Feld pfad="H.ich.arbeitszeit" /></div>
    </Abschnitt>
    <Abschnitt titel="Familie und Abzüge"><div>
      <Feld pfad="H.ich.kinder" />{m.kinder > 0 && <Feld pfad="H.ich.alterJuengstes" />}
      <Schalter pfad="H.ich.verheiratet" label="Verheiratet" />
      <Wahl pfad="H.ich.kvAlter" label="Krankenkasse im Alter" liste={[['gesetzlich', 'gesetzlich'], ['privat', 'privat']]} />{m.kvAlter === 'privat' && <Feld pfad="H.ich.pkvBeitrag" />}
      <Schalter pfad="H.ich.kirche" label="Kirchensteuer" />
      <Wahl pfad="H.ich.bundesland" label="Bundesland" liste={[['', 'keine Angabe'], ...BUNDESLAENDER.map(b => [b, b] as const)]} />
      <Feld pfad="H.ich.steuerklasse" />
    </div></Abschnitt>
  </>;
}

const EREIGNIS: Record<Ereignis['art'], [string, string]> = {
  arbeitszeit: ['Arbeitszeit ändern', '%'], gehalt: ['Gehaltssprung', '%'], sparrate: ['Sparrate ändern', '€ im Monat'], einmalzahlung: ['Einmalzahlung', '€'], ruhen: ['Vertrag ruhen lassen', ''],
};

function Ereignisse() {
  const { plan, heute, aendere } = useApp(), alter = alterAm(plan.ich.geburtsdatum, heute);
  const vertraege = plan.vorsorgen.filter(v => v.art !== 'gesetzlich' && v.art !== 'einnahme');
  const aendereE = (id: string, f: (e: Ereignis) => void) => aendere(p => { const e = p.ich.ereignisse.find(x => x.id === id); if (e) f(e); });
  const neu = (art: Ereignis['art']) => aendere(p => {
    const braucht = art === 'sparrate' || art === 'einmalzahlung' || art === 'ruhen';
    p.ich.ereignisse.push({ id: neueId('e'), art, ab: alter + 5, wert: { arbeitszeit: 80, gehalt: 10, sparrate: 200, einmalzahlung: 5000, ruhen: 0 }[art], an: true, ...(braucht ? { vorsorge: vertraege.find(v => v.art === 'depot')?.id ?? vertraege[0]?.id } : {}) });
  });
  return <Abschnitt titel="Ereignisse">
    <p className="s">Was sich ab einem bestimmten Alter ändert. Jedes lässt sich einzeln abschalten.</p>
    {plan.ich.ereignisse.map(e => <div className="ka" key={e.id} style={{ padding: '8px 13px' }}>
      <div className="row"><b>{EREIGNIS[e.art][0]}</b><button type="button" className="sc2" role="switch" aria-checked={e.an} aria-label={`${EREIGNIS[e.art][0]} mitrechnen`} onClick={() => aendereE(e.id, x => { x.an = !x.an; })} /></div>
      {e.vorsorge !== undefined && <div className="fe"><label className="la" htmlFor={`ev${e.id}`}>Betrifft</label><select id={`ev${e.id}`} value={e.vorsorge} onChange={ev => aendereE(e.id, x => { x.vorsorge = ev.target.value; })}>{vertraege.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></div>}
      <ZahlZeile label={e.art === 'einmalzahlung' ? 'Im Alter von' : 'Ab Alter'} einheit="J." wert={e.ab} min={alter} max={90} schritt={1} setze={x => aendereE(e.id, y => { y.ab = Math.round(x); })} />
      {e.art !== 'ruhen' && <ZahlZeile label={e.art === 'gehalt' ? 'Mehr oder weniger' : 'Neuer Wert'} einheit={EREIGNIS[e.art][1]} wert={e.wert} min={e.art === 'gehalt' ? -90 : 0} max={e.art === 'arbeitszeit' ? 100 : 1e6} schritt={e.art === 'einmalzahlung' ? 1000 : e.art === 'sparrate' ? 10 : 5} setze={x => aendereE(e.id, y => { y.wert = x; })} />}
      <button type="button" className="tx" onClick={() => aendere(p => { p.ich.ereignisse = p.ich.ereignisse.filter(x => x.id !== e.id); })}>Löschen</button>
    </div>)}
    <select aria-label="Ereignis hinzufügen" value="" onChange={e => { if (e.target.value) neu(e.target.value as Ereignis['art']); }}>
      <option value="">+ Ereignis hinzufügen</option>
      {(Object.keys(EREIGNIS) as Ereignis['art'][]).filter(a => vertraege.length || a === 'arbeitszeit' || a === 'gehalt').map(a => <option key={a} value={a}>{EREIGNIS[a][0]}</option>)}
    </select>
  </Abschnitt>;
}

export function Annahmen() {
  const { plan } = useApp();
  const paket = <Pakete />;
  const rest = <><Feld pfad="H.ich.gehaltPlus" /><Feld pfad="H.ich.lohnPlus" /><Feld pfad="H.ich.rentenPlus" /><Schalter pfad="H.ich.steuergrenzenWachsen" label="Steuergrenzen wachsen mit der Inflation" /><Feld pfad="H.ich.kapSteuerAb" />{plan.ich.kapSteuerAb != null && <Feld pfad="H.ich.kapSteuerSatz" />}</>;
  return <>
    <div><Feld pfad="H.ich.wunsch" /><Feld pfad="H.ich.wunschAlter" /><Feld pfad="H.ich.inflation" /></div>
    {paket}
    {plan.einstellungen.experte ? <div>{rest}</div> : <Mehr k="annahmen" titel="Weitere Annahmen">{() => <div>{rest}</div>}</Mehr>}
    <p className="s">Rendite und Kosten stehen bei der jeweiligen Vorsorge.</p>
    <Ereignisse />
  </>;
}

// Drei Pakete für alle, die nicht einzeln einstellen wollen
const PAKETE = { vorsichtig: { r: 4, inflation: 2.5, lohn: 2.5, gehalt: 2 }, mittel: { r: 6, inflation: 2, lohn: 3, gehalt: 2.5 }, optimistisch: { r: 8, inflation: 2, lohn: 3, gehalt: 3 } } as const;
function Pakete() {
  const { aendere, melde } = useApp();
  return <div className="sp"><p className="s">Oder alles auf einmal:</p><div className="seg">{(Object.keys(PAKETE) as (keyof typeof PAKETE)[]).map(k => <button type="button" key={k} onClick={() => {
    const x = PAKETE[k];
    aendere(p => {
      Object.assign(p.ich, { inflation: x.inflation, lohnPlus: x.lohn, gehaltPlus: x.gehalt });
      for (const v of p.vorsorgen) { if (v.art === 'depot' || v.art === 'avd') v.rendite = x.r; if (v.art === 'betrieblich') v.renditeFonds = x.r; }
    });
    melde(`Annahmen „${k}“ übernommen: ${x.r} % Rendite, ${nf(x.inflation, 1)} % Inflation.`);
  }}>{k}</button>)}</div></div>;
}

export function ZahlZeile({ label, einheit, wert, min, max, schritt, setze }: { label: string; einheit: string; wert: number; min: number; max: number; schritt: number; setze: (x: number) => void }) {
  const klemm = (x: number) => Math.min(max, Math.max(min, x));
  return <div className="fe"><span className="la">{label}</span><span className="st">
    <button type="button" aria-label={`${label} weniger`} onClick={() => setze(klemm(wert - schritt))}>−</button>
    <input aria-label={label} inputMode="decimal" key={wert} defaultValue={wert} onBlur={e => { const x = parseFloat(e.target.value.replace(',', '.')); if (Number.isFinite(x)) setze(klemm(x)); }} />
    <em>{einheit}</em>
    <button type="button" aria-label={`${label} mehr`} onClick={() => setze(klemm(wert + schritt))}>+</button>
  </span></div>;
}

// Geschätzte Werte, die wichtigsten zuerst
export function useGeschaetzt() {
  const { plan, heute } = useApp();
  return plan.vorsorgen.flatMap(v => v.geschaetzt.map(f => ({ v, f }))).map(({ v, f }) => ({
    v, f,
    wirkung: () => {
      const q = structuredClone(plan), z = q.vorsorgen.find(x => x.id === v.id) as unknown as Record<string, unknown>;
      if (f === 'stand') { const s = (z.staende as { betrag: number }[]).at(-1); if (s) s.betrag *= 1.15; } else if (typeof z[f] === 'number') z[f] = (z[f] as number) * 1.15;
      return Math.abs(ergebnisVon(q, 'aktuell', 1, heute).nettoImMonat - ergebnisVon(plan, 'aktuell', 1, heute).nettoImMonat) / ergebnisVon(plan, 'aktuell', 1, heute).preisindex;
    },
  }));
}

export function Geschaetzt() {
  const { zeige } = useApp();
  const liste = useGeschaetzt().map(x => ({ ...x, d: x.wirkung() })).sort((a, b) => b.d - a.d);
  if (!liste.length) return <p>Alle Werte sind von dir. Nichts ist geschätzt.</p>;
  const wert = (v: Vorsorge, f: string) => (f === 'stand' ? `${nf(v.staende.at(-1)?.betrag ?? 0)} €` : `${nf((v as unknown as Record<string, number>)[f] ?? 0, 2)} ${FELDER[`${v.art}.${f}`]?.[1] ?? ''}`);
  return <><p>Die wichtigsten zuerst. Diese Werte ändern dein Ergebnis am stärksten.</p><div>{liste.map(({ v, f, d }) => <button type="button" className="po" key={v.id + f} onClick={() => zeige(u => ({ tab: 'vor', offen: { ...u.offen, [`g${v.id}`]: true }, stack: [...u.stack, { p: 'detail', x: v.id }] }))}>
    <i style={{ background: `var(${FARBE[v.art]})` }} />
    <span>{f === 'stand' ? STAND[v.art]![0] : FELDER[`${v.art}.${f}`]?.[0] ?? f}<span className="s">{KURZ[v.art]}, geschätzt {wert(v, f)}</span></span>
    <span className="s">15 % anders:<br />± {eur(d)}</span>
  </button>)}</div></>;
}