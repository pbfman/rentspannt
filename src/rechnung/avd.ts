// Altersvorsorgedepot: einzahlen mit Zulagen, dann Auszahlplan oder lebenslange Rente
import { planBisZu, type Avd, type Riester } from '../daten/modell';
import { wertFuer } from '../gesetz';
import { ertragsanteil } from './annahmen';
import { hochgerechnet, P } from './finanz';
import type { Avd as Topf } from './kern';
import type { Jahreslage, Rahmen } from './lauf';
import { faktorFuer, riesterStand, type Fristen } from './vertraege';

const START = 2027 * 12; // Das AVD gibt es ab 2027
const SCHWANKUNG = 0.16;

// Ein übertragener Riester-Vertrag ohne AVD daneben legt eines mit Startwerten an, unter der Kennung des Vertrags
const ausRiester = (r: Riester, planBis: number): Avd => ({
  ...(r as unknown as Avd),
  art: 'avd',
  beginn: Math.min(70, Math.max(65, r.beginn)),
  beitrag: 0,
  auszahlung: 'plan',
  planBis,
  teil: 0,
  rendite: 6,
  kosten: 0.5,
  garantie: 0,
  dynamik: 0,
  erstattung: 'depot',
  kinderzulage: 'ich',
  rentenfaktor: 27,
});

export interface AvdJahr {
  brutto: number;
  steuerpflichtig: number;
  gefoerdert: number; // Beiträge, die die Steuer mindern
  zulage: number;
  einmal: { brutto: number; steuerpflichtig: number };
}
export const KEIN_AVD: AvdJahr = {
  brutto: 0,
  steuerpflichtig: 0,
  gefoerdert: 0,
  zulage: 0,
  einmal: { brutto: 0, steuerpflichtig: 0 },
};

export class Altersvorsorgedepot {
  readonly p: Avd;
  readonly ab: number;
  readonly alterAb: number;
  private readonly topf: Topf; // gefördertes und nicht gefördertes Guthaben, getrennt für die Steuer
  private gezahlt: number;
  private rente = 0;
  private renteSteuerpflichtig = 1; // Anteil
  private begonnen = false;

  // eigenes: das eingetragene AVD, sonst entsteht eines aus dem übertragenen Riester
  static aus(
    r: Rahmen,
    eigenes: Avd | undefined,
    uebertragen: Riester[],
    alterAb: (beginn: number) => number,
    f: Fristen,
  ) {
    const p = eigenes ?? (uebertragen[0] && ausRiester(uebertragen[0], planBisZu(r.a.entnahme.bis)));
    return p ? new Altersvorsorgedepot(r, p, !!eigenes, uebertragen, alterAb(p.beginn), f) : null;
  }

  private constructor(
    private readonly r: Rahmen,
    p: Avd,
    eigenes: boolean,
    uebertragen: Riester[],
    alterAb: number,
    private readonly f: Fristen,
  ) {
    const { K } = r;
    this.p = p;
    this.alterAb = alterAb;
    this.ab = r.ab(alterAb);
    let stand = 0;
    if (eigenes) {
      const zulage = K.zulageGrund(Math.min(p.beitrag * 12, K.AVD.fMax), K.AVD) / 12;
      const beitrag = f.spart(this.ab) ? p.beitrag + zulage : 0;
      stand = hochgerechnet(r.stand(p), beitrag, P(p.rendite) - P(p.kosten), r.standAlter(p));
      r.D(p.id).standJetzt = stand;
    }
    for (const v of uebertragen) stand += Math.max(0, riesterStand(r, v, f) - v.wechselkosten);
    this.topf = K.makeAVD();
    this.topf.fv = stand;
    this.gezahlt = stand;
    r.D(p.id).stand0 = stand;
  }

  get wert() {
    return this.r.K.avdValue(this.topf);
  }

  jahr(l: Jahreslage): AvdJahr {
    const { p, r, topf } = this;
    const { K } = r;
    const kosten = P(p.kosten);
    const rendite = l.imRest(l.boerse(P(p.rendite), SCHWANKUNG), kosten);
    // Beginnt die Auszahlung mitten im Jahr, wächst das Guthaben bis dahin und der Rest danach, jeder Teil für seine Monate
    const anfang = Math.max(r.start, l.j * 12);
    const sparTeil = Math.min(1, Math.max(0, this.ab - anfang) / l.restMonate);
    const teil = (anteil: number) =>
      anteil === 1 ? rendite : Math.pow(Math.max(0.01, 1 + rendite - kosten), anteil) - 1 + kosten;

    const foerderung = this.spare(l, sparTeil, teil(sparTeil), kosten);

    const zahlAb = Math.max(this.ab, anfang);
    const halb = this.halberGewinn(zahlAb);
    const einmal = r.monate(l.j, this.ab, Infinity) && !this.begonnen ? this.beginne(l, halb) : KEIN_AVD.einmal;
    const auszahlung = this.zahleAus(l, zahlAb, halb);
    if (sparTeil < 1) K.avdGrowPaid(topf, teil(1 - sparTeil), kosten, auszahlung.ausTopf, 0.5);
    l.zeile(p.id).stand = this.wert;
    return { ...foerderung, einmal, brutto: auszahlung.brutto, steuerpflichtig: auszahlung.steuerpflichtig };
  }

  private spare(l: Jahreslage, sparTeil: number, rendite: number, kosten: number) {
    const { p, r, topf } = this;
    const { K, ich } = r;
    const bis = Math.min(this.ab, this.f.arbeitEnde);
    const m = Math.max(0, r.monate(l.j, START, bis));
    const pause = Math.min(m, r.pauseMonate(p, l.j, START, bis));
    const beitrag = Math.min(
      K.AVD.einMax,
      l.beitraege(p, p.beitrag, p.dynamik, m - pause, pause) + l.einmalzahlungen(p),
    );
    if (!(beitrag > 0)) {
      if (sparTeil > 0) K.avdGrowPaid(topf, rendite, kosten, 0, 0);
      return { gefoerdert: 0, zulage: 0 };
    }
    const gefoerdert = Math.min(beitrag, K.AVD.fMax);
    const wirdGefoerdert = ich.avdFoerderungBis == null || l.j <= ich.avdFoerderungBis;
    const zulage = wirdGefoerdert ? this.zulage(gefoerdert, l.n) : 0;
    topf.startAbs ??= Math.max(l.j * 12, r.start);
    const mitte = r.monate(l.j, START, bis) / (2 * sparTeil * l.restMonate);
    K.avdSaveYear(topf, rendite, kosten, gefoerdert, beitrag - gefoerdert, zulage, mitte);
    this.gezahlt += beitrag + zulage;
    const Z = l.zeile(p.id);
    Z.einzahlung = beitrag;
    Z.zulage = zulage;
    const D = r.D(p.id);
    D.einzahlungen += beitrag;
    D.zulagen += zulage;
    return wirdGefoerdert ? { gefoerdert, zulage } : { gefoerdert: 0, zulage: 0 };
  }

  private zulage(beitrag: number, jahre: number): number {
    const { K, ich } = this.r;
    const kinder = this.p.kinderzulage === 'ich' && ich.alterJuengstes + jahre < 18 ? ich.kinder : 0;
    const jeKind = beitrag >= K.AVD.minEigen ? Math.min(beitrag, K.AVD.kindMax) : 0;
    return K.zulageGrund(beitrag, K.AVD) + kinder * jeKind;
  }

  // Beiträge ohne Förderung: vom Gewinn ist nach zwölf Jahren und ab 62 nur die Hälfte steuerpflichtig (§ 22 Nr. 5 Satz 2 c EStG)
  private halberGewinn(zahlAb: number): boolean {
    const { werte, ab } = this.r;
    const seit = this.topf.startAbs;
    return (
      seit != null &&
      zahlAb - seit >= wertFuer(werte, 'avd.haelfteNachJahren', 9999) * 12 &&
      zahlAb >= ab(wertFuer(werte, 'avd.haelfteAbAlter', 9999))
    );
  }

  // Zum Beginn: Garantie auffüllen, Teilbetrag auszahlen, bei „Rente“ den Rest umwandeln
  private beginne(l: Jahreslage, halb: boolean) {
    const { p, r, topf } = this;
    const { K } = r;
    this.begonnen = true;
    const garantiert = P(p.garantie) * this.gezahlt;
    if (garantiert > this.wert) topf.fv += garantiert - this.wert;
    const D = r.D(p.id);
    D.kapitalBeginn = this.wert;
    D.beginnPreis = l.preis;
    D.garantiertKapital = garantiert;
    const teil = K.avdWithdraw(topf, this.wert * Math.min(P(p.teil), K.AVD.teilMax), halb);
    const Z = l.zeile(p.id);
    Z.auszahlung += teil.gross;
    if (p.auszahlung === 'rente') {
      const rest = this.wert;
      // Rente aus Beiträgen ohne Förderung: nur der Ertragsanteil ist steuerpflichtig
      this.renteSteuerpflichtig = rest ? (topf.fv + topf.uv * ertragsanteil(r.werte, this.alterAb)) / rest : 1;
      D.rentenfaktor = faktorFuer(p.rentenfaktor, this.alterAb);
      this.rente = (rest / 1e4) * D.rentenfaktor;
      Z.auszahlung += rest;
      Object.assign(topf, { fv: 0, uv: 0, uCost: 0 });
    }
    return { brutto: teil.gross, steuerpflichtig: teil.taxable };
  }

  private zahleAus(l: Jahreslage, zahlAb: number, halb: boolean) {
    const { p, r, topf } = this;
    const Z = l.zeile(p.id);
    const ende = p.auszahlung === 'plan' ? r.ab(p.planBis) : Infinity;
    const m = r.monate(l.j, this.ab, ende);
    let brutto = 0;
    let steuerpflichtig = 0;
    let ausTopf = 0;
    if (m && p.auszahlung === 'plan') {
      // Auszahlplan: restliches Guthaben geteilt durch die restlichen Monate, jedes Jahr neu
      const rest = ende - zahlAb;
      const w = r.K.avdWithdraw(topf, rest <= m ? this.wert : (this.wert * m) / rest, halb);
      brutto = ausTopf = w.gross;
      steuerpflichtig = w.taxable;
      Z.auszahlung += w.gross;
    } else if (m) {
      brutto = this.rente * m;
      steuerpflichtig = brutto * this.renteSteuerpflichtig;
    }
    if (brutto) {
      Z.brutto = brutto;
      l.monate.set(p.id, m);
    }
    return { brutto, steuerpflichtig, ausTopf };
  }
}
