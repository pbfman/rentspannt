// Überträgt die Werte auf eine frische Kopie des Kerns: Die Tabellen LAW und SV werden ersetzt,
// bevor das erste Mal gerechnet wird. Entwürfe bleiben aus, bis sie zugeschaltet werden.
import basis from '../../werte/2027-01.json';
import type { Kern } from '../rechnung/kern';
import { schluessel, type Wert, type Wertedatei } from './format';

export const MITGELIEFERT = basis as unknown as Wertedatei;

export interface Wahl {
  abgelehnt: string[];
  entwuerfe: string[];
  nachgeladen: Wertedatei[];
}
export const KEINE_WAHL: Wahl = { abgelehnt: [], entwuerfe: [], nachgeladen: [] };

export const dateiId = (d: Wertedatei) => `${d.paket}/${d.stand}`;
// Neuere Dateien ersetzen ältere. Nach einem App-Update kann die mitgelieferte die neueste sein.
export const alleDateien = (nachgeladen: Wertedatei[]) =>
  [MITGELIEFERT, ...nachgeladen]
    .map((d, i) => ({ d, i }))
    .sort((a, b) => (a.d.stand < b.d.stand ? -1 : a.d.stand > b.d.stand ? 1 : a.i - b.i))
    .map(x => x.d);
// Schlüssel für „nicht übernommen“: bei geladenen Dateien nur deren Wert, sonst gilt der ältere weiter
export const wahlSchluessel = (w: Wert, d: Wertedatei) =>
  d === MITGELIEFERT ? schluessel(w) : `${schluessel(w)}#${dateiId(d)}`;

// Trägt eine geladene Datei ein. Alles, was sich dadurch ändern würde, gilt erst, wenn es übernommen ist.
export function nimmAuf(wahl: Wahl, d: Wertedatei): void {
  const jetzt = gueltigeWerte(wahl);
  const alt = wahl.nachgeladen.filter(x => x.paket === d.paket).map(dateiId);
  wahl.nachgeladen = [...wahl.nachgeladen.filter(x => x.paket !== d.paket), d];
  const offen = d.werte
    .filter(w => w.status !== 'entwurf' && JSON.stringify(jetzt.get(schluessel(w))?.wert) !== JSON.stringify(w.wert))
    .map(w => wahlSchluessel(w, d));
  wahl.abgelehnt = [...new Set([...wahl.abgelehnt.filter(k => !alt.some(id => k.endsWith(`#${id}`))), ...offen])];
}

// Übernimmt Werte. Ältere derselben Größe gehen mit: Wer mit dem Wert für 2028 rechnet, will nicht 2027 noch den von 2026.
export function uebernimm(wahl: Wahl, ids: string[]): void {
  const teile = (k: string) => {
    const [id, rest = ''] = k.split('@');
    return { id, jahr: parseInt(rest) };
  };
  const neu = ids.map(teile);
  wahl.abgelehnt = wahl.abgelehnt.filter(k => {
    const a = teile(k);
    return !neu.some(n => n.id === a.id && a.jahr <= n.jahr);
  });
}

export interface Neuerung {
  w: Wert;
  k: string;
  an: boolean;
  vor: Wert;
}
// Werte, die sich gegenüber dem Vorjahr oder durch eine geladene Datei ändern: übernommen (an) oder nicht, und was sie ersetzen.
// Die Liste bleibt kurz: Übernommenes fällt mit dem Ende seines Jahres heraus. Nicht Übernommenes bleibt, denn es verändert das
// Ergebnis, aber je Größe nur das neueste, das schon gilt.
export function neuerungen(wahl: Wahl, heute: string): Neuerung[] {
  const jetzt = Number(heute.slice(0, 4));
  const letzte = new Map<string, { w: Wert; k: string; vorher?: Wert; an: boolean }>();
  for (const d of alleDateien(wahl.nachgeladen))
    for (const w of d.werte) {
      const s = schluessel(w);
      const abgelehnt = wahl.abgelehnt.includes(s);
      const k = wahlSchluessel(w, d);
      const an = !abgelehnt && !wahl.abgelehnt.includes(k);
      letzte.set(s, { w, k: abgelehnt ? s : k, vorher: letzte.get(s)?.w, an });
    }
  const alle = [...letzte.values()].filter(x => x.w.status !== 'entwurf');
  const gilt = gueltigeWerte(wahl);
  const gleich = (a: Wert, b: Wert) => JSON.stringify(a.wert) === JSON.stringify(b.wert);
  return alle.flatMap(({ w, k, vorher, an }): Neuerung[] => {
    const derselben = alle.filter(x => x.w.id === w.id);
    if (an) {
      if (w.jahr < jetzt || w.status === 'annahme' || typeof w.wert !== 'number') return [];
      const vor =
        vorher && vorher.status !== 'entwurf' && !gleich(vorher, w)
          ? vorher
          : derselben.find(x => x.w.jahr === w.jahr - 1)?.w;
      return vor && !gleich(vor, w) ? [{ w, k, an, vor }] : [];
    }
    if (derselben.some(x => !x.an && x.w.jahr > w.jahr && x.w.jahr <= jetzt)) return [];
    const jahre = [...gilt.values()].filter(x => x.id === w.id).sort((a, b) => a.jahr - b.jahr);
    const vor = jahre.filter(x => x.jahr <= w.jahr).at(-1) ?? jahre[0];
    return vor && !gleich(vor, w) ? [{ w, k, an, vor }] : [];
  });
}

// Bringt eine geladene Datei etwas, das noch zu entscheiden ist?
export function bringtNeues(wahl: Wahl, d: Wertedatei, heute: string): boolean {
  const offen = (g: Wahl) =>
    neuerungen(g, heute)
      .filter(x => !x.an)
      .map(x => schluessel(x.w) + JSON.stringify(x.w.wert));
  const danach = structuredClone(wahl);
  nimmAuf(danach, d);
  const bekannt = new Set(offen(wahl));
  return offen(danach).some(x => !bekannt.has(x));
}

// Alle gültigen Werte: neuere Dateien ersetzen ältere, Abgelehntes und nicht zugeschaltete Entwürfe fehlen.
export function gueltigeWerte(wahl: Wahl = KEINE_WAHL): Map<string, Wert> {
  const m = new Map<string, Wert>();
  for (const d of alleDateien(wahl.nachgeladen))
    for (const w of d.werte) {
      const k = schluessel(w);
      if (
        wahl.abgelehnt.includes(k) ||
        wahl.abgelehnt.includes(wahlSchluessel(w, d)) ||
        (w.status === 'entwurf' && !wahl.entwuerfe.includes(k))
      )
        continue;
      m.set(k, w);
    }
  // Ohne jeden Wert lässt sich nicht rechnen: Wurde alles abgelehnt, gilt der älteste mitgelieferte weiter
  const da = new Set([...m.values()].map(w => w.id));
  for (const w of [...MITGELIEFERT.werte].sort((a, b) => a.jahr - b.jahr))
    if (!da.has(w.id) && w.status !== 'entwurf') {
      da.add(w.id);
      m.set(schluessel(w), w);
    }
  return m;
}

// Jahrestabelle eines Werts, zum Beispiel { 2026: 101400, 2027: 106200 }
export function tabelle(werte: Map<string, Wert>, id: string): Record<number, number> {
  const t: Record<number, number> = {};
  for (const w of werte.values()) if (w.id === id) t[w.jahr] = w.wert as number;
  if (!Object.keys(t).length) throw new Error(`Gesetzeswert fehlt: ${id}`);
  return t;
}

// Wert für ein Jahr: der letzte Eintrag bis zu diesem Jahr, davor der erste
export function wertFuer(werte: Map<string, Wert>, id: string, jahr: number): number {
  const t = tabelle(werte, id);
  const jahre = Object.keys(t)
    .map(Number)
    .sort((a, b) => a - b);
  let j = jahre[0]!;
  for (const x of jahre) if (x <= jahr) j = x;
  return t[j]!;
}

export function uebertrage(K: Kern, werte: Map<string, Wert>): Kern {
  const t = (id: string) => tabelle(werte, id);
  const neuester = (id: string) => wertFuer(werte, id, 9999);
  Object.assign(K.SV, {
    bbgRV: t('rv.beitragsgrenze'),
    bbgKn: t('rv.beitragsgrenze.knappschaft'),
    bbgKV: t('kv.beitragsgrenze'),
    de: t('entgelt.durchschnitt'),
    bez: t('bezugsgroesse'),
    rw: t('rentenwert'),
    rvSatz: beitragssaetze(t('rv.beitragssatz')),
    pv: neuester('pv.beitragssatz'),
  });
  const tarif: Record<number, object> = {};
  for (const w of werte.values())
    if (w.id === 'est.tarif') tarif[w.jahr] = { st: 'G', e5: null, d6: null, ...(w.wert as object) };
  K.LAW.tariff = tarif;
  // Der Kern führt den Basiszins als einzigen Wert in Prozent
  K.LAW.basiszins = Object.fromEntries(Object.entries(t('basiszins')).map(([jahr, anteil]) => [jahr, anteil * 100]));
  const original = K.LAW.besteuerungsanteil as (jahr: number) => number;
  K.LAW.besteuerungsanteil = besteuerungsanteil(t('rente.besteuerungsanteil'), original);
  Object.assign(K.AVD, {
    payMin: neuester('avd.auszahlungAb'),
    payMax: neuester('avd.auszahlungBis'),
    planEndMin: neuester('avd.planMindestens'),
    teilMax: neuester('avd.teilauszahlung'),
  });
  return K;
}

// Größen, für die der Kern nur eine Zahl kennt, obwohl das Gesetz sie jederzeit ab einem Jahr ändern kann
const JE_JAHR = [
  ['SV', 'kvGen', 'kv.allgemein', 1],
  ['SV', 'pvKinderlos', 'pv.kinderlos', 1],
  ['LAW', 'sparerPB', 'sparer.pauschbetrag', 2], // im Kern für Verheiratete
  ['AVD', 'g1', 'avd.zulage1', 1],
  ['AVD', 'g1Cap', 'avd.zulage1Bis', 1],
  ['AVD', 'g2', 'avd.zulage2', 1],
  ['AVD', 'fMax', 'avd.foerderBis', 1],
  ['AVD', 'minEigen', 'avd.mindestbeitrag', 1],
  ['AVD', 'kindMax', 'avd.kinderzulage', 1],
  ['AVD', 'einMax', 'avd.hoechstbeitrag', 1],
] as const;

// Stellt diese Größen auf ein Jahr ein. Die Rechnung ruft das vor jedem Jahr auf, sonst gälte ein neuer Wert schon vorher.
export function jeJahr(K: Kern, werte: Map<string, Wert>): (jahr: number) => void {
  const wechsel = [...new Set(JE_JAHR.flatMap(([, , id]) => Object.keys(tabelle(werte, id)).map(Number)))].sort(
    (a, b) => a - b,
  );
  let jetzt = NaN;
  return jahr => {
    const stufe = wechsel.filter(x => x <= jahr).at(-1) ?? wechsel[0]!;
    if (stufe === jetzt) return;
    jetzt = stufe;
    for (const [teil, feld, id, mal] of JE_JAHR)
      (K[teil] as Record<string, number>)[feld] = mal * wertFuer(werte, id, stufe);
  };
}

// Steuerpflichtiger Teil neuer Renten: zwischen den eingetragenen Jahren gleichmäßig steigend, davor nach dem Kern
const besteuerungsanteil = (t: Record<number, number>, vorher: (jahr: number) => number) => {
  const jahre = Object.keys(t)
    .map(Number)
    .sort((a, b) => a - b);
  return (jahr: number): number => {
    const b = jahre.find(x => x >= jahr);
    if (jahr < jahre[0]!) return vorher(jahr);
    if (b === undefined) return t[jahre.at(-1)!]!;
    if (b === jahr) return t[b]!;
    const a = jahre.filter(x => x < jahr).at(-1)!;
    return t[a]! + ((t[b]! - t[a]!) * (jahr - a)) / (b - a);
  };
};

// Zwischen den Stützjahren der Vorausberechnung wird gleichmäßig ergänzt.
function beitragssaetze(t: Record<number, number>): Record<number, number> {
  const jahre = Object.keys(t)
    .map(Number)
    .sort((a, b) => a - b);
  const r: Record<number, number> = {};
  jahre.forEach((j, i) => {
    r[j] = t[j]!;
    const n = jahre[i + 1];
    if (n !== undefined)
      for (let x = j + 1; x < n; x++) r[x] = x <= 2029 ? t[j]! : t[j]! + ((t[n]! - t[j]!) * (x - j)) / (n - j);
  });
  return r;
}
