// Sucht die Aufteilung auf Depot, AVD und betriebliche Altersvorsorge, die im Alter am meisten bringt
import { InfoKnopf } from '../bausteine/Basis';
import { eur, pm, r10 } from '../format';
import { useApp, useBeste } from '../zustand';
import { useSimAnlegen } from './gemeinsam';

export function BesteSeite() {
  const { plan } = useApp();
  const b = useBeste();
  const anlegen = useSimAnlegen();
  if (!plan.vorsorgen.some(v => v.art === 'depot' && !v.aus)) return <p>Dafür brauchst du mindestens ein Depot.</p>;
  if (b === null) return <p role="status">Aufteilungen werden durchprobiert …</p>;
  const mehr = r10(b.beste.netto) - r10(b.jetzt.netto);
  const zeile = (t: string, x: typeof b.jetzt) => (
    <tr>
      <td>{t}</td>
      <td>{eur(x.depot)}</td>
      <td>{eur(x.avd)}</td>
      <td>{eur(x.bavGesamt)}</td>
      <td>
        <b>{eur(r10(x.netto))}</b>
      </td>
    </tr>
  );
  return (
    <>
      <div className="ti">
        <p>
          Bei gleichem Aufwand von <b>{eur(b.budget)} netto</b> im Monat, {b.anzahl} Aufteilungen probiert.
        </p>
        <InfoKnopf k="best" />
      </div>
      <div className="kl">
        <p>Am meisten bringt</p>
        <p className="big">{eur(r10(b.beste.netto))}</p>
        <p>
          {mehr > 0 ? (
            <>
              <b className="or">{pm(mehr)}</b> netto im Monat gegenüber aktuell
            </>
          ) : (
            'Deine Aufteilung ist schon so gut wie die beste.'
          )}
        </p>
      </div>
      <div className="sc">
        <table>
          <thead>
            <tr>
              <th>Im Monat</th>
              <th>Depot</th>
              <th>AVD</th>
              <th>bAV</th>
              <th>Im Alter</th>
            </tr>
          </thead>
          <tbody>
            {zeile('Aktuell', b.jetzt)}
            {zeile('Beste', b.beste)}
            {zeile('Nur Depot', b.nurDepot)}
          </tbody>
        </table>
      </div>
      <p className="s">
        Netto im Monat, gleichmäßig auf die Rente bis {b.bis} verteilt, in heutiger Kaufkraft. Der Auszahlplan des AVD
        beginnt niedriger und steigt jedes Jahr, deshalb kann die Übersicht am Anfang weniger zeigen.
      </p>
      <p className="s">
        Der Betrag für die betriebliche Altersvorsorge (bAV) enthält den Zuschuss vom Arbeitgeber. Bestehende Verträge
        lassen sich nicht immer frei ändern. An Geld im AVD kommst du vor 65 nur mit Nachteilen heran.
      </p>
      <button type="button" className="bt o v" onClick={() => anlegen(b.aenderung)}>
        Als Simulation anlegen
      </button>
    </>
  );
}
