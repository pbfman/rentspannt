// Werte aus dem Jahresbrief einer betrieblichen Altersvorsorge: Aus einer Zeile der Modellrechnung ergeben sich Rentenfaktor und Kosten.
import { useId, useMemo, useState } from 'react';
import type { Betrieblich } from '../../daten/modell';
import { ausVertrag } from '../../rechnung';
import { eur, nf, zahl } from '../format';
import { useApp } from '../zustand';

export function Abgleich({ v }: { v: Betrieblich }) {
  const { plan, heute, aendere, melde, zeige } = useApp();
  const id = useId();
  const text = (x: number) => (x ? nf(x, 2) : '');
  const [w, setW] = useState(() => ({
    gesamt: text(v.eigen + v.zuschuss),
    zuschuss: text(v.zuschuss),
    entwicklung: '5',
    rente: '',
    kapital: '',
    mindest: text(v.mindestrente),
    garantie: text(v.garantiekapital),
    faktorG: text(v.rentenfaktorGarantiert),
  }));
  const x = (k: keyof typeof w, max = 1e7) => zahl(w[k], 0, max);
  const gesamt = x('gesamt', 1e4);
  const zuschuss = x('zuschuss', 1e4);
  const entwicklung = x('entwicklung', 12);
  const rente = x('rente', 1e5);
  const kapital = x('kapital');
  const fund = useMemo(
    () =>
      gesamt != null && entwicklung != null && rente && kapital
        ? ausVertrag(plan, v.id, gesamt, { entwicklung, rente, kapital }, heute)
        : undefined,
    [plan, v.id, gesamt, entwicklung, rente, kapital, heute],
  );
  const zuViel = gesamt != null && zuschuss != null && zuschuss > gesamt;
  const feld = (k: keyof typeof w, label: string, einheit: string, hilfe?: string) => (
    <div className="fe">
      <span className="la">
        <label htmlFor={`${id}${k}`}>{label}</label>
        {hilfe && <small>{hilfe}</small>}
      </span>
      <span className="st frei">
        <input
          id={`${id}${k}`}
          inputMode="decimal"
          autoComplete="off"
          value={w[k]}
          onChange={e => setW({ ...w, [k]: e.target.value })}
        />
        <em>{einheit}</em>
      </span>
    </div>
  );
  const uebernehmen = () => {
    aendere(p => {
      const q = p.vorsorgen.find(y => y.id === v.id) as Betrieblich;
      const weg: string[] = [];
      if (gesamt != null && zuschuss != null) {
        q.zuschuss = zuschuss;
        q.eigen = Math.round((gesamt - zuschuss) * 100) / 100;
        weg.push('eigen', 'zuschuss');
      }
      if (fund) {
        q.rentenfaktor = fund.rentenfaktor;
        q.kosten = fund.kosten;
        q.gesamtrendite = entwicklung;
        weg.push('rentenfaktor', 'kosten', 'fondsanteil');
      }
      q.mindestrente = x('mindest', 1e4) ?? q.mindestrente;
      q.garantiekapital = x('garantie') ?? q.garantiekapital;
      const g = x('faktorG', 45);
      if (g) q.rentenfaktorGarantiert = g;
      q.geschaetzt = q.geschaetzt.filter(f => !weg.includes(f));
    });
    zeige(u => ({ offen: { ...u.offen, [`vb${v.id}`]: false } }));
    melde('Werte aus dem Jahresbrief übernommen.');
  };
  return (
    <>
      <div className="gru">
        <h3>Beitrag</h3>
        {feld('gesamt', 'Beitrag im Monat laut Brief', '€', 'der ganze Beitrag, mit Zuschuss')}
        {feld('zuschuss', 'davon vom Arbeitgeber', '€')}
      </div>
      <div className="gru">
        <h3>Eine Zeile aus der Modellrechnung</h3>
        <p className="s">
          Oft heißt sie „Mögliche Gesamtleistung“. Nimm die Zeile mit der Entwicklung, die du für realistisch hältst.
        </p>
        {feld('entwicklung', 'Angenommene Entwicklung im Jahr', '%', 'vor Abzug der Kosten')}
        {feld('rente', 'Monatliche Rente', '€')}
        {feld('kapital', 'Einmaliges Gesamtkapital', '€')}
      </div>
      <div className="gru">
        <h3>Was garantiert ist</h3>
        {feld('mindest', 'Garantierte Mindestrente im Monat', '€')}
        {feld('garantie', 'Garantiekapital', '€')}
        {feld('faktorG', 'Garantierter Rentenfaktor', '€')}
      </div>
      {fund && (
        <div className="kl sp" role="status">
          <p>
            Daraus folgt: Rentenfaktor <b>{nf(fund.rentenfaktor, 2)} €</b> und <b>{nf(fund.kosten, 2)} %</b> Kosten im
            Jahr.
          </p>
          <p className="s">
            Probe: Rentspannt kommt damit auf {eur(fund.kapital)} und {eur(fund.rente)} im Monat, wie im Brief ohne
            Abzug der Inflation und ohne spätere Beitragserhöhungen.
          </p>
        </div>
      )}
      {fund === null && (
        <p className="warn" role="status">
          Diese Zeile passt nicht zu Beitrag, Guthaben und Beginn mit {nf(v.beginn, 0)}. Prüfe die Werte, vor allem das
          eingetragene Vertragsguthaben.
        </p>
      )}
      {zuViel && (
        <p className="warn" role="status">
          Der Zuschuss kann nicht höher sein als der ganze Beitrag.
        </p>
      )}
      <button type="button" className="bt h v" disabled={zuViel || fund === null} onClick={uebernehmen}>
        Übernehmen
      </button>
    </>
  );
}
