// Womit gerechnet wird: der Rechenkern mit den gültigen Gesetzeswerten und den Annahmen einer Person
import type { Betrieblich, Ich } from '../daten/modell';
import { gueltigeWerte, jeJahr, uebertrage, wertFuer, type Wahl, type Wert } from '../gesetz';
import { P } from './finanz';
import { neuerKern, type Kern, type Tarifjahr } from './kern';
import { grenzen, type Grenzen, type Reform } from './rente';

export interface Grundlage {
  K: Kern;
  A: Record<string, unknown> & { inflation: number };
  werte: Map<string, Wert>;
  amtlich: Map<string, Wert>;
  stelleEin: (jahr: number) => void; // Werte des Kerns auf dieses Jahr
}

export const LETZTES_JAHR = 2140;

// Was ein betrieblicher Vertrag im Jahr nach Kosten bringt, in Prozent
export const vertragsrendite = (p: Betrieblich) =>
  (p.gesamtrendite ?? (p.fondsanteil * p.renditeFonds + (100 - p.fondsanteil) * p.renditeRest) / 100) - p.kosten;

// Kern mit den gültigen Gesetzeswerten und den Annahmen einer Person
export function weltAufbauen(ich: Ich, wahl: Wahl, originalRenten = false): Grundlage {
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
  return {
    K,
    A,
    werte,
    amtlich: wahl.abgelehnt.length ? gueltigeWerte({ ...wahl, abgelehnt: [] }) : werte,
    stelleEin: jeJahr(K, werte),
  };
}

// Gesetzeswerte eines Jahres. Beschlossene Beitragssätze gelten genau; erst danach steigen Zusatzbeitrag und Pflege
// jedes Jahr ein wenig, mit den Annahmen von Vorsorgeplan (0,03 und 0,02 Punkte).
export function jahreswerte({ K, A, werte, stelleEin }: Omit<Grundlage, 'amtlich'>, jahr: number): Tarifjahr {
  stelleEin(jahr);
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

// Steuerpflichtiger Teil einer lebenslangen Rente aus Beiträgen ohne Förderung, nach dem Alter beim Beginn (§ 22 Nr. 1 Satz 3 a bb EStG)
export function ertragsanteil(werte: Map<string, Wert>, alter: number): number {
  const tabelle = [...werte.values()].filter(w => w.id === 'rente.ertragsanteil').at(-1)!.wert as Record<
    string,
    number
  >;
  const alterStufen = Object.keys(tabelle)
    .map(Number)
    .sort((a, b) => a - b);
  return tabelle[alterStufen.filter(a => a <= alter + 1e-9).at(-1) ?? alterStufen[0]!]!;
}
