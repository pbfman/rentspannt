// Beginn der gesetzlichen Rente mit Abschlag, Zuschlag und den Möglichkeiten
import type { Vorsorge, Welt } from '../../daten/modell';
import { beginnMonat, rechne } from '../../rechnung';
import { Auf } from '../bausteine/Basis';
import { Feld } from '../bausteine/Feld';
import { e10, jm, monatName, nf } from '../format';
import { reformAn } from '../gesetze';
import { lies, setze } from '../pfade';
import { szenarioVon, useApp, useErgebnisse, useKk } from '../zustand';

export function Rentenbeginn({ z, v }: { z: Welt; v: Extract<Vorsorge, { art: 'gesetzlich' }> }) {
  const { plan, heute, ui, aendere, zeige } = useApp();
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
              const k = rechne(probe, z, szenarioVon(plan, z, ui.entnahme), heute);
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
        k={(z === 'aktuell' ? 'mo' : 'smo') + v.id}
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
