// Angaben je Vorsorge, gleich auf der Detailseite und in der Simulation.
import type { Riester, Vorsorge } from '../../daten/modell';
import { beginnMonat, bisherigeRendite, monateZwischen, rechne } from '../../rechnung';
import type { Plan, Welt } from '../../daten/modell';
import { Auf, DatumEingabe, Gruppe, InfoKnopf, Summe, Tipp } from '../bausteine/Basis';
import { Datum, Feld, Schalter, Wahl } from '../bausteine/Feld';
import { STAND } from '../felder';
import { reformAn } from '../gesetze';
import { e10, eur, jm, monatName, nf, tag, zahl } from '../format';
import { beitragVon } from '../namen';
import { lies, setze } from '../pfade';
import { useApp, useErgebnisse, useKk } from '../zustand';
import { Sparplaene } from './Sparplaene';

// Letzter Stand, bis heute hochgerechnet, genau wie in der Rechnung
export function useStandJetzt() {
  const e = useErgebnisse()('H');
  return (v: Vorsorge) => e.posten.find(p => p.id === v.id)?.standJetzt ?? v.staende.at(-1)?.betrag ?? 0;
}

function StandZeile({ z, v }: { z: string; v: Vorsorge }) {
  const { heute, setBlatt, plan } = useApp();
  const jetzt = useStandJetzt();
  const [n] = STAND[v.art]!;
  const s = v.staende.at(-1);
  if (z === 'H') {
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

function Pause({ pre, v }: { pre: string; v: Vorsorge }) {
  return (
    <>
      <Feld pfad={`${pre}.pause.jahre`} hinweis={v.pause?.jahre ? undefined : 'keine'} />
      {!!v.pause?.jahre && (
        <>
          <Feld pfad={`${pre}.pause.ab`} />
          {v.art === 'gesetzlich' ? (
            <Feld pfad={`${pre}.pauseAnteil`} />
          ) : (
            v.art !== 'riester' && <Feld pfad={`${pre}.pause.beitrag`} />
          )}
        </>
      )}
    </>
  );
}

function Rentenbeginn({ z, v }: { z: string; v: Extract<Vorsorge, { art: 'gesetzlich' }> }) {
  const { plan, heute, aendere, zeige } = useApp();
  const ergebnis = useErgebnisse();
  const kk = useKk();
  const e = ergebnis(z);
  const R = e.rente;
  const pre = `${z}.post.${v.id}`;
  if (!R) return <Feld pfad={`${pre}.beginn`} />;
  const G = R.grenzen;
  const geb = lies(plan, `${z}.ich.geburtsdatum`) as string;
  if (R.art === 'laeuft')
    return (
      <Feld
        pfad={`${pre}.beginn`}
        hinweis="Die Rente läuft schon. Der Betrag oben ist deine heutige Rente vor Abzügen."
      />
    );
  const text = !R.geht
    ? `Mit ${nf(R.versicherungsjahre)} Versicherungsjahren geht das nicht. Wir rechnen ab ${jm(R.ab)}.`
    : R.prozent < -0.01
      ? `${nf(-R.prozent, 1)} % Abschlag, für immer`
      : R.prozent > 0.01
        ? `${nf(R.prozent, 1)} % Zuschlag, für immer`
        : R.art === 'lang45'
          ? 'ohne Abschlag dank 45 Jahren'
          : 'ohne Abschlag';
  const moeglichkeiten = () => {
    const voll = (x: number) => Math.round(x * 12) / 12;
    const liste: { alter: number; titel: string; unten: (p: number) => string }[] = [];
    const prozent = (q: number) =>
      q < -0.01 ? `${nf(-q, 1)} % weniger, für immer` : q > 0.01 ? `${nf(q, 1)} % mehr, für immer` : 'ohne Abschlag';
    liste.push({
      alter: voll(G.regel),
      titel: `Mit ${jm(G.regel)}, ganz regulär`,
      unten: p => `${p < -0.01 ? prozent(p) : 'volle Rente'}, ab ${monatName(beginnMonat(geb, G.regel))}`,
    });
    if (G.lang45 < G.regel)
      liste.push({
        alter: voll(G.lang45),
        titel: `Mit ${jm(G.lang45)} nach 45 Versicherungsjahren`,
        unten: () => 'ohne Abschlag',
      });
    liste.push({ alter: voll(G.lang35), titel: `Mit ${jm(G.lang35)} nach 35 Versicherungsjahren`, unten: prozent });
    if (v.schwerbehindert)
      liste.push({ alter: voll(G.sb), titel: `Mit ${jm(G.sb)} bei Schwerbehinderung`, unten: prozent });
    liste.push({ alter: 70, titel: 'Mit 70, also später', unten: prozent });
    return (
      <>
        <div className="op">
          {liste
            .filter(o => o.alter >= e.alterHeute)
            .map(o => {
              const probe = structuredClone(plan);
              setze(probe, `${pre}.beginn`, o.alter);
              const k = ergebnisVonProbe(probe, z, heute);
              const ok = k.rente!.geht;
              const x = k.posten.find(p => p.id === v.id)!.netto;
              return (
                <button
                  type="button"
                  key={o.titel}
                  aria-pressed={Math.abs(v.beginn - o.alter) < 0.01}
                  disabled={!ok}
                  onClick={() => aendere(p => setze(p, `${pre}.beginn`, o.alter))}
                >
                  <span>
                    <b>{o.titel}</b>
                    <br />
                    <span className="s">{ok ? o.unten(k.rente!.prozent) : 'Dafür fehlen dir Versicherungsjahre'}</span>
                  </span>
                  <b>{ok ? e10(kk(x, k.preisindex)) : '–'}</b>
                </button>
              );
            })}
        </div>
        <p className="s">
          Beträge netto im Monat.
          {+geb.slice(0, 4) >= 1968 && !reformAn(plan) && (
            <>
              {' '}
              Für deinen Jahrgang sind höhere Altersgrenzen geplant, aber noch nicht beschlossen.{' '}
              <button
                type="button"
                className="kln"
                style={{ padding: 0, minHeight: 0, fontSize: 13, textDecoration: 'underline' }}
                onClick={() => zeige(u => ({ stack: [...u.stack, { p: 'neu' }] }))}
              >
                Ansehen
              </button>
            </>
          )}
        </p>
      </>
    );
  };
  return (
    <>
      <Feld pfad={`${pre}.beginn`} hinweis={text} />
      <Auf
        k={(z === 'H' ? 'mo' : 'smo') + v.id}
        art="frage"
        icon="frage"
        titel="Welche Möglichkeiten habe ich?"
        unter="Früher oder später, mit und ohne Abschlag"
      >
        {moeglichkeiten}
      </Auf>
    </>
  );
}

// Bisherige Rendite aus Beginn, Beiträgen und letztem Stand. Steht neben der Annahme, wird aber nie übernommen.
function Bisher({ v }: { v: Vorsorge }) {
  const s = v.staende.at(-1);
  const seit = 'seit' in v ? v.seit : null;
  const r = s && seit ? bisherigeRendite(beitragVon(v), monateZwischen(seit, s.am), s.betrag) : null;
  if (r == null) return null;
  return (
    <Tipp>
      Bisher rund <b>{nf(r * 100, 1)} % im Jahr</b>.{' '}
      <span className="s">
        Geschätzt aus gleichmäßigen Beiträgen seit {tag(seit!)}, Kosten schon abgezogen. Keine Prognose.
      </span>
    </Tipp>
  );
}

const ergebnisVonProbe = (p: Plan, z: string, heute: string) =>
  rechne(p, z === 'H' ? 'aktuell' : (z as Welt), 1, heute);

// tipp: Hinweis zur Einzahlung, steht gleich unter der Summe
export function Felder({ z, v, tipp }: { z: string; v: Vorsorge; tipp?: React.ReactNode }) {
  const { plan } = useApp();
  const ergebnis = useErgebnisse();
  const pre = `${z}.post.${v.id}`;
  const H = z === 'H';
  const F = (...namen: string[]) => namen.map(f => <Feld key={f} pfad={`${pre}.${f}`} />);
  const kind = (lies(plan, `${z}.ich.kinder`) as number) > 0;
  let oben: React.ReactNode;
  let unten: React.ReactNode = null;
  let inhalt = '';
  if (v.art === 'gesetzlich') {
    oben = (
      <>
        {F('rente')}
        <Rentenbeginn z={z} v={v} />
      </>
    );
    unten = (
      <>
        <Gruppe titel="Rentenbrief">
          {F('versicherungsjahre')}
          {H && F('briefJahr')}
          {H && (
            <Wahl
              pfad={`${pre}.briefHalbjahr`}
              label="Rentenbrief aus"
              info="briefdatum"
              liste={[
                ['1', '1. Halbjahr'],
                ['2', '2. Halbjahr'],
              ]}
            />
          )}
        </Gruppe>
        <Gruppe titel="Was die Rente ändert">
          <Pause pre={pre} v={v} />
          <Schalter pfad={`${pre}.schwerbehindert`} label="Schwerbehinderung (Grad 50 oder mehr)" />
          {kind && F('erziehungsjahre')}
          {F('rentenPlus')}
        </Gruppe>
      </>
    );
    inhalt = 'Versicherungsjahre, Pausen, Schwerbehinderung';
  } else if (v.art === 'betrieblich') {
    oben = (
      <>
        <StandZeile z={z} v={v} />
        <Gruppe titel="Einzahlung im Monat">
          {F('eigen', 'zuschuss')}
          <Summe text="Zusammen" wert={eur(v.eigen + v.zuschuss)} />
          {tipp}
        </Gruppe>
        <Gruppe>{F('beginn')}</Gruppe>
      </>
    );
    unten = (
      <>
        <Gruppe titel="Art der Auszahlung">
          <Wahl
            pfad={`${pre}.auszahlung`}
            label="Auszahlung als"
            liste={[
              ['rente', 'Rente'],
              ['kapital', 'Einmalbetrag'],
            ]}
          />
          {F('rentenfaktor')}
        </Gruppe>
        <Gruppe titel="Rendite und Kosten">
          <Schalter
            pfad={`${pre}.gesamtrendite`}
            label="Fondsanteil ändert sich laufend"
            info="fondsvariabel"
            wert={v.gesamtrendite != null}
            setzen={an =>
              an ? Math.round((v.fondsanteil * v.renditeFonds + (100 - v.fondsanteil) * v.renditeRest) / 10) / 10 : null
            }
          />
          {v.gesamtrendite != null ? (
            <>
              {F('gesamtrendite')}
              <Feld pfad={`${pre}.fondsanteil`} label="Zurzeit in Fonds" />
              {F('kosten')}
            </>
          ) : (
            F('fondsanteil', 'renditeFonds', 'renditeRest', 'kosten')
          )}
          {H && <Bisher v={v} />}
        </Gruppe>
        <Gruppe titel="Was garantiert ist">
          {F('garantie', 'garantiekapital', 'mindestrente', 'rentenfaktorGarantiert')}
        </Gruppe>
        <Gruppe titel="Beiträge im Lauf der Zeit">
          {F('dynamik')}
          <Pause pre={pre} v={v} />
          {H && <Datum pfad={`${pre}.seit`} label="Vertrag läuft seit" />}
        </Gruppe>
      </>
    );
    inhalt = 'Rentenfaktor, Rendite, Kosten, Garantien';
  } else if (v.art === 'depot') {
    oben = (
      <>
        <StandZeile z={z} v={v} />
        {F('sparrate', 'beginn')}
      </>
    );
    unten = (
      <>
        <Gruppe titel="Rendite und Kosten">
          {F('rendite', 'kosten')}
          {H && <Sparplaene v={v} />}
          {F('schwankung')}
          {H && <Bisher v={v} />}
        </Gruppe>
        <Gruppe titel="Sparen im Lauf der Zeit">
          {F('dynamik', 'sparBis', 'einmalig')}
          <Pause pre={pre} v={v} />
          {H && <Datum pfad={`${pre}.seit`} label="Gespart seit" />}
        </Gruppe>
        <Gruppe titel="Steuern">
          {F('einstand', 'freistellung')}
          <Schalter pfad={`${pre}.aktienfonds`} label="Aktienfonds" />
          <Schalter pfad={`${pre}.ausschuettend`} label="Ausschüttend" />
        </Gruppe>
      </>
    );
    inhalt = 'Rendite, Kosten, Sparpläne, Steuern';
  } else if (v.art === 'avd') {
    const e = ergebnis(z);
    const zulage =
      e.jahre.find(j => j.posten.some(p => p.id === v.id && p.zulage > 0))?.posten.find(p => p.id === v.id)?.zulage ??
      0;
    oben = (
      <>
        <StandZeile z={z} v={v} />
        <Gruppe titel="Einzahlung im Monat">
          {F('beitrag')}
          <div className="fe">
            <span className="la">Zulage vom Staat</span>
            <b className="fest">{eur(zulage / 12)}</b>
          </div>
          <Summe text="Zusammen" wert={eur(v.beitrag + Math.round(zulage / 12))} />
          {tipp}
        </Gruppe>
        <Gruppe>{F('beginn')}</Gruppe>
      </>
    );
    unten = (
      <>
        <Gruppe titel="Art der Auszahlung">
          <Wahl
            pfad={`${pre}.auszahlung`}
            label="Auszahlung als"
            liste={[
              ['plan', 'Auszahlplan'],
              ['rente', 'Rente'],
            ]}
          />
          {F(v.auszahlung === 'plan' ? 'planBis' : 'rentenfaktor', 'teil')}
        </Gruppe>
        <Gruppe titel="Rendite und Kosten">
          {F('rendite', 'kosten')}
          <Wahl
            pfad={`${pre}.garantie`}
            label="Garantierte Beiträge"
            info="garantie"
            liste={[
              ['0', '0 %'],
              ['80', '80 %'],
              ['100', '100 %'],
            ]}
          />
        </Gruppe>
        <Gruppe titel="Beiträge und Förderung">
          {F('dynamik')}
          <Pause pre={pre} v={v} />
          <Wahl
            pfad={`${pre}.erstattung`}
            label="Steuererstattung"
            liste={[
              ['depot', 'ins Depot legen'],
              ['ausgeben', 'ausgeben'],
            ]}
          />
          {kind && (
            <Wahl
              pfad={`${pre}.kinderzulage`}
              label="Welcher Elternteil bekommt die Kinderzulage?"
              liste={[
                ['ich', 'ich'],
                ['anderer', 'der andere'],
              ]}
            />
          )}
        </Gruppe>
      </>
    );
    inhalt = 'Auszahlplan, Rendite, Kosten, Förderung';
  } else if (v.art === 'riester') {
    const r = v as Riester;
    const behalten = r.verwendung === 'behalten';
    oben = (
      <>
        <StandZeile z={z} v={v} />
        <Wahl
          pfad={`${pre}.verwendung`}
          label="Was damit passieren soll"
          liste={[
            ['behalten', 'weiter einzahlen'],
            ['ruhen', 'ruhen lassen'],
            ['uebertragen', 'ins AVD übertragen'],
          ]}
        />
        {behalten && F('beitrag', 'zulageImJahr')}
        {r.verwendung === 'uebertragen' && F('wechselkosten')}
        {(r.verwendung !== 'uebertragen' || !plan.vorsorgen.some(x => x.art === 'avd')) && F('beginn')}
      </>
    );
    unten = (
      <>
        <Gruppe titel="Rendite und Auszahlung">{F('rendite', 'kosten', 'rentenfaktor')}</Gruppe>
        <Gruppe titel="Dein Vertrag bisher">
          {F('eingezahlt')}
          {H && <Datum pfad={`${pre}.vertragsbeginn`} label="Vertragsbeginn" />}
        </Gruppe>
        {behalten && (
          <Gruppe titel="Beiträge im Lauf der Zeit">
            <Pause pre={pre} v={v} />
          </Gruppe>
        )}
      </>
    );
    inhalt = `Rendite, Rentenfaktor, bisher eingezahlt${behalten ? ', Beitragspause' : ''}`;
  } else {
    oben = (
      <>
        {F('betrag', 'beginn')}
        <Schalter pfad={`${pre}.steuerpflichtig`} label="Muss versteuert werden" />
      </>
    );
    unten = <Gruppe titel="Dauer und Anstieg">{F('bis', 'waechst')}</Gruppe>;
    inhalt = 'Bis wann, jährlicher Anstieg';
  }
  // Was oben schon steht, zählt hier nicht mit
  const offen = H
    ? v.geschaetzt.filter(
        f => !['stand', 'rente', 'eigen', 'zuschuss', 'sparrate', 'beitrag', 'betrag', 'beginn'].includes(f),
      ).length
    : 0;
  return (
    <>
      {oben}
      {plan.einstellungen.experte ? (
        unten
      ) : (
        <Auf
          k={(H ? 'g' : 'sg') + v.id}
          art="angaben"
          icon="regler"
          titel="Weitere Angaben"
          unter={inhalt}
          marke={offen ? `${offen} geschätzt` : undefined}
        >
          {() => unten}
        </Auf>
      )}
    </>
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
