// Typen für die Bausteine des Originals. Nur src/rechnung und src/gesetz importieren dieses Modul.
import ladeKern from 'virtual:kern';

export interface Lot {
  y: number;
  units: number;
  cost: number;
  vp: number;
}
export interface Depot {
  funds: { price: number; lots: Lot[]; ter: number; tf: number; divY: number }[];
  lossCarry: number;
}
export interface Avd {
  fv: number;
  uv: number;
  uCost: number;
  paying: boolean;
  startAbs: number | null;
}
export interface Tarifjahr {
  year: number;
  p: { gfb: number };
  idx: number;
  bbgRV: number;
  bbgKV: number;
  de: number;
  bez: number;
  rvSatz: number;
  zus: number;
  pv: number;
  basiszins: number;
  anPausch: number;
  soliFG: number;
  kfb: number;
  kg: number;
}
export interface Steuerprofil {
  split: boolean;
  nKids: number;
  kfbF: number;
  kgF: number;
  kist: number;
  eb24b: number;
}
export interface Steuer {
  est: number;
  soli: number;
  kist: number;
  total: number;
}
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Kern {
  LAW: any;
  SV: any;
  AVD: {
    g1: number;
    g1Cap: number;
    g2: number;
    fMax: number;
    minEigen: number;
    kindMax: number;
    einMax: number;
    payMin: number;
    payMax: number;
    planEndMin: number;
    teilMax: number;
  };
  DEFAULTS: any;
  ASSUME: any;
  lawYear(jahr: number, annahmen: any): Tarifjahr;
  incomeTax(zvE: number, L: Tarifjahr, tp: Steuerprofil): Steuer;
  kapTax(
    steuerpflichtig: number,
    verlust: number,
    L: Tarifjahr,
    zvE: number,
    tp: Steuerprofil,
    A: any,
    pauschbetrag?: number,
    t0?: number,
    satz?: number,
  ): { tax: number; newLoss: number };
  kapRate(kist: number): number;
  grvYear(punkte: number, zugangsfaktor: number, jahr: number, abMonat: number, annahmen: any): number;
  depotBuy(d: Depot, fonds: number, betrag: number, jahr: number): void;
  taxablePension(brutto: number, beginn: number, jahr: number, st: { fb: number | null }): number;
  monthsIn(jahr: number, von: number, bis: number): number;
  makeDepot(cfg: any): Depot;
  depotValue(d: Depot): number;
  depotYear(
    d: Depot,
    jahr: number,
    rendite: number,
    einzahlung: number,
    basiszins: number,
    opts: any,
  ): { vpTaxable: number; distTaxable: number; reinvestGross: number; activeIdx: number; sold: number };
  depotSell(d: Depot, brutto: number, modus: string, probe: boolean): { sold: number; gain: number; taxable: number };
  makeAVD(): Avd;
  avdValue(a: Avd): number;
  avdSaveYear(
    a: Avd,
    r: number,
    kosten: number,
    gefoerdert: number,
    ungefoerdert: number,
    zulage: number,
    zeitpunkt?: number,
  ): void;
  avdGrowPaid(a: Avd, r: number, kosten: number, gezahlt: number, t: number): void;
  avdWithdraw(a: Avd, betrag: number, halb?: boolean): { gross: number; taxable: number };
  zulageGrund(beitrag: number, avd: Kern['AVD']): number;
  simulate(I: any, A: any, opts: any): any;
  maxNet(I: any, A: any, szenario: string): number;
}
export const neuerKern = (): Kern => ladeKern() as Kern;
