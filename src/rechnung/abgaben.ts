// Abgaben vom Gehalt: Sozialversicherung und Lohnsteuer nach Steuerklasse.
import type { Ich } from '../daten/modell';
import { wertFuer, type Wert } from '../gesetz';
import type { Kern, Steuerprofil, Tarifjahr } from './kern';

// Zuschlag für Kinderlose in der Pflegeversicherung (§ 55 Abs. 3 SGB XI): ab 23, nicht für vor 1940 Geborene
// und nie für Eltern, auch wenn die Kinder längst erwachsen sind
export const istKinderlos = (ich: Ich, jahr: number) =>
  ich.kinder === 0 &&
  !ich.erwachseneKinder &&
  ich.geburtsdatum >= '1940' &&
  jahr - Number(ich.geburtsdatum.slice(0, 4)) >= 23;

export const kirchensatz = (ich: Ich) =>
  ich.kirche ? (['Bayern', 'Baden-Württemberg'].includes(ich.bundesland) ? 0.08 : 0.09) : 0;

// pauschale: dasselbe für die Lohnsteuer, dort mit dem ermäßigten Beitragssatz und auf volle Euro (Vorsorgepauschale)
// gesamt: was vom Gehalt abgeht. abziehbar: was davon die Steuer mindert (ohne Krankengeldanteil und Arbeitslosenversicherung)
export function sozialabgaben(
  K: Kern,
  L: Tarifjahr,
  ich: Ich,
  werte: Map<string, Wert>,
  lohn: number,
  monate = 12,
): { gesamt: number; abziehbar: number; pauschale: number } {
  if (!lohn) return { gesamt: 0, abziehbar: 0, pauschale: 0 };
  const j = L.year;
  const abschlag = wertFuer(werte, 'pv.abschlagKind', j) * Math.min(4, Math.max(0, ich.kinder - 1));
  const bisKV = Math.min(lohn, (L.bbgKV * monate) / 12);
  const bisRV = Math.min(lohn, (L.bbgRV * monate) / 12);
  const zuschlag = istKinderlos(ich, j) ? K.SV.pvKinderlos : -abschlag;
  // Selbstständige: ganzer Beitrag zur Kranken- und Pflegekasse, ohne Krankengeld; keine Renten- und Arbeitslosenversicherung
  if (ich.status === 'selbst') {
    const b = bisKV * (K.SV.kvErm + L.zus + L.pv + zuschlag);
    return { gesamt: b, abziehbar: b, pauschale: b };
  }
  const kv = (K.SV.kvGen + L.zus) / 2;
  const pv = L.pv / 2 + (ich.bundesland === 'Sachsen' ? wertFuer(werte, 'pv.sachsenMehr', j) : 0) + zuschlag;
  const rv = (L.rvSatz / 2) * bisRV;
  return {
    gesamt: (kv + pv) * bisKV + rv + (wertFuer(werte, 'alv.beitragssatz', j) / 2) * bisRV,
    abziehbar: (kv * (1 - K.SV.kgAbzug) + pv) * bisKV + rv,
    pauschale: Math.ceil(((K.SV.kvErm + L.zus) / 2 + pv) * bisKV + rv),
  };
}

// Jahreslohnsteuer mit Soli und Kirchensteuer nach Steuerklasse (§ 39b Abs. 2 EStG)
export function lohnsteuer(
  K: Kern,
  L: Tarifjahr,
  ich: Ich,
  werte: Map<string, Wert>,
  brutto: number,
  abziehbar: number,
): number {
  const klasse = ich.status === 'selbst' ? (ich.verheiratet ? 4 : 1) : ich.steuerklasse;
  const w = (id: string) => wertFuer(werte, id, L.year);
  const pausch = klasse === 6 ? 0 : (ich.status === 'selbst' ? 0 : L.anPausch) + K.LAW.pausch.sonderausg / 2;
  const allein =
    klasse === 2 ? w('est.alleinerziehend') + w('est.alleinerziehendJeKind') * Math.max(0, ich.kinder - 1) : 0;
  const zvE = Math.max(0, brutto - pausch - abziehbar - allein);
  const kist = kirchensatz(ich);
  const tp: Steuerprofil = { split: klasse === 3, nKids: 0, kfbF: 1, kgF: 1, kist: 0, eb24b: 0 };
  const est = (x: number) => K.incomeTax(x, L, tp).est;
  if (klasse !== 5 && klasse !== 6)
    return K.incomeTax(zvE, L, { ...tp, kist: 0 }).est * (1 + kist) + K.incomeTax(zvE, L, tp).soli;
  const g1 = w('lst.klasse5.grenze1');
  const g2 = w('lst.klasse5.grenze2');
  const g3 = w('lst.klasse5.grenze3');
  const doppelt = (x: number) => Math.max(0.14 * x, 2 * (est(1.25 * x) - est(0.75 * x)));
  let st: number;
  if (zvE > g2) st = doppelt(g2) + (Math.min(zvE, g3) - g2) * 0.42 + Math.max(0, zvE - g3) * 0.45;
  else st = zvE > g1 ? Math.min(doppelt(zvE), doppelt(g1) + (zvE - g1) * 0.42) : doppelt(zvE);
  const frei = L.soliFG / 2;
  const soli = st <= frei ? 0 : Math.min(K.LAW.soli.satz * st, K.LAW.soli.milderung * (st - frei));
  return st * (1 + kist) + soli;
}
