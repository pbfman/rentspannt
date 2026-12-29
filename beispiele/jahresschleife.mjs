// Machbarkeitsprobe: eigene Jahresschleife, die Vorsorgeplan nur als Bausteinkasten nutzt.
// Aufruf: node beispiele/jahresschleife.mjs [Ordner des Kerns]
// Jede Vorsorge hat hier einen eigenen Beginn, Beiträge können pausieren, jeder Topf hat eine eigene Rendite.
import { kern } from './kern-laden.mjs';
const K = kern(process.argv[2] || 'kern/vorsorgeplan');
const { monthsIn } = K;
const BASIS = 2026;

export function rechne(e, A) {
  const g = e.ich;
  const geb = g.by * 12 + g.bm - 1;
  const ab = a => geb + Math.round(a * 12) + 1; // Monat nach dem Geburtstag
  const ende = ab(e.bis);
  const grv0 = ab(e.grv.ab);
  const dep0 = ab(e.depot.ab);
  const bav0 = e.bav ? ab(e.bav.ab) : Infinity;
  const avd0 = e.avd ? ab(e.avd.ab) : Infinity;
  const arbeitBis = Math.min(ab(e.arbeitBis ?? e.grv.ab), grv0);
  const pause = (p, j) => (p.pause ? monthsIn(j, ab(p.pause.ab), ab(p.pause.ab + p.pause.jahre)) : 0);
  const d = K.makeDepot({
    funds: [{ name: 'Depot', type: 'acc', tf: 0.3, ter: e.depot.kosten, divY: 0, from: e.start, to: 2199 }],
    startValue: e.depot.stand,
    startCost: e.depot.einstand,
    startYear: e.start,
  });
  const avd = K.makeAVD();
  const fb = { fb: null };
  const tp = { split: false, nKids: 0, kfbF: 1, kgF: 1, kist: g.kist || 0, eb24b: 0 };
  let ep = e.grv.punkte;
  let bavK = e.bav?.stand || 0;
  let preis = (1 + A.inflation) ** (e.start - BASIS);
  let vormerk = 0;
  let leer = null;
  const zeilen = [];
  for (let j = e.start; j * 12 < ende; j++) {
    if (j > e.start) preis *= 1 + A.inflation;
    const L = K.lawYear(j, A);
    const voll = j * 12;
    const arbeit = monthsIn(j, 0, arbeitBis);
    const pvZu = K.SV.pvKinderlos;
    // Arbeit und Rentenpunkte
    const lohn = (g.brutto * (1 + g.steigt) ** (j - BASIS) * arbeit) / 12;
    ep += arbeit ? Math.min(lohn, (L.bbgRV * arbeit) / 12) / L.de : 0;
    // Gesetzliche Rente
    const mR = monthsIn(j, grv0, ende);
    const grv =
      K.grvYear(ep, K.zugangsfaktor({ retireAge: e.grv.ab, by: g.by }), j, grv0, A) *
      (mR ? mR / monthsIn(j, grv0, Infinity) : 0);
    const grvSt = grv ? K.taxablePension(grv, Math.floor(grv0 / 12), j, fb) : 0;
    // Betriebliche Altersvorsorge: eigene Rendite, eigener Beginn, eigene Pause
    let bav = 0;
    if (e.bav) {
      const m = monthsIn(j, 0, Math.min(bav0, arbeitBis)) - pause(e.bav, j);
      const r = e.bav.rendite - e.bav.kosten;
      if (voll < bav0) bavK = bavK * (1 + r) + e.bav.beitrag * Math.max(0, m) * (1 + r / 2);
      bav = (bavK / 1e4) * e.bav.faktor * monthsIn(j, bav0, ende);
    }
    // AVD: Bausteine des Kerns, eigene Rendite
    let avdZ = { gross: 0, taxable: 0 };
    if (e.avd) {
      const r = e.avd.rendite;
      const m = Math.max(0, monthsIn(j, 2027 * 12, Math.min(avd0, arbeitBis)) - pause(e.avd, j));
      const c = e.avd.beitrag * m;
      const f = Math.min(c, K.AVD.fMax);
      if (m) {
        avd.startAbs ??= voll;
        K.avdSaveYear(avd, r, e.avd.kosten, f, c - f, K.zulageGrund(f, K.AVD), m / 24);
      }
      const s1 = ab(e.avd.bis);
      const mA = monthsIn(j, avd0, s1);
      if (mA) {
        const rest = s1 - Math.max(avd0, voll);
        avdZ = K.avdWithdraw(avd, rest <= mA ? K.avdValue(avd) : (K.avdValue(avd) * mA) / rest);
      }
      if (!m) K.avdGrowPaid(avd, r, e.avd.kosten, avdZ.gross, 0.5);
    }
    // Krankenkasse der Rentner (Pflichtversicherte), dann Steuer
    const frei = (L.bez / 240) * monthsIn(j, bav0, ende);
    const kv =
      Math.min(grv, L.bbgKV) * ((K.SV.kvGen + L.zus) / 2 + L.pv + pvZu) +
      (bav > frei ? (bav - frei) * (K.SV.kvGen + L.zus) + bav * (L.pv + pvZu) : 0);
    const kvArb = arbeit
      ? (((K.SV.kvGen + L.zus) / 2) * (1 - K.SV.kgAbzug) + L.pv / 2 + pvZu) * Math.min(lohn, (L.bbgKV * arbeit) / 12) +
        (L.rvSatz / 2) * Math.min(lohn, (L.bbgRV * arbeit) / 12)
      : 0;
    const zvE = Math.max(
      0,
      Math.max(0, lohn - (arbeit ? L.anPausch : 0)) -
        kvArb +
        grvSt +
        bav +
        avdZ.taxable -
        (grv || bav || avdZ.gross ? K.LAW.pausch.rentnerWK : 0) -
        K.LAW.pausch.sonderausg / 2 -
        kv,
    );
    const st = K.incomeTax(zvE, L, tp);
    const laufend = grv + bav + avdZ.gross;
    const stR = st.total * (laufend + lohn > 0 ? laufend / (laufend + lohn) : 0);
    // Depot: so viel verkaufen, dass das Wunschnetto erreicht wird
    const mE = monthsIn(j, dep0, ende);
    const ziel = e.wunsch * preis * mE;
    const wert = K.depotValue(d);
    const anteil = laufend ? mE / Math.max(mE, mR) : 1;
    const kap = v => {
      const s = K.depotSell(d, v, 'newestFirst', true);
      return K.kapTax(vormerk + s.taxable, d.lossCarry, L, zvE, tp, A, 1000, st.total);
    };
    const netto = v => (laufend - stR - kv) * anteil + v - (mE ? kap(v).tax : 0);
    let v = 0;
    if (mE && netto(0) < ziel) {
      let lo = 0;
      let hi = wert;
      if (netto(hi) < ziel) {
        v = hi;
        if (ziel - netto(hi) > 1) leer ??= j;
      } else {
        for (let k = 0; k < 40; k++) {
          const x = (lo + hi) / 2;
          if (netto(x) < ziel) lo = x;
          else hi = x;
        }
        v = hi;
      }
    }
    const kt = kap(v);
    const mS = Math.max(0, monthsIn(j, 0, Math.min(dep0, arbeitBis)) - pause(e.depot, j));
    const spar = Math.max(0, e.depot.beitrag * (1 + e.depot.steigt) ** (j - BASIS) * mS - (mE ? 0 : kt.tax));
    const ueber = mE ? Math.max(0, netto(0) - ziel) : 0;
    d.lossCarry = kt.newLoss;
    const w0 = Math.max(0, dep0 - voll);
    const dy = K.depotYear(d, j, e.depot.rendite, spar + ueber, L.basiszins, {
      buyT: mS ? mS / 24 : 0.5,
      vpFracNew: mS ? (25 - mS) / 24 : 0.5,
      sell: v ? { gross: v, mode: 'newestFirst', t: (w0 + Math.min(12, ende - voll)) / 24 } : null,
    });
    vormerk = dy.vpTaxable;
    zeilen.push({
      jahr: j,
      alter: j - g.by,
      grv,
      bav,
      avd: avdZ.gross,
      depot: v,
      steuer: stR + (mE ? kt.tax : 0),
      kv,
      nettoReal: mE ? (netto(v) + 0) / mE / preis : (laufend - stR - kv) / Math.max(1, mR) / preis,
      depotWert: K.depotValue(d) / preis,
    });
  }
  return { zeilen, leer, rest: K.depotValue(d) / preis };
}

// ── 1. Gegenprobe: ein Fall, den auch das Original kann. Gleiches Wunschnetto, das Depot muss genau aufgehen. ──
const klon = o => JSON.parse(JSON.stringify(o));
const A = { ...klon(K.ASSUME), useDraft: false };
const I = klon(K.DEFAULTS);
I.person2On = false;
I.persons = [I.persons[0]];
I.married = false;
I.children = [];
I.budget = { monthly: 400, dyn: 0.02 };
I.persons[0].avd.on = false;
I.depot.funds = [{ name: 'ETF', type: 'acc', tf: 0.3, ter: 0.002, divY: 0, from: 2027, to: 2199 }];
I.depot.share = 1;
const p = I.persons[0];
const N = K.maxNet(I, A, 'B');
const gleich = {
  start: 2027,
  bis: 95,
  wunsch: N,
  ich: { by: p.by, bm: p.bm, brutto: p.income, steigt: p.incomeGrowth },
  grv: { punkte: p.epNow + p.income / 51944, ab: 67 },
  depot: { stand: 5000, einstand: 4500, beitrag: 400, steigt: 0.02, ab: 67, rendite: 0.07, kosten: 0.002 },
};
const max = e => {
  let lo = 0;
  let hi = 30000;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (rechne({ ...e, wunsch: m }, A).leer) hi = m;
    else lo = m;
  }
  return lo;
};
const eigen = max(gleich);
const ab = (eigen / N - 1) * 100;
console.log(
  `Gegenprobe: Original ${N.toFixed(2)} € netto, eigene Schleife ${eigen.toFixed(2)} €, Abweichung ${ab.toFixed(3)} %`,
);

// ── 2. Was das Original nicht kann: eigener Beginn je Vorsorge, Pause, eigene Rendite, betriebliche Altersvorsorge ──
const bunt = {
  ...gleich,
  wunsch: 2600,
  bis: 95,
  bav: { stand: 9000, beitrag: 200, rendite: 0.045, kosten: 0.01, faktor: 27, ab: 65, pause: { ab: 40, jahre: 2 } },
  avd: { beitrag: 150, rendite: 0.06, kosten: 0.005, ab: 68, bis: 90 },
  depot: { ...gleich.depot, ab: 70, rendite: 0.06, pause: { ab: 40, jahre: 2 } },
};
const r = rechne(bunt, A);
console.log('\nEigener Beginn je Vorsorge: bAV 65, gesetzliche Rente 67, AVD 68 bis 90, Depot 70');
console.table(
  r.zeilen
    .filter(z => [64, 65, 67, 68, 70, 71, 80, 90, 91, 94].includes(z.alter))
    .map(z => Object.fromEntries(Object.entries(z).map(([k, v]) => [k, Math.round(v)]))),
);
if (Math.abs(ab) > 1) process.exitCode = 1;
