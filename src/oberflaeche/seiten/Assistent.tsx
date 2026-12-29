// Jede Vorsorge beginnt mit „Nein“. Jedes Feld darf leer bleiben, dann schätzt die App.
import { raeumeEreignisse } from '../../daten/ereignisse';
import { useMemo, useState } from 'react';
import {
  leereSimulation,
  neueBetriebliche,
  neueGesetzliche,
  neuesAvd,
  neuesDepot,
  neuesIch,
  planBisZu,
  type Plan,
  type Status,
  type Vorsorge,
} from '../../daten/modell';
import { alterAm, beginnMonat, grenzenVon, nettoHeute, schaetzeRente } from '../../rechnung';
import { Auf, DatumEingabe, InfoKnopf, Segment } from '../bausteine/Basis';
import { STATUS } from '../felder';
import { eur, jm, monatName, nf, zahl } from '../format';
import { useApp } from '../zustand';
import type { Fund } from '../../daten/rentenuebersicht';
import { CsvImport, fundText } from './CsvImport';
import { LokalHinweis } from './Lokal';

type Werte = Record<string, string | number | undefined>;
const FELD: Record<string, [frage: string, einheit: string, hilfe?: string, info?: string]> = {
  geb: ['Wann bist du geboren?', ''],
  kinder: ['Für wie viele Kinder bekommst du Kindergeld?', ''],
  kidAge: ['Wie alt ist das jüngste Kind?', 'Jahre'],
  brutto: ['Bruttogehalt im Monat', '€', 'Steht oben auf der Gehaltsabrechnung.'],
  pauseJ: ['Wie lange voraussichtlich noch?', 'Jahre'],
  rente: [
    'Wie hoch wird deine gesetzliche Rente?',
    '€ im Monat',
    'Der letzte der drei Beträge in deinem Rentenbrief, vor Abzügen. Bekommst du sie schon, nimm den heutigen Betrag vor Abzügen.',
    'rente',
  ],
  vj: ['Versicherungsjahre bis heute', 'Jahre', 'Wichtig, wenn du früher in Rente möchtest.', 'vj'],
  bEigen: ['Dein Anteil aus dem Gehalt', '€ im Monat', 'Ohne den Zuschuss vom Arbeitgeber.', 'eigen'],
  bAg: ['Zuschuss vom Arbeitgeber', '€ im Monat', 'Kommt zu deinem Anteil dazu.', 'ag'],
  bStand: [
    'Vertragsguthaben',
    '€',
    'Steht in der jährlichen Standmitteilung, oft auch als Policenwert oder Gesamtguthaben. Nicht die Summe deiner Beiträge.',
    'standB',
  ],
  bFaktor: ['Rentenfaktor', '€ je 10.000 €', 'Steht im Versicherungsschein.', 'faktor'],
  bFonds: ['Fondsanteil', '%', '', 'fonds'],
  dBeitrag: ['Sparrate im Monat', '€'],
  dStand: ['Depotwert', '€', 'Der Gesamtwert, den deine Bank anzeigt.', 'standD'],
  dTer: ['Kosten im Jahr (TER)', '%', '', 'ter'],
  dDyn: ['Sparrate steigt im Jahr um', '%', '', 'dyn'],
  aBeitrag: ['Eigener Beitrag im Monat', '€', 'Mit 150 € gibt es die volle Zulage.', 'beitragA'],
  aStand: ['Guthaben', '€', 'Bei einem neuen Vertrag 0 €.'],
  wunsch: [
    'Wie viel möchtest du im Alter netto im Monat haben?',
    '€',
    'In heutiger Kaufkraft: Denk an die Preise von heute.',
    'wunsch',
  ],
  ret: [
    'Ab welchem Alter?',
    'Jahre',
    'Bekommst du schon Rente, trage das Alter ein, mit dem sie begann. Du kannst das später für jede Vorsorge einzeln ändern.',
  ],
};
const SCHRITTE: {
  titel: string;
  felder: string[];
  weitere?: string[];
  tor?: 'g' | 'b' | 'd' | 'a';
  frage?: string;
  hilfe?: string;
}[] = [
  { titel: 'Über dich', felder: ['geb', 'kinder', 'kidAge'] },
  { titel: 'Arbeit und Einkommen', felder: ['brutto'] },
  {
    titel: 'Gesetzliche Rente',
    felder: ['rente'],
    weitere: ['vj'],
    tor: 'g',
    frage: 'Hast du schon in die gesetzliche Rente eingezahlt?',
  },
  {
    titel: 'Betriebliche Altersvorsorge',
    felder: ['bEigen', 'bAg', 'bStand'],
    weitere: ['bFaktor', 'bFonds'],
    tor: 'b',
    frage: 'Hast du eine betriebliche Altersvorsorge?',
    hilfe: 'Zum Beispiel eine Direktversicherung oder Pensionskasse über deinen Arbeitgeber.',
  },
  {
    titel: 'Depot',
    felder: ['dBeitrag', 'dStand'],
    weitere: ['dTer', 'dDyn'],
    tor: 'd',
    frage: 'Sparst du in ein Depot fürs Alter?',
    hilfe: 'Zum Beispiel mit einem ETF-Sparplan.',
  },
  {
    titel: 'Altersvorsorgedepot',
    felder: ['aBeitrag', 'aStand'],
    tor: 'a',
    frage: 'Hast du schon ein Altersvorsorgedepot?',
    hilfe: 'Das neue, vom Staat geförderte Depot (AVD). Es startet 2027.',
  },
  { titel: 'Dein Wunsch', felder: ['wunsch', 'ret'] },
];
const KURZFRAGE: Record<string, string> = {
  vj: 'Versicherungsjahre',
  bFaktor: 'Rentenfaktor',
  bFonds: 'Fondsanteil',
  dTer: 'Kosten',
  dDyn: 'jährliche Steigerung',
};
const GRENZEN: Record<string, number> = {
  kinder: 8,
  kidAge: 17,
  ret: 75,
  bFonds: 100,
  vj: 50,
  pauseJ: 40,
  dTer: 5,
  dDyn: 10,
};

function anfang(plan: Plan, auchGeschaetzt = false): Werte {
  const i = plan.ich;
  const finde = <A extends Vorsorge['art']>(a: A) =>
    plan.vorsorgen.find(v => v.art === a) as Extract<Vorsorge, { art: A }> | undefined;
  const g = finde('gesetzlich');
  const b = finde('betrieblich');
  const d = finde('depot');
  const a = finde('avd');
  const ja = (v: Vorsorge | undefined, f: string, x: number | undefined) =>
    v && (auchGeschaetzt || !v.geschaetzt.includes(f)) ? x : undefined;
  return {
    geb: i.geburtsdatum,
    kinder: i.kinder,
    kidAge: i.alterJuengstes,
    status: i.status,
    brutto: i.brutto,
    pauseJ: g?.pause?.jahre || 1,
    g: g ? 1 : 0,
    rente: ja(g, 'rente', g?.rente),
    vj: ja(g, 'versicherungsjahre', g?.versicherungsjahre),
    b: b ? 1 : 0,
    bEigen: ja(b, 'eigen', b?.eigen),
    bAg: ja(b, 'zuschuss', b?.zuschuss),
    bStand: ja(b, 'stand', b?.staende.at(-1)?.betrag),
    bStandD: b?.staende.at(-1)?.am,
    bFaktor: ja(b, 'rentenfaktor', b?.rentenfaktor),
    bFonds: ja(b, 'fondsanteil', b?.fondsanteil),
    d: d ? 1 : 0,
    dBeitrag: ja(d, 'sparrate', d?.sparrate),
    dStand: ja(d, 'stand', d?.staende.at(-1)?.betrag),
    dStandD: d?.staende.at(-1)?.am,
    dTer: ja(d, 'kosten', d?.kosten),
    dDyn: ja(d, 'dynamik', d?.dynamik),
    a: a ? 1 : 0,
    aBeitrag: ja(a, 'beitrag', a?.beitrag),
    aStand: ja(a, 'stand', a?.staende.at(-1)?.betrag),
    aStandD: a?.staende.at(-1)?.am,
    wunsch: i.wunsch,
    ret: i.wunschAlter,
  };
}

export function Assistent() {
  const { plan, heute, ui, zeige, ersetze, melde } = useApp();
  const [i, setI] = useState(0);
  const [w, setW] = useState<Werte>(() =>
    ui.wizVoll ? anfang(plan) : { status: 'angestellt', g: 0, b: 0, d: 0, a: 0 },
  );
  // Was gerade im Feld steht. Gerechnet wird schon beim Tippen, damit beim Verlassen nichts mehr springt.
  const [roh, setRoh] = useState<Record<string, string | undefined>>({});
  const setze = (k: string, v: string | number | undefined) => setW(x => ({ ...x, [k]: v }));

  // Aus der Digitalen Rentenübersicht: Der erste betriebliche Vertrag füllt die Felder, alles Weitere kommt am Ende dazu
  const [fund, setFund] = useState<Vorsorge[]>([]);
  const ausFund = <A extends Vorsorge['art']>(a: A) =>
    fund.find(x => x.art === a) as Extract<Vorsorge, { art: A }> | undefined;
  const uebernimm = (f: Fund) => {
    setFund(f.posten);
    setW(x => {
      const n: Werte = { ...x };
      for (const p of [...f.posten].reverse()) {
        const s = p.staende[0];
        const echt = s && !p.geschaetzt.includes('stand') ? { betrag: s.betrag, am: s.am } : null;
        if (p.art === 'gesetzlich') Object.assign(n, { g: 1, rente: p.rente });
        if (p.art === 'betrieblich')
          Object.assign(n, {
            b: 1,
            bStand: echt?.betrag,
            bStandD: echt?.am,
            ...(p.geschaetzt.includes('eigen') ? {} : { bEigen: 0, bAg: 0 }),
          });
        if (p.art === 'avd') Object.assign(n, { a: 1, aStand: echt?.betrag, aStandD: echt?.am });
      }
      return n;
    });
    melde(fundText(f));
  };

  const vorhanden = useMemo(() => (ui.wizVoll ? anfang(plan, true) : {}), []); // eslint-disable-line react-hooks/exhaustive-deps
  const schaetz = (k: string): number | string => {
    // Beim Wiederholen gilt die bisherige Schätzung weiter; die Rente folgt aber einem geänderten Gehalt
    if (vorhanden[k] != null && k !== 'geb' && (k !== 'rente' || wert('brutto') === plan.ich.brutto))
      return vorhanden[k]!;
    const brutto = () => wert('brutto') as number;
    switch (k) {
      case 'geb':
        return `${+heute.slice(0, 4) - 35}-01-01`;
      case 'kinder':
        return 0;
      case 'kidAge':
        return 5;
      case 'brutto':
        return 4000;
      case 'rente':
        return schaetzeRente(brutto(), plan, heute);
      case 'vj':
        return Math.max(0, alterAm(wert('geb') as string, heute) - 21);
      case 'bStand':
        return 5000;
      case 'bEigen':
        return 100;
      case 'bAg':
        return Math.round((wert('bEigen') as number) * 0.15);
      case 'bFaktor':
        return 27;
      case 'bFonds':
        return 50;
      case 'dStand':
        return 5000;
      case 'dBeitrag':
        return 100;
      case 'dTer':
        return 0.2;
      case 'dDyn':
        return 0;
      case 'aStand':
        return 0;
      case 'aBeitrag':
        return 150;
      case 'wunsch':
        return (
          Math.round(
            (nettoHeute(
              neuesIch({
                ...plan.ich,
                brutto: brutto(),
                kinder: wert('kinder') as number,
                status: (w.status as Status) === 'selbst' ? 'selbst' : 'angestellt',
              }),
              plan,
              w.b ? (wert('bEigen') as number) : 0,
              +heute.slice(0, 4),
            ) *
              0.85) /
              50,
          ) * 50
        );
      case 'ret':
        return Math.ceil(grenzenVon(wert('geb') as string, plan).regel);
      default:
        return 0;
    }
  };
  const wert = (k: string): number | string => w[k] ?? schaetz(k);

  function fertig() {
    const v = (k: string) => wert(k) as number;
    const am = (k: string) => (w[`${k}D`] as string) || heute;
    const geschaetzt = (felder: Record<string, string>) =>
      Object.entries(felder)
        .filter(([, k]) => w[k] == null)
        .map(([f]) => f);
    const geb = wert('geb') as string;
    const alter = alterAm(geb, heute);
    const ret = Math.min(75, Math.max(50, v('ret')));
    const alt = <A extends Vorsorge['art']>(a: A) =>
      ui.wizVoll ? (plan.vorsorgen.find(x => x.art === a) as Extract<Vorsorge, { art: A }> | undefined) : undefined;
    // Beim Wiederholen bleibt alles, was der Assistent nicht fragt oder was nicht geändert wurde
    const gleichesAlter = ui.wizVoll && ret === plan.ich.wunschAlter;
    const beginn = (x: Vorsorge | undefined, neu: number) => (x && gleichesAlter ? x.beginn : neu);
    const marken = (x: Vorsorge | undefined, sonst: string[], felder: Record<string, string>) => [
      ...(x ? x.geschaetzt.filter(g => !(g in felder)) : sonst),
      ...geschaetzt(felder),
    ];
    const staende = (x: Vorsorge | undefined, k: string) => {
      const neu = { betrag: v(k), am: am(k) };
      const letzter = x?.staende.at(-1);
      if (!x || !letzter) return [neu];
      return letzter.betrag === neu.betrag ? x.staende : [...x.staende.filter(q => q.am < neu.am), neu];
    };
    const posten: Vorsorge[] = [];
    const G0 = alt('gesetzlich');
    const B0 = alt('betrieblich');
    const D0 = alt('depot');
    const A0 = alt('avd');
    const gF = ausFund('gesetzlich');
    const bF = ausFund('betrieblich');
    if (w.g)
      posten.push(
        neueGesetzliche({
          briefJahr: +heute.slice(0, 4),
          briefHalbjahr: +heute.slice(5, 7) < 7 ? 1 : 2,
          ...G0,
          ...(gF && gF.rente === v('rente') ? { briefJahr: gF.briefJahr, briefHalbjahr: gF.briefHalbjahr } : {}),
          rente: v('rente'),
          versicherungsjahre: v('vj'),
          beginn: beginn(G0, Math.max(60, ret)),
          geschaetzt: marken(G0, [], { rente: 'rente', versicherungsjahre: 'vj' }),
        }),
      );
    if (w.b)
      posten.push(
        neueBetriebliche({
          ...B0,
          ...(bF && !B0 ? { name: bF.name } : {}),
          eigen: v('bEigen'),
          zuschuss: v('bAg'),
          rentenfaktor: v('bFaktor'),
          fondsanteil: v('bFonds'),
          beginn: beginn(B0, Math.min(75, Math.max(62, ret))),
          staende: staende(B0, 'bStand'),
          geschaetzt: marken(B0, ['kosten'], {
            stand: 'bStand',
            eigen: 'bEigen',
            zuschuss: 'bAg',
            rentenfaktor: 'bFaktor',
            fondsanteil: 'bFonds',
          }),
        }),
      );
    if (w.d)
      posten.push(
        neuesDepot({
          ...D0,
          sparrate: v('dBeitrag'),
          einstand: D0?.einstand ?? Math.round(v('dStand') * 0.75),
          dynamik: v('dDyn'),
          kosten: v('dTer'),
          beginn: beginn(D0, ret),
          staende: staende(D0, 'dStand'),
          geschaetzt: marken(D0, ['einstand'], { stand: 'dStand', sparrate: 'dBeitrag', kosten: 'dTer' }),
        }),
      );
    if (w.a)
      posten.push(
        neuesAvd({
          planBis: planBisZu(plan.entnahmen[0]!.bis),
          ...A0,
          beitrag: v('aBeitrag'),
          beginn: beginn(A0, Math.min(70, Math.max(65, ret))),
          staende: staende(A0, 'aStand'),
          geschaetzt: marken(A0, [], { beitrag: 'aBeitrag' }),
        }),
      );
    const status = (w.status as Status) ?? 'angestellt';
    const g = posten.find(p => p.art === 'gesetzlich');
    if (
      g?.art === 'gesetzlich' &&
      (status === 'alg' || status === 'ohne') &&
      !(ui.wizVoll && status === plan.ich.status && g.pause?.jahre === v('pauseJ'))
    ) {
      g.pause = { ab: alter, jahre: v('pauseJ') || 1, beitrag: 0 };
      g.pauseAnteil = status === 'alg' ? 80 : 0;
    }
    // Was der Assistent nicht kennt (Riester, weitere Einnahmen), bleibt beim Wiederholen erhalten
    const uebrig = ui.wizVoll
      ? plan.vorsorgen.filter(
          x => x.art === 'riester' || x.art === 'einnahme' || plan.vorsorgen.find(y => y.art === x.art)!.id !== x.id,
        )
      : [];
    const neu: Plan = structuredClone(plan);
    neu.ich = {
      ...(ui.wizVoll ? plan.ich : neuesIch()),
      geburtsdatum: geb,
      status,
      kinder: v('kinder'),
      alterJuengstes: Math.min(17, v('kidAge')),
      brutto: v('brutto'),
      wunsch: v('wunsch'),
      wunschAlter: ret,
    };
    const weitere = fund
      .filter(x => (x !== bF && x.art === 'betrieblich') || x.art === 'riester' || x.art === 'einnahme')
      .filter(x => !uebrig.some(y => y.name === x.name && y.art === x.art));
    neu.vorsorgen = [...posten, ...uebrig, ...weitere];
    if (!ui.wizVoll) {
      neu.simulationen = [leereSimulation('A')];
      neu.entnahmen = [neu.entnahmen[0]!];
      neu.entnahmen[0]!.ab = null;
    } else
      neu.simulationen = neu.simulationen.map(s => ({
        ...s,
        vorsorgen: Object.fromEntries(
          Object.entries(s.vorsorgen).filter(([id]) => neu.vorsorgen.some(p => p.id === id)),
        ),
      }));
    raeumeEreignisse(neu);
    ersetze(neu);
    zeige({
      start: null,
      tab: 'ov',
      stack: [],
      sim: neu.simulationen[0]!.id,
      basis: 'aktuell',
      zeigS: [],
      simT: 'e',
      entT: 'e',
    });
    const n = neu.vorsorgen.reduce((s, p) => s + p.geschaetzt.length, 0);
    melde(
      n ? `Fertig. ${n} Werte sind noch geschätzt.` : 'Fertig.',
      n ? 'Ansehen' : undefined,
      n ? () => zeige(u => ({ stack: [...u.stack, { p: 'est' }] })) : undefined,
    );
  }

  const s = SCHRITTE[i]!;
  const an = !s.tor || w[s.tor] === 1;
  const pause = w.status === 'alg' || w.status === 'ohne';
  const feld = (k: string) => {
    const [frage0, einheit, hilfe0, info] = FELD[k]!;
    const frage =
      k === 'brutto' && w.status !== 'angestellt'
        ? pause
          ? 'Dein letztes oder nächstes Bruttogehalt im Monat'
          : 'Dein Gewinn im Monat, vor Steuern'
        : frage0;
    const hilfe =
      k === 'brutto' && w.status !== 'angestellt'
        ? pause
          ? 'Damit rechnen wir danach weiter.'
          : 'Ungefähr reicht.'
        : hilfe0;
    if (k === 'geb') {
      const x = w.geb as string | undefined;
      const G = x ? grenzenVon(x, plan) : null;
      return (
        <div className="sp" key={k}>
          <label htmlFor="w-geb">
            <b>{frage}</b>
          </label>
          <div className="gr">
            <DatumEingabe id="w-geb" max={heute} wert={x ?? ''} fertig={v => setze('geb', v)} />
          </div>
          <p className="s">
            {x && G
              ? `${alterAm(x, heute)} Jahre alt. Reguläre Rente mit ${jm(G.regel)}, ab ${monatName(beginnMonat(x, G.regel))}.`
              : 'Davon hängt ab, wann du in Rente gehen kannst.'}
          </p>
        </div>
      );
    }
    const x = w[k] as number | undefined;
    const fest = ['kinder', 'kidAge', 'ret'].includes(k);
    const g = schaetz(k) as number;
    return (
      <div className="sp" key={k}>
        <div className="ti">
          <label htmlFor={`w-${k}`}>
            <b>{frage}</b>
          </label>
          <InfoKnopf k={info} />
        </div>
        {hilfe && <p className="s">{hilfe}</p>}
        <div className="gr">
          <input
            id={`w-${k}`}
            inputMode="decimal"
            autoComplete="off"
            value={roh[k] ?? (x == null ? '' : nf(x, 2))}
            placeholder={nf(g, 2)}
            onChange={e => {
              const s = e.target.value;
              setRoh(r => ({ ...r, [k]: s }));
              setze(k, zahl(s, 0, GRENZEN[k] ?? 5e6) ?? undefined);
            }}
            onBlur={() => setRoh(r => ({ ...r, [k]: undefined }))}
            onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <span className="s">{einheit}</span>
        </div>
        {['bStand', 'dStand', 'aStand'].includes(k) && (
          <div className="row">
            <label className="s" htmlFor={`w-${k}D`}>
              Stand vom
            </label>
            <DatumEingabe
              style={{ width: 168 }}
              id={`w-${k}D`}
              max={heute}
              wert={(w[`${k}D`] as string) || heute}
              fertig={v => setze(`${k}D`, v)}
            />
          </div>
        )}
        {x == null && !fest && (
          <p className="s">
            Leer lassen geht auch: Dann schätzen wir {nf(g, 2)} {einheit}.
          </p>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="pg" aria-hidden="true">
        {SCHRITTE.map((_, j) => (
          <i key={j} className={j < i ? 'y' : j === i ? 'n' : ''} />
        ))}
      </div>
      <div className="row">
        <span className="s">
          Schritt {i + 1} von {SCHRITTE.length}
        </span>
        <button type="button" className="tx" onClick={() => zeige({ start: null, tab: 'vor', stack: [] })}>
          Gleich zu den Details
        </button>
      </div>
      <h2 style={{ fontSize: 26 }}>{s.titel}</h2>
      {i === 1 && (
        <>
          <p>
            <b>Was trifft gerade auf dich zu?</b>
          </p>
          <div className="g2">
            {STATUS.map(([k, t]) => (
              <button
                type="button"
                className="bt"
                key={k}
                aria-pressed={w.status === k}
                onClick={() => setze('status', k)}
              >
                {t}
              </button>
            ))}
          </div>
          {pause && (
            <>
              {feld('pauseJ')}
              <p className="s">
                {w.status === 'alg'
                  ? 'Mit Arbeitslosengeld laufen 80 % deiner Rentenbeiträge weiter.'
                  : 'In dieser Zeit fließen keine Rentenbeiträge. Zum Beispiel Elternzeit, Studium, Pflege oder Grundsicherung.'}
              </p>
            </>
          )}
        </>
      )}
      {s.tor && (
        <div className="sp">
          <p>
            <b>{s.frage}</b>
          </p>
          {s.hilfe && <p className="s">{s.hilfe}</p>}
          <Segment
            label={s.frage}
            liste={
              [
                ['1', 'Ja'],
                ['0', 'Nein'],
              ] as const
            }
            wert={w[s.tor] ? '1' : '0'}
            wahl={k => setze(s.tor!, +k)}
          />
        </div>
      )}
      {s.tor === 'g' && <CsvImport geburtsdatum={(w.geb as string | undefined) ?? null} fertig={uebernimm} />}
      {an && s.felder.filter(k => k !== 'kidAge' || (wert('kinder') as number) > 0).map(feld)}
      {s.tor === 'b' && an && (
        <p className="kl">
          Zusammen fließen <b>{eur((wert('bEigen') as number) + (wert('bAg') as number))}</b> im Monat in den Vertrag.
        </p>
      )}
      {s.weitere && an && (
        <Auf
          k={`wiz${i}`}
          art="angaben"
          icon="regler"
          titel="Weitere Angaben"
          unter={s.weitere.map(k => KURZFRAGE[k] ?? FELD[k]![0]).join(', ')}
        >
          {() => <div className="sp innen">{s.weitere!.map(feld)}</div>}
        </Auf>
      )}
      <div className="row">
        <button
          type="button"
          className="bt"
          onClick={() => {
            if (i) setI(i - 1);
            else zeige({ start: plan.vorsorgen.length ? null : 'welcome' });
          }}
        >
          Zurück
        </button>
        <button
          type="button"
          className="bt h"
          onClick={() => {
            if (i < SCHRITTE.length - 1) setI(i + 1);
            else fertig();
          }}
        >
          {i < SCHRITTE.length - 1 ? 'Weiter' : 'Ergebnis ansehen'}
        </button>
      </div>
      <LokalHinweis />
    </>
  );
}
