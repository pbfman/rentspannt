// Entscheidungshilfen: Lohnt sich ein weiterer Euro im Vertrag oder im Depot? Einmal oder monatlich? Was kostet die bAV wirklich?
import {
  neuesAvd,
  neuesDepot,
  neuesIch,
  planBisZu,
  type Avd,
  type Betrieblich,
  type Depot,
  type Plan,
  type Riester,
} from '../daten/modell';
import { entnahmeVon } from './auftrag';
import type { Aenderung } from './heute';
import { nettoHeute, nettoKostenBav, simulationAus } from './heute';
import { gleichwert, vergleichBis } from './vorschlaege';
import { rechne } from './index';
import { gueltigeWerte, wertFuer } from '../gesetz';
import { vertragsrendite } from './annahmen';

export interface LohntZeile {
  beitrag: number;
  kostet: number;
  imVertrag: number;
  imDepot: number;
} // alles im Monat; Netto im Alter gegenüber „nichts einzahlen“
// bis: höchster Beitrag, bei dem der letzte Schritt im Vertrag mehr bringt. Renditen nach Kosten in Prozent im Jahr.
// gleichBei: So viel müsste das Depot nach Kosten bringen, damit beide Wege beim eigenen Beitrag gleichauf liegen
export interface Lohnt {
  zeilen: LohntZeile[];
  bis: number | null;
  vertragRendite: number;
  depotRendite: number;
  gleichBei: number | null;
  bisAlter: number; // so weit reicht der Vergleich
}

// Derselbe Nettobetrag fließt einmal in den Vertrag und einmal in ein Depot mit gleicher Steigerung (Vergleich über die ganze Rentenzeit, siehe gleichwert)
export function lohntSich(plan: Plan, id: string, entnahme: number, heute: string): Lohnt | null {
  const v = plan.vorsorgen.find(
    (x): x is Avd | Betrieblich => x.id === id && !x.aus && (x.art === 'avd' || x.art === 'betrieblich'),
  );
  if (!v) return null;
  const jahr = Number(heute.slice(0, 4));
  const werte = gueltigeWerte(plan.gesetz);
  const muster = plan.vorsorgen.find((x): x is Depot => x.art === 'depot' && !x.aus);
  const depot = (sparrate: number, anders: Partial<Depot> = {}) =>
    neuesDepot({
      ...(muster ?? { beginn: v.beginn }),
      id: 'vergleich-depot',
      staende: [],
      einstand: 0,
      einmalig: 0,
      pause: undefined,
      sparplaene: [],
      sparBis: null,
      freistellung: muster ? 0 : wertFuer(werte, 'sparer.pauschbetrag', jahr),
      dynamik: v.dynamik,
      sparrate,
      ...anders,
    });
  const netto = gleichwert(plan, entnahme, heute);
  const mit = (vertrag: Record<string, unknown>, insDepot: number, anders?: Partial<Depot>): Aenderung => ({
    ich: {},
    dazu: [depot(insDepot, anders)],
    vorsorgen: { [v.id]: vertrag },
  });
  const quote = v.art === 'betrieblich' ? (v.eigen ? v.zuschuss / v.eigen : wertFuer(werte, 'bav.zuschuss', 9999)) : 0;
  const beitraege = v.art === 'avd' ? [10, 30, 60, 100, 150, 200, 300] : [25, 50, 100, 150, 200, 300];
  const eigenes = v.art === 'avd' ? v.beitrag : v.eigen;
  if (eigenes > 0 && !beitraege.includes(eigenes)) {
    beitraege.push(eigenes);
    beitraege.sort((a, b) => a - b);
  }
  const felder = (x: number): Record<string, unknown> =>
    v.art === 'avd' ? { beitrag: x, erstattung: 'depot' } : { eigen: x, zuschuss: x * quote };
  const null0 = netto(mit(felder(0), 0));
  const kostetNetto = (x: number) => (v.art === 'avd' ? x : x * nettoKostenBav(plan, x, jahr));
  const zeilen = beitraege.map(x => {
    const kostet = kostetNetto(x);
    return {
      beitrag: x,
      kostet,
      imVertrag: netto(mit(felder(x), 0)) - null0,
      imDepot: netto(mit(felder(0), kostet)) - null0,
    };
  });
  let bis: number | null = null;
  let vor = { imVertrag: 0, imDepot: 0 };
  for (const z of zeilen) {
    if (z.imVertrag - vor.imVertrag >= z.imDepot - vor.imDepot) bis = z.beitrag;
    else break;
    vor = z;
  }
  const wahl = eigenes || 100;
  const kosten = depot(0).kosten;
  const gleichBei = renditeFuer(netto(mit(felder(wahl), 0)), rendite =>
    netto(mit(felder(0), kostetNetto(wahl), { rendite: rendite + kosten })),
  );
  return {
    zeilen,
    bis,
    vertragRendite: v.art === 'avd' ? v.rendite - v.kosten : vertragsrendite(v),
    depotRendite: depot(0).rendite - kosten,
    gleichBei,
    bisAlter: vergleichBis(plan, entnahme),
  };
}

// Rendite zwischen −5 und 20 %, mit der „bringt“ das Ziel trifft
function renditeFuer(ziel: number, bringt: (rendite: number) => number): number | null {
  let lo = -5;
  let hi = 20;
  if (bringt(lo) > ziel || bringt(hi) < ziel) return null;
  for (let i = 0; i < 12; i++) {
    const m = (lo + hi) / 2;
    if (bringt(m) < ziel) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

export interface RiesterWeg {
  kapital: number; // zum Beginn
  monatlich: number; // netto, als gleich bleibender Betrag über die ganze Rentenzeit
  garantiert: number; // davon im Monat garantiert, vor Abzügen
} // in heutiger Kaufkraft
export interface RiesterVergleich {
  ruhen: RiesterWeg;
  uebertragen: RiesterWeg;
  garantie: number; // Beiträge und Zulagen, die im alten Vertrag zum Beginn sicher sind, in Euro von dann
  riesterRendite: number; // nach Kosten, in Prozent im Jahr
  avdRendite: number;
  avdAlsRente: boolean;
  avdBis: number; // Ende des Auszahlplans
  gleichBei: number | null; // mit dieser Rendite nach Kosten bringt der Übertrag genauso viel
  bisAlter: number;
}
// Was das Geld, das heute im Riester-Vertrag liegt, im Alter bringt: Es bleibt dort liegen oder geht ins Altersvorsorgedepot.
// Ohne weitere Beiträge, denn die lassen sich in beiden Fällen auch woanders einzahlen.
export function riesterVergleich(plan: Plan, id: string, entnahme: number, heute: string): RiesterVergleich | null {
  const v = plan.vorsorgen.find((x): x is Riester => x.id === id && !x.aus && x.art === 'riester');
  if (!v?.staende.at(-1)?.betrag) return null;
  const eigenes = plan.vorsorgen.find((x): x is Avd => x.art === 'avd' && !x.aus);
  const avd =
    eigenes ??
    neuesAvd({
      id: 'vergleich-avd',
      beitrag: 0,
      beginn: Math.min(70, Math.max(65, v.beginn)),
      planBis: planBisZu(entnahmeVon(plan, entnahme).bis),
    });
  const mit = (riester: Record<string, unknown>, anders: Partial<Avd> = {}): Aenderung => ({
    ich: {},
    dazu: eigenes ? [] : [{ ...avd, ...anders }],
    vorsorgen: { [id]: riester, ...(eigenes ? { [avd.id]: anders } : {}) },
  });
  const ohne = { aus: true };
  const ruhen = { verwendung: 'ruhen' };
  const uebertragen = { verwendung: 'uebertragen' };
  const netto = gleichwert(plan, entnahme, heute, Math.floor(Math.min(v.beginn, avd.beginn)));
  const posten = (a: Aenderung, welcher: string) => {
    const e = rechne({ ...plan, simulationen: [simulationAus(a)] }, 'J', entnahme, heute);
    const p = e.posten.find(x => x.id === welcher);
    return { kapital: p ? p.kapital / p.kapitalIndex : 0, garantiert: p ? p.garantiert / p.kapitalIndex : 0, p };
  };
  const alt = posten(mit(ruhen), id);
  const neu = posten(mit(uebertragen), avd.id);
  const vorher = posten(mit(ohne), avd.id);
  const ohneAlles = netto(mit(ohne));
  const altMonatlich = netto(mit(ruhen)) - ohneAlles;
  return {
    ruhen: { kapital: alt.kapital, monatlich: altMonatlich, garantiert: alt.garantiert },
    uebertragen: {
      kapital: neu.kapital - vorher.kapital,
      monatlich: netto(mit(uebertragen)) - ohneAlles,
      garantiert: neu.garantiert - vorher.garantiert,
    },
    garantie: alt.p?.kapitalGarantiert ?? 0,
    riesterRendite: v.rendite - v.kosten,
    avdRendite: avd.rendite - avd.kosten,
    avdAlsRente: avd.auszahlung === 'rente',
    avdBis: avd.planBis,
    gleichBei: renditeFuer(altMonatlich, rendite => {
      const anders = { rendite: rendite + avd.kosten };
      return netto(mit(uebertragen, anders)) - netto(mit(ohne, anders));
    }),
    bisAlter: vergleichBis(plan, entnahme),
  };
}

export interface Auszahlweg {
  monatlich: number;
  einmalBrutto: number;
  einmalNetto: number;
} // in heutiger Kaufkraft
// ohneZins, angelegt: nach so vielen Jahren hat die Rente mehr gebracht als der Einmalbetrag, wenn er unverzinst liegt bzw. wie im Depot angelegt wird (nach Steuern). null: auch mit 110 nicht
export interface Bezugsjahre {
  ohneZins: number | null;
  angelegt: number | null;
  rendite: number;
}
// Rente oder Einmalbetrag (bAV) bzw. ohne oder mit dem höchsten Teilbetrag (AVD), nebeneinander. Ein Einmalbetrag bleibt hier außerhalb des Depots.
export function auszahlwege(
  plan: Plan,
  id: string,
  entnahme: number,
  heute: string,
): { rente: Auszahlweg; einmal: Auszahlweg; teil: number; jahre: Bezugsjahre | null } | null {
  const v = plan.vorsorgen.find(
    (x): x is Avd | Betrieblich => x.id === id && !x.aus && (x.art === 'avd' || x.art === 'betrieblich'),
  );
  if (!v) return null;
  const teil = v.art === 'avd' ? wertFuer(gueltigeWerte(plan.gesetz), 'avd.teilauszahlung', 9999) * 100 : 100;
  const mitWahl = (a: Record<string, unknown>) =>
    rechne(
      { ...plan, simulationen: [simulationAus({ ich: {}, dazu: [], vorsorgen: { [id]: a } })] },
      'J',
      entnahme,
      heute,
    );
  const weg = (a: Record<string, unknown>): Auszahlweg => {
    const e = mitWahl(a);
    const l = e.einmalig.find(x => x.id === id);
    return {
      monatlich: (e.posten.find(x => x.id === id)?.netto ?? 0) / e.preisindex,
      einmalBrutto: l ? l.brutto / l.preisindex : 0,
      einmalNetto: l ? l.netto / l.preisindex : 0,
    };
  };
  const rente = weg(v.art === 'avd' ? { teil: 0 } : { auszahlung: 'rente' });
  const einmal = weg(v.art === 'avd' ? { teil } : { auszahlung: 'kapital' });
  return {
    rente,
    einmal,
    teil,
    jahre: v.art === 'betrieblich' && rente.monatlich > 0 && einmal.einmalNetto > 0 ? bezugsjahre() : null,
  };

  // Jahr für Jahr in heutiger Kaufkraft: Eine feste Rente verliert mit der Inflation, ein angelegter Betrag wächst weiter
  function bezugsjahre(): Bezugsjahre {
    const e = mitWahl({ auszahlung: 'rente' });
    const depot = plan.vorsorgen.find((x): x is Depot => x.art === 'depot' && !x.aus);
    const rendite = depot ? depot.rendite - depot.kosten : 5;
    const raten = e.jahre
      .map(j => ({ alter: j.alter, x: (j.posten.find(q => q.id === id)?.netto ?? 0) / j.preisindex }))
      .filter(j => j.alter > v!.beginn && j.x > 0)
      .map(j => j.x);
    const inflation = 1 + plan.ich.inflation / 100;
    // Gewinne im Depot kosten Steuern: 25 % plus Soli, bei Aktienfonds sind 30 % frei
    const wachstum = Math.pow(
      (1 + (rendite / 100) * (1 - 0.26375 * (depot?.aktienfonds === false ? 1 : 0.7))) / inflation,
      1 / 12,
    );
    const nach = (w: number): number | null => {
      let rest = einmal.einmalNetto;
      for (let m = 0; m < (110 - v!.beginn) * 12; m++) {
        const n = Math.floor(m / 12);
        const x = raten[n] ?? raten.at(-1)! / Math.pow(inflation, n - raten.length + 1);
        rest = rest * w - x;
        if (rest <= 0) return (m + 1) / 12;
      }
      return null;
    };
    return { ohneZins: nach(1), angelegt: nach(wachstum), rendite };
  }
}

// Gegeneffekt der Entgeltumwandlung: spart heute Abgaben, senkt aber die gesetzliche Rente
export function wirkungBav(
  plan: Plan,
  id: string,
  heute: string,
): { eigen: number; kostetNetto: number; renteWeniger: number } | null {
  const v = plan.vorsorgen.find((x): x is Betrieblich => x.id === id && x.art === 'betrieblich');
  if (!v || !v.eigen) return null;
  const jahr = Number(heute.slice(0, 4));
  const rente = (a: Aenderung | null) => {
    const p = a ? { ...plan, simulationen: [simulationAus(a)] } : plan;
    const e = rechne(p, a ? 'J' : 'aktuell', plan.entnahmen[0]!.id, heute);
    return (e.posten.find(x => x.art === 'gesetzlich')?.brutto ?? 0) / e.preisindex;
  };
  const andere = plan.vorsorgen.reduce(
    (s, x) => s + (x.art === 'betrieblich' && x.id !== id && !x.aus ? x.eigen : 0),
    0,
  );
  return {
    eigen: v.eigen,
    kostetNetto: nettoHeute(plan.ich, plan, andere, jahr) - nettoHeute(plan.ich, plan, andere + v.eigen, jahr),
    renteWeniger: Math.max(
      0,
      rente({ ich: {}, dazu: [], vorsorgen: { [id]: { eigen: 0, zuschuss: v.eigen + v.zuschuss } } }) - rente(null),
    ),
  };
}

// Eine Zeile aus der Modellrechnung im Jahresbrief: angenommene Entwicklung vor Kosten in Prozent, dazu Monatsrente und Kapital zum Beginn
export interface Modellzeile {
  entwicklung: number;
  rente: number;
  kapital: number;
}
// Findet Kosten und Rentenfaktor, mit denen die App genau diese Zeile trifft. Der Brief rechnet mit gleich bleibendem Beitrag bis zum Beginn und ohne Inflation.
export function ausVertrag(
  plan: Plan,
  id: string,
  beitrag: number,
  zeile: Modellzeile,
  heute: string,
): { rentenfaktor: number; kosten: number; kapital: number; rente: number } | null {
  const v = plan.vorsorgen.find((x): x is Betrieblich => x.id === id && x.art === 'betrieblich');
  if (!v || !(zeile.kapital > 0) || !(zeile.rente > 0)) return null;
  const mit = (kosten: number, rentenfaktor = v.rentenfaktor) =>
    rechne(
      {
        ...plan,
        simulationen: [],
        ich: neuesIch({ ...plan.ich, arbeitBis: v.beginn, ereignisse: [], status: 'angestellt' }),
        vorsorgen: [
          {
            ...v,
            aus: false,
            eigen: beitrag,
            zuschuss: 0,
            dynamik: 0,
            pause: undefined,
            garantie: 0,
            mindestrente: 0,
            rentenfaktorGarantiert: 0,
            auszahlung: 'rente',
            gesamtrendite: zeile.entwicklung,
            kosten,
            rentenfaktor,
          },
        ],
      },
      'aktuell',
      plan.entnahmen[0]!.id,
      heute,
    ).posten[0]!;
  let lo = -1;
  let hi = 8;
  if (mit(lo).kapital < zeile.kapital || mit(hi).kapital > zeile.kapital) return null;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (mit(m).kapital > zeile.kapital) lo = m;
    else hi = m;
  }
  const rund = (x: number) => Math.round(x * 100) / 100;
  const kosten = rund((lo + hi) / 2);
  const rentenfaktor = rund(((zeile.rente / zeile.kapital) * 1e4) / (1 + 0.03 * (v.beginn - 67)));
  const p = mit(kosten, rentenfaktor);
  return kosten < 0 ? null : { kosten, rentenfaktor, kapital: p.kapital, rente: p.brutto };
}
