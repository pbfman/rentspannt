// Neue Gesetzeswerte mit Quelle und Wirkung, geplante Reformen und die Suche nach neuen Werten
import { useState } from 'react';
import type { Plan } from '../../daten/modell';
import { alleDateien, neuerungen, uebernimm, type Neuerung, type Wert } from '../../gesetz';
import { grenzenVon } from '../../rechnung';
import { Mehr as Aufklappen, Segment } from '../bausteine/Basis';
import { eur, nf, pm, r10, tag } from '../format';
import { RENTENREFORM, schalteEntwurf, STEUERREFORM, suche } from '../gesetze';
import { WERTE_QUELLE } from '../umgebung';
import { ergebnisVon, useApp } from '../zustand';

const NAMEN: Record<string, string> = {
  'rv.beitragsgrenze': 'Beitragsgrenze Rente',
  'rv.beitragsgrenze.knappschaft': 'Beitragsgrenze Knappschaft',
  'kv.beitragsgrenze': 'Beitragsgrenze Krankenkasse',
  'entgelt.durchschnitt': 'Durchschnittsgehalt',
  bezugsgroesse: 'Bezugsgröße',
  'bav.freibetrag': 'Freibetrag betriebliche Altersvorsorge',
  'rente.besteuerungsanteil': 'Steuerpflichtiger Teil neuer Renten',
  rentenwert: 'Rentenwert',
  'est.tarif': 'Einkommensteuer',
  'kv.zusatz': 'Zusatzbeitrag Krankenkasse',
  'kv.allgemein': 'Beitrag Krankenkasse',
  'pv.beitragssatz': 'Beitrag Pflegeversicherung',
  'rv.beitragssatz': 'Rentenbeitrag',
  'alv.beitragssatz': 'Beitrag Arbeitslosenversicherung',
  basiszins: 'Basiszins für Fonds',
  'sparer.pauschbetrag': 'Freibetrag für Kapitalerträge',
  'rente.regelalter': 'Reguläres Rentenalter',
};

const zeigeWert = (w: Wert) =>
  typeof w.wert === 'object'
    ? w.id === 'est.tarif'
      ? `Grundfreibetrag ${eur(w.wert.gfb ?? 0)}`
      : `Tabelle ${w.jahr}`
    : w.einheit === 'Anteil'
      ? `${nf((w.wert as number) * 100, 2)} %`
      : `${Number.isInteger(w.wert) ? nf(w.wert) : (w.wert as number).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${w.einheit.replace('EUR', '€').replace('/Jahr', ' im Jahr').replace('/Monat', ' im Monat')}`;

function wirkung(plan: Plan, entnahme: number, heute: string, aenderung: (p: Plan) => void) {
  const q = structuredClone(plan);
  aenderung(q);
  const a = ergebnisVon(plan, 'aktuell', entnahme, heute);
  const b = ergebnisVon(q, 'aktuell', entnahme, heute);
  return r10(a.nettoImMonat / a.preisindex) - r10(b.nettoImMonat / b.preisindex);
}

const kurzAlter = (x: number) => {
  const m = Math.round(x * 12);
  return `${Math.floor(m / 12)}${m % 12 ? ` J. ${m % 12} M.` : ''}`;
};

// Entwurf mit Schalter und Wirkung auf das eigene Ergebnis
function Entwurf({
  titel,
  schluessel: k,
  text,
  children,
  quelle,
}: {
  titel: string;
  schluessel: string[];
  text: string;
  children?: React.ReactNode;
  quelle: [string, string];
}) {
  const { plan, heute, ui, aendere } = useApp();
  const an = k.every(x => plan.gesetz.entwuerfe.includes(x));
  const d = plan.vorsorgen.length
    ? wirkung(plan, ui.entnahme, heute, p => schalteEntwurf(p, k, !an)) * (an ? 1 : -1)
    : 0;
  return (
    <div className="ka" style={{ padding: '12px 13px', display: 'grid', gap: 8 }}>
      <div className="row">
        <b>{titel}</b>
        <button
          type="button"
          className="sc2"
          role="switch"
          aria-checked={an}
          aria-label={titel}
          onClick={() => aendere(p => schalteEntwurf(p, k, !an))}
        />
      </div>
      <p className="s">{text}</p>
      {children}
      {plan.vorsorgen.length > 0 && (
        <p>
          <b>Bei dir:</b> {d ? `etwa ${pm(d)} im Monat` : 'keine Änderung'}
          {k === RENTENREFORM ? ', wenn du deinen Rentenbeginn nicht verschiebst.' : ''}
        </p>
      )}
      <a href={quelle[0]} target="_blank" rel="noopener noreferrer">
        {quelle[1]}
      </a>
    </div>
  );
}

function Rentenreform() {
  const { plan } = useApp();
  const geb = plan.ich.geburtsdatum;
  const G = (an: boolean) => {
    const p = structuredClone(plan);
    schalteEntwurf(p, RENTENREFORM, an);
    return grenzenVon(geb, p);
  };
  const a = G(false);
  const b = G(true);
  const zeilen: [string, number, number, (x: number) => string, string][] = [
    ['Reguläre Rente', a.regel, b.regel, kurzAlter, 'ca. '],
    ['Nach 45 Jahren', a.lang45, b.lang45, kurzAlter, 'ca. '],
    ['Nach 35 Jahren', a.lang35, b.lang35, kurzAlter, 'ca. '],
    ['Abschlag je Monat', a.abschlagLang35, b.abschlagLang35, x => `${nf(x, 1)} %`, ''],
  ];
  const betroffen = zeilen.some(z => Math.abs(z[1] - z[2]) > 1e-6);
  return (
    <Entwurf
      titel="Rentenreform mitrechnen"
      schluessel={RENTENREFORM}
      text="Entwurf vom 27. November 2026. Das Kabinett hat noch nicht entschieden, Einzelheiten können sich ändern."
      quelle={[
        'https://www.portal-sozialpolitik.de/uploads/sopo/pdf/2026/2026-11-27_RefE_Erstes_ASK_Umsetzungsgesetz.pdf',
        'Entwurf ansehen (Kopie des Ministeriumstexts)',
      ]}
    >
      {betroffen ? (
        <>
          <div className="sc">
            <table>
              <thead>
                <tr>
                  <th>Jahrgang {geb.slice(0, 4)}</th>
                  <th>geltend</th>
                  <th>geplant</th>
                </tr>
              </thead>
              <tbody>
                {zeilen.map(([t, x, y, f, ca]) => (
                  <tr key={t}>
                    <td>{t}</td>
                    <td>{f(x)}</td>
                    <td>
                      <b>{Math.abs(x - y) > 1e-6 ? ca + f(y) : f(y)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            <b>Warum?</b> Das Rentenalter soll ab 2032 mit der Lebenserwartung steigen, etwa ein halbes Jahr in zehn
            Jahren. Wer nach 35 Jahren früher geht, soll mehr Abschlag zahlen.
          </p>
        </>
      ) : (
        <p>Dein Jahrgang ist davon nicht betroffen.</p>
      )}
    </Entwurf>
  );
}

// Ein Wert, der sich geändert hat: vorher, nachher, was es für das eigene Ergebnis heißt
function Geaendert({ x: { w, k, an, vor }, tun }: { x: Neuerung; tun: () => void }) {
  const { plan, heute, ui } = useApp();
  const name = `${NAMEN[w.id] ?? w.id} ${w.jahr}`;
  const d = plan.vorsorgen.length
    ? wirkung(plan, ui.entnahme, heute, p => {
        if (an) p.gesetz.abgelehnt.push(k);
        else uebernimm(p.gesetz, [k]);
      }) * (an ? 1 : -1)
    : 0;
  return (
    <div className="ka" style={{ padding: '12px 13px', display: 'grid', gap: 6 }}>
      <h3>{name}</h3>
      <p>
        {zeigeWert(vor)} → <b>{zeigeWert(w)}</b>
      </p>
      <p className="s">
        {w.erklaerung}
        {w.erklaerungVon === 'ki' && ' (Erklärung von einer KI geschrieben)'}
      </p>
      {plan.vorsorgen.length > 0 && (
        <p>
          <b>Bei dir:</b> {d ? `etwa ${pm(d)} im Monat` : 'keine Änderung'}
        </p>
      )}
      <a href={w.quelle} target="_blank" rel="noopener noreferrer">
        Amtliche Quelle ansehen
      </a>
      <button
        type="button"
        className={an ? 'tx' : 'bt h v'}
        onClick={tun}
        aria-label={an ? `Mit altem Wert rechnen: ${name}` : `Übernehmen: ${name}`}
      >
        {an ? 'Mit altem Wert rechnen' : 'Übernehmen'}
      </button>
    </div>
  );
}

export function GesetzeSeite() {
  const { plan, heute, aendere, melde } = useApp();
  const [sucht, setSucht] = useState(false);
  const liste = neuerungen(plan.gesetz, heute);
  const offen = liste.filter(x => !x.an);
  const drin = liste.filter(x => x.an);
  const stand = tag(alleDateien(plan.gesetz.nachgeladen).at(-1)!.stand);
  const setze = (ids: string[], annehmen: boolean) => {
    const vorher = structuredClone(plan.gesetz);
    aendere(p => {
      if (annehmen) uebernimm(p.gesetz, ids);
      else p.gesetz.abgelehnt = [...new Set([...p.gesetz.abgelehnt, ...ids])];
      const eintrag = { am: heute, paket: annehmen ? 'übernommen' : 'abgelehnt', ids };
      p.gesetz.protokoll = [...p.gesetz.protokoll, eintrag].slice(-20);
    });
    melde(annehmen ? 'Werte übernommen.' : 'Gerechnet wird wieder mit altem Recht.', 'Rückgängig', () =>
      aendere(p => {
        p.gesetz = vorher;
      }),
    );
  };
  const suchen = async () => {
    setSucht(true);
    try {
      const { neu, trage } = await suche(plan, heute);
      aendere(trage);
      melde(neu ? 'Neue Werte gefunden. Wähle aus, was du übernehmen möchtest.' : 'Du hast schon die neuesten Werte.');
    } catch (e) {
      melde(e instanceof Error ? e.message : 'Die Suche hat nicht geklappt.');
    } finally {
      setSucht(false);
    }
  };
  return (
    <>
      {offen.length > 0 ? (
        <>
          <p className="warn">
            Dein Ergebnis rechnet mit altem Recht: {offen.length === 1 ? 'Ein Wert ist' : `${offen.length} Werte sind`}{' '}
            nicht übernommen.
          </p>
          {offen.length > 1 && (
            <button
              type="button"
              className="bt h v"
              onClick={() =>
                setze(
                  offen.map(x => x.k),
                  true,
                )
              }
            >
              Alle übernehmen
            </button>
          )}
          {offen.map(x => (
            <Geaendert key={x.k} x={x} tun={() => setze([x.k], true)} />
          ))}
          <p className="s">Stand der Werte: {stand}</p>
        </>
      ) : (
        <div className="sp">
          <h2>Alles auf neuestem Stand</h2>
          <p>Dein Ergebnis rechnet mit allen beschlossenen Werten, die die App kennt. Stand: {stand}</p>
        </div>
      )}
      {drin.length > 0 && (
        <Aufklappen
          k="uebernommen"
          titel={drin.length === 1 ? 'Zuletzt geändert: 1 Wert' : `Zuletzt geändert: ${drin.length} Werte`}
        >
          {() => (
            <>
              <p className="s">
                Schon eingerechnet. Ist sein Jahr vorbei, verschwindet ein Wert von selbst aus dieser Liste.
              </p>
              {drin.map(x => (
                <Geaendert key={x.k} x={x} tun={() => setze([x.k], false)} />
              ))}
            </>
          )}
        </Aufklappen>
      )}
      {WERTE_QUELLE ? (
        <section className="ab">
          <h2>Nach neuen Werten suchen</h2>
          <Segment
            label="Nach neuen Werten suchen"
            liste={
              [
                ['aus', 'Aus'],
                ['manuell', 'Manuell'],
                ['automatisch', 'Automatisch'],
              ] as const
            }
            wert={plan.gesetz.suche}
            wahl={k =>
              aendere(p => {
                p.gesetz.suche = k;
              })
            }
          />
          <p className="s">
            {
              {
                aus: 'Neue Werte kommen nur mit einem App-Update.',
                manuell: 'Die App sucht nur, wenn du auf den Knopf tippst.',
                automatisch:
                  'Die App sieht beim Öffnen nach, höchstens einmal in der Woche. Übernommen wird nie etwas von allein.',
              }[plan.gesetz.suche]
            }
          </p>
          {plan.gesetz.suche !== 'aus' && (
            <button type="button" className="bt v" onClick={suchen} disabled={sucht}>
              {sucht ? 'Suche läuft …' : 'Jetzt suchen'}
            </button>
          )}
          {plan.gesetz.zuletztGesucht && <p className="s">Zuletzt gesucht am {tag(plan.gesetz.zuletztGesucht)}.</p>}
        </section>
      ) : (
        <p className="s">Neue Werte kommen zurzeit mit einem App-Update.</p>
      )}
      <section className="ab">
        <h2>Geplant, noch kein Gesetz</h2>
        <Rentenreform />
        <Entwurf
          titel="Steuerreform 2027 mitrechnen"
          schluessel={STEUERREFORM}
          text="Gesetzentwurf der Bundesregierung mit höherem Grundfreibetrag und neuem Tarif. Noch nicht beschlossen."
          quelle={['https://dserver.bundestag.de/btd/21/082/2108235.pdf', 'Entwurf ansehen (Bundestag)']}
        />
      </section>
      {plan.gesetz.protokoll.length > 0 && (
        <Aufklappen k="protokoll" titel={`Verlauf (${plan.gesetz.protokoll.length})`}>
          {() => (
            <ul>
              {[...plan.gesetz.protokoll].reverse().map((u, i) => (
                <li key={i}>
                  {tag(u.am)}: {u.ids.length} {u.ids.length === 1 ? 'Wert' : 'Werte'} {u.paket}
                </li>
              ))}
            </ul>
          )}
        </Aufklappen>
      )}
    </>
  );
}
