// Die eigene Jahresschleife. Sie nutzt vom Original nur einzelne Bausteine (Steuer, Rentenwert, AVD, Depot).
// Gerechnet wird in späteren Beträgen; die Umrechnung in heutige Kaufkraft geschieht über den Preisindex.
import {
  planBisZu,
  type Avd as AvdPosten,
  type Betrieblich,
  type Depot as DepotPosten,
  type Einnahme,
  type Entnahme,
  type Gesetzlich,
  type Ich,
  type Riester,
  type Vorsorge,
} from '../daten/modell';
import { gueltigeWerte, uebertrage, wertFuer, type Wahl, type Wert } from '../gesetz';
import { neuerKern, type Avd, type Depot, type Kern, type Steuerprofil, type Tarifjahr } from './kern';
import { istKinderlos, kirchensatz, sozialabgaben } from './abgaben';
import { hochgerechnet, rateErhalten } from './finanz';
import { grenzen, rentenart, type Grenzen, type Reform } from './rente';
import { alterAm, beginnMonat, monateZwischen, monatVon, teile } from './zeit';
import type { Einmalig, Jahr, PostenJahr, Rente } from './ergebnis';

export interface Welt0 {
  K: Kern;
  A: Record<string, unknown> & { inflation: number };
  werte: Map<string, Wert>;
  amtlich: Map<string, Wert>;
}

const P = (prozent: number) => prozent / 100;
export const LETZTES_JAHR = 2140;

// Was ein betrieblicher Vertrag im Jahr nach Kosten bringt, in Prozent
export const vertragsrendite = (p: Betrieblich) =>
  (p.gesamtrendite ?? (p.fondsanteil * p.renditeFonds + (100 - p.fondsanteil) * p.renditeRest) / 100) - p.kosten;

// Kern mit den gültigen Gesetzeswerten und den Annahmen einer Person
export function weltAufbauen(ich: Ich, wahl: Wahl, originalRenten = false): Welt0 {
  const werte = gueltigeWerte(wahl);
  const K = uebertrage(neuerKern(), werte);
  const A = {
    ...K.ASSUME,
    useDraft: false,
    inflation: P(ich.inflation),
    wageGrowth: P(ich.lohnPlus),
    indexTariff: ich.steuergrenzenWachsen,
    zusatzEigen: ich.zusatzbeitrag != null,
    zusatz: ich.zusatzbeitrag != null ? P(ich.zusatzbeitrag) : wertFuer(werte, 'kv.zusatz', 9999),
  };
  if (!originalRenten) {
    const letztes = Math.max(...Object.keys(K.SV.rw).map(Number));
    for (let j = letztes + 1; j <= LETZTES_JAHR; j++)
      K.SV.rw[j] = K.SV.rw[j - 1] * (1 + P(ich.rentenPlus ?? (j <= 2040 ? 2.8 : 2.6)));
  }
  A.basiszins = wertFuer(werte, 'basiszins', 9999);
  // Was wirklich galt, auch wenn jemand einen Wert abgelehnt hat: Mit diesem Rentenwert ist der Rentenbrief geschrieben
  return { K, A, werte, amtlich: wahl.abgelehnt.length ? gueltigeWerte({ ...wahl, abgelehnt: [] }) : werte };
}

// Gesetzeswerte eines Jahres. Beschlossene Beitragssätze gelten genau; erst danach steigen Zusatzbeitrag und Pflege
// jedes Jahr ein wenig, mit den Annahmen von Vorsorgeplan (0,03 und 0,02 Punkte).
export function jahreswerte({ K, A, werte }: Pick<Welt0, 'K' | 'A' | 'werte'>, jahr: number): Tarifjahr {
  const L = K.lawYear(jahr, A);
  const seit = (id: string) => {
    let l = 0;
    for (const w of werte.values()) if (w.id === id && w.jahr > l) l = w.jahr;
    return Math.max(0, jahr - l);
  };
  return {
    ...L,
    zus:
      (A.zusatzEigen ? (A.zusatz as number) : wertFuer(werte, 'kv.zusatz', jahr)) +
      (A.zusatzDrift as number) * seit('kv.zusatz'),
    pv: wertFuer(werte, 'pv.beitragssatz', jahr) + (A.pvDrift as number) * seit('pv.beitragssatz'),
  };
}

// Altersgrenzen nach geltendem Recht oder, wenn zugeschaltet, nach dem Entwurf der Rentenreform
export function grenzenFuer(geburt: string, werte: Map<string, Wert>, mitEntwurf = true): Grenzen {
  const da = [...werte.values()];
  const reform: Reform | null =
    mitEntwurf && ['reform.abschlagLang35', 'reform.monateJeJahrgang'].every(id => da.some(w => w.id === id))
      ? {
          abschlagLang35: wertFuer(werte, 'reform.abschlagLang35', 9999),
          monateJeJahrgang: wertFuer(werte, 'reform.monateJeJahrgang', 9999),
        }
      : null;
  return grenzen(
    geburt,
    reform,
    wertFuer(werte, 'rente.regelalter', 9999),
    wertFuer(werte, 'rente.abschlagMonat', 9999),
    wertFuer(werte, 'rente.zuschlagMonat', 9999),
  );
}

export interface Auftrag {
  ich: Ich;
  vorsorgen: Vorsorge[];
  entnahme: Entnahme;
  heute: string;
  welt: Welt0;
  referenz: { brutto: number; gehaelter: number; eigen: number }; // „Aktuell“, für die Rentenpunkte laut Rentenbrief
  zufall?: Float64Array | null;
  ziel?: number; // nur für die Gegenprobe: Netto im Monat in heutiger Kaufkraft, das Depot füllt auf
}

export interface PostenDetail {
  briefWert: number; // Rentenwert, mit dem der Rentenbrief gerechnet ist
  stand0: number;
  standJetzt: number;
  beginnPreis: number;
  garantiertKapital: number;
  einzahlungen: number;
  zulagen: number;
  kapitalBeginn: number;
  rentenfaktor: number;
  garantiert: number;
  vollBrutto: number;
  vollMonate: number;
  steuerpflichtig: number;
  punkteBrief: number;
  punkteDelta: number;
  rentenwert: number;
}

export interface Lauf {
  jahre: Jahr[];
  einmalig: Einmalig[];
  rente: Rente | null;
  detail: Map<string, PostenDetail>;
  avdAb: number | null;
  vollIndex: number;
  arbeitBis: number;
  alterHeute: number;
  hinweise: string[];
  entnahme: {
    aufEinmal: { brutto: number; steuer: number; netto: number };
    ab: number;
    kapital: number;
    preisindex: number;
    leerAlter: number | null;
    bis: number;
    verlauf: { alter: number; stand: number; preisindex: number }[];
  } | null;
  steuerVoll: { zvE: number; steuer: number; kassenbeitragRente: number };
}

interface DepotZustand {
  p: DepotPosten;
  d: Depot;
  ab: number;
  sparBis: number;
  vormerk: number;
  rate: number;
  reserve: number;
  reserveGefuellt: boolean;
  gestartet: boolean;
  start: number;
  neuRechnen: boolean;
}

const leereZeile = (id: string): PostenJahr => ({
  id,
  einzahlung: 0,
  zulage: 0,
  stand: 0,
  zufluss: 0,
  rendite: 0,
  kosten: 0,
  auszahlung: 0,
  steuerJahr: 0,
  pflege: 0,
  brutto: 0,
  krankenkasse: 0,
  steuer: 0,
  netto: 0,
});
const leeresDetail = (): PostenDetail => ({
  briefWert: 0,
  stand0: 0,
  standJetzt: 0,
  beginnPreis: 0,
  garantiertKapital: 0,
  einzahlungen: 0,
  zulagen: 0,
  kapitalBeginn: 0,
  rentenfaktor: 0,
  garantiert: 0,
  vollBrutto: 0,
  vollMonate: 0,
  steuerpflichtig: 0,
  punkteBrief: 0,
  punkteDelta: 0,
  rentenwert: 0,
});

export function laufe(a: Auftrag): Lauf {
  const {
    ich,
    vorsorgen,
    entnahme: E,
    heute,
    welt: { K, A, werte, amtlich },
  } = a;
  const h = teile(heute);
  const basisJahr = h.jahr;
  const start = monatVon(heute) + 1;
  const startJahr = Math.floor(start / 12);
  const geb = teile(ich.geburtsdatum);
  const alterHeute = alterAm(ich.geburtsdatum, heute);
  const ab = (alter: number) => beginnMonat(ich.geburtsdatum, alter);
  const inf = A.inflation;
  const preisVon = (j: number) => Math.pow(1 + inf, j - basisJahr);
  const M = (j: number, von: number, bis: number) => K.monthsIn(j, Math.max(von, start), bis);
  const hinweise: string[] = [];
  const detail = new Map<string, PostenDetail>(vorsorgen.map(v => [v.id, leeresDetail()]));
  const D = (id: string) => detail.get(id)!;

  const grv = vorsorgen.find((v): v is Gesetzlich => v.art === 'gesetzlich');
  const bavs = vorsorgen.filter((v): v is Betrieblich => v.art === 'betrieblich');
  const riester = vorsorgen.filter((v): v is Riester => v.art === 'riester');
  const einnahmen = vorsorgen.filter((v): v is Einnahme => v.art === 'einnahme');
  const depots = vorsorgen.filter((v): v is DepotPosten => v.art === 'depot');
  const avdP = vorsorgen.find((v): v is AvdPosten => v.art === 'avd');
  // Nach Alter sortiert zählt immer das jeweils letzte. Was in einem früheren Alter lag, steckt schon in den heutigen Angaben.
  const ereignisse = ich.ereignisse.filter(e => e.an && e.ab >= alterHeute).sort((x, y) => x.ab - y.ab);
  const monateSeit = (v: Vorsorge) => (v.staende.at(-1) ? monateZwischen(v.staende.at(-1)!.am, heute) : 0);
  const standVon = (v: Vorsorge) => v.staende.at(-1)?.betrag ?? 0;

  // ── Gesetzliche Rente: Beginn, Versicherungsjahre, Abschlag ──
  const g0 = grenzenFuer(ich.geburtsdatum, werte);
  const pauseFenster = (v: Vorsorge): [number, number] =>
    v.pause && v.pause.jahre > 0 ? [ab(v.pause.ab), ab(v.pause.ab + v.pause.jahre)] : [0, 0];
  const pauseMonate = (v: Vorsorge, j: number, von: number, bis: number) => {
    const [x, y] = pauseFenster(v);
    return M(j, Math.max(x, von), Math.min(y, bis));
  };
  let rente: Rente | null = null;
  // Liegt der Beginn in der Vergangenheit, läuft die Rente schon: Der eingetragene Betrag ist die heutige Bruttorente.
  const laeuftSchon = !!grv && ab(grv.beginn) < start;
  if (grv && laeuftSchon)
    rente = {
      art: 'laeuft',
      prozent: 0,
      geht: true,
      ab: grv.beginn,
      wunsch: grv.beginn,
      versicherungsjahre: grv.versicherungsjahre,
      punkte: 0,
      grenzen: g0,
    };
  else if (grv) {
    const wunsch = Math.max(grv.beginn, alterHeute);
    const arbeit = ich.arbeitBis ?? wunsch;
    const jahreBis = (alter: number) => {
      const bis = Math.min(ab(arbeit), ab(alter));
      let m = Math.max(0, bis - start);
      if (grv.pauseAnteil <= 0) {
        const [x, y] = pauseFenster(grv);
        m -= Math.max(0, Math.min(y, bis) - Math.max(x, start));
      }
      return grv.versicherungsjahre + m / 12;
    };
    let alter = wunsch;
    let r = rentenart(alter, jahreBis(alter), grv.schwerbehindert, g0);
    if (!r.geht) {
      alter = g0.regel;
      r = { ...rentenart(alter, jahreBis(alter), false, g0), geht: false };
      hinweise.push(`Gesetzliche Rente mit ${zahl(wunsch)} nicht möglich. Gerechnet wird ab ${altersText(alter)}.`);
    }
    rente = { ...r, ab: alter, wunsch, versicherungsjahre: jahreBis(alter), punkte: 0, grenzen: g0 };
  }
  const grvAb = rente ? ab(rente.ab) : Infinity;
  // Das AVD zahlt frühestens mit 65 aus, früher nur zusammen mit der gesetzlichen Rente (§ 1 Abs. 1 Nr. 2 AltZertG)
  const avdAlter = (beginn: number) => Math.max(beginn, alterHeute, Math.min(K.AVD.payMin, rente?.ab ?? K.AVD.payMin));
  if (avdP && avdAlter(avdP.beginn) > Math.max(avdP.beginn, alterHeute))
    hinweise.push(
      `Das Altersvorsorgedepot zahlt frühestens ab ${altersText(avdAlter(avdP.beginn))} aus. So ist es gerechnet.`,
    );

  // ── Beginn je Vorsorge und Ende der Arbeit ──
  const beginnVon = (v: Vorsorge) =>
    v.art === 'gesetzlich'
      ? grvAb
      : v.art === 'avd'
        ? ab(avdAlter(v.beginn))
        : v.art === 'depot'
          ? ab(Math.max(E.ab ?? v.beginn, alterHeute))
          : ab(Math.max(v.beginn, alterHeute));
  const ersterBeginn = vorsorgen.length ? Math.min(...vorsorgen.map(beginnVon)) : ab(67);
  const arbeitEnde = ich.arbeitBis != null ? ab(ich.arbeitBis) : Number.isFinite(grvAb) ? grvAb : ersterBeginn;

  // ── Zustände ──
  // Ein älterer Stand wird bis heute hochgerechnet. Beiträge zählen nur, wenn heute noch welche fließen.
  const spart = (bis: number) => Math.min(bis, arbeitEnde) > start;
  const bav = bavs.map(p => {
    const rendite = vertragsrendite(p) / 100;
    const k = hochgerechnet(standVon(p), spart(beginnVon(p)) ? p.eigen + p.zuschuss : 0, rendite, monateSeit(p));
    D(p.id).stand0 = k;
    D(p.id).standJetzt = k;
    return { p, abm: beginnVon(p), k, gezahlt: k, rente: 0, garantiert: 0, umgewandelt: false };
  });
  let avdPosten: AvdPosten | null = avdP ?? null;
  const uebertrag = riester.filter(r => r.verwendung === 'uebertragen');
  const riesterStand = (p: Riester) =>
    hochgerechnet(
      standVon(p),
      p.verwendung === 'behalten' && spart(beginnVon(p)) ? p.beitrag + p.zulageImJahr / 12 : 0,
      P(p.rendite) - P(p.kosten),
      monateSeit(p),
    );
  if (!avdPosten && uebertrag.length)
    avdPosten = {
      ...(uebertrag[0] as unknown as AvdPosten),
      art: 'avd',
      beginn: Math.min(70, Math.max(65, uebertrag[0]!.beginn)),
      beitrag: 0,
      auszahlung: 'plan',
      planBis: planBisZu(E.bis),
      teil: 0,
      rendite: 6,
      kosten: 0.5,
      garantie: 0,
      dynamik: 0,
      erstattung: 'depot',
      kinderzulage: 'ich',
      rentenfaktor: 27,
    };
  const avd: Avd | null = avdPosten ? K.makeAVD() : null;
  let avdGezahlt = 0;
  let avdRente = 0;
  let avdRenteAnteil = 1;
  let avdBegonnen = false;
  if (avd && avdPosten) {
    const gefoerdert = avdP ? Math.min(avdP.beitrag * 12, K.AVD.fMax) : 0;
    const von = avdP
      ? hochgerechnet(
          standVon(avdP),
          spart(beginnVon(avdP)) ? avdP.beitrag + K.zulageGrund(gefoerdert, K.AVD) / 12 : 0,
          P(avdP.rendite) - P(avdP.kosten),
          monateSeit(avdP),
        )
      : 0;
    if (avdP) D(avdP.id).standJetzt = von;
    avd.fv = von;
    avdGezahlt = von;
    for (const r of uebertrag) {
      const v = Math.max(0, riesterStand(r) - r.wechselkosten);
      avd.fv += v;
      avdGezahlt += v;
    }
    D(avdPosten.id).stand0 = avd.fv;
  }
  const avdAb = avdPosten ? ab(avdAlter(avdPosten.beginn)) : Infinity;
  const ries = riester
    .filter(r => r.verwendung !== 'uebertragen')
    .map(p => {
      const k = riesterStand(p);
      D(p.id).stand0 = k;
      D(p.id).standJetzt = k;
      return { p, abm: beginnVon(p), k, gezahlt: Math.max(k, p.eingezahlt), rente: 0 };
    });

  const dep: DepotZustand[] = depots.map(p => {
    const abm = beginnVon(p);
    const sparEnde = p.sparBis != null ? Math.min(ab(p.sparBis), abm) : Math.min(arbeitEnde, abm);
    const dabei = sparEnde > start ? p.sparrate : 0;
    const stand = hochgerechnet(standVon(p), dabei, P(p.rendite) - P(p.kosten), monateSeit(p));
    const wert = stand + p.einmalig;
    D(p.id).stand0 = wert;
    D(p.id).standJetzt = stand;
    const d = K.makeDepot({
      funds: [
        {
          name: p.name,
          type: p.ausschuettend ? 'dist' : 'acc',
          tf: p.aktienfonds ? wertFuer(werte, 'teilfreistellung.aktien', 9999) : 0,
          ter: P(p.kosten),
          divY: p.ausschuettend ? 0.02 : 0,
          from: startJahr,
          to: 2199,
        },
      ],
      startValue: wert,
      startCost: Math.min(wert, p.einstand + dabei * monateSeit(p) + p.einmalig),
      startYear: startJahr,
    });
    return {
      p,
      d,
      ab: abm,
      sparBis: sparEnde,
      vormerk: 0,
      rate: 0,
      reserve: 0,
      reserveGefuellt: false,
      gestartet: false,
      start: wert,
      neuRechnen: false,
    };
  });

  // Monatsrate (in Preisen des ersten Jahres), mit der die Jahresschritte genau bis „bis“ reichen:
  // Barwert aller Verkäufe zu ihren Zeitpunkten, die Rate steigt jedes Jahr mit der Inflation.
  // Eine Barreserve (in Monatsraten) bringt keinen Zins und deckt ohne Verlustjahre die letzten Raten.
  // wert: Guthaben am Tag des Beginns, wuchs: Wachstum vom Jahresanfang bis dahin, mit derselben Rendite wie danach
  const rateBisEnde = (
    wert: number,
    wuchs: number,
    rendite: number,
    j0: number,
    abm: number,
    bis: number,
    reserveMonate: number,
  ) => {
    let barwert = 0;
    let reserve = reserveMonate;
    for (let j = Math.ceil(bis / 12) - 1; j >= j0; j--) {
      const m = M(j, abm, bis);
      if (!m) continue;
      const rest0 = (12 - Math.max(0, start - j0 * 12)) / 12;
      const t = verkaufsZeitpunkt(abm, j, start);
      const zeit = j === j0 ? t * rest0 : rest0 + j - j0 - 1 + t;
      const betrag = m * Math.pow(1 + inf, j - j0);
      const gedeckt = Math.min(betrag, reserve);
      reserve -= gedeckt;
      barwert += (betrag - gedeckt) / Math.pow(1 + rendite, zeit);
    }
    const nenner = reserveMonate - reserve + wuchs * barwert;
    return nenner ? wert / nenner : wert;
  };

  // ── Zeilen ──
  const planEnde = avdPosten && avdPosten.auszahlung === 'plan' ? avdPosten.planBis : 0;
  const bisAlter = Math.max(E.bis, 95, planEnde, Math.min(105, alterHeute + 2));
  const endJahr = Math.floor(ab(bisAlter) / 12);
  const punkteJeMonat = (brutto: number, gehaelter: number, eigen: number) => {
    const j = basisJahr;
    const bbg = wertFuer(werte, 'rv.beitragsgrenze', j);
    const frei = bbg * wertFuer(werte, 'bav.svfrei', j);
    return (
      Math.min(bbg, Math.max(0, brutto * gehaelter - Math.min(eigen * 12, frei))) /
      wertFuer(werte, 'entgelt.durchschnitt', j) /
      12
    );
  };
  const eigenSumme = bavs.reduce((s, p) => s + p.eigen, 0);
  const refPunkte = punkteJeMonat(a.referenz.brutto, a.referenz.gehaelter, a.referenz.eigen);
  // Der Brief nennt Beträge mit dem Rentenwert seiner Zeit. Angenommene künftige Rentenwerte zählen hier nie.
  // Er gilt immer ab Juli: Ein Brief (oder eine laufende Rente) aus dem ersten Halbjahr rechnet noch mit dem des Vorjahrs.
  const vorJuli = laeuftSchon ? h.monat < 7 : grv?.briefHalbjahr === 1;
  const briefWert = wertFuer(
    amtlich,
    'rentenwert',
    (laeuftSchon ? basisJahr : Math.min(grv?.briefJahr ?? basisJahr, basisJahr)) - (vorJuli ? 1 : 0),
  );
  const punkteBrief = grv ? grv.rente / briefWert : 0;
  let punkteDelta = 0;
  const zfRente = rente ? 1 + rente.prozent / 100 : 1;
  // Der Rentenfreibetrag steht seit dem Jahr nach dem Beginn fest. Bei laufender Rente kennen wir nur den heutigen Betrag.
  const rentenBasis = {
    fb:
      grv && laeuftSchon && Math.floor(grvAb / 12) < startJahr
        ? grv.rente * 12 * (1 - K.LAW.besteuerungsanteil(Math.floor(grvAb / 12)))
        : (null as number | null),
  };
  // Der Rentenbrief rechnet bis zur Altersgrenze nach geltendem Recht, auch wenn der Entwurf zugeschaltet ist
  const regelAbs = rente ? ab(grenzenFuer(ich.geburtsdatum, werte, false).regel) : 0;

  const kist = kirchensatz(ich);
  const tp: Steuerprofil = { split: false, nKids: 0, kfbF: 1, kgF: 1, kist, eb24b: 0 };

  const jahre: Jahr[] = [];
  const einmalig: Einmalig[] = [];
  const vorStand = new Map([...detail].map(([id, d]) => [id, d.stand0]));
  let einmalBrutto = 0;
  let einmalSteuer = 0;
  const verlauf: { alter: number; stand: number; preisindex: number }[] = [];
  let entLeer: number | null = null;
  let entKapital = 0;
  let entPreis = 1;
  let entAbAlter = 0;
  let steuerVoll = { zvE: 0, steuer: 0, kassenbeitragRente: 0 };

  // Wann läuft alles?
  const laufend = vorsorgen.filter(
    v =>
      !(v.art === 'riester' && v.verwendung === 'uebertragen') &&
      !(v.art === 'betrieblich' && v.auszahlung === 'kapital'),
  );
  const letzterBeginn = Math.max(...laufend.map(beginnVon), ...(avdPosten ? [avdAb] : []), -Infinity);
  const vollAb = Math.max(
    Number.isFinite(letzterBeginn) ? letzterBeginn : arbeitEnde,
    Math.min(arbeitEnde, ab(75)),
    start,
  );
  const vollJahr = vollAb % 12 === 0 ? vollAb / 12 : Math.floor(vollAb / 12) + 1;

  // ── Ereignisse und Gehalt je Jahr ──
  const ereignis = <T>(alter: number, vorsorge: string | undefined, art: string, sonst: T) => {
    let w: number | T = sonst;
    for (const e of ereignisse) if (e.art === art && e.vorsorge === vorsorge && alter >= e.ab) w = e.wert;
    return w;
  };
  const ruhtMit = (alter: number, id: string) =>
    ereignisse.some(e => e.art === 'ruhen' && e.vorsorge === id && alter >= e.ab);
  const gehaltFaktor = (j: number) => {
    let f =
      Math.pow(1 + P(ich.gehaltPlus), j - basisJahr) *
      ((ereignis(j - geb.jahr, undefined, 'arbeitszeit', ich.arbeitszeit) as number) / (ich.arbeitszeit || 100));
    for (const e of ereignisse) if (e.art === 'gehalt' && j - geb.jahr >= e.ab) f *= 1 + P(e.wert);
    return f;
  };

  // ── Rentenpunkte gegenüber dem Rentenbrief ──
  // Sie stehen beim Beginn der Rente fest. Wer vor der Regelaltersgrenze geht, dem fehlen die restlichen Jahre von Anfang an.
  if (grv && !laeuftSchon)
    for (let j = startJahr; j <= Math.floor(Math.max(grvAb, regelAbs) / 12); j++) {
      const alter = j - geb.jahr;
      const bis = Math.min(arbeitEnde, grvAb);
      const pauseM = pauseMonate(grv, j, 0, bis);
      const arbeitsM = Math.max(0, M(j, 0, bis) - pauseMonate(grv, j, 0, bis));
      // Entwicklung des eigenen Gehalts verschiebt die Punkte nicht, nur Änderungen (Ereignisse, Simulation) tun es.
      const faktor = gehaltFaktor(j) / Math.pow(1 + P(ich.gehaltPlus), j - basisJahr);
      // Nur was in diesem Jahr wirklich umgewandelt wird, kostet Punkte: nicht in Pausen, ruhend oder nach dem Beginn
      const arbeitsMonate = M(j, 0, bis);
      const eigenIst = arbeitsMonate
        ? bavs.reduce((s, p) => {
            if (ruhtMit(alter, p.id)) return s;
            const m = M(j, 0, Math.min(beginnVon(p), bis));
            const pm = Math.min(m, pauseMonate(p, j, 0, Math.min(beginnVon(p), bis)));
            const gesamt = p.eigen + p.zuschuss;
            const anteil = gesamt ? p.eigen / gesamt : 0;
            return (
              s +
              (ereignis(alter, p.id, 'sparrate', gesamt) as number) * anteil * (m - pm) +
              (p.pause?.beitrag ?? 0) * anteil * pm
            );
          }, 0) / arbeitsMonate
        : 0;
      const ist = ich.status === 'selbst' ? 0 : punkteJeMonat(ich.brutto * faktor, ich.gehaelter, eigenIst);
      const normal = ich.status === 'selbst' ? 0 : punkteJeMonat(ich.brutto, ich.gehaelter, eigenSumme);
      // Kindererziehungszeit bis zum dritten Geburtstag des jüngsten Kindes, zusammen höchstens bis zur Beitragsgrenze
      if (grv.erziehungsjahre > 0 && ich.kinder > 0) {
        const m = M(j, 0, Math.min(grvAb, start + Math.max(0, 3 - ich.alterJuengstes) * 12));
        const hoechstens =
          wertFuer(werte, 'rv.beitragsgrenze', basisJahr) / wertFuer(werte, 'entgelt.durchschnitt', basisJahr) / 12;
        punkteDelta +=
          ((m * grv.erziehungsjahre) / 3) *
          Math.max(0, Math.min(wertFuer(werte, 'rente.kindererziehung', 9999), hoechstens - (arbeitsM ? ist : 0)));
      }
      punkteDelta += ist * arbeitsM + normal * P(grv.pauseAnteil) * pauseM - refPunkte * M(j, 0, regelAbs);
    }

  for (let j = startJahr; j <= Math.max(endJahr, vollJahr); j++) {
    const alter = j - geb.jahr;
    const preis = preisVon(j);
    const L = jahreswerte(a.welt, j);
    const n = j - basisJahr;
    const z = a.zufall ? a.zufall[Math.min(n, a.zufall.length - 1)]! : null;
    // Im ersten Jahr zählen nur die restlichen Monate: Rendite und Basiszins gelten anteilig
    const restMonate = M(j, 0, Infinity);
    const teilJahr = restMonate / 12;
    const imRest = (r: number, kosten: number) =>
      teilJahr === 1 ? r : Math.pow(Math.max(0.01, 1 + r - kosten), teilJahr) - 1 + kosten;
    const boerse = (r: number, schwankung: number) => (z === null ? r : (1 + r) * Math.exp(schwankung * z) - 1);
    const zeile = new Map<string, PostenJahr>(vorsorgen.map(v => [v.id, leereZeile(v.id)]));
    if (avdPosten && !zeile.has(avdPosten.id)) zeile.set(avdPosten.id, leereZeile(avdPosten.id));
    const monate = new Map<string, number>();
    const ev = <T>(vorsorge: string | undefined, art: string, sonst: T) => ereignis(alter, vorsorge, art, sonst);
    const ruht = (id: string) => ruhtMit(alter, id);
    const einmalDazu = (id: string) =>
      ereignisse.reduce(
        (s, e) =>
          s +
          (e.art === 'einmalzahlung' &&
          e.vorsorge === id &&
          (e.ab === alter || (j === startJahr && e.ab === alterHeute))
            ? e.wert
            : 0),
        0,
      );

    // ── Arbeit ──
    const arbeitM = K.monthsIn(j, 0, arbeitEnde); // ganzes Jahr, auch vor heute: die Steuer gilt für das Jahr
    const gehaltF = gehaltFaktor(j);
    const bruttoMonat = ich.status === 'ohne' ? 0 : ich.brutto * gehaltF;
    const lohn =
      ich.status === 'alg' || ich.status === 'ohne'
        ? grv?.pause && pauseMonate(grv, j, 0, arbeitEnde) >= arbeitM
          ? 0
          : (ich.brutto * gehaltF * ich.gehaelter * arbeitM) / 12
        : (bruttoMonat * ich.gehaelter * arbeitM) / 12;

    // ── Gesetzliche Rente ──
    let grvBrutto = 0;
    if (grv && rente) {
      const punkte = Math.max(0, punkteBrief + punkteDelta);
      grvBrutto = M(j, grvAb, Infinity) ? K.grvYear(punkte, zfRente, j, Math.max(grvAb, start), A) : 0;
      if (grvBrutto) {
        monate.set(grv.id, M(j, grvAb, Infinity));
        zeile.get(grv.id)!.brutto = grvBrutto;
      }
    }

    // ── Betriebliche Altersvorsorge ──
    let bavBrutto = 0;
    let bavKapital = 0;
    const bavLumps: { id: string; wert: number }[] = [];
    for (const s of bav) {
      const { p } = s;
      const id = p.id;
      const Z = zeile.get(id)!;
      if (!s.umgewandelt) {
        const bis = Math.min(s.abm, arbeitEnde);
        const m = Math.max(0, M(j, 0, bis));
        const pm = Math.min(m, pauseMonate(p, j, 0, bis));
        const gesamt = ruht(id)
          ? 0
          : (ev(id, 'sparrate', (p.eigen + p.zuschuss) * Math.pow(1 + P(p.dynamik), n)) as number);
        const c = gesamt * (m - pm) + (p.pause && !ruht(id) ? p.pause.beitrag : 0) * pm + einmalDazu(id);
        const f = P(p.fondsanteil);
        const r =
          f * boerse(P(p.gesamtrendite ?? p.renditeFonds), 0.16) +
          (1 - f) * P(p.gesamtrendite ?? p.renditeRest) -
          P(p.kosten);
        const anteil = M(j, 0, s.abm) / 12;
        s.k = s.k * Math.pow(Math.max(0.01, 1 + r), anteil) + c * (1 + (r * anteil) / 2);
        s.gezahlt += c;
        Z.einzahlung = c;
        D(id).einzahlungen += c;
        if (M(j, s.abm, Infinity)) {
          const boden = P(p.garantie) * s.gezahlt;
          const wert = Math.max(s.k, boden);
          const alterAb = Math.max(p.beginn, alterHeute);
          const faktor = p.rentenfaktor * (1 + 0.03 * (alterAb - 67));
          // Die Mindestrente aus dem Vertrag gilt für das Garantiekapital aus dem Vertrag; bei anderen Beiträgen ändert sie sich mit
          const faktorG =
            Math.max(p.rentenfaktorGarantiert, p.garantiekapital > 0 ? (p.mindestrente / p.garantiekapital) * 1e4 : 0) *
            (1 + 0.03 * (alterAb - 67));
          s.umgewandelt = true;
          D(id).kapitalBeginn = wert;
          D(id).beginnPreis = preis;
          D(id).garantiertKapital = boden;
          Z.auszahlung = wert;
          D(id).rentenfaktor = faktor;
          if (p.auszahlung === 'kapital') {
            bavKapital += wert;
            bavLumps.push({ id, wert });
            s.rente = 0;
          } else {
            s.garantiert = (boden / 1e4) * faktorG;
            s.rente = Math.max((wert / 1e4) * faktor, s.garantiert);
            D(id).garantiert = s.garantiert;
          }
          s.k = 0;
        }
        Z.stand = s.k;
      }
      const m = M(j, s.abm, Infinity);
      if (s.umgewandelt && s.rente && m) {
        Z.brutto = s.rente * m;
        bavBrutto += Z.brutto;
        monate.set(id, m);
      }
    }

    // ── Riester (behalten oder ruhen lassen) ──
    let riesterBrutto = 0;
    for (const s of ries) {
      const { p } = s;
      const id = p.id;
      const Z = zeile.get(id)!;
      if (M(j, 0, s.abm)) {
        const m =
          p.verwendung === 'behalten' && !ruht(id)
            ? M(j, 0, Math.min(s.abm, arbeitEnde)) - pauseMonate(p, j, 0, Math.min(s.abm, arbeitEnde))
            : 0;
        const c = Math.max(0, m) * ((ev(id, 'sparrate', p.beitrag) as number) + p.zulageImJahr / 12) + einmalDazu(id);
        const r = P(p.rendite) - P(p.kosten);
        const anteil = M(j, 0, s.abm) / 12;
        s.k = s.k * Math.pow(1 + r, anteil) + c * (1 + (r * anteil) / 2);
        s.gezahlt += c;
        Z.einzahlung = c;
        D(id).einzahlungen += c;
        Z.stand = s.k;
      }
      const m = M(j, s.abm, Infinity);
      if (m) {
        if (!s.rente) {
          const wert = Math.max(s.k, s.gezahlt);
          s.rente = (wert / 1e4) * p.rentenfaktor;
          D(id).kapitalBeginn = wert;
          D(id).beginnPreis = preis;
          D(id).garantiertKapital = s.gezahlt;
          D(id).garantiert = (s.gezahlt / 1e4) * p.rentenfaktor;
          D(id).rentenfaktor = p.rentenfaktor;
          s.k = 0;
          Z.stand = 0;
          Z.auszahlung = wert;
        }
        Z.brutto = s.rente * m;
        riesterBrutto += Z.brutto;
        monate.set(id, m);
      }
    }

    // ── Altersvorsorgedepot ──
    let avdBrutto = 0;
    let avdSteuerpflichtig = 0;
    let avdLump = 0;
    let avdLumpSt = 0;
    let avdFoerderbar = 0;
    let avdZulage = 0;
    if (avd && avdPosten) {
      const p = avdPosten;
      const id = p.id;
      const Z = zeile.get(id)!;
      const kosten = P(p.kosten);
      const r = imRest(boerse(P(p.rendite), 0.16), kosten);
      // Beginnt die Auszahlung mitten im Jahr, wächst das Guthaben bis dahin und der Rest danach, jeder Teil für seine Monate
      const anfang = Math.max(start, j * 12);
      const sparTeil = Math.min(1, Math.max(0, avdAb - anfang) / restMonate);
      const teil = (anteil: number) =>
        anteil === 1 ? r : Math.pow(Math.max(0.01, 1 + r - kosten), anteil) - 1 + kosten;
      const bis = Math.min(avdAb, arbeitEnde);
      const von = 2027 * 12;
      const m0 = Math.max(0, M(j, von, bis));
      const pm = Math.min(m0, pauseMonate(p, j, von, bis));
      const rate = ruht(id) ? 0 : (ev(id, 'sparrate', p.beitrag * Math.pow(1 + P(p.dynamik), n)) as number);
      const c = Math.min(
        K.AVD.einMax,
        rate * (m0 - pm) + (p.pause && !ruht(id) ? p.pause.beitrag : 0) * pm + einmalDazu(id),
      );
      const gefoerdert = Math.min(c, K.AVD.fMax);
      if (c > 0) {
        const alterKind = ich.alterJuengstes + n;
        const kinder = p.kinderzulage === 'ich' && alterKind < 18 ? ich.kinder : 0;
        const foerderung = ich.avdFoerderungBis == null || j <= ich.avdFoerderungBis;
        const zulage = foerderung
          ? K.zulageGrund(gefoerdert, K.AVD) +
            (gefoerdert >= K.AVD.minEigen ? kinder * Math.min(gefoerdert, K.AVD.kindMax) : 0)
          : 0;
        avd.startAbs ??= Math.max(j * 12, start);
        K.avdSaveYear(
          avd,
          teil(sparTeil),
          kosten,
          gefoerdert,
          c - gefoerdert,
          zulage,
          M(j, von, bis) / (2 * sparTeil * restMonate),
        );
        avdGezahlt += c + zulage;
        Z.einzahlung = c;
        Z.zulage = zulage;
        D(id).einzahlungen += c;
        D(id).zulagen += zulage;
        if (foerderung) {
          avdFoerderbar = gefoerdert;
          avdZulage = zulage;
        }
      } else if (sparTeil > 0) K.avdGrowPaid(avd, teil(sparTeil), kosten, 0, 0);
      const ende = ab(p.planBis);
      const mA = p.auszahlung === 'plan' ? M(j, avdAb, ende) : M(j, avdAb, Infinity);
      let gezahlt = 0;
      // Beiträge ohne Förderung: vom Gewinn ist nach zwölf Jahren und ab 62 nur die Hälfte steuerpflichtig (§ 22 Nr. 5 Satz 2 c EStG)
      const zahlAb = Math.max(avdAb, j * 12, start);
      const halb =
        avd.startAbs != null &&
        zahlAb - avd.startAbs >= wertFuer(werte, 'avd.haelfteNachJahren', 9999) * 12 &&
        zahlAb >= ab(wertFuer(werte, 'avd.haelfteAbAlter', 9999));
      if (M(j, avdAb, Infinity) && !avdBegonnen) {
        avdBegonnen = true;
        const wert = K.avdValue(avd);
        const boden = P(p.garantie) * avdGezahlt;
        if (boden > wert) avd.fv += boden - wert;
        D(id).kapitalBeginn = K.avdValue(avd);
        D(id).beginnPreis = preis;
        D(id).garantiertKapital = boden;
        const t = K.avdWithdraw(avd, K.avdValue(avd) * Math.min(P(p.teil), K.AVD.teilMax), halb);
        avdLump = t.gross;
        avdLumpSt = t.taxable;
        Z.auszahlung += t.gross;
        if (p.auszahlung === 'rente') {
          const rest = K.avdValue(avd);
          avdRenteAnteil = rest ? (avd.fv + avd.uv * ertragsanteil(werte, avdAlter(p.beginn))) / rest : 1; // Rente aus Beiträgen ohne Förderung: nur der Ertragsanteil
          D(id).rentenfaktor = p.rentenfaktor * (1 + 0.03 * (avdAlter(p.beginn) - 67));
          avdRente = (rest / 1e4) * D(id).rentenfaktor;
          Z.auszahlung += rest;
          avd.fv = 0;
          avd.uv = 0;
          avd.uCost = 0;
        }
      }
      if (p.auszahlung === 'plan' && mA) {
        const rest = ende - Math.max(avdAb, j * 12, start);
        const w = K.avdWithdraw(avd, rest <= mA ? K.avdValue(avd) : (K.avdValue(avd) * mA) / rest, halb);
        gezahlt = w.gross;
        Z.auszahlung += w.gross;
        avdBrutto = w.gross;
        avdSteuerpflichtig = w.taxable;
      } else if (p.auszahlung === 'rente' && mA) {
        avdBrutto = avdRente * mA;
        avdSteuerpflichtig = avdBrutto * avdRenteAnteil;
      }
      if (sparTeil < 1) K.avdGrowPaid(avd, teil(1 - sparTeil), kosten, gezahlt, 0.5);
      if (mA && avdBrutto) {
        Z.brutto = avdBrutto;
        monate.set(id, mA);
      }
      Z.stand = K.avdValue(avd);
    }

    // ── Weitere Einnahmen ──
    let einSt = 0;
    for (const p of einnahmen) {
      const m = M(j, ab(Math.max(p.beginn, alterHeute)), p.bis != null ? ab(p.bis) : Infinity);
      if (!m) continue;
      const v = p.betrag * Math.pow(1 + P(p.waechst), n) * m;
      const Z = zeile.get(p.id)!;
      Z.brutto = v;
      if (p.steuerpflichtig) einSt += v;
      monate.set(p.id, m);
    }

    // ── Kranken- und Pflegeversicherung ──
    const mR = grv ? M(j, grvAb, Infinity) : 0;
    const pvRente = L.pv + (istKinderlos(ich, j) ? K.SV.pvKinderlos : 0);
    const kvVoll = K.SV.kvGen + L.zus;
    // Privat Versicherte zahlen ihren Beitrag, sobald sie nicht mehr arbeiten, gleich woher das Einkommen kommt
    const ruhestandM = M(j, Math.min(arbeitEnde, grvAb), Infinity);
    let kvGrv = 0;
    let kvBav = 0;
    let kvLump = 0;
    let kvPrivat = 0;
    let pflegeGrv = 0;
    let pflegeBav = 0;
    if (ich.kvAlter === 'privat') {
      kvPrivat = Math.max(0, ich.pkvBeitrag * preis * ruhestandM - (grvBrutto * kvVoll) / 2);
    } else {
      kvGrv = Math.min(grvBrutto, L.bbgKV) * (kvVoll / 2 + pvRente);
      pflegeGrv = Math.min(grvBrutto, L.bbgKV) * pvRente;
      const mB = Math.max(0, ...bav.map(s => (s.rente ? M(j, s.abm, Infinity) : 0)));
      const frei = (L.bez / 240) * mB;
      const pflichtig = Math.min(bavBrutto, Math.max(0, L.bbgKV - grvBrutto));
      if (pflichtig > frei) {
        kvBav = (pflichtig - frei) * kvVoll + pflichtig * pvRente;
        pflegeBav = pflichtig * pvRente;
      }
      // Einmalbetrag: zehn Jahre lang mit je 1/120 im Monat, hier sofort in einer Summe abgezogen
      if (bavKapital) {
        const monat = bavKapital / 120;
        const fb = L.bez / 240;
        if (monat > fb) kvLump = ((monat - fb) * kvVoll + monat * pvRente) * 120;
      }
    }

    // ── Einkommensteuer ──
    const sozial = sozialabgaben(K, L, ich, werte, lohn, arbeitM).abziehbar;
    const grvSt =
      grvBrutto && rentenBasis.fb != null && teilJahr < 1
        ? Math.max(0, grvBrutto - rentenBasis.fb * teilJahr)
        : grvBrutto
          ? K.taxablePension(grvBrutto, Math.floor(grvAb / 12), j, rentenBasis)
          : 0;
    const versorgung = grvBrutto || bavBrutto || avdBrutto || riesterBrutto;
    const sonder = K.LAW.pausch.sonderausg / 2;
    const lohnZvE = Math.max(0, lohn - (lohn ? L.anPausch : 0)) - sozial;
    const renteSt = grvSt + bavBrutto + avdSteuerpflichtig + riesterBrutto + einSt;
    const zvE = Math.max(
      0,
      lohnZvE + renteSt - (versorgung ? K.LAW.pausch.rentnerWK : 0) - sonder - kvGrv - kvBav - (renteSt ? kvPrivat : 0),
    );
    const zvELohn = Math.max(0, lohnZvE - sonder);
    const stAlles = K.incomeTax(zvE, L, tp).total;
    // Läuft die Rente schon und beginnt die Rechnung mitten im Jahr, gilt der Steuersatz des ganzen Jahres
    const aufJahr = teilJahr < 1 && !lohn ? 1 / teilJahr : 1;
    const stRente =
      renteSt > 0
        ? Math.max(
            0,
            (aufJahr === 1
              ? stAlles
              : K.incomeTax(
                  Math.max(
                    0,
                    (renteSt - kvGrv - kvBav - kvPrivat) * aufJahr - (versorgung ? K.LAW.pausch.rentnerWK : 0) - sonder,
                  ),
                  L,
                  tp,
                ).total) - K.incomeTax(zvELohn, L, tp).total,
          ) / aufJahr
        : 0;
    const verteile = (id: string, anteil: number) => {
      if (renteSt > 0) zeile.get(id)!.steuer += (stRente * anteil) / renteSt;
    };
    if (grv && grvBrutto) {
      verteile(grv.id, grvSt);
      zeile.get(grv.id)!.krankenkasse = kvGrv;
      zeile.get(grv.id)!.pflege = pflegeGrv;
    }
    for (const s of bav) {
      const Z = zeile.get(s.p.id)!;
      if (s.rente && Z.brutto) {
        verteile(s.p.id, Z.brutto);
        Z.krankenkasse = (kvBav * Z.brutto) / bavBrutto;
        Z.pflege = (pflegeBav * Z.brutto) / bavBrutto;
      }
    }
    for (const s of ries) if (zeile.get(s.p.id)!.brutto) verteile(s.p.id, zeile.get(s.p.id)!.brutto);
    if (avdPosten && avdBrutto) verteile(avdPosten.id, avdSteuerpflichtig);
    for (const p of einnahmen)
      if (p.steuerpflichtig && zeile.get(p.id)!.brutto) verteile(p.id, zeile.get(p.id)!.brutto);

    // ── Steuervorteil im AVD über die Zulage hinaus ──
    let erstattung = 0;
    if (avdFoerderbar && avdPosten?.erstattung === 'depot') {
      const basisZvE = Math.max(0, zvE);
      erstattung = Math.max(
        0,
        K.incomeTax(basisZvE, L, tp).total -
          K.incomeTax(Math.max(0, basisZvE - avdFoerderbar - avdZulage), L, tp).total -
          avdZulage,
      );
    }

    // ── Einmalbeträge ──
    let zuflussDepot = erstattung;
    // Alle Einmalbeträge eines Jahres werden zusammen versteuert, jeder trägt seinen Anteil
    const lumps = [
      ...bavLumps.map(l => ({
        id: l.id,
        brutto: l.wert,
        steuerpflichtig: l.wert,
        kasse: (kvLump * l.wert) / bavKapital,
      })),
      ...(avdLump && avdPosten ? [{ id: avdPosten.id, brutto: avdLump, steuerpflichtig: avdLumpSt, kasse: 0 }] : []),
    ];
    const lumpSt = lumps.reduce((s, l) => s + l.steuerpflichtig, 0);
    const lumpSteuer = lumpSt ? K.incomeTax(zvE + lumpSt, L, tp).total - stAlles : 0;
    for (const l of lumps) {
      const steuer = lumpSt ? (lumpSteuer * l.steuerpflichtig) / lumpSt : 0;
      const netto = l.brutto - steuer - l.kasse;
      const insDepot = dep.length > 0;
      einmalig.push({
        id: l.id,
        name: vorsorgen.find(v => v.id === l.id)?.name ?? '',
        alter,
        preisindex: preis,
        brutto: l.brutto,
        steuer,
        krankenkasse: l.kasse,
        netto,
        insDepot,
      });
      if (insDepot) {
        zuflussDepot += netto;
        dep[0]!.neuRechnen = dep[0]!.gestartet;
      }
    }

    // ── Depots ──
    const basiszins = L.basiszins * teilJahr;
    const pauschbetrag = Math.min(
      ich.verheiratet ? 2000 : 1000,
      dep.reduce((s, x) => s + x.p.freistellung, 0),
    );
    const satz = ich.kapSteuerAb != null && j >= ich.kapSteuerAb ? P(ich.kapSteuerSatz) : K.LAW.abgSt;
    const kapSatz = (satz / (1 + satz * kist)) * (1 + K.LAW.soliKap + kist);
    interface Plan1 {
      s: DepotZustand;
      rendite: number;
      verlust: boolean; // seit dem Beginn der Entnahme fällt der Kurs in diesem Jahr
      kurs: (t: number) => number; // Kurs nach dem Anteil t des Jahres, der Jahresanfang ist 1
      sparen: number;
      verkauf: number;
      gezahlt: number;
      mE: number;
      mS: number;
      wunsch: number;
      extra: number;
      einmal: number;
      direkt: number;
      sofort: number;
      tSofort: number;
    }
    const plaene: Plan1[] = dep.map((s, i) => {
      const { p } = s;
      const id = p.id;
      const entM = M(j, s.ab, Infinity);
      const inEntnahme = entM > 0;
      // Das Szenario gilt ab dem Beginn der Entnahme. Beginnt sie mitten im Jahr, wächst das Depot bis dahin wie bisher.
      const kosten = P(p.kosten);
      const vorher = inEntnahme ? Math.max(0, s.ab - Math.max(start, j * 12)) / restMonate : 1;
      const seit = j - Math.floor(s.ab / 12);
      const schwach = E.boerse === 'schwach' && seit >= 0 && seit < E.schwachJahre;
      // Der Crash kommt im gewählten Alter, frühestens im ersten Jahr der Entnahme
      const crash = E.boerse === 'crash' && j === Math.max(geb.jahr + E.crashAlter, Math.floor(s.ab / 12));
      const faktor = (rendite: number, anteil: number) =>
        anteil > 0 ? Math.pow(Math.max(0.01, 1 + boerse(rendite, P(p.schwankung)) - kosten), anteil * teilJahr) : 1;
      // Der Crash ist ein einmaliger Verlust, er trifft auch in einem angebrochenen Jahr ganz
      const bisher = faktor(P(p.rendite), vorher);
      const imAlter = schwach ? P(E.schwachRendite) : P(E.rendite ?? p.rendite);
      const danach = crash ? 1 - P(E.crash) : faktor(imAlter, 1 - vorher);
      const r = bisher * danach - 1 + kosten;
      const mS = Math.max(0, M(j, 0, s.sparBis) - pauseMonate(p, j, 0, s.sparBis));
      const pm = Math.min(M(j, 0, s.sparBis), pauseMonate(p, j, 0, s.sparBis));
      const rate = ruht(id) ? 0 : (ev(id, 'sparrate', p.sparrate * Math.pow(1 + P(p.dynamik), n)) as number);
      const sparen = rate * mS + (p.pause && !ruht(id) ? p.pause.beitrag : 0) * pm;
      const extra = einmalDazu(id) + (i === 0 ? zuflussDepot : 0);
      return {
        s,
        rendite: r,
        verlust: crash || boerse(imAlter, P(p.schwankung)) < -1e-9,
        kurs: t =>
          t < vorher
            ? Math.pow(bisher, t / vorher)
            : bisher * Math.pow(danach, vorher < 1 ? (t - vorher) / (1 - vorher) : 0),
        sparen,
        verkauf: 0,
        gezahlt: 0,
        mE: 0,
        mS,
        wunsch: 0,
        extra,
        einmal: 0,
        direkt: 0,
        sofort: 0,
        tSofort: 0,
      };
    });

    // Geplante Entnahme je Depot
    const anteile = plaene.map(q => K.depotValue(q.s.d));
    const summe = anteile.reduce((x, y) => x + y, 0);
    plaene.forEach((q, i) => {
      const s = q.s;
      const endeAbs = ab(Math.max(E.bis, alterHeute + 1));
      const mE = E.art === 'aufbrauchen' ? M(j, s.ab, endeAbs) : M(j, s.ab, Infinity);
      q.mE = mE;
      if (!mE || a.ziel != null) return;
      const g = P(E.rendite ?? s.p.rendite) - P(s.p.kosten);
      const gVorher = P(s.p.rendite) - P(s.p.kosten);
      const real = (1 + g) / (1 + inf) - 1;
      // Beginnt die Entnahme mitten im Jahr, zählt das Guthaben an diesem Tag: mit den Sparraten und dem Wachstum bis dahin
      const bisBeginn = s.gestartet ? 0 : Math.max(0, s.ab - Math.max(start, j * 12)) / 12;
      const wuchs = Math.pow(1 + gVorher, bisBeginn);
      let wert = (K.depotValue(s.d) + q.extra) * wuchs + q.sparen * Math.pow(1 + gVorher, bisBeginn / 2);
      const anteil = summe ? anteile[i]! / summe : 1 / plaene.length;
      let einmal = 0;
      if (!s.gestartet) {
        s.gestartet = true;
        s.neuRechnen = true;
        entKapital += wert;
        entPreis = preis;
        entAbAlter = Math.max(E.ab ?? s.p.beginn, alterHeute);
        D(s.p.id).kapitalBeginn = wert;
        D(s.p.id).beginnPreis = preis;
        // Alles auf einmal: Verkauf des ganzen Depots im ersten Jahr der Entnahme
        const ganz = K.depotValue(s.d);
        const auf = K.depotSell(s.d, ganz, 'newestFirst', true).taxable + ganz * (wuchs - 1) * (1 - s.d.funds[0]!.tf);
        einmalBrutto += wert;
        einmalSteuer += K.kapTax(auf, 0, L, zvE, tp, A, pauschbetrag, stAlles, kapSatz).tax;
        einmal = Math.min(wert, E.einmal * preis * anteil);
        wert -= einmal;
        q.einmal = einmal;
        if (E.art === 'fest' || E.art === 'leitplanken') s.rate = E.betrag * anteil;
        s.start = wert;
      }
      const wertReal = wert / preis;
      if (s.neuRechnen && E.art === 'aufbrauchen')
        s.rate =
          rateBisEnde(wert + s.reserve, Math.pow(1 + g, bisBeginn), g, j, s.ab, endeAbs, 12 * E.barreserve) / preis;
      if (E.art === 'erhalten' && s.neuRechnen)
        s.rate = rateErhalten(wertReal + s.reserve / preis, real) / (1 + 12 * E.barreserve * rateErhalten(1, real));
      if (E.art === 'prozent') s.rate = (wertReal * P(E.prozent)) / 12;
      if (E.art === 'leitplanken') {
        const quote = wertReal ? (s.rate * 12) / wertReal : Infinity;
        const quote0 = s.start ? (E.betrag * anteil * 12) / (s.start / entPreis) : 0;
        if (!s.neuRechnen && quote > quote0 * 1.2) s.rate *= 0.9;
        else if (!s.neuRechnen && quote < quote0 * 0.8) s.rate *= 1.1;
        s.rate = Math.min(E.obergrenze * anteil, Math.max(E.untergrenze * anteil, s.rate));
      }
      s.neuRechnen = false;
      q.wunsch = s.rate * preis * mE;
      // Barreserve: einmal zu Beginn aus dem Depot genommen, in schlechten Jahren zuerst verbraucht
      if (E.barreserve > 0 && !s.reserveGefuellt) {
        s.reserveGefuellt = true;
        s.reserve = Math.min(wert, s.rate * 12 * preis * E.barreserve);
        einmal += s.reserve;
        wert -= s.reserve;
      }
      // Verfügbar ist der Wert zum Zeitpunkt des Verkaufs und was im selben Jahr zufließt
      // Einmalentnahme und Reserve gehen am ersten Tag der Entnahme heraus, die Raten im Mittel zur Mitte der Zahlungsmonate.
      const t0 = (bisBeginn * 12) / restMonate;
      const t = verkaufsZeitpunkt(s.ab, j, start);
      const zugang = q.extra + q.sparen;
      q.sofort = Math.min(einmal, K.depotValue(s.d) * q.kurs(t0));
      q.tSofort = t0;
      const imDepot = Math.max(0, K.depotValue(s.d) - q.sofort / q.kurs(t0)) * q.kurs(t);
      const direktSofort = Math.min(einmal - q.sofort, zugang);
      const frei = imDepot + zugang - direktSofort;
      // In Verlustjahren zuerst aus der Reserve, sonst erst, wenn das Depot nicht mehr reicht
      const ausReserve = Math.min(s.reserve, q.verlust ? q.wunsch : Math.max(0, q.wunsch - frei));
      const ausDepot = Math.min(q.wunsch - ausReserve, frei);
      s.reserve -= ausReserve;
      const ratenVerkauf = Math.min(ausDepot, imDepot);
      q.verkauf = q.sofort + ratenVerkauf;
      q.direkt = direktSofort + ausDepot - ratenVerkauf;
      q.gezahlt = ausReserve + ausDepot;
      if (q.wunsch - q.gezahlt > q.wunsch * 0.02 && entLeer === null && ab(alter + 1) < endeAbs) entLeer = alter;
    });

    // Steuer auf Depotgewinne, gemeinsam für alle Depots
    const kap = (verkaeufe: number[]) => {
      let pflichtig = 0;
      plaene.forEach((q, i) => {
        pflichtig +=
          q.s.vormerk + (verkaeufe[i]! > 0 ? K.depotSell(q.s.d, verkaeufe[i]!, 'newestFirst', true).taxable : 0);
      });
      const verlust = dep.length ? dep[0]!.d.lossCarry : 0;
      return K.kapTax(pflichtig, verlust, L, zvE, tp, A, pauschbetrag, stAlles, kapSatz);
    };

    // Gegenprobe zum Original: so viel verkaufen, dass das Wunschnetto erreicht wird
    if (a.ziel != null && plaene[0] && plaene[0].mE) {
      const q = plaene[0];
      const m = q.mE;
      const ziel = a.ziel * preis * m;
      const summeLaufend = [...zeile.values()].reduce((x, y) => x + y.brutto - y.steuer - y.krankenkasse, 0);
      const rM = Math.max(m, mR);
      const sonst = (summeLaufend * m) / rM;
      const wert = K.depotValue(q.s.d);
      const netto = (v: number) => sonst + v - kap([v]).tax;
      let v = 0;
      if (netto(0) < ziel) {
        if (netto(wert) < ziel) {
          v = wert;
          if (ziel - netto(wert) > 1 && entLeer === null) entLeer = alter;
        } else {
          let lo = 0;
          let hi = wert;
          for (let k = 0; k < 40; k++) {
            const x = (lo + hi) / 2;
            if (netto(x) < ziel) lo = x;
            else hi = x;
          }
          v = hi;
        }
      }
      q.verkauf = v;
      q.gezahlt = v;
      q.wunsch = v;
      if (netto(0) > ziel) q.extra += netto(0) - ziel;
      if (!q.s.gestartet) {
        q.s.gestartet = true;
        entKapital = wert;
        entPreis = preis;
        entAbAlter = q.s.p.beginn;
      }
    }

    const steuerKap = plaene.length ? kap(plaene.map(q => q.verkauf)) : { tax: 0, newLoss: 0 };
    // Jedes Depot trägt die Steuer nach seinem eigenen steuerpflichtigen Betrag (Ausschüttung, Vorabpauschale, Verkaufsgewinn)
    const pflichtigJe = plaene.map(q =>
      Math.max(0, q.s.vormerk + (q.verkauf > 0 ? K.depotSell(q.s.d, q.verkauf, 'newestFirst', true).taxable : 0)),
    );
    const pflichtigSumme = pflichtigJe.reduce((s, x) => s + x, 0);
    plaene.forEach((q, i) => {
      const s = q.s;
      const id = s.p.id;
      const Z = zeile.get(id)!;
      s.d.lossCarry = i === 0 ? steuerKap.newLoss : 0;
      const tragen = pflichtigSumme ? (steuerKap.tax * pflichtigJe[i]!) / pflichtigSumme : 0;
      const steuerImSparen = q.mE ? 0 : tragen;
      const einzahlung = Math.max(0, q.sparen + q.extra - q.direkt - steuerImSparen);
      // Deckt weder die Sparrate noch die Auszahlung die Steuer (Ausschüttungen, Vorabpauschale), zahlt das Depot den Rest
      let ausDepotBezahlt = Math.max(0, steuerImSparen - (q.sparen + q.extra - q.direkt));
      if (s.p.ausschuettend) s.d.funds[0]!.divY = 0.02 * teilJahr;
      // Der Kern kennt je Jahr nur eine Rendite und damit nur einen geraden Weg vom ersten zum letzten Kurs.
      // Damit der Verkauf den richtigen Kurs bekommt, werden Zeitpunkt und, wo das nicht reicht, der Betrag umgerechnet.
      const ganzesJahr = Math.log(q.kurs(1));
      const verkauf = (betrag: number, t: number) => {
        const kurs = q.kurs(t);
        const zeit = Math.abs(ganzesJahr) < 1e-12 ? t : Math.min(1, Math.max(0, Math.log(kurs) / ganzesJahr));
        return { gross: (betrag * Math.exp(zeit * ganzesJahr)) / kurs, mode: 'newestFirst', t: zeit };
      };
      const dy = K.depotYear(s.d, j, q.rendite, einzahlung, basiszins, {
        buyT: q.mS ? q.mS / (2 * restMonate) : 0.5,
        vpFracNew: q.mS ? (25 - q.mS) / 24 : 0.5,
        sell: q.verkauf
          ? [verkauf(q.sofort, q.tSofort), verkauf(q.verkauf - q.sofort, verkaufsZeitpunkt(s.ab, j, start))]
          : null,
      });
      if (dy.reinvestGross > 0) K.depotBuy(s.d, dy.activeIdx, dy.reinvestGross, j);
      s.vormerk = dy.vpTaxable + dy.distTaxable;
      // Auf die Auszahlung entfällt ihr Anteil. Den Rest (Einmalentnahme, Barreserve, Ausschüttungen) zahlt das Depot.
      const aufAuszahlung = q.mE && q.verkauf ? tragen * Math.min(1, q.gezahlt / q.verkauf) : 0;
      const anteilig = a.ziel == null ? Math.min(aufAuszahlung, q.gezahlt) : aufAuszahlung;
      if (a.ziel == null && q.mE) ausDepotBezahlt += tragen - anteilig;
      if (ausDepotBezahlt > 0) K.depotSell(s.d, ausDepotBezahlt, 'newestFirst', false);
      Z.einzahlung = q.sparen;
      D(id).einzahlungen += q.sparen;
      Z.stand = K.depotValue(s.d) + s.reserve;
      Z.zufluss = q.extra;
      Z.auszahlung = q.gezahlt + q.einmal;
      Z.steuerJahr = steuerImSparen + (q.mE ? tragen : 0);
      if (q.mE && (q.verkauf || q.wunsch)) {
        Z.brutto = q.gezahlt;
        Z.steuer = anteilig;
        monate.set(id, q.mE);
      }
    });
    if (plaene.some(q => q.mE))
      verlauf.push({ alter, stand: plaene.reduce((s, q) => s + zeile.get(q.s.p.id)!.stand, 0), preisindex: preis });

    // ── Was im Jahr mit jedem Topf geschah: Stand vorher + Zugänge + Rendite − Kosten − Abgänge = Stand nachher ──
    for (const v of vorsorgen) {
      const Z = zeile.get(v.id)!;
      const vor = vorStand.get(v.id) ?? 0;
      if (v.art === 'gesetzlich' || v.art === 'einnahme' || (!vor && !Z.stand && !Z.einzahlung)) continue;
      const satz = v.id === avdPosten?.id ? P(avdPosten.kosten) : P(v.kosten);
      // Steuern, die das Depot selbst bezahlt hat (die auf die Auszahlung trägt der Empfänger)
      const ausTopf = v.art === 'depot' ? Math.max(0, Z.steuerJahr - (monate.get(v.id) ? Z.steuer : 0)) : 0;
      const zuwachs = Z.stand + Z.auszahlung + ausTopf - vor - Z.einzahlung - Z.zulage - Z.zufluss;
      Z.kosten = (satz * teilJahr * (vor + Z.stand + (Z.stand ? 0 : Z.auszahlung))) / 2;
      Z.rendite = zuwachs + Z.kosten;
      vorStand.set(v.id, Z.stand);
    }

    // ── Private Krankenkasse je Monat nach Einkommen auf alle zahlenden Posten verteilen ──
    if (kvPrivat) {
      const zahlend = [...zeile.values()].filter(Z => Z.brutto > 0 && monate.get(Z.id));
      const summeMonat = zahlend.reduce((s, Z) => s + Z.brutto / monate.get(Z.id)!, 0);
      for (const Z of zahlend)
        Z.krankenkasse += (((kvPrivat / ruhestandM) * (Z.brutto / monate.get(Z.id)!)) / summeMonat) * monate.get(Z.id)!;
    }

    // ── Zeile in Monatsbeträgen ──
    const posten = [...zeile.values()].map(Z => {
      const m = monate.get(Z.id) ?? 0;
      Z.netto = m ? (Z.brutto - Z.steuer - Z.krankenkasse) / m : 0;
      Z.brutto = m ? Z.brutto / m : 0;
      Z.steuer = m ? Z.steuer / m : 0;
      Z.krankenkasse = m ? Z.krankenkasse / m : 0;
      Z.pflege = m ? Z.pflege / m : 0;
      if (!Z.steuerJahr) Z.steuerJahr = Z.steuer * m;
      return Z;
    });
    jahre.push({
      jahr: j,
      alter,
      preisindex: preis,
      posten,
      netto: posten.reduce((s, x) => s + x.netto, 0),
      brutto: posten.reduce((s, x) => s + x.brutto, 0),
    });

    if (j === vollJahr) {
      steuerVoll = { zvE, steuer: stAlles, kassenbeitragRente: kvGrv + kvPrivat };
      for (const v of vorsorgen) {
        const d = D(v.id);
        const Z = zeile.get(v.id)!;
        d.vollBrutto = Z.brutto;
        d.vollMonate = monate.get(v.id) ?? 0;
        d.steuerpflichtig =
          v.art === 'gesetzlich' && d.vollMonate
            ? grvSt / d.vollMonate
            : v.art === 'avd' && d.vollMonate
              ? avdSteuerpflichtig / d.vollMonate
              : Z.brutto;
        if (v.art === 'gesetzlich') {
          d.briefWert = briefWert;
          d.punkteBrief = punkteBrief;
          d.punkteDelta = punkteDelta;
          // Der Rentenwert steigt immer im Juli. Damit sich die Rente nachrechnen lässt, zählt sein Mittel in diesem Jahr.
          const punkte = Math.max(0, punkteBrief + punkteDelta) * zfRente;
          d.rentenwert = punkte && Z.brutto ? Z.brutto / punkte : K.SV.rw[j];
        }
      }
    }
  }

  if (rente) rente.punkte = Math.max(0, punkteBrief + punkteDelta);
  if (avdP && avdP.erstattung === 'depot' && avdP.beitrag > 0 && !depots.length)
    hinweise.push(
      'Der Steuervorteil aus dem Altersvorsorgedepot zählt nicht mit, weil du kein Depot eingetragen hast.',
    );
  if (ich.status === 'selbst' && grv && !laeuftSchon)
    hinweise.push('Als selbstständig gerechnet: Es kommen keine Rentenpunkte mehr dazu.');
  return {
    avdAb: avdPosten ? avdAlter(avdPosten.beginn) : null,
    jahre,
    einmalig,
    rente,
    detail,
    alterHeute,
    hinweise,
    steuerVoll,
    vollIndex: Math.max(
      0,
      jahre.findIndex(x => x.jahr === vollJahr),
    ),
    arbeitBis: ich.arbeitBis ?? (rente ? rente.ab : Math.floor((arbeitEnde - monatVon(ich.geburtsdatum)) / 12)),
    entnahme: dep.length
      ? {
          aufEinmal: { brutto: einmalBrutto, steuer: einmalSteuer, netto: einmalBrutto - einmalSteuer },
          ab: entAbAlter,
          kapital: entKapital,
          preisindex: entPreis,
          leerAlter: entLeer,
          bis: E.bis,
          verlauf,
        }
      : null,
  };
}

// Steuerpflichtiger Teil einer lebenslangen Rente aus Beiträgen ohne Förderung, nach dem Alter beim Beginn (§ 22 Nr. 1 Satz 3 a bb EStG)
function ertragsanteil(werte: Map<string, Wert>, alter: number): number {
  const t = [...werte.values()].filter(w => w.id === 'rente.ertragsanteil').at(-1)!.wert as Record<string, number>;
  const da = Object.keys(t)
    .map(Number)
    .sort((a, b) => a - b);
  return t[da.filter(a => a <= alter + 1e-9).at(-1) ?? da[0]!]!;
}

// Verkauft wird in der Mitte der Monate, in denen im Jahr ausgezahlt wird
// (als Anteil des Jahres, im angebrochenen ersten Jahr als Anteil der restlichen Monate)
const verkaufsZeitpunkt = (abm: number, jahr: number, start: number) => {
  const anfang = Math.max(jahr * 12, start);
  const rest = jahr * 12 + 12 - anfang;
  return Math.min(1, (Math.max(0, abm - anfang) + rest) / (2 * rest));
};
// 68,25 → „68 Jahren und 3 Monaten“
export const altersText = (x: number) => {
  const m = Math.round(x * 12);
  const r = m % 12;
  return r ? `${Math.floor(m / 12)} Jahren und ${r} ${r === 1 ? 'Monat' : 'Monaten'}` : String(m / 12);
};
const zahl = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 });
