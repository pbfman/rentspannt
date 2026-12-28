import { useState } from 'react';
import rentspanntLizenz from '../../../LICENSE?raw';
import kernLizenz from '../../../kern/vorsorgeplan/LICENSE?raw';
import reactLizenz from '../../../node_modules/react/LICENSE?raw';
import interLizenz from '../../../node_modules/@fontsource/inter/LICENSE?raw';
import outfitLizenz from '../../../node_modules/@fontsource/outfit/LICENSE?raw';
import { brauchtPasswort, exportiere, importiere } from '../../daten/austausch';
import { MAX_PLAENE, MAX_ZEIGEN, neuerPlan, type Plan } from '../../daten/modell';
import { ablage } from '../../daten/speicher';
import { MITGELIEFERT, neuerungen, type Wert } from '../../gesetz';
import { grenzenVon } from '../../rechnung';
import { RENTENREFORM, schalteEntwurf, STEUERREFORM, suche } from '../gesetze';
import { Abschnitt, InfoKnopf, Mehr as Aufklappen, PlusMarke, Segment } from '../bausteine/Basis';
import { herunterladen } from '../datei';
import { lies, merke, SCHUTZ, SPERRE } from '../sperre';
import { eur, nf, pm, r10, tag } from '../format';
import { ergebnisVon, useApp, useBeste } from '../zustand';
import { ANDROID, WEBSITE, WERTE_QUELLE } from '../umgebung';
import { useSimAnlegen } from './gemeinsam';

const NAMEN: Record<string, string> = {
  'rv.beitragsgrenze': 'Beitragsgrenze Rente', 'rv.beitragsgrenze.knappschaft': 'Beitragsgrenze Knappschaft', 'kv.beitragsgrenze': 'Beitragsgrenze Krankenkasse', 'entgelt.durchschnitt': 'Durchschnittsgehalt',
  bezugsgroesse: 'Bezugsgröße', 'bav.freibetrag': 'Freibetrag betriebliche Altersvorsorge', 'rente.besteuerungsanteil': 'Steuerpflichtiger Teil neuer Renten', rentenwert: 'Rentenwert', 'est.tarif': 'Einkommensteuer', 'kv.zusatz': 'Zusatzbeitrag Krankenkasse', 'kv.allgemein': 'Beitrag Krankenkasse', 'pv.beitragssatz': 'Beitrag Pflegeversicherung', 'rv.beitragssatz': 'Rentenbeitrag', 'alv.beitragssatz': 'Beitrag Arbeitslosenversicherung', basiszins: 'Basiszins für Fonds', 'sparer.pauschbetrag': 'Freibetrag für Kapitalerträge', 'rente.regelalter': 'Reguläres Rentenalter',
};
const zeigeWert = (w: Wert) => (typeof w.wert === 'object' ? (w.id === 'est.tarif' ? `Grundfreibetrag ${eur(w.wert.gfb ?? 0)}` : `Tabelle ${w.jahr}`) : w.einheit === 'Anteil' ? `${nf((w.wert as number) * 100, 2)} %` : `${Number.isInteger(w.wert) ? nf(w.wert) : (w.wert as number).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${w.einheit.replace('EUR', '€').replace('/Jahr', ' im Jahr').replace('/Monat', ' im Monat')}`);

function wirkung(plan: Plan, heute: string, aenderung: (p: Plan) => void) {
  const q = structuredClone(plan); aenderung(q);
  const a = ergebnisVon(plan, 'aktuell', plan.entnahmen[0]!.id, heute), b = ergebnisVon(q, 'aktuell', plan.entnahmen[0]!.id, heute);
  return r10(a.nettoImMonat / a.preisindex) - r10(b.nettoImMonat / b.preisindex);
}

const kurzAlter = (x: number) => { const m = Math.round(x * 12); return `${Math.floor(m / 12)}${m % 12 ? ` J. ${m % 12} M.` : ''}`; };

// Entwurf mit Schalter und Wirkung auf das eigene Ergebnis
function Entwurf({ titel, schluessel: k, text, children, quelle }: { titel: string; schluessel: string[]; text: string; children?: React.ReactNode; quelle: [string, string] }) {
  const { plan, heute, aendere } = useApp(), an = k.every(x => plan.gesetz.entwuerfe.includes(x));
  const d = plan.vorsorgen.length ? wirkung(plan, heute, p => schalteEntwurf(p, k, !an)) * (an ? 1 : -1) : 0;
  return <div className="ka" style={{ padding: '12px 13px', display: 'grid', gap: 8 }}>
    <div className="row"><b>{titel}</b><button type="button" className="sc2" role="switch" aria-checked={an} aria-label={titel} onClick={() => aendere(p => schalteEntwurf(p, k, !an))} /></div>
    <p className="s">{text}</p>
    {children}
    {plan.vorsorgen.length > 0 && <p><b>Bei dir:</b> {d ? `etwa ${pm(d)} im Monat` : 'keine Änderung'}{k === RENTENREFORM ? ', wenn du deinen Rentenbeginn nicht verschiebst.' : ''}</p>}
    <a href={quelle[0]} target="_blank" rel="noopener noreferrer">{quelle[1]}</a>
  </div>;
}

function Rentenreform() {
  const { plan } = useApp(), geb = plan.ich.geburtsdatum, G = (an: boolean) => { const p = structuredClone(plan); schalteEntwurf(p, RENTENREFORM, an); return grenzenVon(geb, p); };
  const a = G(false), b = G(true), zeilen: [string, number, number, (x: number) => string, string][] = [
    ['Reguläre Rente', a.regel, b.regel, kurzAlter, 'ca. '], ['Nach 45 Jahren', a.lang45, b.lang45, kurzAlter, 'ca. '], ['Nach 35 Jahren', a.lang35, b.lang35, kurzAlter, 'ca. '], ['Abschlag je Monat', a.abschlagLang35, b.abschlagLang35, x => `${nf(x, 1)} %`, ''],
  ];
  const betroffen = zeilen.some(z => Math.abs(z[1] - z[2]) > 1e-6);
  return <Entwurf titel="Rentenreform mitrechnen" schluessel={RENTENREFORM} text="Entwurf vom 27. November 2026. Das Kabinett hat noch nicht entschieden, Einzelheiten können sich ändern."
    quelle={['https://www.portal-sozialpolitik.de/uploads/sopo/pdf/2026/2026-11-27_RefE_Erstes_ASK_Umsetzungsgesetz.pdf', 'Entwurf ansehen (Kopie des Ministeriumstexts)']}>
    {betroffen ? <><div className="sc"><table><thead><tr><th>Jahrgang {geb.slice(0, 4)}</th><th>geltend</th><th>geplant</th></tr></thead><tbody>
      {zeilen.map(([t, x, y, f, ca]) => <tr key={t}><td>{t}</td><td>{f(x)}</td><td><b>{Math.abs(x - y) > 1e-6 ? ca + f(y) : f(y)}</b></td></tr>)}
    </tbody></table></div>
    <p><b>Warum?</b> Das Rentenalter soll ab 2032 mit der Lebenserwartung steigen, etwa ein halbes Jahr in zehn Jahren. Wer nach 35 Jahren früher geht, soll mehr Abschlag zahlen.</p></> : <p>Dein Jahrgang ist davon nicht betroffen.</p>}
  </Entwurf>;
}

export function GesetzeSeite() {
  const { plan, heute, aendere, melde } = useApp();
  const [sucht, setSucht] = useState(false), liste = neuerungen(plan.gesetz), offen = liste.filter(x => !x.an);
  const uebernehmen = (ids: string[], annehmen: boolean) => {
    const vorher = structuredClone(plan.gesetz);
    aendere(p => {
      p.gesetz.abgelehnt = annehmen ? p.gesetz.abgelehnt.filter(x => !ids.includes(x)) : [...new Set([...p.gesetz.abgelehnt, ...ids])];
      p.gesetz.protokoll.push({ am: heute, paket: annehmen ? 'übernommen' : 'abgelehnt', ids });
    });
    melde(annehmen ? 'Werte übernommen.' : 'Gerechnet wird wieder mit altem Recht.', 'Rückgängig', () => aendere(p => { p.gesetz = vorher; }));
  };
  const suchen = async () => {
    setSucht(true);
    try {
      const { neu, trage } = await suche(plan, heute);
      aendere(trage);
      melde(neu ? 'Neue Werte gefunden. Wähle aus, was du übernehmen möchtest.' : 'Du hast schon die neuesten Werte.');
    } catch (e) { melde(e instanceof Error ? e.message : 'Die Suche hat nicht geklappt.'); } finally { setSucht(false); }
  };
  return <>
    {offen.length > 0 && <p className="warn">Dein Ergebnis rechnet mit altem Recht: {offen.length === 1 ? 'Ein Wert ist' : `${offen.length} Werte sind`} nicht übernommen.</p>}
    <h2>Beschlossen, mit Wirkung auf die Rechnung</h2>
    <p className="s">Stand der mitgelieferten Werte: {tag(MITGELIEFERT.stand)}. Jeder Haken lässt sich jederzeit zurücknehmen.</p>
    {offen.length > 1 && <button type="button" className="bt h v" onClick={() => uebernehmen(offen.map(x => x.k), true)}>Alle übernehmen</button>}
    {liste.map(({ w, k, an, vor }) => {
      const d = plan.vorsorgen.length ? wirkung(plan, heute, p => { p.gesetz.abgelehnt = an ? [...p.gesetz.abgelehnt, k] : p.gesetz.abgelehnt.filter(x => x !== k); }) * (an ? 1 : -1) : 0;
      return <div className="ka" key={k} style={{ padding: '12px 13px', display: 'grid', gap: 6 }}>
        <label className="row" style={{ justifyContent: 'flex-start', fontWeight: 600 }}><input type="checkbox" checked={an} onChange={e => uebernehmen([k], e.target.checked)} />{NAMEN[w.id] ?? w.id} {w.jahr}</label>
        <p>{zeigeWert(vor)} → <b>{zeigeWert(w)}</b></p><p className="s">{w.erklaerung}{w.erklaerungVon === 'ki' && ' (Erklärung von einer KI geschrieben)'}</p>
        {plan.vorsorgen.length > 0 && <p><b>Bei dir:</b> {d ? `etwa ${pm(d)} im Monat` : 'keine Änderung'}</p>}
        <a href={w.quelle} target="_blank" rel="noopener noreferrer">Amtliche Quelle ansehen</a>
      </div>;
    })}
    {WERTE_QUELLE ? <section className="ab"><h2>Nach neuen Werten suchen</h2>
      <Segment label="Nach neuen Werten suchen" liste={[['aus', 'Aus'], ['manuell', 'Manuell'], ['automatisch', 'Automatisch']] as const} wert={plan.gesetz.suche} wahl={k => aendere(p => { p.gesetz.suche = k; })} />
      <p className="s">{{ aus: 'Neue Werte kommen nur mit einem App-Update.', manuell: 'Die App sucht nur, wenn du auf den Knopf tippst.', automatisch: 'Die App sieht beim Öffnen nach, höchstens einmal in der Woche. Übernommen wird nie etwas von allein.' }[plan.gesetz.suche]}</p>
      {plan.gesetz.suche !== 'aus' && <button type="button" className="bt v" onClick={suchen} disabled={sucht}>{sucht ? 'Suche läuft …' : 'Jetzt suchen'}</button>}
      {plan.gesetz.zuletztGesucht && <p className="s">Zuletzt gesucht am {tag(plan.gesetz.zuletztGesucht)}.</p>}
    </section> : <p className="s">Neue Werte kommen zurzeit mit einem App-Update.</p>}
    <section className="ab"><h2>Geplant, noch kein Gesetz</h2>
      <Rentenreform />
      <Entwurf titel="Steuerreform 2027 mitrechnen" schluessel={STEUERREFORM} text="Gesetzentwurf der Bundesregierung mit höherem Grundfreibetrag und neuem Tarif. Noch nicht beschlossen." quelle={['https://dserver.bundestag.de/btd/21/082/2108235.pdf', 'Entwurf ansehen (Bundestag)']} />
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
  const { plan } = useApp(), b = useBeste(), anlegen = useSimAnlegen();
  if (!plan.vorsorgen.some(v => v.art === 'depot' && !v.aus)) return <p>Dafür brauchst du mindestens ein Depot.</p>;
  if (b === null) return <p role="status">Aufteilungen werden durchprobiert …</p>;
  const mehr = r10(b.beste.netto) - r10(b.jetzt.netto);
  const zeile = (t: string, x: typeof b.jetzt) => <tr><td>{t}</td><td>{eur(x.depot)}</td><td>{eur(x.avd)}</td><td>{eur(x.bavGesamt)}</td><td><b>{eur(r10(x.netto))}</b></td></tr>;
  return <>
    <div className="ti"><p>Bei gleichem Aufwand von <b>{eur(b.budget)} netto</b> im Monat, {b.anzahl} Aufteilungen probiert.</p><InfoKnopf k="best" /></div>
    <div className="kl"><p>Am meisten bringt</p><p className="big">{eur(r10(b.beste.netto))}</p><p>{mehr > 0 ? <><b className="or">{pm(mehr)}</b> netto im Monat gegenüber aktuell</> : 'Deine Aufteilung ist schon so gut wie die beste.'}</p></div>
    <div className="sc"><table><thead><tr><th>Im Monat</th><th>Depot</th><th>AVD</th><th>bAV</th><th>Im Alter</th></tr></thead><tbody>{zeile('Aktuell', b.jetzt)}{zeile('Beste', b.beste)}{zeile('Nur Depot', b.nurDepot)}</tbody></table></div>
    <p className="s">Netto im Monat, gleichmäßig auf die Rente bis 95 verteilt, in heutiger Kaufkraft. Der Auszahlplan des AVD beginnt niedriger und steigt jedes Jahr, deshalb kann die Übersicht am Anfang weniger zeigen.</p>
    <p className="s">Der Betrag für die betriebliche Altersvorsorge (bAV) enthält den Zuschuss vom Arbeitgeber. Bestehende Verträge lassen sich nicht immer frei ändern. An Geld im AVD kommst du vor 65 nur mit Nachteilen heran.</p>
    <button type="button" className="bt o v" onClick={() => anlegen(b.aenderung)}>Als Simulation anlegen</button>
  </>;
}

export function Sicherung() {
  const { plan, heute, ersetze, zeige, melde } = useApp();
  const [passwort, setPasswort] = useState(''), [datei, setDatei] = useState<string | null>(null), [pw2, setPw2] = useState('');
  const sichern = async () => { if (await herunterladen(`rentspannt-${heute}.json`, 'application/json', await exportiere(plan, passwort))) melde(passwort ? 'Verschlüsselte Sicherung gespeichert.' : 'Sicherung gespeichert.'); };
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
    <p>Alle Eingaben bleiben {ANDROID ? 'verschlüsselt auf diesem Gerät' : 'in diesem Browser'}. Es gibt kein Konto, keine Messung deines Verhaltens und keine Werbung. {WERTE_QUELLE ? 'Nur bei der Suche nach neuen Werten ruft die App die Wertedatei ab, automatisch nur, wenn du das einstellst. Dabei sieht der Server deine IP-Adresse.' : 'Die App ruft im Betrieb nichts aus dem Internet ab.'}</p>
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
  const E = plan.einstellungen, wartet = neuerungen(plan.gesetz).filter(x => !x.an).length;
  return <>
    {speicherFehler && <p className="warn">{speicherFehler}</p>}
    <section className="sp"><h2>Erklärungen und Felder</h2><Segment label="Erklärungen und Felder" liste={[['0', 'Einfach'], ['1', 'Experte']] as const} wert={E.experte ? '1' : '0'} wahl={k => aendere(p => { p.einstellungen.experte = k === '1'; })} /><p className="s">Experte zeigt Fachbegriffe und alle Felder sofort.</p></section>
    <Abschnitt titel="Beträge zeigen"><Segment label="Beträge zeigen" liste={[['1', 'in heutiger Kaufkraft'], ['0', 'wie später auf dem Konto']] as const} wert={E.kaufkraft ? '1' : '0'} wahl={k => aendere(p => { p.einstellungen.kaufkraft = k === '1'; })} />
      <p className="s">{E.kaufkraft ? 'Alle Beträge sind so umgerechnet, als würdest du heute damit einkaufen.' : 'Alle Beträge enthalten die Inflation bis dahin. Sie sind höher, kaufen aber nicht mehr.'}</p></Abschnitt>
    <section className="ab">
      <button type="button" className="lk" onClick={() => push('neu')}><span>Gesetze und neue Werte {wartet > 0 && <span className="pl">{wartet} neu</span>}</span></button>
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
