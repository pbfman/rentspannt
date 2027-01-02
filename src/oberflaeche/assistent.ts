// Was der Assistent fragt, was er bei leeren Feldern schätzt und wie daraus ein Plan wird. Ohne Oberfläche, damit es sich testen lässt.
import { raeumeSimulationen } from '../daten/ereignisse';
import {
  leereSimulation,
  neueBetriebliche,
  neueGesetzliche,
  neuesAvd,
  neuesDepot,
  neuesIch,
  neuesRiester,
  planBisZu,
  type Plan,
  type Riester,
  type Status,
  type Vorsorge,
} from '../daten/modell';
import { alterAm, grenzenVon, nettoHeute, schaetzeRente } from '../rechnung';

export type Werte = Record<string, string | number | undefined>;
export const FELD: Record<string, [frage: string, einheit: string, hilfe?: string, info?: string]> = {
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
  aRiester: [
    'Überträgst du einen Riester-Vertrag?',
    '€ Guthaben',
    'In deiner Jahresmitteilung heißt es „Gebildetes Kapital“. Ohne Riester-Vertrag bleibt das Feld leer.',
    'uebertrag',
  ],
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
export const SCHRITTE: {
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
    felder: ['aBeitrag', 'aStand', 'aRiester'],
    tor: 'a',
    frage: 'Hast du schon ein Altersvorsorgedepot?',
    hilfe: 'Das neue, vom Staat geförderte Depot (AVD). Es startet 2027.',
  },
  { titel: 'Dein Wunsch', felder: ['wunsch', 'ret'] },
];
export const KURZFRAGE: Record<string, string> = {
  vj: 'Versicherungsjahre',
  bFaktor: 'Rentenfaktor',
  bFonds: 'Fondsanteil',
  dTer: 'Kosten',
  dDyn: 'jährliche Steigerung',
};
export const GRENZEN: Record<string, number> = {
  kinder: 8,
  kidAge: 17,
  ret: 75,
  bFonds: 100,
  vj: 50,
  pauseJ: 40,
  dTer: 5,
  dDyn: 10,
};

const umzugVon = (plan: Plan) =>
  plan.vorsorgen.find((v): v is Riester => v.art === 'riester' && v.verwendung === 'uebertragen');

// Bisherige Angaben, wenn der Assistent noch einmal läuft. Geschätztes bleibt leer, damit man es sieht.
export function anfang(plan: Plan, auchGeschaetzt = false): Werte {
  const i = plan.ich;
  const finde = <A extends Vorsorge['art']>(a: A) =>
    plan.vorsorgen.find(v => v.art === a) as Extract<Vorsorge, { art: A }> | undefined;
  const g = finde('gesetzlich');
  const b = finde('betrieblich');
  const d = finde('depot');
  const a = finde('avd');
  const r = umzugVon(plan);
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
    aRiester: r?.staende.at(-1)?.betrag || undefined,
    aRiesterD: r?.staende.at(-1)?.am,
    wunsch: i.wunsch,
    ret: i.wunschAlter,
  };
}

export interface Umstaende {
  plan: Plan;
  heute: string;
  nochmal: boolean; // mit den bisherigen Angaben, sonst fängt der Assistent leer an
  vorhanden: Werte; // bisherige Angaben samt geschätzten Werten, nur bei „nochmal“
}

// Antwort oder, wenn das Feld leer ist, die Schätzung
export function antworten(w: Werte, { plan, heute, vorhanden }: Umstaende) {
  const wert = (k: string): number | string => w[k] ?? schaetz(k);
  const zahl = (k: string) => wert(k) as number;
  const wunsch = () => {
    const ich = neuesIch({
      ...plan.ich,
      brutto: zahl('brutto'),
      kinder: zahl('kinder'),
      status: w.status === 'selbst' ? 'selbst' : 'angestellt',
    });
    const netto = nettoHeute(ich, plan, w.b ? zahl('bEigen') : 0, +heute.slice(0, 4));
    return Math.round((netto * 0.85) / 50) * 50;
  };
  const schaetzungen: Record<string, () => number | string> = {
    geb: () => `${+heute.slice(0, 4) - 35}-01-01`,
    kidAge: () => 5,
    brutto: () => 4000,
    rente: () => schaetzeRente(zahl('brutto'), plan, heute),
    vj: () => Math.max(0, alterAm(wert('geb') as string, heute) - 21),
    bStand: () => 5000,
    bEigen: () => 100,
    bAg: () => Math.round(zahl('bEigen') * 0.15),
    bFaktor: () => 27,
    bFonds: () => 50,
    dStand: () => 5000,
    dBeitrag: () => 100,
    dTer: () => 0.2,
    aBeitrag: () => 150,
    wunsch,
    ret: () => Math.ceil(grenzenVon(wert('geb') as string, plan).regel),
  };
  const schaetz = (k: string): number | string => {
    // Beim Wiederholen gilt die bisherige Schätzung weiter; die Rente folgt aber einem geänderten Gehalt
    const bisher = vorhanden[k];
    if (bisher != null && k !== 'geb' && (k !== 'rente' || wert('brutto') === plan.ich.brutto)) return bisher;
    return schaetzungen[k]?.() ?? 0;
  };
  return { wert, zahl, schaetz };
}

// Aus den Antworten wird ein Plan. fund: Verträge aus der Digitalen Rentenübersicht
export function fertigerPlan(w: Werte, u: Umstaende, fund: Vorsorge[]): Plan {
  const { plan, heute, nochmal } = u;
  const { wert, zahl } = antworten(w, u);
  const geburt = wert('geb') as string;
  const wunschAlter = Math.min(75, Math.max(50, zahl('ret')));
  const status = (w.status as Status) ?? 'angestellt';
  type Von<A extends Vorsorge['art']> = Extract<Vorsorge, { art: A }> | undefined;
  const bisher = <A extends Vorsorge['art']>(a: A) =>
    nochmal ? (plan.vorsorgen.find(x => x.art === a) as Von<A>) : undefined;
  const gefunden = <A extends Vorsorge['art']>(a: A) => fund.find(x => x.art === a) as Von<A>;

  // Beim Wiederholen bleibt alles, was der Assistent nicht fragt oder was nicht geändert wurde
  const beginn = (alt: Vorsorge | undefined, neu: number) =>
    alt && wunschAlter === plan.ich.wunschAlter ? alt.beginn : neu;
  // Leer gelassene Felder gelten als geschätzt. felder: Feld der Vorsorge → Frage im Assistenten
  const geschaetzt = (alt: Vorsorge | undefined, immer: string[], felder: Record<string, string>) => [
    ...(alt ? alt.geschaetzt.filter(g => !(g in felder)) : immer),
    ...Object.keys(felder).filter(f => w[felder[f]!] == null),
  ];
  const staende = (alt: Vorsorge | undefined, k: string) => {
    const neu = { betrag: zahl(k), am: (w[`${k}D`] as string) || heute };
    const letzter = alt?.staende.at(-1);
    if (!alt || !letzter) return [neu];
    return letzter.betrag === neu.betrag ? alt.staende : [...alt.staende.filter(q => q.am < neu.am), neu];
  };

  const posten: Vorsorge[] = [];
  if (w.g) {
    const alt = bisher('gesetzlich');
    const brief = gefunden('gesetzlich');
    const g = neueGesetzliche({
      briefJahr: +heute.slice(0, 4),
      briefHalbjahr: +heute.slice(5, 7) < 7 ? 1 : 2,
      ...alt,
      ...(brief?.rente === zahl('rente') && { briefJahr: brief.briefJahr, briefHalbjahr: brief.briefHalbjahr }),
      rente: zahl('rente'),
      versicherungsjahre: zahl('vj'),
      beginn: beginn(alt, Math.max(60, wunschAlter)),
      geschaetzt: geschaetzt(alt, [], { rente: 'rente', versicherungsjahre: 'vj' }),
    });
    // Arbeitslos oder ohne Einkommen: Bis dahin fließen weniger oder keine Beiträge
    const ohneArbeit = status === 'alg' || status === 'ohne';
    const unveraendert = nochmal && status === plan.ich.status && g.pause?.jahre === zahl('pauseJ');
    if (ohneArbeit && !unveraendert) {
      g.pause = { ab: alterAm(geburt, heute), jahre: zahl('pauseJ') || 1, beitrag: 0 };
      g.pauseAnteil = status === 'alg' ? 80 : 0;
    }
    posten.push(g);
  }
  const vertrag = gefunden('betrieblich');
  if (w.b) {
    const alt = bisher('betrieblich');
    posten.push(
      neueBetriebliche({
        ...alt,
        ...(vertrag && !alt && { name: vertrag.name }),
        eigen: zahl('bEigen'),
        zuschuss: zahl('bAg'),
        rentenfaktor: zahl('bFaktor'),
        fondsanteil: zahl('bFonds'),
        beginn: beginn(alt, Math.min(75, Math.max(62, wunschAlter))),
        staende: staende(alt, 'bStand'),
        geschaetzt: geschaetzt(alt, ['kosten'], {
          stand: 'bStand',
          eigen: 'bEigen',
          zuschuss: 'bAg',
          rentenfaktor: 'bFaktor',
          fondsanteil: 'bFonds',
        }),
      }),
    );
  }
  if (w.d) {
    const alt = bisher('depot');
    posten.push(
      neuesDepot({
        ...alt,
        sparrate: zahl('dBeitrag'),
        einstand: alt?.einstand ?? Math.round(zahl('dStand') * 0.75),
        dynamik: zahl('dDyn'),
        kosten: zahl('dTer'),
        beginn: beginn(alt, wunschAlter),
        staende: staende(alt, 'dStand'),
        geschaetzt: geschaetzt(alt, ['einstand'], { stand: 'dStand', sparrate: 'dBeitrag', kosten: 'dTer' }),
      }),
    );
  }
  if (w.a) {
    const alt = bisher('avd');
    posten.push(
      neuesAvd({
        planBis: planBisZu(plan.entnahmen[0]!.bis),
        ...alt,
        beitrag: zahl('aBeitrag'),
        beginn: beginn(alt, Math.min(70, Math.max(65, wunschAlter))),
        staende: staende(alt, 'aStand'),
        geschaetzt: geschaetzt(alt, [], { beitrag: 'aBeitrag' }),
      }),
    );
  }

  // Ein Riester-Vertrag, der ins Altersvorsorgedepot umzieht. Andere Riester-Verträge, weitere Einnahmen und zweite Verträge kennt der
  // Assistent nicht, sie bleiben beim Wiederholen erhalten.
  // Steht der Vertrag schon in der Digitalen Rentenübersicht, ist es derselbe.
  const alterUmzug = (nochmal && umzugVon(plan)) || gefunden('riester');
  const umzug =
    w.a && zahl('aRiester') > 0
      ? neuesRiester({
          beginn: Math.min(75, Math.max(60, wunschAlter)),
          ...alterUmzug,
          verwendung: 'uebertragen',
          staende: staende(alterUmzug, 'aRiester'),
        })
      : undefined;
  if (umzug) posten.push(umzug);
  const erster = (v: Vorsorge) => plan.vorsorgen.find(x => x.art === v.art)!.id === v.id;
  const uebrig = nochmal
    ? plan.vorsorgen.filter(v => (v.art === 'riester' && v.id !== umzug?.id) || v.art === 'einnahme' || !erster(v))
    : [];
  const weitere = fund.filter(
    f =>
      ((f.art === 'betrieblich' && f !== vertrag) ||
        (f.art === 'riester' && f.id !== umzug?.id) ||
        f.art === 'einnahme') &&
      !uebrig.some(v => v.name === f.name && v.art === f.art),
  );

  const neu = structuredClone(plan);
  neu.ich = {
    ...(nochmal ? plan.ich : neuesIch()),
    geburtsdatum: geburt,
    status,
    kinder: zahl('kinder'),
    alterJuengstes: Math.min(17, zahl('kidAge')),
    brutto: zahl('brutto'),
    wunsch: zahl('wunsch'),
    wunschAlter,
  };
  neu.vorsorgen = [...posten, ...uebrig, ...weitere];
  if (nochmal) {
    const da = new Set(neu.vorsorgen.map(v => v.id));
    for (const s of neu.simulationen)
      s.vorsorgen = Object.fromEntries(Object.entries(s.vorsorgen).filter(([id]) => da.has(id)));
  } else {
    neu.simulationen = [leereSimulation('A')];
    neu.entnahmen = [{ ...neu.entnahmen[0]!, ab: null }];
  }
  raeumeSimulationen(neu);
  return neu;
}
