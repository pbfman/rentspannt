// Depots: sparen, im Alter entnehmen, Steuer auf Gewinne. Mehrere Depots werden zusammen versteuert.
import type { Depot, Entnahme } from '../daten/modell';
import { wertFuer } from '../gesetz';
import { P, rateErhalten } from './finanz';
import type { Depot as Bestand, Steuerprofil } from './kern';
import type { EntnahmeLauf, Jahreslage, Rahmen } from './lauf';

const AUSSCHUETTUNG = 0.02; // angenommen, im Jahr

interface Zustand {
  p: Depot;
  bestand: Bestand; // Anteile mit Kaufjahr und Kaufpreis
  ab: number; // Beginn der Entnahme
  sparBis: number;
  vormerk: number; // steuerpflichtig aus dem Vorjahr: Vorabpauschale und Ausschüttungen
  rate: number; // geplante Rate im Monat, in heutiger Kaufkraft
  reserve: number; // Barreserve
  reserveGefuellt: boolean;
  begonnen: boolean;
  start: number; // Wert zu Beginn der Entnahme, für die Leitplanken
  neuRechnen: boolean;
}

// Was in einem Jahr mit einem Depot geschehen soll
interface Vorhaben {
  s: Zustand;
  rendite: number;
  verlust: boolean; // seit dem Beginn der Entnahme fällt der Kurs in diesem Jahr
  kurs: (t: number) => number; // Kurs nach dem Anteil t des Jahres, der Jahresanfang ist 1
  sparMonate: number;
  sparen: number;
  zufluss: number; // Einmalzahlungen, Steuererstattung, Einmalbeträge aus anderen Verträgen
  monate: number; // Monate mit Entnahme
  wunsch: number; // geplante Raten im Jahr
  gezahlt: number; // davon wirklich gezahlt
  einmal: number; // Einmalentnahme zu Beginn
  sofort: { betrag: number; t: number }; // Verkauf am ersten Tag: Einmalentnahme und Barreserve
  verkauf: number; // alle Verkäufe, auch „sofort“
  direkt: number; // aus Sparrate und Zufluss bezahlt, ohne Verkauf
}

// Die Einkommensteuer des Jahres, auf der die Steuer für Gewinne aufsetzt
export interface Steuerlage {
  zvE: number;
  steuer: number;
  profil: Steuerprofil;
}

// Nur für die Gegenprobe zum Original: Das Depot füllt das Netto bis zu einem festen Ziel auf
export interface Ziel {
  netto: number; // im Monat, in heutiger Kaufkraft
  sonstNetto: number; // Netto aller anderen Posten im Jahr
  renteMonate: number;
}

// Verkauft wird in der Mitte der Monate, in denen im Jahr ausgezahlt wird
// (als Anteil des Jahres, im angebrochenen ersten Jahr als Anteil der restlichen Monate)
const verkaufsZeitpunkt = (ab: number, jahr: number, start: number) => {
  const anfang = Math.max(jahr * 12, start);
  const rest = jahr * 12 + 12 - anfang;
  return Math.min(1, (Math.max(0, ab - anfang) + rest) / (2 * rest));
};

export class Depots {
  private readonly depots: Zustand[];
  private readonly E: Entnahme;
  private readonly bis: number; // Ende der Entnahme
  private readonly lauf: Omit<EntnahmeLauf, 'aufEinmal' | 'bis'> = {
    ab: 0,
    kapital: 0,
    preisindex: 1,
    leerAlter: null,
    verlauf: [],
  };
  private readonly aufEinmal = { brutto: 0, steuer: 0 };

  constructor(
    private readonly r: Rahmen,
    liste: Depot[],
    f: { beginn: (v: Depot) => number; arbeitEnde: number; eingezahltBis: (v: Depot) => number },
  ) {
    this.E = r.a.entnahme;
    this.bis = r.ab(Math.max(this.E.bis, r.alterHeute + 1));
    this.depots = liste.map(p => {
      const ab = f.beginn(p);
      const sparBis = Math.min(p.sparBis != null ? r.ab(p.sparBis) : f.arbeitEnde, ab);
      const bisher = Math.min(f.eingezahltBis(p), p.sparBis != null ? r.ab(p.sparBis) : Infinity);
      const { stand, eingezahlt } = r.standHeute(p, p.sparrate, P(p.rendite) - P(p.kosten), bisher);
      const wert = stand + p.einmalig;
      Object.assign(r.D(p.id), { stand0: wert, standJetzt: stand });
      const bestand = r.K.makeDepot({
        funds: [
          {
            name: p.name,
            type: p.ausschuettend ? 'dist' : 'acc',
            tf: p.aktienfonds ? wertFuer(r.werte, 'teilfreistellung.aktien', 9999) : 0,
            ter: P(p.kosten),
            divY: p.ausschuettend ? AUSSCHUETTUNG : 0,
            from: r.startJahr,
            to: 2199,
          },
        ],
        startValue: wert,
        startCost: Math.min(wert, p.einstand + eingezahlt + p.einmalig),
        startYear: r.startJahr,
      });
      return {
        p,
        bestand,
        ab,
        sparBis,
        vormerk: 0,
        rate: 0,
        reserve: 0,
        reserveGefuellt: false,
        begonnen: false,
        start: wert,
        neuRechnen: false,
      };
    });
  }

  get gibtEs() {
    return this.depots.length > 0;
  }

  // Einmalbeträge aus anderen Verträgen landen im ersten Depot. Läuft die Entnahme schon, wird die Rate neu berechnet.
  nimmEinmalbetrag() {
    this.depots[0]!.neuRechnen = this.depots[0]!.begonnen;
  }

  jahr(l: Jahreslage, zufluss: number, steuer: Steuerlage, ziel: Ziel | null) {
    const vorhaben = this.depots.map((s, i) => this.vorhaben(s, l, i === 0 ? zufluss : 0));
    const werte = vorhaben.map(q => this.r.K.depotValue(q.s.bestand));
    const summe = werte.reduce((a, b) => a + b, 0);
    vorhaben.forEach((q, i) => {
      q.monate = this.r.monate(l.j, q.s.ab, this.E.art === 'aufbrauchen' ? this.bis : Infinity);
      if (q.monate && !ziel) this.planeEntnahme(q, l, summe ? werte[i]! / summe : 1 / vorhaben.length, steuer);
    });
    if (ziel && vorhaben[0]?.monate) this.fuelleAuf(vorhaben[0], ziel, l, steuer);
    this.fuehreAus(vorhaben, l, steuer, !!ziel);
    if (vorhaben.some(q => q.monate))
      this.lauf.verlauf.push({
        alter: l.alter,
        stand: vorhaben.reduce((s, q) => s + l.zeile(q.s.p.id).stand, 0),
        preisindex: l.preis,
      });
  }

  ergebnis(): EntnahmeLauf | null {
    if (!this.gibtEs) return null;
    const { brutto, steuer } = this.aufEinmal;
    return { ...this.lauf, aufEinmal: { brutto, steuer, netto: brutto - steuer }, bis: this.E.bis };
  }

  // Rendite, Kursverlauf und Einzahlungen dieses Jahres
  private vorhaben(s: Zustand, l: Jahreslage, zufluss: number): Vorhaben {
    const { p } = s;
    const { r, E } = this;
    const kosten = P(p.kosten);
    // Das Szenario gilt ab dem Beginn der Entnahme. Beginnt sie mitten im Jahr, wächst das Depot bis dahin wie bisher.
    const vorher =
      r.monate(l.j, s.ab, Infinity) > 0 ? Math.max(0, s.ab - Math.max(r.start, l.j * 12)) / l.restMonate : 1;
    const beginnJahr = Math.floor(s.ab / 12);
    const schwach = E.boerse === 'schwach' && l.j >= beginnJahr && l.j - beginnJahr < E.schwachJahre;
    // Der Crash kommt im gewählten Alter, frühestens im ersten Jahr der Entnahme
    const crash = E.boerse === 'crash' && l.j === Math.max(r.geburtsjahr + E.crashAlter, beginnJahr);
    const faktor = (rendite: number, anteil: number) =>
      anteil > 0 ? Math.pow(Math.max(0.01, 1 + l.boerse(rendite, P(p.schwankung)) - kosten), anteil * l.teilJahr) : 1;
    const bisher = faktor(P(p.rendite), vorher);
    const imAlter = schwach ? P(E.schwachRendite) : P(E.rendite ?? p.rendite);
    // Der Crash ist ein einmaliger Verlust, er trifft auch in einem angebrochenen Jahr ganz
    const danach = crash ? 1 - P(E.crash) : faktor(imAlter, 1 - vorher);

    const monate = r.monate(l.j, 0, s.sparBis);
    const pause = r.pauseMonate(p, l.j, 0, s.sparBis);
    const sparMonate = Math.max(0, monate - pause);
    return {
      s,
      rendite: bisher * danach - 1 + kosten,
      verlust: crash || l.boerse(imAlter, P(p.schwankung)) < -1e-9,
      kurs: t =>
        t < vorher
          ? Math.pow(bisher, t / vorher)
          : bisher * Math.pow(danach, vorher < 1 ? (t - vorher) / (1 - vorher) : 0),
      sparMonate,
      sparen: l.beitraege(p, p.sparrate, p.dynamik, sparMonate, Math.min(monate, pause)),
      zufluss: l.einmalzahlungen(p) + zufluss,
      monate: 0,
      wunsch: 0,
      gezahlt: 0,
      einmal: 0,
      sofort: { betrag: 0, t: 0 },
      verkauf: 0,
      direkt: 0,
    };
  }

  // anteil: so viel trägt dieses Depot von Beträgen, die für alle zusammen gelten
  private planeEntnahme(q: Vorhaben, l: Jahreslage, anteil: number, steuer: Steuerlage) {
    const { s } = q;
    const { r, E } = this;
    const { K } = r;
    // Beginnt die Entnahme mitten im Jahr, zählt das Guthaben an diesem Tag: mit den Sparraten und dem Wachstum bis dahin
    const jahreBisBeginn = s.begonnen ? 0 : Math.max(0, s.ab - Math.max(r.start, l.j * 12)) / 12;
    const bisher = 1 + P(s.p.rendite) - P(s.p.kosten);
    const wuchs = Math.pow(bisher, jahreBisBeginn);
    let wert = (K.depotValue(s.bestand) + q.zufluss) * wuchs + q.sparen * Math.pow(bisher, jahreBisBeginn / 2);
    if (!s.begonnen) {
      this.beginne(s, l, wert, wuchs, steuer);
      q.einmal = Math.min(wert, E.einmal * l.preis * anteil);
      wert -= q.einmal;
      if (E.art === 'fest' || E.art === 'leitplanken') s.rate = E.betrag * anteil;
      s.start = wert;
    }
    this.setzeRate(s, l, wert, anteil, jahreBisBeginn);
    q.wunsch = s.rate * l.preis * q.monate;

    // Barreserve: einmal zu Beginn aus dem Depot genommen, in schlechten Jahren zuerst verbraucht
    let amErstenTag = q.einmal;
    if (E.barreserve > 0 && !s.reserveGefuellt) {
      s.reserveGefuellt = true;
      s.reserve = Math.min(wert, s.rate * 12 * l.preis * E.barreserve);
      amErstenTag += s.reserve;
    }
    this.planeVerkauf(q, l, amErstenTag, (jahreBisBeginn * 12) / l.restMonate);
  }

  private beginne(s: Zustand, l: Jahreslage, wert: number, wuchs: number, steuer: Steuerlage) {
    const { r, E, lauf } = this;
    const { K } = r;
    s.begonnen = true;
    s.neuRechnen = true;
    lauf.kapital += wert;
    lauf.preisindex = l.preis;
    lauf.ab = Math.max(E.ab ?? s.p.beginn, r.alterHeute);
    Object.assign(r.D(s.p.id), { kapitalBeginn: wert, beginnPreis: l.preis });
    // Zum Vergleich: Verkauf des ganzen Depots im ersten Jahr der Entnahme
    const ganz = K.depotValue(s.bestand);
    const gewinn =
      K.depotSell(s.bestand, ganz, 'newestFirst', true).taxable + ganz * (wuchs - 1) * (1 - s.bestand.funds[0]!.tf);
    this.aufEinmal.brutto += wert;
    this.aufEinmal.steuer += this.steuerAuf(gewinn, 0, l, steuer).tax;
  }

  // Rate je nach Art der Entnahme, im Monat und in heutiger Kaufkraft
  private setzeRate(s: Zustand, l: Jahreslage, wert: number, anteil: number, jahreBisBeginn: number) {
    const { r, E } = this;
    const rendite = P(E.rendite ?? s.p.rendite) - P(s.p.kosten);
    const wertReal = wert / l.preis;
    if (E.art === 'aufbrauchen' && s.neuRechnen)
      s.rate =
        this.rateBisEnde(
          wert + s.reserve,
          Math.pow(1 + rendite, jahreBisBeginn),
          rendite,
          l.j,
          s.ab,
          12 * E.barreserve,
        ) / l.preis;
    if (E.art === 'erhalten' && s.neuRechnen) {
      const real = (1 + rendite) / (1 + r.A.inflation) - 1;
      s.rate = rateErhalten(wertReal + s.reserve / l.preis, real) / (1 + 12 * E.barreserve * rateErhalten(1, real));
    }
    if (E.art === 'prozent') s.rate = (wertReal * P(E.prozent)) / 12;
    if (E.art === 'leitplanken') {
      // Steigt die Quote über 120 % des Startwerts, sinkt die Rate um 10 %. Fällt sie unter 80 %, steigt sie um 10 %.
      const quote = wertReal ? (s.rate * 12) / wertReal : Infinity;
      const quoteStart = s.start ? (E.betrag * anteil * 12) / (s.start / this.lauf.preisindex) : 0;
      if (!s.neuRechnen && quote > quoteStart * 1.2) s.rate *= 0.9;
      else if (!s.neuRechnen && quote < quoteStart * 0.8) s.rate *= 1.1;
      s.rate = Math.min(E.obergrenze * anteil, Math.max(E.untergrenze * anteil, s.rate));
    }
    s.neuRechnen = false;
  }

  // Monatsrate in Preisen des ersten Jahres, mit der die Jahresschritte genau bis zum Ende reichen:
  // Barwert aller Verkäufe zu ihren Zeitpunkten, die Rate steigt mit den Preisen.
  // Eine Barreserve (in Monatsraten) bringt keinen Zins und deckt ohne Verlustjahre die letzten Raten.
  // wert: Guthaben am Tag des Beginns, wuchs: Wachstum vom Jahresanfang bis dahin, mit derselben Rendite wie danach
  private rateBisEnde(wert: number, wuchs: number, rendite: number, jahr: number, ab: number, reserveMonate: number) {
    const { r, bis } = this;
    const rest0 = (12 - Math.max(0, r.start - jahr * 12)) / 12;
    let barwert = 0;
    let reserve = reserveMonate;
    for (let j = Math.ceil(bis / 12) - 1; j >= jahr; j--) {
      const m = r.monate(j, ab, bis);
      if (!m) continue;
      const t = verkaufsZeitpunkt(ab, j, r.start);
      const zeit = j === jahr ? t * rest0 : rest0 + j - jahr - 1 + t;
      const betrag = (m * r.preis(j)) / r.preis(jahr);
      const gedeckt = Math.min(betrag, reserve);
      reserve -= gedeckt;
      barwert += (betrag - gedeckt) / Math.pow(1 + rendite, zeit);
    }
    const nenner = reserveMonate - reserve + wuchs * barwert;
    return nenner ? wert / nenner : wert;
  }

  // Verfügbar ist der Wert zum Zeitpunkt des Verkaufs und was im selben Jahr zufließt. Einmalentnahme und Reserve
  // gehen am ersten Tag der Entnahme heraus (t0), die Raten im Mittel zur Mitte der Zahlungsmonate (t).
  private planeVerkauf(q: Vorhaben, l: Jahreslage, amErstenTag: number, t0: number) {
    const { s } = q;
    const { r, lauf } = this;
    const wert = r.K.depotValue(s.bestand);
    const t = verkaufsZeitpunkt(s.ab, l.j, r.start);
    const zugang = q.zufluss + q.sparen;
    q.sofort = { betrag: Math.min(amErstenTag, wert * q.kurs(t0)), t: t0 };
    const imDepot = Math.max(0, wert - q.sofort.betrag / q.kurs(t0)) * q.kurs(t);
    const direktSofort = Math.min(amErstenTag - q.sofort.betrag, zugang);
    const frei = imDepot + zugang - direktSofort;
    // In Verlustjahren zuerst aus der Reserve, sonst erst, wenn das Depot nicht mehr reicht
    const ausReserve = Math.min(s.reserve, q.verlust ? q.wunsch : Math.max(0, q.wunsch - frei));
    const ausDepot = Math.min(q.wunsch - ausReserve, frei);
    const ratenVerkauf = Math.min(ausDepot, imDepot);
    s.reserve -= ausReserve;
    q.verkauf = q.sofort.betrag + ratenVerkauf;
    q.direkt = direktSofort + ausDepot - ratenVerkauf;
    q.gezahlt = ausReserve + ausDepot;
    const reichtNicht = q.wunsch - q.gezahlt > q.wunsch * 0.02;
    if (reichtNicht && lauf.leerAlter === null && r.ab(l.alter + 1) < this.bis) lauf.leerAlter = l.alter;
  }

  // Steuer auf Gewinne: Abgeltungssteuer oder, wenn günstiger, der persönliche Steuersatz
  private steuerAuf(gewinn: number, verlust: number, l: Jahreslage, { zvE, steuer, profil }: Steuerlage) {
    const { K, ich, A } = this.r;
    const freibetrag = Math.min(
      ich.verheiratet ? K.LAW.sparerPB : K.LAW.sparerPB / 2,
      this.depots.reduce((s, x) => s + x.p.freistellung, 0),
    );
    const satz = ich.kapSteuerAb != null && l.j >= ich.kapSteuerAb ? P(ich.kapSteuerSatz) : K.LAW.abgSt;
    const mitSoli = (satz / (1 + satz * profil.kist)) * (1 + K.LAW.soliKap + profil.kist);
    return K.kapTax(gewinn, verlust, l.L, zvE, profil, A, freibetrag, steuer, mitSoli);
  }
  // Steuerpflichtig je Depot: Vormerkung aus dem Vorjahr und der Gewinn aus einem Verkauf
  private pflichtig = (s: Zustand, verkauf: number) =>
    s.vormerk + (verkauf > 0 ? this.r.K.depotSell(s.bestand, verkauf, 'newestFirst', true).taxable : 0);
  // Gemeinsam für alle Depots
  private gewinnsteuer(vorhaben: Vorhaben[], verkaeufe: number[], l: Jahreslage, steuer: Steuerlage) {
    const summe = vorhaben.reduce((x, q, i) => x + this.pflichtig(q.s, verkaeufe[i]!), 0);
    return this.steuerAuf(summe, this.depots[0]?.bestand.lossCarry ?? 0, l, steuer);
  }

  // Verkaufen, sparen und wachsen lassen. Jedes Depot trägt die Steuer nach seinem eigenen steuerpflichtigen Betrag.
  private fuehreAus(vorhaben: Vorhaben[], l: Jahreslage, steuer: Steuerlage, mitZiel: boolean) {
    if (!vorhaben.length) return;
    const verkaeufe = vorhaben.map(q => q.verkauf);
    const { tax, newLoss } = this.gewinnsteuer(vorhaben, verkaeufe, l, steuer);
    const pflichtig = vorhaben.map(q => Math.max(0, this.pflichtig(q.s, q.verkauf)));
    const summe = pflichtig.reduce((s, x) => s + x, 0);
    vorhaben.forEach((q, i) => {
      q.s.bestand.lossCarry = i === 0 ? newLoss : 0;
      this.fuehreEinesAus(q, l, summe ? (tax * pflichtig[i]!) / summe : 0, mitZiel);
    });
  }

  private fuehreEinesAus(q: Vorhaben, l: Jahreslage, steuer: number, mitZiel: boolean) {
    const { s } = q;
    const { K, start, D } = this.r;
    const { bestand } = s;
    const beimSparen = q.monate ? 0 : steuer;
    const uebrig = q.sparen + q.zufluss - q.direkt;
    const einzahlung = Math.max(0, uebrig - beimSparen);
    // Deckt weder die Sparrate noch die Auszahlung die Steuer (Ausschüttungen, Vorabpauschale), zahlt das Depot den Rest
    let ausDepotBezahlt = Math.max(0, beimSparen - uebrig);

    // Der Kern kennt je Jahr nur eine Rendite und damit nur einen geraden Weg vom ersten zum letzten Kurs.
    // Damit der Verkauf den richtigen Kurs bekommt, werden Zeitpunkt und, wo das nicht reicht, der Betrag umgerechnet.
    const ganzesJahr = Math.log(q.kurs(1));
    const verkauf = (betrag: number, t: number) => {
      const kurs = q.kurs(t);
      const zeit = Math.abs(ganzesJahr) < 1e-12 ? t : Math.min(1, Math.max(0, Math.log(kurs) / ganzesJahr));
      return { gross: (betrag * Math.exp(zeit * ganzesJahr)) / kurs, mode: 'newestFirst', t: zeit };
    };
    if (s.p.ausschuettend) bestand.funds[0]!.divY = AUSSCHUETTUNG * l.teilJahr;
    const jahr = K.depotYear(bestand, l.j, q.rendite, einzahlung, l.L.basiszins * l.teilJahr, {
      buyT: q.sparMonate ? q.sparMonate / (2 * l.restMonate) : 0.5,
      vpFracNew: q.sparMonate ? (25 - q.sparMonate) / 24 : 0.5,
      sell: q.verkauf
        ? [
            verkauf(q.sofort.betrag, q.sofort.t),
            verkauf(q.verkauf - q.sofort.betrag, verkaufsZeitpunkt(s.ab, l.j, start)),
          ]
        : null,
    });
    if (jahr.reinvestGross > 0) K.depotBuy(bestand, jahr.activeIdx, jahr.reinvestGross, l.j);
    s.vormerk = jahr.vpTaxable + jahr.distTaxable;

    // Auf die Auszahlung entfällt ihr Anteil. Den Rest (Einmalentnahme, Barreserve, Ausschüttungen) zahlt das Depot.
    const aufAuszahlung = q.monate && q.verkauf ? steuer * Math.min(1, q.gezahlt / q.verkauf) : 0;
    const traegtEmpfaenger = mitZiel ? aufAuszahlung : Math.min(aufAuszahlung, q.gezahlt);
    if (!mitZiel && q.monate) ausDepotBezahlt += steuer - traegtEmpfaenger;
    if (ausDepotBezahlt > 0) K.depotSell(bestand, ausDepotBezahlt, 'newestFirst', false);

    D(s.p.id).einzahlungen += q.sparen;
    const Z = l.zeile(s.p.id);
    Z.einzahlung = q.sparen;
    Z.stand = K.depotValue(bestand) + s.reserve;
    Z.zufluss = q.zufluss;
    Z.auszahlung = q.gezahlt + q.einmal;
    Z.steuerJahr = steuer;
    if (q.monate && (q.verkauf || q.wunsch)) {
      Z.brutto = q.gezahlt;
      Z.steuer = traegtEmpfaenger;
      l.monate.set(s.p.id, q.monate);
    }
  }

  // Gegenprobe zum Original: so viel verkaufen, dass das Wunschnetto erreicht wird
  private fuelleAuf(q: Vorhaben, z: Ziel, l: Jahreslage, steuer: Steuerlage) {
    const { lauf } = this;
    const m = q.monate;
    const ziel = z.netto * l.preis * m;
    const sonst = (z.sonstNetto * m) / Math.max(m, z.renteMonate);
    const wert = this.r.K.depotValue(q.s.bestand);
    const netto = (v: number) => sonst + v - this.gewinnsteuer([q], [v], l, steuer).tax;
    let v = 0;
    if (netto(0) < ziel) {
      if (netto(wert) < ziel) {
        v = wert;
        if (ziel - netto(wert) > 1 && lauf.leerAlter === null) lauf.leerAlter = l.alter;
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
    q.verkauf = q.gezahlt = q.wunsch = v;
    if (netto(0) > ziel) q.zufluss += netto(0) - ziel;
    if (!q.s.begonnen) {
      q.s.begonnen = true;
      Object.assign(lauf, { kapital: wert, preisindex: l.preis, ab: q.s.p.beginn });
    }
  }
}
