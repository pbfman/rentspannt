import { useState } from 'react';
import rentspanntLizenz from '../../../LICENSE?raw';
import kernLizenz from '../../../kern/vorsorgeplan/LICENSE?raw';
import reactLizenz from '../../../node_modules/react/LICENSE?raw';
import interLizenz from '../../../node_modules/@fontsource/inter/LICENSE?raw';
import outfitLizenz from '../../../node_modules/@fontsource/outfit/LICENSE?raw';
import { brauchtPasswort, exportiere, importiere } from '../../daten/austausch';
import { MAX_PLAENE, MAX_ZEIGEN, neuerPlan, type Plan } from '../../daten/modell';
import { ablage } from '../../daten/speicher';
import { MITGELIEFERT, schluessel, sucheWerte, type Wert, type Wertedatei } from '../../gesetz';
import { Abschnitt, Mehr as Aufklappen, PlusMarke, Segment } from '../bausteine/Basis';
import { herunterladen } from '../datei';
import { lies, merke, SCHUTZ, SPERRE } from '../sperre';
import { eur, nf, pm, r10, tag } from '../format';
import { ergebnisVon, useApp, useBeste } from '../zustand';
import { ANDROID, WEBSITE, WERTE_QUELLE } from '../umgebung';
import { useSimAnlegen } from './gemeinsam';

// Werte, die sich gegenüber dem Vorjahr ändern
function neueWerte(dateien: Wertedatei[]) {
  const alle = new Map<string, Wert>();
  for (const d of [MITGELIEFERT, ...dateien]) for (const w of d.werte) alle.set(schluessel(w), w);
  return [...alle.values()].filter(w => {
    if (w.status === 'entwurf' || w.status === 'annahme' || typeof w.wert !== 'number') return false;
    const vor = alle.get(`${w.id}@${w.jahr - 1}`);
    return !!vor && vor.wert !== w.wert;
  });
}
const NAMEN: Record<string, string> = {
  'rv.beitragsgrenze': 'Beitragsgrenze Rente', 'rv.beitragsgrenze.knappschaft': 'Beitragsgrenze Knappschaft', 'kv.beitragsgrenze': 'Beitragsgrenze Krankenkasse', 'entgelt.durchschnitt': 'Durchschnittsgehalt',
  bezugsgroesse: 'Bezugsgröße', 'bav.freibetrag': 'Freibetrag betriebliche Altersvorsorge', 'rente.besteuerungsanteil': 'Steuerpflichtiger Teil neuer Renten', rentenwert: 'Rentenwert',
};
const zeigeWert = (w: Wert) => (w.einheit === 'Anteil' ? `${nf((w.wert as number) * 100, 2)} %` : `${nf(w.wert as number, 2)} ${w.einheit.replace('EUR', '€').replace('/Jahr', ' im Jahr').replace('/Monat', ' im Monat')}`);

function wirkung(plan: Plan, heute: string, aenderung: (p: Plan) => void) {
  const q = structuredClone(plan); aenderung(q);
  const a = ergebnisVon(plan, 'aktuell', plan.entnahmen[0]!.id, heute), b = ergebnisVon(q, 'aktuell', plan.entnahmen[0]!.id, heute);
  return r10(a.nettoImMonat / a.preisindex) - r10(b.nettoImMonat / b.preisindex);
}

export function GesetzeSeite() {
  const { plan, heute, aendere, melde } = useApp();
  const [sucht, setSucht] = useState(false);
  const liste = neueWerte(plan.gesetz.nachgeladen), entwurf = 'est.tarif@2027', an = plan.gesetz.entwuerfe.includes(entwurf);
  const uebernehmen = (ids: string[], annehmen: boolean) => {
    const vorher = structuredClone(plan.gesetz);
    aendere(p => {
      p.gesetz.abgelehnt = annehmen ? p.gesetz.abgelehnt.filter(x => !ids.includes(x)) : [...new Set([...p.gesetz.abgelehnt, ...ids])];
      p.gesetz.protokoll.push({ am: heute, paket: annehmen ? 'übernommen' : 'abgelehnt', ids });
    });
    melde(annehmen ? 'Werte übernommen.' : 'Gerechnet wird wieder mit altem Recht.', 'Rückgängig', () => aendere(p => { p.gesetz = vorher; }));
  };
  const suchen = async () => {
    if (!WERTE_QUELLE) return melde('Die Suche ist noch nicht eingerichtet. Neue Werte kommen mit einem App-Update.');
    setSucht(true);
    try {
      const d = await sucheWerte(WERTE_QUELLE);
      const neu = ![MITGELIEFERT, ...plan.gesetz.nachgeladen].some(x => x.paket === d.paket);
      // Neue Werte werden geladen, aber erst nach deinem Haken übernommen
      aendere(p => { p.gesetz.zuletztGesucht = heute; if (neu) { p.gesetz.nachgeladen.push(d); p.gesetz.abgelehnt.push(...d.werte.map(schluessel).filter(k => !MITGELIEFERT.werte.some(w => schluessel(w) === k))); } });
      melde(neu ? 'Neue Werte gefunden. Wähle aus, was du übernehmen möchtest.' : 'Du hast schon die neuesten Werte.');
    } catch (e) { melde(e instanceof Error ? e.message : 'Die Suche hat nicht geklappt.'); } finally { setSucht(false); }
  };
  return <>
    {plan.gesetz.abgelehnt.length > 0 && <p className="warn">Dein Ergebnis rechnet mit altem Recht: {plan.gesetz.abgelehnt.length} Werte sind nicht übernommen.</p>}
    <h2>Beschlossen, mit Wirkung auf die Rechnung</h2>
    <p className="s">Stand der mitgelieferten Werte: {tag(MITGELIEFERT.stand)}. Jeder Haken lässt sich jederzeit zurücknehmen.</p>
    {plan.gesetz.abgelehnt.length > 0 && <button type="button" className="bt h v" onClick={() => uebernehmen([...plan.gesetz.abgelehnt], true)}>Alle übernehmen</button>}
    {liste.map(w => {
      const k = schluessel(w), angenommen = !plan.gesetz.abgelehnt.includes(k), vor = [MITGELIEFERT, ...plan.gesetz.nachgeladen].flatMap(d => d.werte).find(x => x.id === w.id && x.jahr === w.jahr - 1)!;
      const d = plan.vorsorgen.length ? wirkung(plan, heute, p => { p.gesetz.abgelehnt = angenommen ? [...p.gesetz.abgelehnt, k] : p.gesetz.abgelehnt.filter(x => x !== k); }) * (angenommen ? 1 : -1) : 0;
      return <div className="ka" key={k} style={{ padding: '12px 13px', display: 'grid', gap: 6 }}>
        <label className="row" style={{ justifyContent: 'flex-start', fontWeight: 600 }}><input type="checkbox" checked={angenommen} onChange={e => uebernehmen([k], e.target.checked)} />{NAMEN[w.id] ?? w.id} {w.jahr}</label>
        <p>{zeigeWert(vor)} → <b>{zeigeWert(w)}</b></p><p className="s">{w.erklaerung}{w.erklaerungVon === 'ki' && ' (Erklärung von einer KI geschrieben)'}</p>
        <p><b>Bei dir:</b> {d ? `etwa ${pm(d)} im Monat` : 'keine Änderung'}</p>
        <a href={w.quelle} target="_blank" rel="noopener noreferrer">Amtliche Quelle ansehen</a>
      </div>;
    })}
    <button type="button" className="bt v" onClick={suchen} disabled={sucht}>{sucht ? 'Suche läuft …' : 'Nach neuen Werten suchen'}</button>
    {plan.gesetz.zuletztGesucht && <p className="s">Zuletzt gesucht am {tag(plan.gesetz.zuletztGesucht)}.</p>}
    <section className="ab"><h2>Geplant, noch kein Gesetz</h2>
      <div className="ka" style={{ padding: '12px 13px', display: 'grid', gap: 8 }}>
        <div className="row"><b>Steuerreform 2027 mitrechnen</b><button type="button" className="sc2" role="switch" aria-checked={an} aria-label="Steuerreform 2027 mitrechnen" onClick={() => aendere(p => { p.gesetz.entwuerfe = an ? p.gesetz.entwuerfe.filter(x => x !== entwurf) : [...p.gesetz.entwuerfe, entwurf]; })} /></div>
        <p className="s">Gesetzentwurf der Bundesregierung mit höherem Grundfreibetrag und neuem Tarif. Noch nicht beschlossen.</p>
        {plan.vorsorgen.length > 0 && <p><b>Bei dir:</b> {(() => { const d = wirkung(plan, heute, p => { p.gesetz.entwuerfe = an ? [] : [entwurf]; }) * (an ? 1 : -1); return d ? `etwa ${pm(d)} im Monat` : 'keine Änderung'; })()}</p>}
        <a href="https://dserver.bundestag.de/btd/21/082/2108235.pdf" target="_blank" rel="noopener noreferrer">Entwurf ansehen (Bundestag)</a>
      </div>
      <div className="ka" style={{ padding: '12px 13px', display: 'grid', gap: 8 }}>
        <b>Rentenreform</b>
        <p className="s">Geplant sind unter anderem ein späteres Rentenalter für jüngere Jahrgänge. Der Entwurf ist noch nicht beschlossen und wird hier nicht eingerechnet, weil die genauen Zahlen noch nicht amtlich belegt vorliegen.</p>
        <a href="https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2026/261127-stellungnahme_referentenentwurf.html" target="_blank" rel="noopener noreferrer">Stellungnahme der Rentenversicherung</a>
      </div>
    </section>
    {plan.gesetz.protokoll.length > 0 && <Aufklappen k="protokoll" titel={`Verlauf (${plan.gesetz.protokoll.length})`}>{() => <ul>{[...plan.gesetz.protokoll].reverse().map((u, i) => <li key={i}>{tag(u.am)}: {u.ids.length} {u.ids.length === 1 ? 'Wert' : 'Werte'} {u.paket}</li>)}</ul>}</Aufklappen>}
  </>;
}

export function PlusSeite() {
  const { plan, aendere } = useApp(), an = plan.einstellungen.plus;
  return <>
    <h2 style={{ fontSize: 26 }}>Vergleichen statt merken</h2>
    <p>Eins nach dem anderen ist kostenlos. Mit Plus siehst du mehrere Pläne gleichzeitig.</p>
    <table><thead><tr><th /><th>Kostenlos</th><th>Plus</th></tr></thead><tbody>{[['Simulationen', '1', `bis ${MAX_PLAENE}`], ['Entnahme-Szenarien', '1', `bis ${MAX_PLAENE}`], ['Nebeneinander vergleichen', 'mit „Aktuell“', `bis ${MAX_ZEIGEN}`], ['Beste Aufteilung finden', '–', 'ja'], ['Gute und schlechte Börse, Crash', 'ja', 'ja'], ['Rechenweg, Export, neue Werte', 'ja', 'ja']].map(r => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td><b>{r[2]}</b></td></tr>)}</tbody></table>
    {ANDROID && !an ? <p className="kl">Plus kostet einmal 6,99 € über den Play Store. Der Kauf ist in dieser Version noch nicht verfügbar.</p>
      : <button type="button" className={`bt ${an ? '' : 'h'} v`} onClick={() => aendere(p => { p.einstellungen.plus = !an; })}>{an ? 'Plus wieder ausschalten' : 'Plus einschalten'}</button>}
    {!ANDROID && <p className="s">In der Webversion und im eigenen Docker ist Plus frei.</p>}
  </>;
}

export function BesteSeite() {
  const b = useBeste(), anlegen = useSimAnlegen();
  if (b === null) return <p role="status">Aufteilungen werden durchprobiert … Ohne Depot gibt es nichts zu verteilen.</p>;
  const zeile = (t: string, x: typeof b.jetzt) => <tr><td>{t}</td><td>{eur(x.depot)}</td><td>{eur(x.avd)}</td><td>{eur(x.bavGesamt)}</td><td><b>{eur(r10(x.netto))}</b></td></tr>;
  return <>
    <p>Bei gleichem Aufwand von <b>{eur(b.budget)} netto</b> im Monat, {b.anzahl} Aufteilungen probiert.</p>
    <div className="kl"><p>Am meisten bringt</p><p className="big">{eur(r10(b.beste.netto))}</p><p><b className="or">{pm(r10(b.beste.netto) - r10(b.jetzt.netto))}</b> netto im Monat gegenüber aktuell, in heutiger Kaufkraft</p></div>
    <div className="sc"><table><thead><tr><th>Im Monat</th><th>Depot</th><th>AVD</th><th>bAV</th><th>Rente</th></tr></thead><tbody>{zeile('Aktuell', b.jetzt)}{zeile('Beste', b.beste)}{zeile('Nur Depot', b.nurDepot)}</tbody></table></div>
    <p className="s">Der Betrag für die betriebliche Altersvorsorge (bAV) enthält den Zuschuss vom Arbeitgeber. Bestehende Verträge lassen sich nicht immer frei ändern. An Geld im AVD kommst du vor 65 nur mit Nachteilen heran.</p>
    <button type="button" className="bt o v" onClick={() => anlegen(b.aenderung)}>Als Simulation anlegen</button>
  </>;
}

export function Sicherung() {
  const { plan, heute, ersetze, zeige, melde } = useApp();
  const [passwort, setPasswort] = useState(''), [datei, setDatei] = useState<string | null>(null), [pw2, setPw2] = useState('');
  const sichern = async () => { herunterladen(`rentspannt-${heute}.json`, 'application/json', await exportiere(plan, passwort)); melde(passwort ? 'Verschlüsselte Sicherung gespeichert.' : 'Sicherung gespeichert.'); };
  const laden = async (text: string, pw: string) => {
    try {
      const neu = await importiere(text, pw), alt = plan;
      if (ANDROID) neu.einstellungen.plus = false;
      ersetze(neu); setDatei(null); zeige({ start: null, sim: neu.simulationen[0]!.id, entnahme: neu.entnahmen[0]!.id, zeigS: [], basis: 'H' });
      melde('Sicherung geladen.', 'Rückgängig', () => ersetze(alt));
    } catch (e) { melde(e instanceof Error ? e.message : 'Das hat nicht geklappt.'); }
  };
  return <Abschnitt titel="Sicherung">
    <p className="s">Deine Zahlen liegen nur auf diesem Gerät. Sichere sie als Datei, damit sie nicht verloren gehen.</p>
    <div className="sp"><label htmlFor="pw" className="s">Passwort für die Datei (freiwillig)</label><div className="gr"><input id="pw" type="password" autoComplete="new-password" value={passwort} onChange={e => setPasswort(e.target.value)} /></div></div>
    <button type="button" className="bt v" onClick={sichern}>Als Datei sichern</button>
    <label className="bt v" style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>Sicherung laden
      <input type="file" accept="application/json,.json" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 2_000_000) return melde('Die Datei ist zu groß.'); const t = await f.text(); if (brauchtPasswort(t)) setDatei(t); else void laden(t, ''); }} />
    </label>
    {datei && <div className="kl sp"><label htmlFor="pw2"><b>Diese Sicherung braucht ein Passwort</b></label><div className="gr"><input id="pw2" type="password" value={pw2} onChange={e => setPw2(e.target.value)} /></div><button type="button" className="bt h" onClick={() => void laden(datei, pw2)}>Öffnen</button></div>}
  </Abschnitt>;
}

export function Ueber() {
  return <div className="text">
    <p><b>Rentspannt – dein Rentenplaner.</b> Open Source, ohne Konto, ohne Werbung.</p>
    <p>Rentspannt ist keine Finanz-, Steuer- oder Rechtsberatung. Alle Ergebnisse sind Schätzungen ohne Gewähr. Die App empfiehlt keine einzelnen Produkte oder Anbieter.</p>
    <h3>Deine Daten</h3>
    <p>Alle Eingaben bleiben in diesem Browser. Es gibt kein Konto, keine Messung deines Verhaltens und keine Werbung. {WERTE_QUELLE ? 'Nur wenn du nach neuen Werten suchst, ruft die App die Wertedatei ab. Dabei sieht der Server deine IP-Adresse.' : 'Die App ruft im Betrieb nichts aus dem Internet ab.'}</p>
    {WEBSITE && <p><a href={`${WEBSITE}/impressum`} target="_blank" rel="noopener">Impressum</a> · <a href={`${WEBSITE}/datenschutz-app`} target="_blank" rel="noopener">Datenschutz</a></p>}
    <p><a href="https://github.com/pbfman/rentspannt" target="_blank" rel="noopener noreferrer">Quelltext auf GitHub</a></p>
    <h3>Lizenzen</h3>
    <p>Der Rechenkern stammt aus Vorsorgeplan, Copyright (c) 2026 Stephan Ohm, MIT-Lizenz.</p>
    {([['Rentspannt', rentspanntLizenz], ['Vorsorgeplan', kernLizenz], ['React', reactLizenz], ['Schrift Inter', interLizenz], ['Schrift Outfit', outfitLizenz]] as const).map(([n, t]) => <details key={n}><summary>{n}</summary><pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{t}</pre></details>)}
  </div>;
}

// Nur auf Android: Sperre und Bildschirmschutz
function Geraet() {
  const [sperre, setSperre] = useState(() => lies(SPERRE, '0')), [schutz, setSchutz] = useState(() => lies(SCHUTZ, 'an') === 'an');
  return <Abschnitt titel="Schutz auf diesem Gerät">
    <div className="fe"><label className="la" htmlFor="sperre">App-Sperre</label><select id="sperre" value={sperre} onChange={e => { setSperre(e.target.value); merke(SPERRE, e.target.value); }}>
      <option value="0">sofort</option><option value="1">nach 1 Minute</option><option value="5">nach 5 Minuten</option><option value="15">nach 15 Minuten</option><option value="aus">aus</option></select></div>
    <div className="fe"><span className="la">Vorschau und Screenshots ausblenden</span><button type="button" className="sc2" role="switch" aria-checked={schutz} aria-label="Vorschau und Screenshots ausblenden" onClick={() => { setSchutz(!schutz); merke(SCHUTZ, schutz ? 'aus' : 'an'); void import('../geraet').then(g => g.sichtschutz(!schutz)); }} /></div>
    <p className="s">Die Sperre nutzt Fingerabdruck, Gesicht oder die Geräte-PIN. Ohne Gerätesperre kann sie nicht greifen.</p>
  </Abschnitt>;
}

export function MehrSeite() {
  const { plan, aendere, zeige, setBlatt, speicherFehler } = useApp();
  const push = (p: string) => zeige(u => ({ stack: [...(window.innerWidth >= 820 ? [] : u.stack), { p }] }));
  const E = plan.einstellungen;
  return <>
    {speicherFehler && <p className="warn">{speicherFehler}</p>}
    <section className="sp"><h2>Erklärungen und Felder</h2><Segment label="Erklärungen und Felder" liste={[['0', 'Einfach'], ['1', 'Experte']] as const} wert={E.experte ? '1' : '0'} wahl={k => aendere(p => { p.einstellungen.experte = k === '1'; })} /><p className="s">Experte zeigt Fachbegriffe und alle Felder sofort.</p></section>
    <Abschnitt titel="Beträge zeigen"><Segment label="Beträge zeigen" liste={[['1', 'in heutiger Kaufkraft'], ['0', 'wie später auf dem Konto']] as const} wert={E.kaufkraft ? '1' : '0'} wahl={k => aendere(p => { p.einstellungen.kaufkraft = k === '1'; })} />
      <p className="s">{E.kaufkraft ? 'Alle Beträge sind so umgerechnet, als würdest du heute damit einkaufen.' : 'Alle Beträge enthalten die Inflation bis dahin. Sie sind höher, kaufen aber nicht mehr.'}</p></Abschnitt>
    <section className="ab">
      <button type="button" className="lk" onClick={() => push('neu')}><span>Gesetze und neue Werte</span></button>
      <button type="button" className="lk" onClick={() => push('plus')}><span>Plus {E.plus ? <span className="tag">eingeschaltet</span> : <PlusMarke />}</span></button>
      <button type="button" className="lk" onClick={() => setBlatt({ t: 'wizfrage' })}>Assistent noch einmal starten</button>
      <button type="button" className="lk" onClick={() => push('ueber')}>Über die App</button>
    </section>
    {ANDROID && <Geraet />}
    <Sicherung />
    <section className="ab"><button type="button" className="bt v" onClick={() => setBlatt({ t: 'alles' })}>Alle Daten löschen</button><p className="s">Rentspannt ist keine Beratung. Alle Ergebnisse sind Schätzungen ohne Gewähr.</p></section>
  </>;
}
export const allesLoeschen = async () => { await ablage.loesche(); return neuerPlan(); };
