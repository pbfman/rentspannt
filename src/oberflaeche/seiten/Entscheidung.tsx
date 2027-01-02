// Entscheidungshilfen auf der Detailseite: Vertrag oder Depot, einmal oder monatlich, was der Beitrag heute kostet
import {
  auszahlwege,
  riesterVergleich,
  wirkungBav,
  type Auszahlweg,
  type Ergebnis,
  type RiesterWeg,
  type Spanne,
} from '../../rechnung';
import { Icon, InfoKnopf, Tipp } from '../bausteine/Basis';
import { e1k, eur, nf } from '../format';
import { useApp, useKk, useLohnt } from '../zustand';

// Guthaben und Monatsrente: zugesagt, bei schlechter Börse, erwartet
export function Dreifach({ e, x, spanne }: { e: Ergebnis; x: Ergebnis['posten'][number]; spanne: Spanne | undefined }) {
  const { plan } = useApp();
  const kk = useKk();
  const real = plan.einstellungen.kaufkraft;
  return (
    <div className="sc">
      <table>
        <thead>
          <tr>
            <th>Zum Beginn</th>
            <th>Garantiert</th>
            <th>Schlecht</th>
            <th>Erwartet</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Guthaben</td>
            <td>{e1k(kk(x.kapitalGarantiert, x.kapitalIndex))}</td>
            <td>{spanne ? e1k((spanne.kapitalSchlecht[x.id] ?? 0) * (real ? 1 : x.kapitalIndex)) : '…'}</td>
            <td>
              <b>{e1k(kk(x.kapital, x.kapitalIndex))}</b>
            </td>
          </tr>
          {x.brutto > 0 && (
            <tr>
              <td>Im Monat, vor Abzügen</td>
              <td>{eur(kk(x.garantiert, e.preisindex))}</td>
              <td>{spanne ? eur(kk(spanne.bruttoSchlecht[x.id] ?? 0, e.preisindex)) : '…'}</td>
              <td>
                <b>{eur(kk(x.brutto, e.preisindex))}</b>
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {real && x.brutto > 0 && (
        <p className="s">
          Das ist heutige Kaufkraft. Im Vertrag stehen Beträge ohne Abzug der Inflation, erwartet wären das{' '}
          {e1k(x.kapital)} und {eur(x.brutto)} im Monat.
        </p>
      )}
    </div>
  );
}

export function Wirkung({ id }: { id: string }) {
  const { plan, heute } = useApp();
  const w = wirkungBav(plan, id, heute);
  return (
    w && (
      <Tipp>
        Deine {eur(w.eigen)} kosten dich heute nur etwa <b>{eur(w.kostetNetto)} netto</b>. Dafür sinkt deine gesetzliche
        Rente um etwa <b>{eur(w.renteWeniger)}</b> im Monat. <InfoKnopf k="wirkung" />
      </Tipp>
    )
  );
}

export function LohntSich({ id, bav }: { id: string; bav: boolean }) {
  const l = useLohnt(id);
  if (!l)
    return (
      <p className="s" role="status">
        Beiträge werden verglichen …
      </p>
    );
  const letzte = l.zeilen.at(-1)!.beitrag;
  return (
    <>
      <p>
        {l.bis == null
          ? 'Derselbe Nettobetrag bringt im Depot von Anfang an mehr.'
          : l.bis === letzte
            ? `Bis ${eur(l.bis)} im Monat bringt jeder Euro hier mehr als im Depot.`
            : `Bis etwa ${eur(l.bis)} im Monat bringt jeder Euro hier mehr als im Depot, darüber ist das Depot besser.`}{' '}
        <InfoKnopf k="lohnt" />
      </p>
      <div className="sc">
        <table>
          <thead>
            <tr>
              <th>{bav ? 'Dein Anteil' : 'Dein Beitrag'}</th>
              {bav && <th>Kostet netto</th>}
              <th>Bringt hier</th>
              <th>Im Depot</th>
            </tr>
          </thead>
          <tbody>
            {l.zeilen.map(z => (
              <tr key={z.beitrag}>
                <td>{eur(z.beitrag)}</td>
                {bav && <td>{eur(z.kostet)}</td>}
                <td>{z.imVertrag >= z.imDepot ? <b>{eur(z.imVertrag)}</b> : eur(z.imVertrag)}</td>
                <td>{z.imVertrag < z.imDepot ? <b>{eur(z.imDepot)}</b> : eur(z.imDepot)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="s">
        Netto mehr im Monat, gleichmäßig auf die Rente bis {l.bisAlter} verteilt, in heutiger Kaufkraft.
      </p>
      <h3>Warum das so ist</h3>
      <ul className="warum">
        <li>
          Dein Vertrag wächst nach Kosten mit <b>{nf(l.vertragRendite, 1)} %</b> im Jahr, dein Depot mit{' '}
          <b>{nf(l.depotRendite, 1)} %</b>.
        </li>
        {bav ? (
          <li>
            Zuschuss und gesparte Abgaben helfen dem Vertrag. Dafür kostet die Auszahlung später Steuern und Beiträge,
            und deine gesetzliche Rente sinkt.
          </li>
        ) : (
          <li>Zulagen und Steuervorteil helfen dem Vertrag. Dafür ist die Auszahlung später voll steuerpflichtig.</li>
        )}
        {l.gleichBei != null && (
          <li>
            {l.gleichBei < l.depotRendite ? (
              <>
                Der Vertrag ist besser, wenn dein Depot weniger als <b>{nf(l.gleichBei, 1)} %</b> im Jahr nach Kosten
                bringt.
              </>
            ) : (
              <>
                Dein Depot müsste mehr als <b>{nf(l.gleichBei, 1)} %</b> im Jahr nach Kosten bringen, um besser zu sein.
              </>
            )}
          </li>
        )}
        <li>
          Der Vergleich endet mit {l.bisAlter}.{' '}
          {bav
            ? 'Die Rente aus dem Vertrag läuft weiter, solange du lebst, und schwankt nicht.'
            : 'Garantien aus dem Vertrag zählen hier nicht extra.'}{' '}
          Dafür schwankt das Depot, aber du kommst jederzeit an das Geld.
        </li>
      </ul>
    </>
  );
}

export function Auszahlwege({ id, bav }: { id: string; bav: boolean }) {
  const { plan, heute, ui } = useApp();
  const w = auszahlwege(plan, id, ui.entnahme, heute);
  if (!w) return null;
  const beginn = plan.vorsorgen.find(v => v.id === id)!.beginn;
  const alter = (n: number) => Math.floor(beginn + n);
  const jahreText = (n: number) => `${Math.ceil(n)} ${Math.ceil(n) === 1 ? 'Jahr' : 'Jahren'}`;
  const ab = (n: number | null) =>
    n == null ? (
      'Der Einmalbetrag bringt mehr, auch wenn du 110 wirst.'
    ) : (
      <>
        Die Rente lohnt sich nach <b>{jahreText(n)}</b>. Wirst du älter als <b>{alter(n)}</b>, bringt sie mehr als das
        Geld auf einmal.
      </>
    );
  const zeile = (t: string, f: (x: Auszahlweg) => string) => (
    <tr>
      <td>{t}</td>
      <td>{f(w.rente)}</td>
      <td>{f(w.einmal)}</td>
    </tr>
  );
  return (
    <>
      <div className="sc">
        <table>
          <thead>
            <tr>
              <th />
              <th>{bav ? 'Als Rente' : 'Alles in Raten'}</th>
              <th>{bav ? 'Auf einmal' : `${nf(w.teil)} % sofort`}</th>
            </tr>
          </thead>
          <tbody>
            {zeile('Netto im Monat', x => (x.monatlich ? eur(x.monatlich) : '–'))}
            {zeile('Einmalig vor Abzügen', x => (x.einmalBrutto ? e1k(x.einmalBrutto) : '–'))}
            {zeile('Einmalig nach Abzügen', x => (x.einmalNetto ? e1k(x.einmalNetto) : '–'))}
          </tbody>
        </table>
      </div>
      {w.jahre && (
        <div className="tipp">
          <Icon name="tipp" />
          <p>
            {ab(w.jahre.ohneZins)}
            {w.jahre.ohneZins != null && (
              <>
                {' '}
                Legst du das Geld stattdessen an wie dein Depot ({nf(w.jahre.rendite, 1)} % im Jahr, nach Steuern),{' '}
                {w.jahre.angelegt == null ? (
                  'reicht es länger als bis 110.'
                ) : (
                  <>
                    erst nach <b>{jahreText(w.jahre.angelegt)}</b>, also mit {alter(w.jahre.angelegt)}.
                  </>
                )}
              </>
            )}
          </p>
        </div>
      )}
      <p className="s">
        {bav ? 'Die ganze Summe wird in einem Jahr versteuert, das treibt den Steuersatz hoch. ' : ''}In heutiger
        Kaufkraft. Umstellen kannst du das oben unter „Weitere Angaben“.
      </p>
    </>
  );
}

// Was das Guthaben im Riester-Vertrag bringt, wenn es liegen bleibt oder ins Altersvorsorgedepot umzieht
export function RiesterWege({ id }: { id: string }) {
  const { plan, heute, ui } = useApp();
  const w = riesterVergleich(plan, id, ui.entnahme, heute);
  if (!w) return null;
  const weiter = plan.vorsorgen.some(
    v => v.id === id && v.art === 'riester' && v.verwendung === 'behalten' && v.beitrag,
  );
  const besser = w.uebertragen.monatlich > w.ruhen.monatlich;
  const fett = (x: number, ja: boolean) => (ja ? <b>{eur(x)}</b> : eur(x));
  const garantiert = (x: RiesterWeg) => (x.garantiert > 0.5 ? eur(x.garantiert) : '–');
  return (
    <>
      <div className="sc">
        <table>
          <thead>
            <tr>
              <th />
              <th>Ruhen lassen</th>
              <th>Übertragen</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Guthaben zum Beginn</td>
              <td>{e1k(w.ruhen.kapital)}</td>
              <td>{e1k(w.uebertragen.kapital)}</td>
            </tr>
            <tr>
              <td>Netto im Monat</td>
              <td>{fett(w.ruhen.monatlich, !besser)}</td>
              <td>{fett(w.uebertragen.monatlich, besser)}</td>
            </tr>
            <tr>
              <td>Garantiert, vor Abzügen</td>
              <td>{garantiert(w.ruhen)}</td>
              <td>{garantiert(w.uebertragen)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="s">Gleichmäßig auf die Rente bis {w.bisAlter} verteilt, in heutiger Kaufkraft.</p>
      <h3>Warum das so ist</h3>
      <ul className="warum">
        <li>
          Angenommen sind nach Kosten <b>{nf(w.riesterRendite, 1)} %</b> im Jahr im Riester-Vertrag und{' '}
          <b>{nf(w.avdRendite, 1)} %</b> im AVD.
          {w.gleichBei != null && (
            <>
              {' '}
              Gleichauf sind beide, wenn das AVD <b>{nf(w.gleichBei, 1)} %</b> schafft.
            </>
          )}
        </li>
        <li>
          Im Riester-Vertrag sind dir zum Beginn <b>{eur(w.garantie)}</b> sicher.{' '}
          {w.uebertragen.garantiert > 0.5
            ? 'Im AVD gilt die Garantie, die du dort eingestellt hast.'
            : 'Beim Übertrag fällt das weg: Das AVD schwankt mit der Börse.'}
        </li>
        <li>
          Die Riester-Rente läuft, solange du lebst.{' '}
          {w.avdAlsRente ? 'Die Rente aus dem AVD auch.' : `Der Auszahlplan im AVD endet mit ${w.avdBis}.`}
        </li>
        {weiter && <li>Gerechnet ist nur mit dem Guthaben von heute, ohne deine weiteren Beiträge.</li>}
      </ul>
      <p className="s">Umstellen kannst du das oben bei „Was damit passieren soll“.</p>
    </>
  );
}
