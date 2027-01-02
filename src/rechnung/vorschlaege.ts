import {
  neueEntnahme,
  neuesAvd,
  neuesDepot,
  planBisZu,
  type Avd,
  type Betrieblich,
  type Depot,
  type Plan,
  type Welt,
} from '../daten/modell';
import {
  mitBeginn,
  nettoKostenBav,
  simulationAus,
  type Aenderung,
  type Aufteilung,
  type BesteAufteilung,
  type Vorschlag,
} from './heute';
import { auftrag, entnahmeVon } from './auftrag';
import { lage } from '../daten/welt';
import { weltAufbauen } from './annahmen';
import { laufe } from './schleife';
import { gueltigeWerte, wertFuer } from '../gesetz';
import { alterAm } from './zeit';

const real = (netto: number, preis: number) => netto / preis;
const de = (x: number) => Math.round(x).toLocaleString('de-DE');

// Netto in heutiger Kaufkraft, wenn nur diese Änderung gilt. Rechnet ohne Rechenweg, deshalb schnell.
export function pruefer(plan: Plan, entnahme: number, heute: string) {
  const welt = weltAufbauen(plan.ich, plan.gesetz);
  return (a: Aenderung | null) => {
    const p = a ? { ...plan, simulationen: [simulationAus(a)] } : plan;
    const l = lage(p, a ? 'J' : 'aktuell');
    const r = laufe(auftrag(p, l, entnahmeVon(p, entnahme), heute, welt));
    const z = r.jahre[r.vollIndex]!;
    const alter = Math.floor(
      Math.max(...l.vorsorgen.map(v => (v.art === 'gesetzlich' && r.rente ? r.rente.ab : v.beginn))),
    );
    return { netto: real(z.netto, z.preisindex), alter };
  };
}

// Vergleicht Wege, deren Auszahlung unterschiedlich verläuft: Der Auszahlplan des AVD beginnt niedrig und steigt mit der Rendite,
// die Entnahme aus dem Depot bleibt gleich. Deshalb zählt nicht das erste Rentenjahr, sondern der gleich bleibende Monatsbetrag mit
// demselben Barwert bis zum Ende der Rechnung, abgezinst mit der Rendite des Depots. Alle Töpfe werden dabei aufgebraucht, ohne Crash.
// Bis zu diesem Alter wird verglichen, wer mehr bekommt
export const vergleichBis = (plan: Plan, entnahme: number) => Math.max(95, entnahmeVon(plan, entnahme).bis);
function vergleich(plan: Plan, entnahme: number) {
  const E = entnahmeVon(plan, entnahme);
  const d = plan.vorsorgen.find((v): v is Depot => v.art === 'depot' && !v.aus);
  const bis = vergleichBis(plan, entnahme);
  const v = Math.min(1, (1 + plan.ich.inflation / 100) / (1 + (d ? d.rendite - d.kosten : 5) / 100));
  const basis: Plan = { ...plan, entnahmen: [neueEntnahme(E.id, { ab: E.ab, bis })] };
  const mittel = (jahre: { jahr: number; alter: number; netto: number; preisindex: number }[], ab: number) => {
    let wert = 0;
    let faktor = 0;
    for (const j of jahre)
      if (j.jahr >= ab && j.alter <= bis) {
        const f = Math.pow(v, j.jahr - ab);
        wert += (j.netto / j.preisindex) * f;
        faktor += f;
      }
    return faktor ? wert / faktor : 0;
  };
  return { basis, bis, mittel };
}
// abAlter: ab wann gemittelt wird, sonst ab dem ersten Jahr, in dem alles läuft
export function gleichwert(plan: Plan, entnahme: number, heute: string, abAlter?: number) {
  const { basis, mittel } = vergleich(plan, entnahme);
  const welt = weltAufbauen(plan.ich, plan.gesetz);
  const lauf = (a: Aenderung | null) => {
    const p = a ? { ...basis, simulationen: [simulationAus(a)] } : basis;
    return laufe(auftrag(p, lage(p, a ? 'J' : 'aktuell'), basis.entnahmen[0]!, heute, welt));
  };
  const l0 = lauf(null);
  const ab = abAlter == null ? l0.jahre[l0.vollIndex]!.jahr : l0.jahre.find(j => j.alter >= abAlter)!.jahr;
  return (a: Aenderung | null) => mittel(lauf(a).jahre, ab);
}
// Dasselbe für „Aktuell“ oder eine fertige Simulation, gerechnet ab dem Jahr, in dem dort alles läuft
export function gleichmaessig(plan: Plan, welt: Welt, entnahme: number, heute: string): { netto: number; bis: number } {
  const { basis, bis, mittel } = vergleich(plan, entnahme);
  const r = laufe(auftrag(basis, lage(basis, welt), basis.entnahmen[0]!, heute));
  return { netto: mittel(r.jahre, r.jahre[r.vollIndex]!.jahr), bis };
}

export function vorschlaege(plan: Plan, entnahme: number, heute: string): Vorschlag[] {
  const netto = pruefer(plan, entnahme, heute);
  const jetzt = netto(null);
  const aktiv = plan.vorsorgen.filter(v => !v.aus);
  if (!aktiv.length) return [];
  const out: Vorschlag[] = [];
  const d = aktiv.find((v): v is Depot => v.art === 'depot');
  const wunsch = plan.ich.wunsch;
  const dazu = (id: Vorschlag['id'], text: string, aenderung: Aenderung) =>
    out.push({ id, text, aenderung, netto: netto(aenderung).netto });
  if (d && wunsch > jetzt.netto) {
    const mit = (m: number): Aenderung => ({ ich: {}, dazu: [], vorsorgen: { [d.id]: { sparrate: d.sparrate + m } } });
    if (netto(mit(3000)).netto >= wunsch) {
      let lo = 0;
      let hi = 3000;
      for (let i = 0; i < 20; i++) {
        const m = (lo + hi) / 2;
        if (netto(mit(m)).netto < wunsch) lo = m;
        else hi = m;
      }
      const m = Math.ceil(hi / 10) * 10;
      dazu('sparen', `${de(m)} € mehr im Monat ins Depot`, mit(m));
    }
  }
  // Reicht auch weniger? Kleinste Sparrate, mit der der Wunsch noch erreicht wird
  if (d && d.sparrate >= 20 && wunsch > 0 && jetzt.netto >= wunsch) {
    const mit = (s: number): Aenderung => ({ ich: {}, dazu: [], vorsorgen: { [d.id]: { sparrate: s } } });
    let lo = 0;
    let hi = d.sparrate;
    if (netto(mit(0)).netto >= wunsch) hi = 0;
    else
      for (let i = 0; i < 18; i++) {
        const m = (lo + hi) / 2;
        if (netto(mit(m)).netto < wunsch) lo = m;
        else hi = m;
      }
    const s = Math.ceil(hi / 10) * 10;
    if (d.sparrate - s >= 10)
      dazu(
        'weniger',
        s
          ? `${de(d.sparrate - s)} € weniger im Monat ins Depot reichen auch`
          : 'Es reicht auch ohne weitere Sparraten ins Depot',
        mit(s),
      );
  }
  if (!d)
    dazu('depot', 'Depot mit 100 € im Monat dazu', {
      ich: {},
      vorsorgen: {},
      dazu: [neuesDepot({ id: 'vorschlag-depot', beginn: jetzt.alter })],
    });
  if (!aktiv.some(v => v.art === 'avd'))
    dazu('avd', 'Altersvorsorgedepot mit 150 € im Monat dazu', {
      ich: {},
      vorsorgen: {},
      dazu: [
        neuesAvd({
          id: 'vorschlag-avd',
          planBis: planBisZu(entnahmeVon(plan, entnahme).bis),
          beginn: Math.min(70, Math.max(65, jetzt.alter)),
        }),
      ],
    });
  // Wer schon Rente bezieht, kann sie nicht mehr verschieben
  if (jetzt.alter <= 69 && jetzt.alter > alterAm(plan.ich.geburtsdatum, heute)) {
    const a = Math.min(70, jetzt.alter + 3);
    dazu('spaeter', `Alles erst ab ${a} statt ab ${jetzt.alter}`, {
      ich: {},
      dazu: [],
      vorsorgen: mitBeginn(aktiv, a),
    });
  }
  // Was nichts bringt (zum Beispiel sparen, wenn man nicht mehr arbeitet), ist kein Vorschlag
  return out.filter(v => v.id === 'weniger' || v.netto >= jetzt.netto + 5);
}

// Gleicher Netto-Aufwand, anders verteilt: Rastersuche über AVD und betriebliche Altersvorsorge, der Rest ins Depot.
// netto: gleichwertiger Monatsbetrag (siehe gleichwert). Alle Beiträge steigen dabei gleich schnell, sonst wäre der Aufwand verschieden.
export function besteAufteilung(plan: Plan, entnahme: number, heute: string): BesteAufteilung | null {
  const aktiv = plan.vorsorgen.filter(v => !v.aus);
  const d = aktiv.find((v): v is Depot => v.art === 'depot');
  if (!d) return null;
  const b = aktiv.find((v): v is Betrieblich => v.art === 'betrieblich');
  const a = aktiv.find((v): v is Avd => v.art === 'avd');
  const eigen = b?.eigen ?? 0;
  const quote = b && b.eigen ? b.zuschuss / b.eigen : wertFuer(gueltigeWerte(plan.gesetz), 'bav.zuschuss', 9999);
  const jahr = Number(heute.slice(0, 4));
  const faktor = nettoKostenBav(plan, eigen, jahr);
  const werte = gueltigeWerte(plan.gesetz);
  const bavMax = (wertFuer(werte, 'rv.beitragsgrenze', jahr) * wertFuer(werte, 'bav.svfrei', jahr)) / 12;
  const avdMax = wertFuer(werte, 'avd.hoechstbeitrag', 9999) / 12;
  const budget = Math.round(d.sparrate + (a?.beitrag ?? 0) + eigen * faktor);
  const netto = gleichwert(plan, entnahme, heute);
  const beginn = Math.min(70, Math.max(65, pruefer(plan, entnahme, heute)(null).alter));
  const aenderung = (xa: number, xb: number): Aenderung & { teile: Omit<Aufteilung, 'netto'> } => {
    const depot = Math.max(0, Math.round(budget - xa - xb));
    const e = b ? Math.round(xb / faktor / 5) * 5 : 0;
    const z = Math.round(e * quote);
    const vorsorgen: Aenderung['vorsorgen'] = { [d.id]: { sparrate: depot } };
    if (b) vorsorgen[b.id] = { eigen: e, zuschuss: z, ...(b.dynamik === d.dynamik ? {} : { dynamik: d.dynamik }) };
    if (a) vorsorgen[a.id] = { beitrag: xa, ...(a.dynamik === d.dynamik ? {} : { dynamik: d.dynamik }) };
    return {
      ich: {},
      vorsorgen,
      dazu:
        !a && xa
          ? [
              neuesAvd({
                id: 'beste-avd',
                planBis: planBisZu(entnahmeVon(plan, entnahme).bis),
                beitrag: xa,
                beginn,
                dynamik: d.dynamik,
              }),
            ]
          : [],
      teile: { depot, avd: xa, bavEigen: e, bavGesamt: e + z },
    };
  };
  const bewerte = (xa: number, xb: number) => {
    const x = aenderung(xa, xb);
    return { ...x.teile, netto: netto(x), aenderung: x };
  };
  const schritt = budget > 400 ? 25 : 10;
  const liste: ReturnType<typeof bewerte>[] = [];
  for (let xa = 0; xa <= Math.min(budget, avdMax); xa += schritt)
    for (let xb = 0; xb <= (b ? Math.min(budget - xa, bavMax * faktor) : 0); xb += schritt) liste.push(bewerte(xa, xb));
  const beste = liste.reduce((x, y) => (y.netto > x.netto ? y : x));
  const ohne = ({ aenderung: _, ...t }: ReturnType<typeof bewerte>): Aufteilung => t;
  return {
    bis: vergleichBis(plan, entnahme),
    budget,
    anzahl: liste.length,
    beste: ohne(beste),
    nurDepot: ohne(bewerte(0, 0)),
    jetzt: {
      depot: d.sparrate,
      avd: a?.beitrag ?? 0,
      bavEigen: eigen,
      bavGesamt: b ? b.eigen + b.zuschuss : 0,
      netto: netto(null),
    },
    aenderung: { ich: {}, vorsorgen: beste.aenderung.vorsorgen, dazu: beste.aenderung.dazu, name: 'Beste Aufteilung' },
  };
}
