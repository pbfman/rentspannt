// Die eine Tür zwischen Oberfläche und Rechnung.
import { lage } from '../daten/welt';
import type { Plan, Welt } from '../daten/modell';
import { auftrag, entnahmeVon } from './auftrag';
import type { Ergebnis, Posten, Spanne } from './ergebnis';
import { quantil, zufallsreihen } from './finanz';
import { rechenweg } from './rechenweg';
import { grenzenFuer } from './annahmen';
import type { Auftrag, Lauf } from './lauf';
import { laufe } from './schleife';
import { gueltigeWerte, wertFuer } from '../gesetz';
import { isoDatum } from './zeit';

export * from './ergebnis';
export { bisherigeRendite, hochgerechnet, monatszins, rateAufbrauchen, rateErhalten, spaeterWert } from './finanz';
export { grenzen, rentenart, type Grenzen } from './rente';
export { altersText, alterAm, beginnMonat, isoDatum, monateZwischen, monatVon } from './zeit';
export { lage } from '../daten/welt';
export {
  schaetzeRente,
  nettoHeute,
  nettoKostenBav,
  mitBeginn,
  type Aenderung,
  type Aufteilung,
  type BesteAufteilung,
  type Vorschlag,
} from './heute';
export { vorschlaege, besteAufteilung, gleichmaessig } from './vorschlaege';
export {
  lohntSich,
  auszahlwege,
  wirkungBav,
  ausVertrag,
  riesterVergleich,
  type Lohnt,
  type Auszahlweg,
  type Bezugsjahre,
  type Modellzeile,
  type RiesterVergleich,
  type RiesterWeg,
} from './entscheidung';
export { vertragsrendite } from './annahmen';

// Altersgrenzen einer Person, mit den gültigen Gesetzeswerten und zugeschalteten Entwürfen
export const grenzenVon = (geburt: string, plan: Pick<Plan, 'gesetz'>) =>
  grenzenFuer(geburt, gueltigeWerte(plan.gesetz));

// Gesetzeswert, der heute gilt, für Anzeige und Startwerte
export const wertHeute = (id: string, plan: Pick<Plan, 'gesetz'>, heute: string) =>
  wertFuer(gueltigeWerte(plan.gesetz), id, Number(heute.slice(0, 4)));

export const ANZAHL_VERLAEUFE = 500;
export const heuteIso = () => isoDatum(new Date());

function ergebnis(plan: Plan, a: Auftrag, r: Lauf, mitRechenweg: boolean): Ergebnis {
  const voll = r.jahre[r.vollIndex]!;
  const preis = voll.preisindex;
  // Ein übertragener Riester-Vertrag geht im AVD auf. Gibt es keines, steht er selbst für das neue.
  const ohneAvd = !a.vorsorgen.some(v => v.art === 'avd');
  const erster = a.vorsorgen.find(v => v.art === 'riester' && v.verwendung === 'uebertragen')?.id;
  const posten: Posten[] = a.vorsorgen
    .filter(v => !(v.art === 'riester' && v.verwendung === 'uebertragen') || (ohneAvd && v.id === erster))
    .map(v => {
      const z = voll.posten.find(p => p.id === v.id)!;
      const d = r.detail.get(v.id)!;
      let sicher = 0;
      if (v.art === 'gesetzlich') sicher = z.netto;
      else if ((v.art === 'betrieblich' || (v.art === 'riester' && v.garantierteRente)) && z.brutto > 0)
        sicher = z.netto * Math.min(1, d.garantiert / z.brutto);
      else if (v.art === 'einnahme') sicher = z.netto;
      const beginn =
        v.art === 'gesetzlich' && r.rente
          ? r.rente.ab
          : v.art === 'depot'
            ? (a.entnahme.ab ?? v.beginn)
            : v.art === 'avd'
              ? r.avdAb!
              : v.beginn;
      return {
        id: v.id,
        art: v.art,
        name: v.name,
        beginn: v.art === 'gesetzlich' ? beginn : Math.max(beginn, r.alterHeute),
        brutto: z.brutto,
        krankenkasse: z.krankenkasse,
        pflege: z.pflege,
        steuer: z.steuer,
        netto: z.netto,
        sicher,
        standJetzt: d.standJetzt,
        kapital: d.kapitalBeginn,
        kapitalIndex: d.beginnPreis || preis,
        kapitalGarantiert: d.garantiertKapital,
        garantiert:
          v.art === 'betrieblich' || v.art === 'riester'
            ? d.garantiert
            : d.kapitalBeginn
              ? (z.brutto * d.garantiertKapital) / d.kapitalBeginn
              : 0,
      };
    });
  // Angezeigt wird das Alter des letzten Beginns; die Beträge stammen aus dem ersten vollen Jahr danach.
  const vollAlter = posten.length
    ? Math.floor(Math.max(r.alterHeute, ...posten.map(p => p.beginn), a.ich.arbeitBis ?? 0))
    : voll.alter;
  const summe = (k: 'netto' | 'brutto' | 'steuer' | 'krankenkasse' | 'sicher') => posten.reduce((s, p) => s + p[k], 0);
  const wunsch = a.ich.wunsch * preis;
  const netto = summe('netto');
  let entnahme: Ergebnis['entnahme'] = null;
  if (r.entnahme) {
    const depotIds = new Set(a.vorsorgen.filter(v => v.art === 'depot').map(v => v.id));
    // erstes volles Entnahmejahr
    const i = r.jahre.findIndex(
      x => x.alter > r.entnahme!.ab && x.posten.some(p => depotIds.has(p.id) && p.brutto > 0),
    );
    const z = i >= 0 ? r.jahre[i]! : voll;
    const teile = z.posten.filter(p => depotIds.has(p.id));
    const f = r.entnahme.preisindex / z.preisindex;
    // Niedrigster und höchster Monatsbetrag in vollen Jahren, in heutiger Kaufkraft
    const volle = r.jahre
      .filter(x => x.alter > r.entnahme!.ab && x.alter < r.entnahme!.bis)
      .map(x => x.posten.filter(p => depotIds.has(p.id)).reduce((s, p) => s + p.netto, 0) / x.preisindex);
    entnahme = {
      ...r.entnahme,
      niedrigste: volle.length ? Math.min(...volle) : 0,
      hoechste: volle.length ? Math.max(...volle) : 0,
      monatBrutto: teile.reduce((s, p) => s + p.brutto, 0) * f,
      monatNetto: teile.reduce((s, p) => s + p.netto, 0) * f,
    };
  }
  const e: Ergebnis = {
    alterHeute: r.alterHeute,
    vollAlter,
    vollJahr: voll.jahr,
    preisindex: preis,
    nettoImMonat: netto,
    bruttoImMonat: summe('brutto'),
    steuer: summe('steuer'),
    krankenkasse: summe('krankenkasse'),
    sicher: summe('sicher'),
    wunsch,
    luecke: wunsch - netto,
    kapital: posten.reduce((s, p) => s + (p.kapital / p.kapitalIndex) * preis, 0),
    posten,
    jahre: r.jahre,
    einmalig: r.einmalig,
    rente: r.rente,
    entnahme,
    arbeitBis: r.arbeitBis,
    rechenweg: {},
    hinweise: r.hinweise,
  };
  if (mitRechenweg) e.rechenweg = rechenweg(plan, a, r, e);
  return e;
}

export function rechne(plan: Plan, welt: Welt, entnahme: number, heute: string = heuteIso()): Ergebnis {
  const a = auftrag(plan, lage(plan, welt), entnahmeVon(plan, entnahme), heute);
  return ergebnis(plan, a, laufe(a), true);
}

// Schlecht, gut und Trefferquote über alle Börsenverläufe
export function spanne(
  plan: Plan,
  welt: Welt,
  entnahme: number,
  heute: string = heuteIso(),
  anzahl = ANZAHL_VERLAEUFE,
): Spanne {
  const l = lage(plan, welt);
  const E = entnahmeVon(plan, entnahme);
  const a = auftrag(plan, l, E, heute);
  const erwartet = laufe(a);
  const M = zufallsreihen(anzahl, 160).map(z => laufe({ ...a, zufall: z }));
  const vi = erwartet.vollIndex;
  const voll = erwartet.jahre[vi]!;
  const netto = M.map(r => r.jahre[vi]!.netto);
  const wunsch = l.ich.wunsch * voll.preisindex;
  const band = (wert: (r: Lauf, i: number) => number) =>
    erwartet.jahre.map((j, i) => {
      const s = M.map(r => wert(r, i));
      return { alter: j.alter, unten: quantil(s, 0.1), oben: quantil(s, 0.9) };
    });
  const rang = netto.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]);
  const bei = (p: number) =>
    M[rang[Math.floor(p * (rang.length - 1))]![1]]!.jahre[vi]!.posten.map(q => ({ id: q.id, netto: q.netto }));
  const depotIds = new Set(l.vorsorgen.filter(v => v.art === 'depot').map(v => v.id));
  return {
    schlecht: quantil(netto, 0.1),
    gut: quantil(netto, 0.9),
    treffer: Math.round((netto.filter(x => x >= wunsch - 0.005).length / M.length) * 100),
    reicht: Math.round((M.filter(r => !r.entnahme || r.entnahme.leerAlter === null).length / M.length) * 100),
    jahre: band((r, i) => r.jahre[i]!.netto),
    kapital: band((r, i) => r.jahre[i]!.posten.reduce((s, p) => s + p.stand, 0)),
    depot: band((r, i) => r.jahre[i]!.posten.reduce((s, p) => s + (depotIds.has(p.id) ? p.stand : 0), 0)),
    postenSchlecht: bei(0.1),
    postenGut: bei(0.9),
    bruttoSchlecht: Object.fromEntries(
      voll.posten.map((p, k) => [
        p.id,
        quantil(
          M.map(r => r.jahre[vi]!.posten[k]!.brutto),
          0.1,
        ),
      ]),
    ),
    kapitalSchlecht: Object.fromEntries(
      l.vorsorgen.map(v => [
        v.id,
        quantil(
          M.map(r => {
            const d = r.detail.get(v.id)!;
            return d.beginnPreis ? d.kapitalBeginn / d.beginnPreis : 0;
          }),
          0.1,
        ),
      ]),
    ),
    kapitalBeginn: (() => {
      const k = M.map(r =>
        l.vorsorgen.reduce((s, v) => {
          const d = r.detail.get(v.id)!;
          return s + (d.beginnPreis ? d.kapitalBeginn / d.beginnPreis : 0);
        }, 0),
      );
      return { unten: quantil(k, 0.1), oben: quantil(k, 0.9) };
    })(),
    tragbar: tragbar(a),
  };
}

// Höchste feste Rate (in heutiger Kaufkraft), mit der das Depot bis zum gewählten Alter reicht
function tragbar(a: Auftrag): number {
  if (!a.vorsorgen.some(v => v.art === 'depot')) return 0;
  const reicht = (betrag: number) =>
    laufe({ ...a, entnahme: { ...a.entnahme, art: 'fest', betrag, barreserve: 0 } }).entnahme!.leerAlter === null;
  let lo = 0;
  let hi = 50_000;
  for (let k = 0; k < 24; k++) {
    const m = (lo + hi) / 2;
    if (reicht(m)) lo = m;
    else hi = m;
  }
  return lo;
}

// Höchstes Netto, bei dem das Depot genau aufgeht. Nur für die Gegenprobe zum Original.
export function hoechstesZiel(a: Auftrag): number {
  let lo = 0;
  let hi = 30_000;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (laufe({ ...a, ziel: m }).entnahme!.leerAlter !== null) hi = m;
    else lo = m;
  }
  return lo;
}
