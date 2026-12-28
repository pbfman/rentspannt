// Die eigene Jahresschleife. Sie nutzt vom Original nur einzelne Bausteine (Steuer, Rentenwert, AVD, Depot).
// Gerechnet wird in späteren Beträgen; die Umrechnung in heutige Kaufkraft geschieht über den Preisindex.
import type { Avd as AvdPosten, Betrieblich, Depot as DepotPosten, Einnahme, Entnahme, Gesetzlich, Ich, Riester, Vorsorge } from '../daten/modell';
import { gueltigeWerte, uebertrage, wertFuer, type Wahl, type Wert } from '../gesetz';
import { neuerKern, type Avd, type Depot, type Kern, type Steuerprofil, type Tarifjahr } from './kern';
import { hochgerechnet, rateErhalten } from './finanz';
import { grenzen, rentenart } from './rente';
import { alterAm, beginnMonat, monateZwischen, monatVon, teile } from './zeit';
import type { Einmalig, Jahr, PostenJahr, Rente } from './ergebnis';

export interface Welt0 { K: Kern; A: Record<string, unknown> & { inflation: number }; werte: Map<string, Wert> }

const P = (prozent: number) => prozent / 100;
export const LETZTES_JAHR = 2140;

// Kern mit den gültigen Gesetzeswerten und den Annahmen einer Person
export function weltAufbauen(ich: Ich, wahl: Wahl, originalRenten = false): Welt0 {
  const werte = gueltigeWerte(wahl), K = uebertrage(neuerKern(), werte);
  const A = { ...K.ASSUME, useDraft: false, inflation: P(ich.inflation), wageGrowth: P(ich.lohnPlus), indexTariff: ich.steuergrenzenWachsen, zusatz: wertFuer(werte, 'kv.zusatz', 9999) };
  if (!originalRenten) {
    const letztes = Math.max(...Object.keys(K.SV.rw).map(Number));
    for (let j = letztes + 1; j <= LETZTES_JAHR; j++) K.SV.rw[j] = K.SV.rw[j - 1] * (1 + P(ich.rentenPlus ?? (j <= 2040 ? 2.8 : 2.6)));
  }
  return { K, A, werte };
}

export interface Auftrag {
  ich: Ich; vorsorgen: Vorsorge[]; entnahme: Entnahme; heute: string; welt: Welt0;
  referenz: { brutto: number; gehaelter: number; eigen: number };   // „Aktuell“, für die Rentenpunkte laut Rentenbrief
  zufall?: Float64Array | null;
  ziel?: number;          // nur für die Gegenprobe: Netto im Monat in heutiger Kaufkraft, das Depot füllt auf
}

export interface PostenDetail {
  stand0: number; einzahlungen: number; zulagen: number; kapitalBeginn: number; rentenfaktor: number; garantiert: number;
  vollBrutto: number; vollMonate: number; steuerpflichtig: number; punkteBrief: number; punkteDelta: number; rentenwert: number;
}

export interface Lauf {
  jahre: Jahr[]; einmalig: Einmalig[]; rente: Rente | null; detail: Map<string, PostenDetail>;
  vollIndex: number; arbeitBis: number; alterHeute: number; hinweise: string[];
  entnahme: { ab: number; kapital: number; preisindex: number; leerAlter: number | null; bis: number; verlauf: { alter: number; stand: number; preisindex: number }[] } | null;
  steuerVoll: { zvE: number; steuer: number; kassenbeitragRente: number };
}

interface DepotZustand { p: DepotPosten; d: Depot; ab: number; sparBis: number; vormerk: number; rate: number; reserve: number; reserveGefuellt: boolean; gestartet: boolean; start: number; neuRechnen: boolean }

const leeresDetail = (): PostenDetail => ({ stand0: 0, einzahlungen: 0, zulagen: 0, kapitalBeginn: 0, rentenfaktor: 0, garantiert: 0, vollBrutto: 0, vollMonate: 0, steuerpflichtig: 0, punkteBrief: 0, punkteDelta: 0, rentenwert: 0 });

export function laufe(a: Auftrag): Lauf {
  const { ich, vorsorgen, entnahme: E, heute, welt: { K, A, werte } } = a;
  const h = teile(heute), basisJahr = h.jahr, start = monatVon(heute) + 1, startJahr = Math.floor(start / 12);
  const geb = teile(ich.geburtsdatum), alterHeute = alterAm(ich.geburtsdatum, heute), ab = (alter: number) => beginnMonat(ich.geburtsdatum, alter);
  const inf = A.inflation, preisVon = (j: number) => Math.pow(1 + inf, j - basisJahr);
  const M = (j: number, von: number, bis: number) => K.monthsIn(j, Math.max(von, start), bis);
  const hinweise: string[] = [], detail = new Map<string, PostenDetail>(vorsorgen.map(v => [v.id, leeresDetail()]));
  const D = (id: string) => detail.get(id)!;

  const grv = vorsorgen.find((v): v is Gesetzlich => v.art === 'gesetzlich');
  const bavs = vorsorgen.filter((v): v is Betrieblich => v.art === 'betrieblich');
  const riester = vorsorgen.filter((v): v is Riester => v.art === 'riester');
  const einnahmen = vorsorgen.filter((v): v is Einnahme => v.art === 'einnahme');
  const depots = vorsorgen.filter((v): v is DepotPosten => v.art === 'depot');
  const avdP = vorsorgen.find((v): v is AvdPosten => v.art === 'avd');
  const ereignisse = ich.ereignisse.filter(e => e.an);
  const monateSeit = (v: Vorsorge) => (v.staende.at(-1) ? monateZwischen(v.staende.at(-1)!.am, heute) : 0);
  const standVon = (v: Vorsorge) => v.staende.at(-1)?.betrag ?? 0;

  // ── Gesetzliche Rente: Beginn, Versicherungsjahre, Abschlag ──
  const g0 = grenzen(geb.jahr, wertFuer(werte, 'rente.regelalter', 9999), wertFuer(werte, 'rente.abschlagMonat', 9999), wertFuer(werte, 'rente.zuschlagMonat', 9999));
  const pauseFenster = (v: Vorsorge): [number, number] => (v.pause && v.pause.jahre > 0 ? [ab(v.pause.ab), ab(v.pause.ab + v.pause.jahre)] : [0, 0]);
  const pauseMonate = (v: Vorsorge, j: number, von: number, bis: number) => { const [x, y] = pauseFenster(v); return M(j, Math.max(x, von), Math.min(y, bis)); };
  let rente: Rente | null = null;
  // Liegt der Beginn in der Vergangenheit, läuft die Rente schon: Der eingetragene Betrag ist die heutige Bruttorente.
  const laeuftSchon = !!grv && ab(grv.beginn) < start;
  if (grv && laeuftSchon) rente = { art: 'laeuft', prozent: 0, geht: true, ab: grv.beginn, wunsch: grv.beginn, versicherungsjahre: grv.versicherungsjahre, punkte: 0, grenzen: g0 };
  else if (grv) {
    const wunsch = Math.max(grv.beginn, alterHeute), arbeit = ich.arbeitBis ?? wunsch;
    const jahreBis = (alter: number) => {
      const bis = Math.min(ab(arbeit), ab(alter));
      let m = Math.max(0, bis - start);
      if (grv.pauseAnteil <= 0) { const [x, y] = pauseFenster(grv); m -= Math.max(0, Math.min(y, bis) - Math.max(x, start)); }
      return grv.versicherungsjahre + m / 12;
    };
    let alter = wunsch, r = rentenart(alter, jahreBis(alter), grv.schwerbehindert, g0);
    if (!r.geht) {
      alter = g0.regel;
      r = { ...rentenart(alter, jahreBis(alter), false, g0), geht: false };
      hinweise.push(`Gesetzliche Rente mit ${zahl(wunsch)} nicht möglich. Gerechnet wird ab ${zahl(alter)}.`);
    }
    rente = { ...r, ab: alter, wunsch, versicherungsjahre: jahreBis(alter), punkte: 0, grenzen: g0 };
  }
  const grvAb = rente ? ab(rente.ab) : Infinity;

  // ── Beginn je Vorsorge und Ende der Arbeit ──
  const beginnVon = (v: Vorsorge) => (v.art === 'gesetzlich' ? grvAb : v.art === 'depot' ? ab(Math.max(E.ab ?? v.beginn, alterHeute)) : ab(Math.max(v.beginn, alterHeute)));
  const ersterBeginn = vorsorgen.length ? Math.min(...vorsorgen.map(beginnVon)) : ab(67);
  const arbeitEnde = ich.arbeitBis != null ? ab(ich.arbeitBis) : Number.isFinite(grvAb) ? grvAb : ersterBeginn;

  // ── Zustände ──
  const bav = bavs.map(p => {
    const rendite = P(p.fondsanteil) * P(p.renditeFonds) + (1 - P(p.fondsanteil)) * P(p.renditeRest) - P(p.kosten);
    const k = hochgerechnet(standVon(p), p.eigen + p.zuschuss, rendite, monateSeit(p));
    D(p.id).stand0 = k;
    return { p, abm: beginnVon(p), k, gezahlt: k, rente: 0, garantiert: 0, umgewandelt: false };
  });
  let avdPosten: AvdPosten | null = avdP ?? null;
  const uebertrag = riester.filter(r => r.verwendung === 'uebertragen');
  const riesterStand = (p: Riester) => hochgerechnet(standVon(p), p.beitrag + p.zulageImJahr / 12, P(p.rendite) - P(p.kosten), monateSeit(p));
  if (!avdPosten && uebertrag.length) avdPosten = { ...(uebertrag[0] as unknown as AvdPosten), art: 'avd', beginn: Math.min(70, Math.max(65, uebertrag[0]!.beginn)), beitrag: 0, auszahlung: 'plan', planBis: 95, teil: 0, rendite: 6, kosten: 0.5, garantie: 0, dynamik: 0, erstattung: 'depot', kinderzulage: 'ich', rentenfaktor: 27 };
  const avd: Avd | null = avdPosten ? K.makeAVD() : null;
  let avdGezahlt = 0, avdRente = 0, avdRenteAnteil = 1, avdBegonnen = false;
  if (avd && avdPosten) {
    const gefoerdert = avdP ? Math.min(avdP.beitrag * 12, K.AVD.fMax) : 0;
    const von = avdP ? hochgerechnet(standVon(avdP), avdP.beitrag + K.zulageGrund(gefoerdert, K.AVD) / 12, P(avdP.rendite) - P(avdP.kosten), monateSeit(avdP)) : 0;
    avd.fv = von; avdGezahlt = von;
    for (const r of uebertrag) { const v = Math.max(0, riesterStand(r) - r.wechselkosten); avd.fv += v; avdGezahlt += v; }
    D(avdPosten.id).stand0 = avd.fv;
  }
  const avdAb = avdPosten ? ab(Math.max(avdPosten.beginn, alterHeute)) : Infinity;
  const ries = riester.filter(r => r.verwendung !== 'uebertragen').map(p => { const k = riesterStand(p); D(p.id).stand0 = k; return { p, abm: beginnVon(p), k, gezahlt: Math.max(k, p.eingezahlt), rente: 0 }; });

  const dep: DepotZustand[] = depots.map(p => {
    const stand = hochgerechnet(standVon(p), p.sparrate, P(p.rendite) - P(p.kosten), monateSeit(p)), wert = stand + p.einmalig;
    D(p.id).stand0 = wert;
    const abm = beginnVon(p);
    const d = K.makeDepot({ funds: [{ name: p.name, type: p.ausschuettend ? 'dist' : 'acc', tf: p.aktienfonds ? wertFuer(werte, 'teilfreistellung.aktien', 9999) : 0, ter: P(p.kosten), divY: p.ausschuettend ? 0.02 : 0, from: startJahr, to: 2199 }], startValue: wert, startCost: Math.min(wert, p.einstand + p.sparrate * monateSeit(p) + p.einmalig), startYear: startJahr });
    return { p, d, ab: abm, sparBis: p.sparBis != null ? Math.min(ab(p.sparBis), abm) : Math.min(arbeitEnde, abm), vormerk: 0, rate: 0, reserve: 0, reserveGefuellt: false, gestartet: false, start: wert, neuRechnen: false };
  });

  // Monatsrate (in Preisen des ersten Jahres), mit der die Jahresschritte genau bis „bis“ reichen:
  // Barwert aller Verkäufe zu ihren Zeitpunkten, die Rate steigt jedes Jahr mit der Inflation.
  const rateBisEnde = (wert: number, rendite: number, j0: number, abm: number, bis: number) => {
    let barwert = 0;
    for (let j = j0; j * 12 < bis; j++) {
      const m = M(j, abm, bis);
      const rest0 = (12 - Math.max(0, start - j0 * 12)) / 12, t = verkaufsZeitpunkt(abm, j, start), zeit = j === j0 ? t * rest0 : rest0 + j - j0 - 1 + t;
      if (m) barwert += m * Math.pow(1 + inf, j - j0) / Math.pow(1 + rendite, zeit);
    }
    return barwert ? wert / barwert : wert;
  };

  // ── Zeilen ──
  const planEnde = avdPosten && avdPosten.auszahlung === 'plan' ? avdPosten.planBis : 0;
  const bisAlter = Math.max(E.bis, 95, planEnde, Math.min(105, alterHeute + 2));
  const endJahr = Math.floor(ab(bisAlter) / 12);
  const punkteJeMonat = (brutto: number, gehaelter: number, eigen: number) => {
    const j = basisJahr, bbg = wertFuer(werte, 'rv.beitragsgrenze', j), frei = bbg * wertFuer(werte, 'bav.svfrei', j);
    return Math.min(bbg, Math.max(0, brutto * gehaelter - Math.min(eigen * 12, frei))) / wertFuer(werte, 'entgelt.durchschnitt', j) / 12;
  };
  const eigenSumme = bavs.reduce((s, p) => s + p.eigen, 0);
  const refPunkte = punkteJeMonat(a.referenz.brutto, a.referenz.gehaelter, a.referenz.eigen);
  // Der Brief nennt Beträge mit dem Rentenwert seiner Zeit. Angenommene künftige Rentenwerte zählen hier nie.
  const punkteBrief = grv ? grv.rente / wertFuer(werte, 'rentenwert', laeuftSchon ? basisJahr : Math.min(grv.briefJahr, basisJahr)) : 0;
  let punkteDelta = 0;
  const zfRente = rente ? 1 + rente.prozent / 100 : 1;
  // Der Rentenfreibetrag steht seit dem Jahr nach dem Beginn fest. Bei laufender Rente kennen wir nur den heutigen Betrag.
  const rentenBasis = { fb: grv && laeuftSchon && Math.floor(grvAb / 12) < startJahr ? grv.rente * 12 * (1 - K.LAW.besteuerungsanteil(Math.floor(grvAb / 12))) : null as number | null };
  const regelAbs = rente ? ab(g0.regel) : 0;

  const kist = ich.kirche ? (['Bayern', 'Baden-Württemberg'].includes(ich.bundesland) ? 0.08 : 0.09) : 0;
  const tp: Steuerprofil = { split: false, nKids: 0, kfbF: 1, kgF: 1, kist, eb24b: 0 };
  const kinderlos = ich.kinder === 0;

  const jahre: Jahr[] = [], einmalig: Einmalig[] = [];
  const verlauf: { alter: number; stand: number; preisindex: number }[] = [];
  let entLeer: number | null = null, entKapital = 0, entPreis = 1, entAbAlter = 0;
  const lumpOffen: { wert: number }[] = [];
  let steuerVoll = { zvE: 0, steuer: 0, kassenbeitragRente: 0 };

  // Wann läuft alles?
  const laufend = vorsorgen.filter(v => !(v.art === 'riester' && v.verwendung === 'uebertragen') && !(v.art === 'betrieblich' && v.auszahlung === 'kapital'));
  const letzterBeginn = Math.max(...laufend.map(beginnVon), ...(avdPosten ? [avdAb] : []), -Infinity);
  const vollAb = Math.max(Number.isFinite(letzterBeginn) ? letzterBeginn : arbeitEnde, Math.min(arbeitEnde, ab(75)), start);
  const vollJahr = vollAb % 12 === 0 ? vollAb / 12 : Math.floor(vollAb / 12) + 1;

  for (let j = startJahr; j <= Math.max(endJahr, vollJahr); j++) {
    const alter = j - geb.jahr, preis = preisVon(j), L: Tarifjahr = K.lawYear(j, A), n = j - basisJahr;
    const z = a.zufall ? a.zufall[Math.min(n, a.zufall.length - 1)]! : null;
    // Im ersten Jahr zählen nur die restlichen Monate: Rendite und Basiszins gelten anteilig
    const restMonate = M(j, 0, Infinity), teilJahr = restMonate / 12;
    const imRest = (r: number, kosten: number) => (teilJahr === 1 ? r : Math.pow(Math.max(0.01, 1 + r - kosten), teilJahr) - 1 + kosten);
    const boerse = (r: number, schwankung: number) => (z === null ? r : (1 + r) * Math.exp(schwankung * z) - 1);
    const zeile = new Map<string, PostenJahr>(vorsorgen.map(v => [v.id, { id: v.id, einzahlung: 0, zulage: 0, stand: 0, brutto: 0, krankenkasse: 0, steuer: 0, netto: 0 }]));
    if (avdPosten && !zeile.has(avdPosten.id)) zeile.set(avdPosten.id, { id: avdPosten.id, einzahlung: 0, zulage: 0, stand: 0, brutto: 0, krankenkasse: 0, steuer: 0, netto: 0 });
    const monate = new Map<string, number>();
    const ev = <T,>(vorsorge: string | undefined, art: string, sonst: T) => { let w: number | T = sonst; for (const e of ereignisse) if (e.art === art && e.vorsorge === vorsorge && alter >= e.ab) w = e.wert; return w; };
    const ruht = (id: string) => ereignisse.some(e => e.art === 'ruhen' && e.vorsorge === id && alter >= e.ab);
    const einmalDazu = (id: string) => ereignisse.reduce((s, e) => s + (e.art === 'einmalzahlung' && e.vorsorge === id && e.ab === alter ? e.wert : 0), 0);

    // ── Arbeit ──
    const arbeitM = K.monthsIn(j, 0, arbeitEnde);   // ganzes Jahr, auch vor heute: die Steuer gilt für das Jahr
    let gehaltF = Math.pow(1 + P(ich.gehaltPlus), n) * ((ev(undefined, 'arbeitszeit', ich.arbeitszeit) as number) / (ich.arbeitszeit || 100));
    for (const e of ereignisse) if (e.art === 'gehalt' && alter >= e.ab) gehaltF *= 1 + P(e.wert);
    const bruttoMonat = ich.status === 'ohne' ? 0 : ich.brutto * gehaltF;
    const lohn = ich.status === 'alg' || ich.status === 'ohne' ? (grv?.pause && pauseMonate(grv, j, 0, arbeitEnde) >= arbeitM ? 0 : ich.brutto * gehaltF * ich.gehaelter * arbeitM / 12) : bruttoMonat * ich.gehaelter * arbeitM / 12;

    // ── Rentenpunkte gegenüber dem Rentenbrief ──
    if (grv && !laeuftSchon) {
      const bis = Math.min(arbeitEnde, grvAb), pauseM = pauseMonate(grv, j, 0, bis), arbeitsM = Math.max(0, M(j, 0, bis) - pauseMonate(grv, j, 0, bis));
      // Entwicklung des eigenen Gehalts verschiebt die Punkte nicht, nur Änderungen (Ereignisse, Simulation) tun es.
      const faktor = gehaltF / Math.pow(1 + P(ich.gehaltPlus), n);
      // Nur was in diesem Jahr wirklich umgewandelt wird, kostet Punkte: nicht in Pausen, ruhend oder nach dem Beginn
      const arbeitsMonate = M(j, 0, bis);
      const eigenIst = arbeitsMonate ? bavs.reduce((s, p) => {
        if (ruht(p.id)) return s;
        const m = M(j, 0, Math.min(beginnVon(p), bis)), pm = Math.min(m, pauseMonate(p, j, 0, Math.min(beginnVon(p), bis)));
        const gesamt = p.eigen + p.zuschuss, anteil = gesamt ? p.eigen / gesamt : 0;
        return s + (ev(p.id, 'sparrate', gesamt) as number) * anteil * (m - pm) + (p.pause?.beitrag ?? 0) * anteil * pm;
      }, 0) / arbeitsMonate : 0;
      const ist = ich.status === 'selbst' ? 0 : punkteJeMonat(ich.brutto * faktor, ich.gehaelter, eigenIst);
      const normal = ich.status === 'selbst' ? 0 : punkteJeMonat(ich.brutto, ich.gehaelter, eigenSumme);
      punkteDelta += ist * arbeitsM + normal * P(grv.pauseAnteil) * pauseM - refPunkte * M(j, 0, Math.min(regelAbs, Infinity));
    }

    // ── Gesetzliche Rente ──
    let grvBrutto = 0;
    if (grv && rente) {
      const punkte = Math.max(0, punkteBrief + punkteDelta);
      grvBrutto = M(j, grvAb, Infinity) ? K.grvYear(punkte, zfRente, j, Math.max(grvAb, start), A) : 0;
      if (grvBrutto) { monate.set(grv.id, M(j, grvAb, Infinity)); zeile.get(grv.id)!.brutto = grvBrutto; }
    }

    // ── Betriebliche Altersvorsorge ──
    let bavBrutto = 0, bavKapital = 0;
    for (const s of bav) {
      const { p } = s, id = p.id, Z = zeile.get(id)!;
      if (!s.umgewandelt) {
        const bis = Math.min(s.abm, arbeitEnde), m = Math.max(0, M(j, 0, bis)), pm = Math.min(m, pauseMonate(p, j, 0, bis));
        const gesamt = ruht(id) ? 0 : (ev(id, 'sparrate', (p.eigen + p.zuschuss) * Math.pow(1 + P(p.dynamik), n)) as number);
        const c = gesamt * (m - pm) + (p.pause && !ruht(id) ? p.pause.beitrag : 0) * pm + einmalDazu(id);
        const f = P(p.fondsanteil), r = f * boerse(P(p.renditeFonds), 0.16) + (1 - f) * P(p.renditeRest) - P(p.kosten);
        const anteil = M(j, 0, s.abm) / 12;
        s.k = s.k * Math.pow(Math.max(0.01, 1 + r), anteil) + c * (1 + r * anteil / 2);
        s.gezahlt += c; Z.einzahlung = c; D(id).einzahlungen += c;
        if (M(j, s.abm, Infinity)) {
          const boden = P(p.garantie) * s.gezahlt, wert = Math.max(s.k, boden), alterAb = Math.max(p.beginn, alterHeute);
          const faktor = p.rentenfaktor * (1 + 0.03 * (alterAb - 67)), faktorG = p.rentenfaktorGarantiert * (1 + 0.03 * (alterAb - 67));
          s.umgewandelt = true; D(id).kapitalBeginn = wert; D(id).rentenfaktor = faktor;
          if (p.auszahlung === 'kapital') { bavKapital += wert; lumpOffen.push({ wert }); s.rente = 0; }
          else { s.rente = wert / 1e4 * faktor; s.garantiert = boden / 1e4 * faktorG; D(id).garantiert = s.garantiert; }
          s.k = 0;
        }
        Z.stand = s.k;
      }
      const m = M(j, s.abm, Infinity);
      if (s.umgewandelt && s.rente && m) { Z.brutto = s.rente * m; bavBrutto += Z.brutto; monate.set(id, m); }
    }

    // ── Riester (behalten oder ruhen lassen) ──
    let riesterBrutto = 0;
    for (const s of ries) {
      const { p } = s, id = p.id, Z = zeile.get(id)!;
      if (M(j, 0, s.abm)) {
        const m = p.verwendung === 'behalten' && !ruht(id) ? M(j, 0, Math.min(s.abm, arbeitEnde)) - pauseMonate(p, j, 0, s.abm) : 0;
        const c = Math.max(0, m) * (p.beitrag + p.zulageImJahr / 12), r = P(p.rendite) - P(p.kosten), anteil = M(j, 0, s.abm) / 12;
        s.k = s.k * Math.pow(1 + r, anteil) + c * (1 + r * anteil / 2); s.gezahlt += c; Z.einzahlung = c; D(id).einzahlungen += c; Z.stand = s.k;
      }
      const m = M(j, s.abm, Infinity);
      if (m) {
        if (!s.rente) { const wert = Math.max(s.k, s.gezahlt); s.rente = wert / 1e4 * p.rentenfaktor; D(id).kapitalBeginn = wert; D(id).rentenfaktor = p.rentenfaktor; s.k = 0; Z.stand = 0; }
        Z.brutto = s.rente * m; riesterBrutto += Z.brutto; monate.set(id, m);
      }
    }

    // ── Altersvorsorgedepot ──
    let avdBrutto = 0, avdSteuerpflichtig = 0, avdLump = 0, avdLumpSt = 0, avdFoerderbar = 0, avdZulage = 0;
    if (avd && avdPosten) {
      const p = avdPosten, id = p.id, Z = zeile.get(id)!, kosten = P(p.kosten), r = imRest(boerse(P(p.rendite), 0.16), kosten);
      const bis = Math.min(avdAb, arbeitEnde), von = 2027 * 12, m0 = Math.max(0, M(j, von, bis)), pm = Math.min(m0, pauseMonate(p, j, von, bis));
      const rate = ruht(id) ? 0 : (ev(id, 'sparrate', p.beitrag * Math.pow(1 + P(p.dynamik), n)) as number);
      const c = Math.min(K.AVD.einMax, rate * (m0 - pm) + (p.pause && !ruht(id) ? p.pause.beitrag : 0) * pm + einmalDazu(id));
      const gefoerdert = Math.min(c, K.AVD.fMax);
      if (c > 0) {
        const alterKind = ich.alterJuengstes + n, kinder = p.kinderzulage === 'ich' && alterKind < 18 ? ich.kinder : 0;
        const zulage = K.zulageGrund(gefoerdert, K.AVD) + (gefoerdert >= K.AVD.minEigen ? kinder * Math.min(gefoerdert, K.AVD.kindMax) : 0);
        avd.startAbs ??= Math.max(j * 12, start);
        K.avdSaveYear(avd, r, kosten, gefoerdert, c - gefoerdert, zulage, M(j, von, bis) / (2 * restMonate));
        avdGezahlt += c + zulage; Z.einzahlung = c; Z.zulage = zulage; D(id).einzahlungen += c; D(id).zulagen += zulage;
        avdFoerderbar = gefoerdert; avdZulage = zulage;
      }
      const ende = ab(p.planBis), mA = p.auszahlung === 'plan' ? M(j, avdAb, ende) : M(j, avdAb, Infinity);
      let gezahlt = 0;
      if (M(j, avdAb, Infinity) && !avdBegonnen) {
        avdBegonnen = true;
        const wert = K.avdValue(avd), boden = P(p.garantie) * avdGezahlt;
        if (boden > wert) avd.fv += boden - wert;
        D(id).kapitalBeginn = K.avdValue(avd);
        const t = K.avdWithdraw(avd, K.avdValue(avd) * Math.min(P(p.teil), K.AVD.teilMax));
        avdLump = t.gross; avdLumpSt = t.taxable;
        if (p.auszahlung === 'rente') {
          const rest = K.avdValue(avd);
          avdRenteAnteil = rest ? (avd.fv + Math.max(0, avd.uv - avd.uCost)) / rest : 1;
          avdRente = rest / 1e4 * p.rentenfaktor * (1 + 0.03 * (Math.max(p.beginn, alterHeute) - 67));
          D(id).rentenfaktor = p.rentenfaktor; avd.fv = 0; avd.uv = 0; avd.uCost = 0;
        }
      }
      if (p.auszahlung === 'plan' && mA) {
        const rest = ende - Math.max(avdAb, j * 12, start), w = K.avdWithdraw(avd, rest <= mA ? K.avdValue(avd) : K.avdValue(avd) * mA / rest);
        gezahlt = w.gross; avdBrutto = w.gross; avdSteuerpflichtig = w.taxable;
      } else if (p.auszahlung === 'rente' && mA) { avdBrutto = avdRente * mA; avdSteuerpflichtig = avdBrutto * avdRenteAnteil; }
      if (!c) K.avdGrowPaid(avd, r, kosten, gezahlt, 0.5);
      if (mA && avdBrutto) { Z.brutto = avdBrutto; monate.set(id, mA); }
      Z.stand = K.avdValue(avd);
    }

    // ── Weitere Einnahmen ──
    let einSt = 0, einBrutto = 0;
    for (const p of einnahmen) {
      const m = M(j, ab(Math.max(p.beginn, alterHeute)), p.bis != null ? ab(p.bis) : Infinity);
      if (!m) continue;
      const v = p.betrag * Math.pow(1 + P(p.waechst), n) * m, Z = zeile.get(p.id)!;
      Z.brutto = v; einBrutto += v; if (p.steuerpflichtig) einSt += v; monate.set(p.id, m);
    }

    // ── Kranken- und Pflegeversicherung ──
    const mR = grv ? M(j, grvAb, Infinity) : 0;
    const pvRente = L.pv + (kinderlos ? K.SV.pvKinderlos : 0), kvVoll = K.SV.kvGen + L.zus;
    // Privat Versicherte zahlen ihren Beitrag, sobald sie nicht mehr arbeiten, gleich woher das Einkommen kommt
    const ruhestandM = M(j, Math.min(arbeitEnde, grvAb), Infinity);
    let kvGrv = 0, kvBav = 0, kvLump = 0, kvPrivat = 0;
    if (ich.kvAlter === 'privat') {
      kvPrivat = Math.max(0, ich.pkvBeitrag * preis * ruhestandM - grvBrutto * kvVoll / 2);
    } else {
      kvGrv = Math.min(grvBrutto, L.bbgKV) * (kvVoll / 2 + pvRente);
      const mB = Math.max(0, ...bav.map(s => (s.rente ? M(j, s.abm, Infinity) : 0)));
      const frei = L.bez / 240 * mB, pflichtig = Math.min(bavBrutto, Math.max(0, L.bbgKV - grvBrutto));
      if (pflichtig > frei) kvBav = (pflichtig - frei) * kvVoll + pflichtig * pvRente;
      // Einmalbetrag: zehn Jahre lang mit je 1/120 im Monat, hier sofort in einer Summe abgezogen
      if (bavKapital) { const monat = bavKapital / 120, fb = L.bez / 240; if (monat > fb) kvLump = ((monat - fb) * kvVoll + monat * pvRente) * 120; }
    }

    // ── Einkommensteuer ──
    const sachsen = ich.bundesland === 'Sachsen' ? wertFuer(werte, 'pv.sachsenMehr', j) : 0, abschlagKinder = wertFuer(werte, 'pv.abschlagKind', j) * Math.min(4, Math.max(0, ich.kinder - 1));
    const pvAN = L.pv / 2 + sachsen + (kinderlos ? K.SV.pvKinderlos : -abschlagKinder);
    const sozial = lohn && ich.status !== 'selbst'
      ? (kvVoll / 2 * (1 - K.SV.kgAbzug) + pvAN) * Math.min(lohn, L.bbgKV * arbeitM / 12) + L.rvSatz / 2 * Math.min(lohn, L.bbgRV * arbeitM / 12)
      : 0;
    const grvSt = grvBrutto && rentenBasis.fb != null && teilJahr < 1 ? Math.max(0, grvBrutto - rentenBasis.fb * teilJahr) : grvBrutto ? K.taxablePension(grvBrutto, Math.floor(grvAb / 12), j, rentenBasis) : 0;
    const versorgung = grvBrutto || bavBrutto || avdBrutto || riesterBrutto;
    const sonder = K.LAW.pausch.sonderausg / 2, lohnZvE = Math.max(0, lohn - (lohn ? L.anPausch : 0)) - sozial;
    const renteSt = grvSt + bavBrutto + avdSteuerpflichtig + riesterBrutto + einSt;
    const zvE = Math.max(0, lohnZvE + renteSt - (versorgung ? K.LAW.pausch.rentnerWK : 0) - sonder - kvGrv - kvBav - (renteSt ? kvPrivat : 0));
    const zvELohn = Math.max(0, lohnZvE - sonder);
    const stAlles = K.incomeTax(zvE, L, tp).total;
    // Läuft die Rente schon und beginnt die Rechnung mitten im Jahr, gilt der Steuersatz des ganzen Jahres
    const aufJahr = teilJahr < 1 && !lohn ? 1 / teilJahr : 1;
    const stRente = renteSt > 0 ? Math.max(0, (aufJahr === 1 ? stAlles : K.incomeTax(Math.max(0, (renteSt - kvGrv - kvBav - kvPrivat) * aufJahr - (versorgung ? K.LAW.pausch.rentnerWK : 0) - sonder), L, tp).total) - K.incomeTax(zvELohn, L, tp).total) / aufJahr : 0;
    const verteile = (id: string, anteil: number) => { if (renteSt > 0) zeile.get(id)!.steuer += stRente * anteil / renteSt; };
    if (grv && grvBrutto) { verteile(grv.id, grvSt); zeile.get(grv.id)!.krankenkasse = kvGrv; }
    for (const s of bav) { const Z = zeile.get(s.p.id)!; if (s.rente && Z.brutto) { verteile(s.p.id, Z.brutto); Z.krankenkasse = kvBav * Z.brutto / bavBrutto; } }
    for (const s of ries) if (zeile.get(s.p.id)!.brutto) verteile(s.p.id, zeile.get(s.p.id)!.brutto);
    if (avdPosten && avdBrutto) verteile(avdPosten.id, avdSteuerpflichtig);
    for (const p of einnahmen) if (p.steuerpflichtig && zeile.get(p.id)!.brutto) verteile(p.id, zeile.get(p.id)!.brutto);

    // ── Steuervorteil im AVD über die Zulage hinaus ──
    let erstattung = 0;
    if (avdFoerderbar && avdPosten?.erstattung === 'depot') {
      const basisZvE = Math.max(0, zvE);
      erstattung = Math.max(0, K.incomeTax(basisZvE, L, tp).total - K.incomeTax(Math.max(0, basisZvE - avdFoerderbar - avdZulage), L, tp).total - avdZulage);
    }

    // ── Einmalbeträge ──
    let zuflussDepot = erstattung;
    const lump = (id: string, brutto: number, steuerpflichtig: number, kasse: number) => {
      const steuer = K.incomeTax(zvE + steuerpflichtig, L, tp).total - stAlles, netto = brutto - steuer - kasse, insDepot = dep.length > 0;
      const name = vorsorgen.find(v => v.id === id)?.name ?? '';
      einmalig.push({ id, name, alter, preisindex: preis, brutto, steuer, krankenkasse: kasse, netto, insDepot });
      if (insDepot) { zuflussDepot += netto; dep[0]!.neuRechnen = dep[0]!.gestartet; }
    };
    if (bavKapital) { const s = bav.find(x => x.p.auszahlung === 'kapital')!; lump(s.p.id, bavKapital, bavKapital, kvLump); }
    if (avdLump && avdPosten) lump(avdPosten.id, avdLump, avdLumpSt, 0);

    // ── Depots ──
    const basiszins = L.basiszins * teilJahr;
    const pauschbetrag = Math.min(ich.verheiratet ? 2000 : 1000, dep.reduce((s, x) => s + x.p.freistellung, 0));
    const satz = ich.kapSteuerAb != null && j >= ich.kapSteuerAb ? P(ich.kapSteuerSatz) : K.LAW.abgSt;
    const kapSatz = satz / (1 + satz * kist) * (1 + K.LAW.soliKap + kist);
    interface Plan1 { s: DepotZustand; rendite: number; sparen: number; verkauf: number; gezahlt: number; mE: number; mS: number; wunsch: number; extra: number }
    const plaene: Plan1[] = dep.map((s, i) => {
      const { p } = s, id = p.id;
      const entM = M(j, s.ab, Infinity);
      const inEntnahme = entM > 0;
      let r = inEntnahme && E.rendite != null ? P(E.rendite) : P(p.rendite);
      if (inEntnahme && E.boerse === 'crash' && alter === Math.max(E.crashAlter, Math.floor((s.ab - monatVon(ich.geburtsdatum)) / 12))) r = -P(E.crash) + P(p.kosten);
      else {
        const seit = j - Math.floor(s.ab / 12);
        if (inEntnahme && E.boerse === 'schwach' && seit >= 0 && seit < E.schwachJahre) r = P(E.schwachRendite);
        r = boerse(r, P(p.schwankung));
      }
      const mS = Math.max(0, M(j, 0, s.sparBis) - pauseMonate(p, j, 0, s.sparBis));
      const pm = Math.min(M(j, 0, s.sparBis), pauseMonate(p, j, 0, s.sparBis));
      const rate = ruht(id) ? 0 : (ev(id, 'sparrate', p.sparrate * Math.pow(1 + P(p.dynamik), n)) as number);
      const sparen = rate * mS + (p.pause && !ruht(id) ? p.pause.beitrag : 0) * pm;
      const extra = einmalDazu(id) + (i === 0 ? zuflussDepot : 0);
      r = imRest(r, P(p.kosten));
      return { s, rendite: r, sparen, verkauf: 0, gezahlt: 0, mE: 0, mS, wunsch: 0, extra };
    });

    // Geplante Entnahme je Depot
    const anteile = plaene.map(q => K.depotValue(q.s.d)), summe = anteile.reduce((x, y) => x + y, 0);
    plaene.forEach((q, i) => {
      const s = q.s, endeAbs = ab(Math.max(E.bis, alterHeute + 1));
      const mE = E.art === 'aufbrauchen' ? M(j, s.ab, endeAbs) : M(j, s.ab, Infinity);
      q.mE = mE;
      if (!mE || a.ziel != null) return;
      let wert = K.depotValue(s.d) + q.extra;
      const anteil = summe ? anteile[i]! / summe : 1 / plaene.length;
      const rw = E.rendite != null ? P(E.rendite) : P(s.p.rendite), real = (1 + rw - P(s.p.kosten)) / (1 + inf) - 1;
      let einmal = 0;
      if (!s.gestartet) {
        s.gestartet = true; s.neuRechnen = true;
        entKapital += wert; entPreis = preis; entAbAlter = Math.max(E.ab ?? s.p.beginn, alterHeute);
        einmal = Math.min(wert, E.einmal * anteil); wert -= einmal;
        if (E.art === 'fest' || E.art === 'leitplanken') s.rate = E.betrag * anteil;
        s.start = wert;
      }
      const wertReal = wert / preis;
      if (s.neuRechnen && E.art === 'aufbrauchen') s.rate = rateBisEnde(wert + q.sparen / Math.pow(1 + rw - P(s.p.kosten), q.mS / 24), rw - P(s.p.kosten), j, s.ab, endeAbs) / preis;
      if (E.art === 'erhalten' && s.neuRechnen) s.rate = rateErhalten(wertReal, real);
      if (E.art === 'prozent') s.rate = wertReal * P(E.prozent) / 12;
      if (E.art === 'leitplanken') {
        const quote = wertReal ? s.rate * 12 / wertReal : Infinity, quote0 = s.start ? E.betrag * anteil * 12 / (s.start / entPreis) : 0;
        if (!s.neuRechnen && quote > quote0 * 1.2) s.rate *= 0.9; else if (!s.neuRechnen && quote < quote0 * 0.8) s.rate *= 1.1;
        s.rate = Math.min(E.obergrenze * anteil, Math.max(E.untergrenze * anteil, s.rate));
      }
      s.neuRechnen = false;
      q.wunsch = s.rate * preis * mE;
      // Barreserve: einmal zu Beginn aus dem Depot genommen, in schlechten Jahren zuerst verbraucht
      if (E.barreserve > 0 && !s.reserveGefuellt) {
        s.reserveGefuellt = true; s.reserve = Math.min(wert, s.rate * 12 * preis * E.barreserve);
        einmal += s.reserve; wert -= s.reserve;
      }
      const ausReserve = q.rendite < 0 ? Math.min(s.reserve, q.wunsch) : 0;
      const ausDepot = Math.min(q.wunsch - ausReserve, wert);
      s.reserve -= ausReserve;
      q.verkauf = ausDepot + einmal;
      q.gezahlt = ausReserve + ausDepot;
      if (q.wunsch - q.gezahlt > q.wunsch * 0.02 && entLeer === null && ab(alter + 1) < endeAbs) entLeer = alter;
    });

    // Steuer auf Depotgewinne, gemeinsam für alle Depots
    const kap = (verkaeufe: number[]) => {
      let pflichtig = 0;
      plaene.forEach((q, i) => { pflichtig += q.s.vormerk + (verkaeufe[i]! > 0 ? K.depotSell(q.s.d, verkaeufe[i]!, 'newestFirst', true).taxable : 0); });
      const verlust = dep.length ? dep[0]!.d.lossCarry : 0;
      return K.kapTax(pflichtig, verlust, L, zvE, tp, A, pauschbetrag, stAlles, kapSatz);
    };

    // Gegenprobe zum Original: so viel verkaufen, dass das Wunschnetto erreicht wird
    if (a.ziel != null && plaene[0] && plaene[0].mE) {
      const q = plaene[0], m = q.mE, ziel = a.ziel * preis * m;
      const summeLaufend = [...zeile.values()].reduce((x, y) => x + y.brutto - y.steuer - y.krankenkasse, 0);
      const rM = Math.max(m, mR), sonst = summeLaufend * m / rM, wert = K.depotValue(q.s.d);
      const netto = (v: number) => sonst + v - kap([v]).tax;
      let v = 0;
      if (netto(0) < ziel) {
        if (netto(wert) < ziel) { v = wert; if (ziel - netto(wert) > 1 && entLeer === null) entLeer = alter; }
        else { let lo = 0, hi = wert; for (let k = 0; k < 40; k++) { const x = (lo + hi) / 2; if (netto(x) < ziel) lo = x; else hi = x; } v = hi; }
      }
      q.verkauf = v; q.gezahlt = v; q.wunsch = v;
      if (netto(0) > ziel) q.extra += netto(0) - ziel;
      if (!q.s.gestartet) { q.s.gestartet = true; entKapital = wert; entPreis = preis; entAbAlter = q.s.p.beginn; }
    }

    const steuerKap = plaene.length ? kap(plaene.map(q => q.verkauf)) : { tax: 0, newLoss: 0 };
    // Jedes Depot trägt die Steuer nach seinem eigenen steuerpflichtigen Betrag (Ausschüttung, Vorabpauschale, Verkaufsgewinn)
    const pflichtigJe = plaene.map(q => Math.max(0, q.s.vormerk + (q.verkauf > 0 ? K.depotSell(q.s.d, q.verkauf, 'newestFirst', true).taxable : 0)));
    const pflichtigSumme = pflichtigJe.reduce((s, x) => s + x, 0);
    plaene.forEach((q, i) => {
      const s = q.s, id = s.p.id, Z = zeile.get(id)!;
      s.d.lossCarry = i === 0 ? steuerKap.newLoss : 0;
      const tragen = pflichtigSumme ? steuerKap.tax * pflichtigJe[i]! / pflichtigSumme : 0;
      const steuerImSparen = q.mE ? 0 : tragen;
      const einzahlung = Math.max(0, q.sparen + q.extra - steuerImSparen);
      // Deckt weder die Sparrate noch die Auszahlung die Steuer (Ausschüttungen, Vorabpauschale), zahlt das Depot den Rest
      let ausDepotBezahlt = Math.max(0, steuerImSparen - q.sparen - q.extra);
      if (s.p.ausschuettend) s.d.funds[0]!.divY = 0.02 * teilJahr;
      const dy = K.depotYear(s.d, j, q.rendite, einzahlung, basiszins, {
        buyT: q.mS ? q.mS / (2 * restMonate) : 0.5, vpFracNew: q.mS ? (25 - q.mS) / 24 : 0.5,
        sell: q.verkauf ? { gross: q.verkauf, mode: 'newestFirst', t: verkaufsZeitpunkt(s.ab, j, start) } : null,
      });
      if (dy.reinvestGross > 0) K.depotBuy(s.d, dy.activeIdx, dy.reinvestGross, j);
      s.vormerk = dy.vpTaxable + dy.distTaxable;
      // Auf die Auszahlung entfällt ihr Anteil. Den Rest (Einmalentnahme, Barreserve, Ausschüttungen) zahlt das Depot.
      const aufAuszahlung = q.mE && q.verkauf ? tragen * Math.min(1, q.gezahlt / q.verkauf) : 0;
      const anteilig = a.ziel == null ? Math.min(aufAuszahlung, q.gezahlt) : aufAuszahlung;
      if (a.ziel == null && q.mE) ausDepotBezahlt += tragen - anteilig;
      if (ausDepotBezahlt > 0) K.depotSell(s.d, ausDepotBezahlt, 'newestFirst', false);
      Z.einzahlung = q.sparen; D(id).einzahlungen += q.sparen;
      Z.stand = K.depotValue(s.d) + s.reserve;
      if (q.mE && (q.verkauf || q.wunsch)) {
        Z.brutto = q.gezahlt; Z.steuer = anteilig; monate.set(id, q.mE);
      }
    });
    if (plaene.some(q => q.mE)) verlauf.push({ alter, stand: plaene.reduce((s, q) => s + zeile.get(q.s.p.id)!.stand, 0), preisindex: preis });

    // ── Private Krankenkasse je Monat nach Einkommen auf alle zahlenden Posten verteilen ──
    if (kvPrivat) {
      const zahlend = [...zeile.values()].filter(Z => Z.brutto > 0 && monate.get(Z.id)), summeMonat = zahlend.reduce((s, Z) => s + Z.brutto / monate.get(Z.id)!, 0);
      for (const Z of zahlend) Z.krankenkasse += kvPrivat / ruhestandM * (Z.brutto / monate.get(Z.id)!) / summeMonat * monate.get(Z.id)!;
    }

    // ── Zeile in Monatsbeträgen ──
    const posten = [...zeile.values()].map(Z => {
      const m = monate.get(Z.id) ?? 0;
      Z.netto = m ? (Z.brutto - Z.steuer - Z.krankenkasse) / m : 0;
      Z.brutto = m ? Z.brutto / m : 0; Z.steuer = m ? Z.steuer / m : 0; Z.krankenkasse = m ? Z.krankenkasse / m : 0;
      return Z;
    });
    jahre.push({ jahr: j, alter, preisindex: preis, posten, netto: posten.reduce((s, x) => s + x.netto, 0), brutto: posten.reduce((s, x) => s + x.brutto, 0) });

    if (j === vollJahr) {
      steuerVoll = { zvE, steuer: stAlles, kassenbeitragRente: kvGrv + kvPrivat };
      for (const v of vorsorgen) {
        const d = D(v.id), Z = zeile.get(v.id)!;
        d.vollBrutto = Z.brutto; d.vollMonate = monate.get(v.id) ?? 0;
        d.steuerpflichtig = v.art === 'gesetzlich' && d.vollMonate ? grvSt / d.vollMonate : v.art === 'avd' && d.vollMonate ? avdSteuerpflichtig / d.vollMonate : Z.brutto;
        if (v.art === 'gesetzlich') { d.punkteBrief = punkteBrief; d.punkteDelta = punkteDelta; d.rentenwert = K.SV.rw[j]; }
      }
    }
  }

  if (rente) rente.punkte = Math.max(0, punkteBrief + punkteDelta);
  if (ich.status === 'selbst' && grv) hinweise.push('Als selbstständig gerechnet: Es kommen keine Rentenpunkte mehr dazu.');
  return {
    jahre, einmalig, rente, detail, alterHeute, hinweise, steuerVoll,
    vollIndex: Math.max(0, jahre.findIndex(x => x.jahr === vollJahr)),
    arbeitBis: ich.arbeitBis ?? (rente ? rente.ab : Math.floor((arbeitEnde - monatVon(ich.geburtsdatum)) / 12)),
    entnahme: dep.length ? { ab: entAbAlter, kapital: entKapital, preisindex: entPreis, leerAlter: entLeer, bis: E.bis, verlauf } : null,
  };
}

// Verkauft wird in der Mitte der Monate, in denen im Jahr ausgezahlt wird
// (als Anteil des Jahres, im angebrochenen ersten Jahr als Anteil der restlichen Monate)
const verkaufsZeitpunkt = (abm: number, jahr: number, start: number) => {
  const anfang = Math.max(jahr * 12, start), rest = jahr * 12 + 12 - anfang;
  return Math.min(1, (Math.max(0, abm - anfang) + rest) / (2 * rest));
};
const zahl = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 });
