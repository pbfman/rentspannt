import type { Depot } from '../../daten/modell';
import { Eingabe, Icon, Mehr } from '../bausteine/Basis';
import { eur, nf, zahl } from '../format';
import { useApp } from '../zustand';

export function Sparplaene({ v }: { v: Depot }) {
  const { aendere, melde } = useApp();
  const L = v.sparplaene, summe = L.reduce((a, x) => a + x.rate, 0), ter = summe ? L.reduce((a, x) => a + x.rate * x.ter, 0) / summe : 0;
  const gleich = summe === v.sparrate && Math.abs(ter - v.kosten) < 0.005;
  const depot = (f: (d: Depot) => void) => aendere(p => f(p.vorsorgen.find(x => x.id === v.id) as Depot));
  return <Mehr k={`ter${v.id}`} titel="TER aus mehreren Sparplänen berechnen">{() => (
    <div className="kl sp">
      <div className="te s"><span>ETF</span><span>€ im Monat</span><span>TER in %</span><span /></div>
      {L.map((x, i) => <div className="te" key={i}>
        <Eingabe aria-label="Name" wert={x.name} fertig={s => depot(d => { d.sparplaene[i]!.name = s.slice(0, 40); })} />
        <Eingabe aria-label="Rate" inputMode="decimal" wert={nf(x.rate, 2)} fertig={s => depot(d => { d.sparplaene[i]!.rate = zahl(s, 0, 10000) ?? 0; })} />
        <Eingabe aria-label="TER" inputMode="decimal" wert={nf(x.ter, 2)} fertig={s => depot(d => { d.sparplaene[i]!.ter = zahl(s, 0, 5) ?? 0; })} />
        <button type="button" aria-label="Zeile löschen" onClick={() => depot(d => { d.sparplaene.splice(i, 1); })}><Icon name="weg" /></button>
      </div>)}
      <button type="button" className="tx" onClick={() => depot(d => { d.sparplaene.push({ name: '', rate: 50, ter: 0.2 }); })}>+ Sparplan</button>
      <p>Zusammen <b>{eur(summe)}</b> im Monat, im Schnitt <b>{nf(ter, 2)} %</b> TER.</p>
      {gleich ? <p className="s">Genau so ist es schon eingetragen.</p> : <button type="button" className="bt h" onClick={() => {
        if (!summe) return melde('Trage zuerst eine Sparrate ein.');
        depot(d => { d.kosten = Math.round(ter * 100) / 100; d.sparrate = summe; d.geschaetzt = d.geschaetzt.filter(g => g !== 'kosten' && g !== 'sparrate'); });
        melde(`Sparrate ${eur(summe)} und ${nf(ter, 2)} % TER übernommen.`);
      }}>Rate und TER übernehmen</button>}
    </div>
  )}</Mehr>;
}
