// Angaben je Vorsorge, gleich auf der Detailseite und in der Simulation.
import type { Riester, Vorsorge } from '../../daten/modell';
import { beginnMonat, bisherigeRendite, monateZwischen, rechne } from '../../rechnung';
import type { Plan, Welt } from '../../daten/modell';
import { InfoKnopf, Mehr } from '../bausteine/Basis';
import { Datum, Feld, Schalter, Wahl } from '../bausteine/Feld';
import { STAND } from '../felder';
import { reformAn } from '../gesetze';
import { e10, eur, jm, monatName, nf, tag, zahl } from '../format';
import { beitragVon } from '../namen';
import { lies, setze } from '../pfade';
import { useApp, useErgebnisse, useKk } from '../zustand';
import { Sparplaene } from './Sparplaene';

// Letzter Stand, bis heute hochgerechnet, genau wie in der Rechnung
export function useStandJetzt() { const e = useErgebnisse()('H'); return (v: Vorsorge) => e.posten.find(p => p.id === v.id)?.standJetzt ?? v.staende.at(-1)?.betrag ?? 0; }

function StandZeile({ z, v }: { z: string; v: Vorsorge }) {
  const { heute, setBlatt, plan } = useApp(), jetzt = useStandJetzt(), [n] = STAND[v.art]!, s = v.staende.at(-1);
  if (z === 'H') {
    const hoch = s && monateZwischen(s.am, heute) ? `, hochgerechnet ${eur(jetzt(v))}` : '';
    return <button type="button" className="ze" onClick={() => setBlatt({ t: 'stand', k: v.id })}><span>{n} aktuell<span className="s">{s ? `Stand vom ${tag(s.am)}${hoch}` : 'noch nicht eingetragen'}</span></span><b>{eur(s?.betrag ?? 0)}</b></button>;
  }
  if (!plan.vorsorgen.some(x => x.id === v.id)) return null;
  return <div className="ze f"><span>{n} aktuell<span className="s">kommt aus „Aktuell“</span></span><b>{eur(s?.betrag ?? 0)}</b></div>;
}

function Pause({ pre, v }: { pre: string; v: Vorsorge }) {
  return <>
    <Feld pfad={`${pre}.pause.jahre`} hinweis={v.pause?.jahre ? undefined : 'keine'} />
    {!!v.pause?.jahre && <>
      <Feld pfad={`${pre}.pause.ab`} />
      {v.art === 'gesetzlich' ? <Feld pfad={`${pre}.pauseAnteil`} /> : v.art !== 'riester' && <Feld pfad={`${pre}.pause.beitrag`} />}
    </>}
  </>;
}

function Rentenbeginn({ z, v }: { z: string; v: Extract<Vorsorge, { art: 'gesetzlich' }> }) {
  const { plan, heute, aendere, zeige } = useApp(), ergebnis = useErgebnisse(), kk = useKk();
  const e = ergebnis(z), R = e.rente, pre = `${z}.post.${v.id}`;
  if (!R) return <Feld pfad={`${pre}.beginn`} />;
  const G = R.grenzen, geb = lies(plan, `${z}.ich.geburtsdatum`) as string;
  if (R.art === 'laeuft') return <Feld pfad={`${pre}.beginn`} hinweis="Die Rente läuft schon. Der Betrag oben ist deine heutige Rente vor Abzügen." />;
  const text = !R.geht ? `Mit ${nf(R.versicherungsjahre)} Versicherungsjahren geht das nicht. Wir rechnen ab ${jm(R.ab)}.` : R.prozent < -0.01 ? `${nf(-R.prozent, 1)} % Abschlag, für immer` : R.prozent > 0.01 ? `${nf(R.prozent, 1)} % Zuschlag, für immer` : R.art === 'lang45' ? 'ohne Abschlag dank 45 Jahren' : 'ohne Abschlag';
  const moeglichkeiten = () => {
    const voll = (x: number) => Math.round(x * 12) / 12;
    const liste: { alter: number; titel: string; unten: (p: number) => string }[] = [];
    const prozent = (q: number) => (q < -0.01 ? `${nf(-q, 1)} % weniger, für immer` : q > 0.01 ? `${nf(q, 1)} % mehr, für immer` : 'ohne Abschlag');
    liste.push({ alter: voll(G.regel), titel: `Mit ${jm(G.regel)}, ganz regulär`, unten: p => `${p < -0.01 ? prozent(p) : 'volle Rente'}, ab ${monatName(beginnMonat(geb, G.regel))}` });
    if (G.lang45 < G.regel) liste.push({ alter: voll(G.lang45), titel: `Mit ${jm(G.lang45)} nach 45 Versicherungsjahren`, unten: () => 'ohne Abschlag' });
    liste.push({ alter: voll(G.lang35), titel: `Mit ${jm(G.lang35)} nach 35 Versicherungsjahren`, unten: prozent });
    if (v.schwerbehindert) liste.push({ alter: voll(G.sb), titel: `Mit ${jm(G.sb)} bei Schwerbehinderung`, unten: prozent });
    liste.push({ alter: 70, titel: 'Mit 70, also später', unten: prozent });
    return <>
      <div className="op">{liste.filter(o => o.alter >= e.alterHeute).map(o => {
        const probe = structuredClone(plan); setze(probe, `${pre}.beginn`, o.alter);
        const k = ergebnisVonProbe(probe, z, heute), ok = k.rente!.geht, x = k.posten.find(p => p.id === v.id)!.netto;
        return <button type="button" key={o.titel} aria-pressed={Math.abs(v.beginn - o.alter) < 0.01} disabled={!ok} onClick={() => aendere(p => setze(p, `${pre}.beginn`, o.alter))}>
          <span><b>{o.titel}</b><br /><span className="s">{ok ? o.unten(k.rente!.prozent) : 'Dafür fehlen dir Versicherungsjahre'}</span></span><b>{ok ? e10(kk(x, k.preisindex)) : '–'}</b></button>;
      })}</div>
      <p className="s">Beträge netto im Monat.{+geb.slice(0, 4) >= 1968 && !reformAn(plan) && <> Für deinen Jahrgang sind höhere Altersgrenzen geplant, aber noch nicht beschlossen. <button type="button" className="kln" style={{ padding: 0, minHeight: 0, fontSize: 13, textDecoration: 'underline' }} onClick={() => zeige(u => ({ stack: [...u.stack, { p: 'neu' }] }))}>Ansehen</button></>}</p>
    </>;
  };
  return <><Feld pfad={`${pre}.beginn`} hinweis={text} /><Mehr k={(z === 'H' ? 'mo' : 'smo') + v.id} titel="Welche Möglichkeiten habe ich?">{moeglichkeiten}</Mehr></>;
}

// Bisherige Rendite aus Beginn, Beiträgen und letztem Stand. Steht neben der Annahme, wird aber nie übernommen.
function Bisher({ v }: { v: Vorsorge }) {
  const s = v.staende.at(-1), seit = 'seit' in v ? v.seit : null, r = s && seit ? bisherigeRendite(beitragVon(v), monateZwischen(seit, s.am), s.betrag) : null;
  if (r == null) return null;
  return <p className="kl">Bisher rund <b>{nf(r * 100, 1)} % im Jahr</b>. <span className="s">Geschätzt aus gleichmäßigen Beiträgen seit {tag(seit!)}, Kosten schon abgezogen. Keine Prognose.</span></p>;
}

const ergebnisVonProbe = (p: Plan, z: string, heute: string) => rechne(p, z === 'H' ? 'aktuell' : (z as Welt), 1, heute);

export function Felder({ z, v }: { z: string; v: Vorsorge }) {
  const { plan } = useApp(), ergebnis = useErgebnisse();
  const pre = `${z}.post.${v.id}`, H = z === 'H';
  const F = (...namen: string[]) => namen.map(f => <Feld key={f} pfad={`${pre}.${f}`} />);
  const kind = (lies(plan, `${z}.ich.kinder`) as number) > 0;
  let oben: React.ReactNode, unten: React.ReactNode = null, n = 0;
  if (v.art === 'gesetzlich') {
    oben = <>{F('rente')}<Rentenbeginn z={z} v={v} /></>;
    unten = <>{F('versicherungsjahre', 'rentenPlus')}<Pause pre={pre} v={v} /><Schalter pfad={`${pre}.schwerbehindert`} label="Schwerbehinderung (Grad 50 oder mehr)" />{H && F('briefJahr')}{H && <Wahl pfad={`${pre}.briefHalbjahr`} label="Rentenbrief aus" info="briefdatum" liste={[['1', 'Januar bis Juni'], ['2', 'Juli bis Dezember']]} />}{kind && <Wahl pfad={`${pre}.erziehungszeiten`} label="Kindererziehungszeiten" info="kez" liste={[['anderer', 'beim anderen Elternteil'], ['ich', 'bei mir']]} />}</>; n = (H ? 6 : 4) + (kind ? 1 : 0);
  } else if (v.art === 'betrieblich') {
    oben = <><StandZeile z={z} v={v} />{F('eigen', 'zuschuss')}<p className="kl">Zusammen fließen <b>{eur(v.eigen + v.zuschuss)}</b> im Monat in den Vertrag.</p>{F('beginn')}</>;
    unten = <><Wahl pfad={`${pre}.auszahlung`} label="Auszahlung als" liste={[['rente', 'Rente'], ['kapital', 'Einmalbetrag']]} />{F('rentenfaktor', 'rentenfaktorGarantiert', 'garantie', 'fondsanteil', 'renditeFonds', 'renditeRest', 'kosten')}{H && <Bisher v={v} />}{F('dynamik')}<Pause pre={pre} v={v} />{H && <Datum pfad={`${pre}.seit`} label="Vertrag läuft seit" />}</>; n = H ? 11 : 10;
  } else if (v.art === 'depot') {
    oben = <><StandZeile z={z} v={v} />{F('sparrate', 'beginn')}</>;
    unten = <>{F('dynamik', 'rendite', 'kosten')}{H && <Bisher v={v} />}{H && <Sparplaene v={v} />}{F('einstand', 'sparBis', 'einmalig')}<Pause pre={pre} v={v} />{F('freistellung', 'schwankung')}<Schalter pfad={`${pre}.aktienfonds`} label="Aktienfonds" /><Schalter pfad={`${pre}.ausschuettend`} label="Ausschüttend" />{H && <Datum pfad={`${pre}.seit`} label="Gespart seit" />}</>; n = H ? 12 : 10;
  } else if (v.art === 'avd') {
    const e = ergebnis(z), zulage = e.jahre.find(j => j.posten.some(p => p.id === v.id && p.zulage > 0))?.posten.find(p => p.id === v.id)?.zulage ?? 0;
    oben = <><StandZeile z={z} v={v} />{F('beitrag')}<p className="kl">Dazu kommen <b>{eur(zulage / 12)}</b> Zulage vom Staat im Monat.</p>{F('beginn')}</>;
    unten = <><Wahl pfad={`${pre}.auszahlung`} label="Auszahlung als" liste={[['plan', 'Auszahlplan'], ['rente', 'Rente']]} />{F(v.auszahlung === 'plan' ? 'planBis' : 'rentenfaktor', 'teil', 'rendite', 'kosten')}<Wahl pfad={`${pre}.garantie`} label="Garantierte Beiträge" info="garantie" liste={[['0', '0 %'], ['80', '80 %'], ['100', '100 %']]} />{F('dynamik')}<Wahl pfad={`${pre}.erstattung`} label="Steuererstattung" liste={[['depot', 'ins Depot legen'], ['ausgeben', 'ausgeben']]} />{kind && <Wahl pfad={`${pre}.kinderzulage`} label="Kinderzulage geht an" liste={[['ich', 'mich'], ['anderer', 'anderen Elternteil']]} />}<Pause pre={pre} v={v} /></>; n = kind ? 10 : 9;
  } else if (v.art === 'riester') {
    const r = v as Riester;
    oben = <><StandZeile z={z} v={v} /><Wahl pfad={`${pre}.verwendung`} label="Was damit passieren soll" liste={[['behalten', 'weiter einzahlen'], ['ruhen', 'ruhen lassen'], ['uebertragen', 'ins AVD übertragen']]} />
      {r.verwendung === 'behalten' && F('beitrag', 'zulageImJahr')}{r.verwendung === 'uebertragen' && F('wechselkosten')}{(r.verwendung !== 'uebertragen' || !plan.vorsorgen.some(x => x.art === 'avd')) && F('beginn')}</>;
    unten = <>{F('eingezahlt', 'rendite', 'kosten', 'rentenfaktor')}{r.verwendung === 'behalten' && <Pause pre={pre} v={v} />}{H && <Datum pfad={`${pre}.vertragsbeginn`} label="Vertragsbeginn" />}</>; n = 4 + (H ? 1 : 0) + (r.verwendung === 'behalten' ? 1 : 0);
  } else {
    oben = <>{F('betrag', 'beginn')}<Schalter pfad={`${pre}.steuerpflichtig`} label="Muss versteuert werden" /></>;
    unten = F('bis', 'waechst'); n = 2;
  }
  return <>{oben}{plan.einstellungen.experte ? unten : <Mehr k={(H ? 'g' : 'sg') + v.id} titel={`Weitere Angaben (${n})`}>{() => unten}</Mehr>}</>;
}

export function StandBlatt({ id }: { id: string }) {
  const { plan, heute, aendere, setBlatt, melde, blatt } = useApp();
  const v = plan.vorsorgen.find(x => x.id === id)!, [titel, hilfe, info] = STAND[v.art]!;
  const s = v.staende.at(-1), betrag = (blatt?.betrag as string | undefined) ?? String(s?.betrag ?? 0).replace('.', ','), am = (blatt?.am as string | undefined) ?? heute;
  const x = zahl(betrag, 0, 1e9), seit = 'seit' in v ? v.seit : null;
  const rendite = seit && x != null ? bisherigeRendite(beitragVon(v), monateZwischen(seit, am), x) : null;
  const speichern = () => {
    if (x == null) return;
    const datum = am > heute ? heute : am;
    aendere(p => { const q = p.vorsorgen.find(y => y.id === id)!; q.staende = [...q.staende.filter(e => e.am !== datum), { betrag: x, am: datum }].sort((a, b) => (a.am < b.am ? -1 : 1)); q.geschaetzt = q.geschaetzt.filter(g => g !== 'stand'); });
    setBlatt(null); melde(`Stand vom ${tag(datum)} gespeichert.`);
  };
  return <>
    <p>{hilfe} <InfoKnopf k={info} /></p>
    <div className="sp"><label htmlFor="ns"><b>{titel}: Betrag</b></label><div className="gr"><input id="ns" inputMode="decimal" value={betrag} onChange={ev => setBlatt({ t: 'stand', k: id, betrag: ev.target.value, am })} /><span className="s">€</span></div></div>
    <div className="sp"><label htmlFor="nd"><b>Stand vom</b></label><div className="gr"><input type="date" id="nd" max={heute} value={am} onChange={ev => setBlatt({ t: 'stand', k: id, betrag, am: ev.target.value || heute })} /></div><p className="s">Das Datum aus dem Brief oder der App, nicht der Tag, an dem du es einträgst.</p></div>
    {rendite != null && <p className="kl">Bisher rund <b>{nf(rendite * 100, 1)} % im Jahr</b>. <span className="s">Geschätzt aus gleichmäßigen Beiträgen, keine Prognose.</span></p>}
    {v.staende.length > 1 && <p className="s">Früher: {v.staende.slice(0, -1).slice(-3).reverse().map(h => `${eur(h.betrag)} am ${tag(h.am)}`).join(', ')}</p>}
    <button type="button" className="bt h v" onClick={speichern}>Speichern</button>
  </>;
}
