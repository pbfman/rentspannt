// Verträge, die eine lebenslange Rente oder einen Einmalbetrag zahlen: betriebliche Altersvorsorge und Riester
import type { Avd, Betrieblich, Riester, Vorsorge } from '../daten/modell';
import { vertragsrendite } from './annahmen';
import { P } from './finanz';
import { ABZUG_BISHER, type Sonderausgabe, type Verteilung } from './foerderung';
import type { Jahreslage, Rahmen } from './lauf';

// Beginn je Vorsorge in Monaten, und ob bis dahin heute noch eingezahlt wird
export interface Fristen {
  beginn: (v: Betrieblich | Riester) => number;
  eingezahltBis: (v: Vorsorge) => number; // Monat, ab dem keine Beiträge mehr fließen, auch wenn er schon vorbei ist
  arbeitEnde: number;
  zulageSeitStand: (v: Avd | Riester, monat: number) => number; // im Monat, für das Hochrechnen eines älteren Stands
}

// Der Rentenfaktor gilt für 67, je Jahr früher oder später 3 % weniger oder mehr
export const faktorFuer = (faktor: number, alter: number) => faktor * (1 + 0.03 * (alter - 67));

interface Vertrag<V> {
  p: V;
  ab: number;
  stand: number;
  gezahlt: number; // Untergrenze für Garantien
  rente: number; // im Monat, sobald sie läuft
}

export class BetrieblicheVertraege {
  private readonly vertraege: (Vertrag<Betrieblich> & { umgewandelt: boolean })[];

  constructor(
    private readonly r: Rahmen,
    liste: Betrieblich[],
    private readonly f: Fristen,
  ) {
    this.vertraege = liste.map(p => {
      const { stand } = r.standHeute(p, p.eigen + p.zuschuss, vertragsrendite(p) / 100, f.eingezahltBis(p));
      Object.assign(r.D(p.id), { stand0: stand, standJetzt: stand });
      return { p, ab: f.beginn(p), stand, gezahlt: stand, rente: 0, umgewandelt: false };
    });
  }

  // Ein Jahr weiter. brutto: ausgezahlte Renten, einmal: Einmalbeträge, die in diesem Jahr fällig werden
  jahr(l: Jahreslage): { brutto: number; einmal: { id: string; wert: number }[] } {
    let brutto = 0;
    const einmal: { id: string; wert: number }[] = [];
    for (const s of this.vertraege) {
      const Z = l.zeile(s.p.id);
      if (!s.umgewandelt) {
        this.spare(s, l);
        if (this.r.monate(l.j, s.ab, Infinity)) {
          const wert = this.wandleUm(s, l);
          if (s.p.auszahlung === 'kapital') einmal.push({ id: s.p.id, wert });
        }
        Z.stand = s.stand;
      }
      const m = this.r.monate(l.j, s.ab, Infinity);
      if (s.umgewandelt && s.rente && m) {
        Z.brutto = s.rente * m;
        brutto += Z.brutto;
        l.monate.set(s.p.id, m);
      }
    }
    return { brutto, einmal };
  }

  private spare(s: Vertrag<Betrieblich>, l: Jahreslage) {
    const { p } = s;
    const { r } = this;
    const bis = Math.min(s.ab, this.f.arbeitEnde);
    const m = Math.max(0, r.monate(l.j, 0, bis));
    const pause = Math.min(m, r.pauseMonate(p, l.j, 0, bis));
    const beitrag = l.beitraege(p, p.eigen + p.zuschuss, p.dynamik, m - pause, pause) + l.einmalzahlungen(p);
    // An der Börse schwankt nur der Fondsanteil
    const fonds = P(p.fondsanteil);
    const rendite =
      fonds * l.boerse(P(p.gesamtrendite ?? p.renditeFonds), 0.16) +
      (1 - fonds) * P(p.gesamtrendite ?? p.renditeRest) -
      P(p.kosten);
    const anteil = r.monate(l.j, 0, s.ab) / 12;
    s.stand = s.stand * Math.pow(Math.max(0.01, 1 + rendite), anteil) + beitrag * (1 + (rendite * anteil) / 2);
    s.gezahlt += beitrag;
    l.zeile(p.id).einzahlung = beitrag;
    r.D(p.id).einzahlungen += beitrag;
  }

  // Zum Beginn wird aus dem Guthaben eine Rente oder ein Einmalbetrag, nie weniger als garantiert
  private wandleUm(s: Vertrag<Betrieblich> & { umgewandelt: boolean }, l: Jahreslage): number {
    const { p } = s;
    const D = this.r.D(p.id);
    const garantiert = P(p.garantie) * s.gezahlt;
    const wert = Math.max(s.stand, garantiert);
    const alter = Math.max(p.beginn, this.r.alterHeute);
    // Die Mindestrente aus dem Vertrag gilt für das Garantiekapital aus dem Vertrag; bei anderen Beiträgen ändert sie sich mit
    const ausMindestrente = p.garantiekapital > 0 ? (p.mindestrente / p.garantiekapital) * 1e4 : 0;
    s.umgewandelt = true;
    D.kapitalBeginn = wert;
    D.beginnPreis = l.preis;
    D.garantiertKapital = garantiert;
    D.rentenfaktor = faktorFuer(p.rentenfaktor, alter);
    l.zeile(p.id).auszahlung = wert;
    if (p.auszahlung === 'rente') {
      D.garantiert = (garantiert / 1e4) * faktorFuer(Math.max(p.rentenfaktorGarantiert, ausMindestrente), alter);
      s.rente = Math.max((wert / 1e4) * D.rentenfaktor, D.garantiert);
    }
    s.stand = 0;
    return wert;
  }

  // Monate, in denen in diesem Jahr mindestens eine betriebliche Rente läuft. Der Freibetrag der Krankenkasse gilt nur einmal.
  monateMitRente = (jahr: number) =>
    Math.max(0, ...this.vertraege.map(s => (s.rente ? this.r.monate(jahr, s.ab, Infinity) : 0)));
  // Verträge, die in diesem Jahr eine Rente zahlen
  zahlende = (l: Jahreslage) => this.vertraege.filter(s => s.rente && l.zeile(s.p.id).brutto).map(s => s.p.id);
}

export const riesterStand = (r: Rahmen, p: Riester, f: Fristen) => {
  const bis = p.verwendung === 'behalten' ? f.eingezahltBis(p) : 0;
  return r.standHeute(p, p.beitrag, P(p.rendite) - P(p.kosten), bis, { zulage: m => f.zulageSeitStand(p, m) });
};

// Riester-Verträge, die weiterlaufen oder ruhen. Ein übertragener geht im AVD auf.
// Zum Beginn sicher sind Beiträge und Zulagen (§ 1 Abs. 1 Satz 1 Nr. 3 AltZertG in der Fassung bis 2026), nicht das Guthaben.
export class RiesterVertraege {
  private readonly vertraege: (Vertrag<Riester> & { garantiefaktor: number })[];

  constructor(
    private readonly r: Rahmen,
    liste: Riester[],
    private readonly f: Fristen,
  ) {
    this.vertraege = liste.map(p => {
      const { stand, eingezahlt } = riesterStand(r, p, f);
      Object.assign(r.D(p.id), { stand0: stand, standJetzt: stand });
      // Ohne Summe der Einzahlungen nehmen wir das Guthaben
      const bisher = p.eingezahlt + p.zulagen || r.stand(p);
      // Die garantierte Rente gilt für das, was bisher eingezahlt ist. Weitere Beiträge erhöhen sie im selben Verhältnis.
      const garantiefaktor = bisher ? (p.garantierteRente / bisher) * 1e4 : 0;
      return { p, ab: f.beginn(p), stand, gezahlt: bisher + eingezahlt, rente: 0, garantiefaktor };
    });
  }

  // Eigene Beiträge dieses Jahres je Vertrag, ohne Zulagen
  beitraege(l: Jahreslage): Map<string, number> {
    return new Map(
      this.vertraege.map(s => {
        const rate = this.r.ereignis(l.alter, s.p.id, 'sparrate', s.p.beitrag);
        return [s.p.id, this.sparMonate(s, l) * rate + (this.r.monate(l.j, 0, s.ab) ? l.einmalzahlungen(s.p) : 0)];
      }),
    );
  }

  private sparMonate(s: Vertrag<Riester>, l: Jahreslage): number {
    const { p } = s;
    const bis = Math.min(s.ab, this.f.arbeitEnde);
    if (p.verwendung !== 'behalten' || this.r.ruht(l.alter, p.id)) return 0;
    return Math.max(0, this.r.monate(l.j, 0, bis) - this.r.pauseMonate(p, l.j, 0, bis));
  }

  // neu: Zulagen nach neuem Recht, wenn es ein Altersvorsorgedepot gibt. Sonst gilt die eingetragene Zulage weiter.
  jahr(l: Jahreslage, neu: Verteilung | null): { brutto: number; sonderausgaben: Sonderausgabe[] } {
    let brutto = 0;
    const sonderausgaben: Sonderausgabe[] = [];
    const eigene = this.beitraege(l);
    for (const s of this.vertraege) {
      const Z = l.zeile(s.p.id);
      if (this.r.monate(l.j, 0, s.ab)) {
        const zulage = neu ? neu(s.p.id).zulage : (this.sparMonate(s, l) * s.p.zulageImJahr) / 12;
        const eigen = eigene.get(s.p.id)!;
        // Ohne Zulage ist der Vertrag bisher nicht gefördert, dann gibt es auch keinen Steuervorteil
        const abzug = neu ? neu(s.p.id).abzug : zulage ? eigen + zulage : 0;
        if (abzug) sonderausgaben.push({ id: s.p.id, erstattung: s.p.erstattung, zulage, abzug });
        this.spare(s, l, eigen + zulage);
      }
      const m = this.r.monate(l.j, s.ab, Infinity);
      if (!m) continue;
      if (!s.rente) this.wandleUm(s, l);
      Z.brutto = s.rente * m;
      brutto += Z.brutto;
      l.monate.set(s.p.id, m);
    }
    const alle = sonderausgaben.reduce((x, y) => x + y.abzug, 0);
    if (!neu && alle > ABZUG_BISHER) for (const x of sonderausgaben) x.abzug *= ABZUG_BISHER / alle;
    return { brutto, sonderausgaben };
  }

  private spare(s: Vertrag<Riester>, l: Jahreslage, beitrag: number) {
    const { p } = s;
    const { r } = this;
    const rendite = P(p.rendite) - P(p.kosten);
    const anteil = r.monate(l.j, 0, s.ab) / 12;
    s.stand = s.stand * Math.pow(1 + rendite, anteil) + beitrag * (1 + (rendite * anteil) / 2);
    s.gezahlt += beitrag;
    const Z = l.zeile(p.id);
    Z.einzahlung = beitrag;
    Z.stand = s.stand;
    r.D(p.id).einzahlungen += beitrag;
  }

  private wandleUm(s: Vertrag<Riester> & { garantiefaktor: number }, l: Jahreslage) {
    const { rentenfaktor } = s.p;
    const wert = Math.max(s.stand, s.gezahlt);
    const garantiert = (s.gezahlt / 1e4) * (s.garantiefaktor || rentenfaktor);
    s.rente = Math.max((wert / 1e4) * rentenfaktor, garantiert);
    s.stand = 0;
    Object.assign(this.r.D(s.p.id), {
      kapitalBeginn: wert,
      beginnPreis: l.preis,
      garantiertKapital: s.gezahlt,
      garantiert,
      rentenfaktor,
    });
    Object.assign(l.zeile(s.p.id), { stand: 0, auszahlung: wert });
  }

  zahlende = (l: Jahreslage) => this.vertraege.filter(s => l.zeile(s.p.id).brutto).map(s => s.p.id);
}
