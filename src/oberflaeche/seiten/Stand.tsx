// Guthaben mit Datum: Zeile in den Angaben und das Blatt zum Eintragen
import type { Vorsorge, Welt } from '../../daten/modell';
import { bisherigeRendite, monateZwischen } from '../../rechnung';
import { DatumEingabe, InfoKnopf } from '../bausteine/Basis';
import { STAND } from '../felder';
import { eur, nf, tag, zahl } from '../format';
import { beitragVon } from '../namen';
import { useApp, useErgebnisse } from '../zustand';

// Letzter Stand, bis heute hochgerechnet, genau wie in der Rechnung
export function useStandJetzt() {
  const e = useErgebnisse()('aktuell');
  return (v: Vorsorge) => e.posten.find(p => p.id === v.id)?.standJetzt ?? v.staende.at(-1)?.betrag ?? 0;
}

export function StandZeile({ z, v }: { z: Welt; v: Vorsorge }) {
  const { heute, setBlatt, plan } = useApp();
  const jetzt = useStandJetzt();
  const [n] = STAND[v.art]!;
  const s = v.staende.at(-1);
  if (z === 'aktuell') {
    const hoch = s && monateZwischen(s.am, heute) ? `, hochgerechnet ${eur(jetzt(v))}` : '';
    return (
      <button type="button" className="ze" onClick={() => setBlatt({ t: 'stand', k: v.id })}>
        <span>
          {n} aktuell<span className="s">{s ? `Stand vom ${tag(s.am)}${hoch}` : 'noch nicht eingetragen'}</span>
        </span>
        <b>{eur(s?.betrag ?? 0)}</b>
      </button>
    );
  }
  if (!plan.vorsorgen.some(x => x.id === v.id)) return null;
  return (
    <div className="ze f">
      <span>
        {n} aktuell<span className="s">kommt aus „Aktuell“</span>
      </span>
      <b>{eur(s?.betrag ?? 0)}</b>
    </div>
  );
}

export function StandBlatt({ id }: { id: string }) {
  const { plan, heute, aendere, setBlatt, melde, blatt } = useApp();
  const v = plan.vorsorgen.find(x => x.id === id)!;
  const [titel, hilfe, info] = STAND[v.art]!;
  const s = v.staende.at(-1);
  const betrag = (blatt?.betrag as string | undefined) ?? String(s?.betrag ?? 0).replace('.', ',');
  const am = (blatt?.am as string | undefined) ?? heute;
  const x = zahl(betrag, 0, 1e9);
  const seit = 'seit' in v ? v.seit : null;
  const rendite = seit && x != null ? bisherigeRendite(beitragVon(v), monateZwischen(seit, am), x) : null;
  const speichern = () => {
    if (x == null) return;
    const datum = am > heute ? heute : am;
    aendere(p => {
      const q = p.vorsorgen.find(y => y.id === id)!;
      q.staende = [...q.staende.filter(e => e.am !== datum), { betrag: x, am: datum }].sort((a, b) =>
        a.am < b.am ? -1 : 1,
      );
      q.geschaetzt = q.geschaetzt.filter(g => g !== 'stand');
    });
    setBlatt(null);
    melde(`Stand vom ${tag(datum)} gespeichert.`);
  };
  return (
    <>
      <p>
        {hilfe} <InfoKnopf k={info} />
      </p>
      <div className="sp">
        <label htmlFor="ns">
          <b>{titel}: Betrag</b>
        </label>
        <div className="gr">
          <input
            id="ns"
            inputMode="decimal"
            value={betrag}
            onChange={ev => setBlatt({ t: 'stand', k: id, betrag: ev.target.value, am })}
            onKeyDown={ev => {
              if (ev.key !== 'Enter') return;
              ev.preventDefault();
              speichern();
            }}
          />
          <span className="s">€</span>
        </div>
      </div>
      <div className="sp">
        <label htmlFor="nd">
          <b>Stand vom</b>
        </label>
        <div className="gr">
          <DatumEingabe
            id="nd"
            max={heute}
            wert={am}
            fertig={v => setBlatt({ t: 'stand', k: id, betrag, am: v ?? heute })}
          />
        </div>
        <p className="s">Das Datum aus dem Brief oder der App, nicht der Tag, an dem du es einträgst.</p>
      </div>
      {rendite != null && (
        <p className="kl">
          Bisher rund <b>{nf(rendite * 100, 1)} % im Jahr</b>.{' '}
          <span className="s">Geschätzt aus gleichmäßigen Beiträgen, keine Prognose.</span>
        </p>
      )}
      {v.staende.length > 1 && (
        <p className="s">
          Früher:{' '}
          {v.staende
            .slice(0, -1)
            .slice(-3)
            .reverse()
            .map(h => `${eur(h.betrag)} am ${tag(h.am)}`)
            .join(', ')}
        </p>
      )}
      <button type="button" className="bt h v" onClick={speichern}>
        Speichern
      </button>
    </>
  );
}
