// Zweite, unabhängige Rechnung: aus Gesetz und Rechenregeln neu geschrieben, Monat für Monat und ohne Rechenkern und ohne src/rechnung.
// Sie teilt mit der App nur die Wertedatei und das Datenmodell. Weichen beide ab, steckt in einer ein Fehler.
import datei from '../werte/2027-01.json';
import {
  neuesAvd,
  type Avd,
  type Betrieblich,
  type Depot,
  type Einnahme,
  type Ereignis,
  type Gesetzlich,
  type Plan,
  type Riester,
  type Vorsorge,
} from '../src/daten/modell';

type W = { id: string; jahr: number; wert: number | Record<string, number>; status: string };
const alle = (datei.werte as unknown as W[]).filter(w => w.status !== 'entwurf');
const letzter = (id: string, j = 9999) =>
  alle.filter(w => w.id === id && w.jahr <= j).sort((a, b) => b.jahr - a.jahr)[0] ?? alle.find(w => w.id === id)!;
const G = (id: string, j = 9999) => letzter(id, j).wert as number;
// Größen, die mit den Löhnen steigen, nach dem letzten bekannten Jahr
const mitLohn = (id: string, j: number, lohn: number) => {
  const w = letzter(id, j);
  return (w.wert as number) * (1 + lohn) ** Math.max(0, j - w.jahr);
};

export interface Jahr2 {
  jahr: number;
  netto: Record<string, number>;
  brutto: Record<string, number>;
  stand: Record<string, number>;
  steuer: number;
  preis: number;
}

export function zweitrechnung(plan: Plan, heute: string): { jahre: Jahr2[]; punkte: number } {
  const ich = plan.ich;
  const E = plan.entnahmen[0]!;
  const inf = ich.inflation / 100;
  const lohnPlus = ich.lohnPlus / 100;
  const [hj, hm] = heute.split('-').map(Number) as [number, number];
  const start = hj * 12 + hm; // erster gerechneter Monat (Januar = 0)
  const [gj, gm, gt] = ich.geburtsdatum.split('-').map(Number) as [number, number, number];
  const geb = gj * 12 + gm - 1 + (gt > 1 ? 1 : 0);
  const ab = (alter: number) => geb + Math.round(alter * 12);
  // Preise steigen jeden Monat. Für ein Jahr zählt das Mittel der Monate, die noch kommen, verglichen mit dem Beginn der Rechnung.
  const imMittel = (satz: number, j: number) => {
    let summe = 0;
    let n = 0;
    for (let m = Math.max(start, j * 12); m < (j + 1) * 12; m++, n++) summe += (1 + satz) ** ((m + 0.5 - start) / 12);
    return summe / n;
  };
  const preis = (j: number) => imMittel(inf, j);
  const hole = <T>(art: string) => plan.vorsorgen.filter(v => v.art === art) as T[];
  const grv = hole<Gesetzlich>('gesetzlich')[0];
  const bavs = hole<Betrieblich>('betrieblich');
  const depot = hole<Depot>('depot')[0];
  const riester = hole<Riester>('riester').filter(v => v.verwendung !== 'uebertragen');
  // Ein übertragener Riester-Vertrag füllt das AVD. Gibt es keines, entsteht eines mit 6 % Rendite, 0,5 % Kosten und Auszahlplan.
  const umzug = hole<Riester>('riester').filter(v => v.verwendung === 'uebertragen');
  const avd: Avd | undefined =
    hole<Avd>('avd')[0] ??
    (umzug[0] && {
      ...neuesAvd({ beitrag: 0, rendite: 6, kosten: 0.5, planBis: Math.min(105, Math.max(95, E.bis)) }),
      id: umzug[0].id,
      beginn: umzug[0].beginn > 70 ? 70 : umzug[0].beginn < 65 ? 65 : umzug[0].beginn,
    });
  const einnahmen = hole<Einnahme>('einnahme');

  const kirche = ich.kirche ? (['Bayern', 'Baden-Württemberg'].includes(ich.bundesland) ? 0.08 : 0.09) : 0;
  // Einkommensteuer nach § 32a EStG, Zonen wachsen mit der Inflation ab dem letzten bekannten Tarif
  const T = letzter('est.tarif');
  const t = T.wert as Record<string, number>;
  // Gezahlte Kirchensteuer mindert als Sonderausgabe das Einkommen (§ 10 Abs. 1 Nr. 4 EStG)
  const steuer = (zvE: number, j: number) => {
    let k = 0;
    for (let i = 0; i < 12; i++) k = tarif(zvE - k, j).k;
    const r = tarif(zvE - k, j);
    return r.e + r.k + r.soli;
  };
  const tarif = (zvE: number, j: number) => {
    const f = (1 + inf) ** Math.max(0, j - T.jahr);
    const x = Math.max(0, zvE) / f;
    let e: number;
    if (x <= t.gfb!) e = 0;
    else if (x <= t.e2!) {
      const y = (x - t.gfb!) / 1e4;
      e = (t.a! * y + 1400) * y;
    } else if (x <= t.e3!) {
      const z = (x - t.e2!) / 1e4;
      e = (t.b! * z + 2397) * z + t.c!;
    } else if (x <= t.e4!) e = 0.42 * x - t.d4!;
    else e = 0.45 * x - t.d5!;
    e *= f;
    const frei = 20350 * f;
    const soli = e <= frei ? 0 : Math.min(0.055 * e, 0.119 * (e - frei));
    return { e, soli, k: e * kirche };
  };

  // ── Gesetzliche Rente ──
  const rentenAb = grv ? ab(grv.beginn) : Infinity;
  const arbeitEnde =
    ich.arbeitBis != null
      ? ab(ich.arbeitBis)
      : grv
        ? rentenAb
        : Math.min(
            ...[...plan.vorsorgen.filter(v => !umzug.includes(v as Riester)), ...(avd ? [avd] : [])].map(v =>
              ab(v.beginn),
            ),
          );
  const regel = grv ? ab(67) : 0; // nur Jahrgänge ab 1964
  const rentenwert = (j: number) => {
    let r = G('rentenwert');
    for (let x = letzter('rentenwert').jahr + 1; x <= j; x++)
      r *= 1 + (ich.rentenPlus ?? (x <= 2040 ? 2.8 : 2.6)) / 100;
    return j <= letzter('rentenwert').jahr ? G('rentenwert', j) : r;
  };
  const punkteMonat = (umgewandelt: number, f = 1) => {
    const bbg = G('rv.beitragsgrenze', hj);
    return (
      Math.min(
        bbg,
        Math.max(0, ich.brutto * f * ich.gehaelter - Math.min(umgewandelt * 12, bbg * G('bav.svfrei', hj))),
      ) /
      G('entgelt.durchschnitt', hj) /
      12
    );
  };
  // Ereignisse gelten ab dem Kalenderjahr, in dem das Alter erreicht wird
  const jetzt = hj - gj - (heute.slice(5) < ich.geburtsdatum.slice(5) ? 1 : 0);
  const ev = ich.ereignisse.filter(e => e.an && !(e.ab < jetzt));
  const alterIm = (j: number) => j - gj;
  const letztes = (j: number, art: string, id?: string) =>
    ev
      .filter(e => e.art === art && e.vorsorge === id && alterIm(j) >= e.ab)
      .reduce<Ereignis | undefined>((x, e) => (!x || e.ab >= x.ab ? e : x), undefined)?.wert;
  const ruht = (j: number, id: string) => ev.some(e => e.art === 'ruhen' && e.vorsorge === id && alterIm(j) >= e.ab);
  // Was für das heutige Alter eingetragen ist, kommt im ersten gerechneten Jahr. Ende Dezember ist das schon das nächste.
  const einmalIn = (j: number, id: string) =>
    ev
      .filter(
        e =>
          e.art === 'einmalzahlung' &&
          e.vorsorge === id &&
          (e.ab === alterIm(j) || (j === Math.floor(start / 12) && e.ab === jetzt)),
      )
      .reduce((s, e) => s + e.wert, 0);
  const gehaltF = (j: number) =>
    ((letztes(j, 'arbeitszeit') ?? ich.arbeitszeit) / ich.arbeitszeit) *
    ev.filter(e => e.art === 'gehalt' && alterIm(j) >= e.ab).reduce((s, e) => s * (1 + e.wert / 100), 1);
  const inPause = (v: { pause?: { ab: number; jahre: number } }, m: number) =>
    !!v.pause && m >= ab(v.pause.ab) && m < ab(v.pause.ab + v.pause.jahre);
  let punkte = grv ? grv.rente / G('rentenwert', Math.min(grv.briefJahr, hj) - (grv.briefHalbjahr === 1 ? 1 : 0)) : 0;
  const alleEigen = bavs.reduce((s, b) => s + b.eigen, 0);
  if (grv)
    for (let m = start; m < Math.max(rentenAb, regel); m++) {
      if (m < regel) punkte -= punkteMonat(alleEigen); // so hat der Brief gerechnet
      if (m < Math.min(arbeitEnde, rentenAb)) {
        const anteil = inPause(grv, m) ? grv.pauseAnteil / 100 : 1;
        const jm = Math.floor(m / 12);
        const eigen = bavs.reduce(
          (s, b) =>
            s +
            (m < ab(b.beginn) && !ruht(jm, b.id)
              ? ((inPause(b, m) ? b.pause!.beitrag : (letztes(jm, 'sparrate', b.id) ?? b.eigen + b.zuschuss)) *
                  b.eigen) /
                (b.eigen + b.zuschuss || 1)
              : 0),
          0,
        );
        punkte += (inPause(grv, m) ? punkteMonat(alleEigen) : punkteMonat(eigen, gehaltF(jm))) * anteil;
      }
    }
  const monate67 = rentenAb - regel;
  const zugang =
    monate67 >= 0
      ? 1 + monate67 * 0.005
      : grv &&
          grv.versicherungsjahre + Math.max(0, Math.min(arbeitEnde, rentenAb) - start) / 12 >= 45 &&
          monate67 >= -24
        ? 1
        : 1 + monate67 * 0.003;
  const rentenJahr = Math.floor(rentenAb / 12);
  const pflichtanteil = Math.min(1, 0.84 + 0.005 * (rentenJahr - 2026));

  // ── Töpfe ──
  const hoch = (r: number) => (1 + r) ** (1 / 12);
  // Ein älterer Stand wird Monat für Monat bis heute fortgeschrieben, mit den Beiträgen, die seitdem geflossen sind
  const bisHeute = (
    v: Vorsorge,
    satz: number,
    rate: number,
    zulagen = (_m: number) => 0,
    fruehestens = 0,
    laeuft = true,
  ) => {
    const letzterStand = v.staende.at(-1);
    let k = letzterStand?.betrag ?? 0;
    let eingezahlt = 0;
    if (!letzterStand) return { k, eingezahlt };
    const [sj, sm] = letzterStand.am.split('-').map(Number) as [number, number];
    for (let m = sj * 12 + sm; m < start; m++) {
      const j = Math.floor(m / 12);
      const zahlt = laeuft && m >= fruehestens && m < Math.min(ab(v.beginn), arbeitEnde) && !ruht(j, v.id);
      const c = !zahlt ? 0 : inPause(v, m) ? v.pause!.beitrag : (letztes(j, 'sparrate', v.id) ?? rate) + zulagen(m);
      k = (k + c / 2) * hoch(satz) + c / 2;
      eingezahlt += c;
    }
    return { k, eingezahlt };
  };
  const topfB = bavs.map(b => {
    const satz =
      (b.gesamtrendite ?? (b.fondsanteil / 100) * b.renditeFonds + (1 - b.fondsanteil / 100) * b.renditeRest) / 100;
    const { k } = bisHeute(b, satz - b.kosten / 100, b.eigen + b.zuschuss);
    return { b, k, gezahlt: k, rente: 0 };
  });
  // § 84 EStG: 50 % auf 360 €, 25 % bis 1.800 €, erst ab 120 € (§ 86). Alle Verträge zusammen, verteilt nach den Beiträgen (§ 87).
  const grundzulage = (x: number) =>
    x < 120 ? 0 : 0.5 * Math.min(360, x) + 0.25 * Math.max(0, Math.min(1800, x) - 360);
  const zusammen =
    (avd ? avd.beitrag : 0) * 12 + riester.reduce((s, b) => s + (b.verwendung === 'behalten' ? b.beitrag * 12 : 0), 0);
  const anteilAn = (beitrag: number) => (zusammen ? (grundzulage(zusammen) * beitrag) / zusammen : 0);
  const topfR = riester.map(b => {
    const weiter = b.verwendung === 'behalten';
    const neu = (m: number) => (avd && m >= 2027 * 12 ? anteilAn(b.beitrag * 12) : b.zulageImJahr) / 12;
    const { k, eingezahlt } = bisHeute(b, (b.rendite - b.kosten) / 100, b.beitrag, neu, 0, weiter);
    const summe = b.eingezahlt + b.zulagen > 0 ? b.eingezahlt + b.zulagen : (b.staende.at(-1)?.betrag ?? 0);
    return { b, k, gezahlt: summe + eingezahlt, jeEuro: summe ? b.garantierteRente / summe : 0, rente: 0 };
  });
  let kA = avd
    ? bisHeute(avd, (avd.rendite - avd.kosten) / 100, avd.beitrag, () => anteilAn(avd.beitrag * 12) / 12, 2027 * 12).k
    : 0;
  for (const b of umzug)
    kA += Math.max(0, bisHeute(b, (b.rendite - b.kosten) / 100, 0, () => 0, 0, false).k - b.wechselkosten);
  const topfA = { k: kA, gezahlt: kA };
  const topfU = { k: 0, gezahlt: 0 }; // topfU: Beiträge über 1.800 € im Jahr, ohne Förderung
  let pflichtA = 1;
  let avdErster = Infinity;
  const ertragsanteil: Record<number, number> = { 65: 0.18, 66: 0.18, 67: 0.17, 68: 0.16, 69: 0.15, 70: 0.15 };
  // Depot in Kaufschichten: Wert je Anteil 1 am Anfang, verkauft wird das Älteste zuerst
  interface Schicht {
    anteile: number;
    kauf: number;
    vorab: number;
    jahr: number;
  }
  const alt = depot ? bisHeute(depot, (depot.rendite - depot.kosten) / 100, depot.sparrate) : { k: 0, eingezahlt: 0 };
  const d0 = alt.k;
  const schichten: Schicht[] = d0
    ? [{ anteile: d0, kauf: Math.min(1, (depot!.einstand + alt.eingezahlt) / d0), vorab: 0, jahr: hj }]
    : [];
  let kurs = 1;
  let rate = 0;
  let vorabOffen = 0;
  let reserve = 0;
  let quote0 = 0;
  const depotWert = () => schichten.reduce((s, x) => s + x.anteile, 0) * kurs;
  const verkaufe = (betrag: number) => {
    let rest = Math.min(betrag, depotWert()) / kurs;
    let gewinn = 0;
    while (rest > 1e-9 && schichten.length) {
      const s = schichten[0]!;
      const n = Math.min(rest, s.anteile);
      gewinn += n * (kurs - s.kauf - s.vorab);
      s.anteile -= n;
      rest -= n;
      if (s.anteile < 1e-9) schichten.shift();
    }
    return gewinn;
  };
  const teilfrei = depot?.aktienfonds ? 1 - G('teilfreistellung.aktien') : 1;

  // Eigene Beiträge eines Riester-Vertrags im Kalenderjahr
  const riesterImJahr = (b: Riester, j: number) => {
    let summe = Math.max(start, j * 12) < ab(b.beginn) ? einmalIn(j, b.id) : 0;
    for (let m = Math.max(start, j * 12); m < Math.min((j + 1) * 12, ab(b.beginn), arbeitEnde); m++)
      if (b.verwendung === 'behalten' && !ruht(j, b.id) && !inPause(b, m))
        summe += letztes(j, 'sparrate', b.id) ?? b.beitrag;
    return summe;
  };
  const ende = ab(Math.max(E.bis, 95));
  const jahre: Jahr2[] = [];
  let rentenFrei: number | null = null;
  let avdRate = 0;

  for (let j = Math.floor(start / 12); j * 12 < ende; j++) {
    const monate = Array.from({ length: 12 }, (_, i) => j * 12 + i).filter(m => m >= start);
    const p = preis(j);
    const bbgKV = mitLohn('kv.beitragsgrenze', j, lohnPlus);
    const bbgRV = mitLohn('rv.beitragsgrenze', j, lohnPlus);
    const bezug = mitLohn('bezugsgroesse', j, lohnPlus);
    // docs/eingaben.md: Zusatzbeitrag jedes Jahr +0,03 Punkte, Pflege +0,02 Punkte (wie Vorsorgeplan), nach dem letzten beschlossenen Jahr
    const spaeter = Math.max(0, j - 2027);
    const pvSatz = G('pv.beitragssatz') + 0.0002 * spaeter;
    const kv =
      G('kv.allgemein') + (ich.zusatzbeitrag != null ? ich.zusatzbeitrag / 100 : G('kv.zusatz')) + 0.0003 * spaeter;
    const ohneKind =
      !ich.kinder && !ich.erwachseneKinder && ich.geburtsdatum > '1939-12-31' && j - +ich.geburtsdatum.slice(0, 4) > 22;
    const pvAlter = pvSatz + (ohneKind ? G('pv.kinderlos') : 0);
    const brutto: Record<string, number> = {};
    const kasse: Record<string, number> = {};
    const pflichtig: Record<string, number> = {};
    const laeuft: Record<string, number> = {};
    const eigeneSteuer: Record<string, number> = {};
    const gib = (id: string, betrag: number, stpfl: number) => {
      brutto[id] = (brutto[id] ?? 0) + betrag;
      pflichtig[id] = (pflichtig[id] ?? 0) + stpfl;
      laeuft[id] = (laeuft[id] ?? 0) + 1;
    };

    // Gehalt und seine Abzüge für die Steuer (ganzes Jahr)
    const arbeitM = Array.from({ length: 12 }, (_, i) => j * 12 + i).filter(m => m < arbeitEnde).length;
    const lohn = ((ich.brutto * ich.gehaelter) / 12) * arbeitM * (1 + ich.gehaltPlus / 100) ** (j - hj) * gehaltF(j);
    const rvSatz =
      j <= 2027 ? 0.186 : j <= 2029 ? 0.198 : j >= 2040 ? 0.21 : 0.199 + ((0.21 - 0.199) * (j - 2030)) / 10;
    const kinderAbschlag = G('pv.abschlagKind') * Math.min(4, Math.max(0, ich.kinder - 1));
    const bKV = Math.min(lohn, (bbgKV * arbeitM) / 12);
    const vorsorge =
      bKV * ((kv / 2) * 0.96 + pvSatz / 2 + (ohneKind ? G('pv.kinderlos') : -kinderAbschlag)) +
      (Math.min(lohn, (bbgRV * arbeitM) / 12) * rvSatz) / 2;

    let avdBeitrag = 0;
    let zulage = 0;
    let ohneFoerderung = 0;
    // Was die Verträge zur Steuererklärung beitragen
    const inSteuer: Record<string, { eigen: number; zulage: number; insDepot: boolean }> = {};
    let jeBeitrag: number | null = null; // Zulage je Euro eigenem Beitrag, sobald die neue Förderung für alle Verträge gilt
    // Verträge für das Altersvorsorgedepot gibt es erst ab dem 1. Januar 2027 (BGBl. 2026 I Nr. 156)
    const sparzeitAvd = avd ? monate.filter(m => m >= 2027 * 12 && m < Math.min(ab(avd.beginn), arbeitEnde)) : [];
    if (avd) {
      const sparM = sparzeitAvd.filter(m => !inPause(avd, m)).length;
      const pauseM = sparzeitAvd.filter(m => inPause(avd, m)).length;
      const gesamtA = Math.min(
        6840,
        (ruht(j, avd.id)
          ? 0
          : (letztes(j, 'sparrate', avd.id) ?? avd.beitrag * (1 + avd.dynamik / 100) ** (j - hj)) * sparM +
            (avd.pause?.beitrag ?? 0) * pauseM) + (sparM + pauseM ? einmalIn(j, avd.id) : 0),
      );
      const kinder = avd.kinderzulage === 'ich' && ich.alterJuengstes + (j - hj) < 18 ? ich.kinder : 0;
      const alle = gesamtA + riester.reduce((s, b) => s + riesterImJahr(b, j), 0);
      const gefoerdert = Math.min(1800, alle);
      const ganze = grundzulage(gefoerdert) + (gefoerdert >= 120 ? kinder * Math.min(300, gefoerdert) : 0);
      jeBeitrag = alle && j >= 2027 ? ganze / alle : null;
      avdBeitrag = alle ? (gesamtA * gefoerdert) / alle : 0;
      ohneFoerderung = gesamtA - avdBeitrag;
      zulage = gesamtA * (jeBeitrag ?? 0);
      if (gesamtA) avdErster = Math.min(avdErster, monate[0]!);
      topfA.gezahlt += avdBeitrag + zulage + ohneFoerderung;
    }
    const sparMonateAvd = sparzeitAvd.length;

    // ── Monat für Monat ──
    const depotEntnahmen: { m: number }[] = [];
    let depotVerkauft = 0;
    let depotGewinn = 0;
    let depotSofort = 0;
    let depotAusDepot = 0;
    const jahresanfang = kurs;
    const schichtenAnfang = schichten.map(s => ({ s, anteile: s.anteile }));
    const gekauft: Schicht[] = [];
    for (const m of monate) {
      if (grv && m >= rentenAb) {
        const x = Math.max(0, punkte) * zugang * (m % 12 < 6 ? rentenwert(j - 1) : rentenwert(j));
        gib(grv.id, x, 0);
      }
      for (const s of topfB) {
        const b = s.b;
        const r =
          (b.gesamtrendite != null
            ? b.gesamtrendite
            : (b.fondsanteil / 100) * b.renditeFonds + (1 - b.fondsanteil / 100) * b.renditeRest) /
            100 -
          b.kosten / 100;
        if (m < ab(b.beginn)) {
          const vorher = monate.filter(x => x < ab(b.beginn)).length;
          const c =
            (m < arbeitEnde && !ruht(j, b.id)
              ? inPause(b, m)
                ? b.pause!.beitrag
                : (letztes(j, 'sparrate', b.id) ?? (b.eigen + b.zuschuss) * (1 + b.dynamik / 100) ** (j - hj))
              : 0) +
            einmalIn(j, b.id) / vorher;
          s.k = (s.k + c / 2) * hoch(r) + c / 2;
          s.gezahlt += c;
        } else {
          if (!s.rente) {
            const alt = 1 + 0.03 * (b.beginn - 67);
            const zugesagt = (b.garantie / 100) * s.gezahlt;
            s.rente =
              Math.max(
                (Math.max(s.k, zugesagt) / 1e4) * b.rentenfaktor,
                (zugesagt / 1e4) * b.rentenfaktorGarantiert,
                b.garantiekapital ? (zugesagt / b.garantiekapital) * b.mindestrente : 0,
              ) * alt;
          }
          s.k = 0;
          gib(b.id, s.rente, s.rente);
        }
      }
      for (const s of topfR) {
        const b = s.b;
        if (m < ab(b.beginn)) {
          const vorher = monate.filter(x => x < ab(b.beginn)).length;
          const spart = b.verwendung === 'behalten' && m < arbeitEnde && !ruht(j, b.id) && !inPause(b, m);
          const eigen = (spart ? (letztes(j, 'sparrate', b.id) ?? b.beitrag) : 0) + einmalIn(j, b.id) / vorher;
          const neuesRecht = avd && j >= 2027;
          const z = neuesRecht ? eigen * (jeBeitrag ?? 0) : spart ? b.zulageImJahr / 12 : 0;
          const c = eigen + z;
          const q = (inSteuer[b.id] ??= { eigen: 0, zulage: 0, insDepot: b.erstattung === 'depot' });
          q.eigen += eigen;
          q.zulage += z;
          s.k = (s.k + c / 2) * hoch((b.rendite - b.kosten) / 100) + c / 2;
          s.gezahlt += c;
        } else {
          if (!s.rente) s.rente = Math.max((Math.max(s.k, s.gezahlt) / 1e4) * b.rentenfaktor, s.gezahlt * s.jeEuro);
          s.k = 0;
          gib(b.id, s.rente, s.rente);
        }
      }
      if (avd) {
        const c = m < Math.min(ab(avd.beginn), arbeitEnde) && sparMonateAvd ? avdBeitrag / sparMonateAvd : 0;
        const cU = m < Math.min(ab(avd.beginn), arbeitEnde) && sparMonateAvd ? ohneFoerderung / sparMonateAvd : 0;
        const rA = hoch((avd.rendite - avd.kosten) / 100);
        if (m === ab(avd.beginn)) {
          topfA.k = Math.max(topfA.k, (avd.garantie / 100) * topfA.gezahlt - topfU.k);
          const k = topfA.k + topfU.k;
          if (avd.auszahlung === 'rente') {
            avdRate = (k / 1e4) * avd.rentenfaktor * (1 + 0.03 * (avd.beginn - 67));
            pflichtA = k ? (topfA.k + topfU.k * ertragsanteil[avd.beginn]!) / k : 1;
          }
        }
        if (m >= ab(avd.beginn) && avd.auszahlung === 'rente') {
          topfA.k = 0;
          topfU.k = 0;
          gib(avd.id, avdRate, avdRate * pflichtA);
        } else {
          // Auszahlplan: Guthaben am Jahresanfang ÷ restliche Monate, im Jahr gleich hoch
          if (m >= ab(avd.beginn) && m < ab(avd.planBis) && (m === ab(avd.beginn) || m % 12 === 0))
            avdRate = (topfA.k + topfU.k) / (ab(avd.planBis) - m);
          const w = m >= ab(avd.beginn) && m < ab(avd.planBis) ? avdRate : 0;
          const k = topfA.k + topfU.k;
          const wU = k ? (w * topfU.k) / k : 0;
          const wA = w - wU;
          const gewinnU = topfU.k ? wU * Math.max(0, 1 - topfU.gezahlt / topfU.k) : 0;
          const halb = m - avdErster >= 144 && m >= ab(62);
          topfU.gezahlt += cU - (wU - gewinnU);
          topfU.k = Math.max(0, (topfU.k + (cU - wU) / 2) * rA + (cU - wU) / 2);
          topfA.k = Math.max(0, (topfA.k + (c - wA) / 2) * rA + (c - wA) / 2);
          if (c && (m % 12 === 11 || m + 1 >= Math.min(ab(avd.beginn), arbeitEnde))) topfA.k += zulage; // die Zulage kommt am Ende des Jahres
          if (w) gib(avd.id, w, wA + gewinnU * (halb ? 0.5 : 1));
        }
      }
      for (const e of einnahmen)
        if (m >= ab(e.beginn) && (e.bis == null || m < ab(e.bis))) {
          const x = e.betrag * imMittel(e.waechst / 100, j);
          gib(e.id, x, e.steuerpflichtig ? x : 0);
        }
      if (depot) {
        const dAb = Math.max(ab(E.ab ?? depot.beginn), start);
        const imAlter = m >= dAb;
        const crash =
          E.boerse === 'crash' && imAlter && alterIm(j) === Math.max(E.crashAlter, alterIm(Math.floor(dAb / 12)));
        const flau = E.boerse === 'schwach' && imAlter && j - Math.floor(dAb / 12) < E.schwachJahre;
        const i = (imAlter && E.rendite != null ? E.rendite : depot.rendite) / 100 - depot.kosten / 100;
        const r = crash
          ? (1 - E.crash / 100) ** (1 / monate.filter(x => x >= dAb).length)
          : hoch(flau ? (E.schwachRendite - depot.kosten) / 100 : i);
        const sparEnde = Math.min(depot.sparBis != null ? ab(depot.sparBis) : arbeitEnde, dAb);
        kurs *= Math.sqrt(r);
        if (m < sparEnde) {
          const c = ruht(j, depot.id)
            ? 0
            : inPause(depot, m)
              ? depot.pause!.beitrag
              : (letztes(j, 'sparrate', depot.id) ?? depot.sparrate * (1 + depot.dynamik / 100) ** (j - hj));
          if (c) {
            const s = { anteile: c / kurs, kauf: kurs, vorab: 0, jahr: j };
            schichten.push(s);
            gekauft.push(s);
          }
        }
        const extra = einmalIn(j, depot.id);
        if (extra && m === monate[Math.floor(monate.length / 2)]) {
          const s = { anteile: extra / kurs, kauf: kurs, vorab: 0, jahr: j };
          schichten.push(s);
          gekauft.push(s);
        }
        if (m >= dAb && (E.art !== 'aufbrauchen' || m < ab(E.bis))) {
          if (m === dAb && E.einmal) {
            const x = Math.min(E.einmal * p, depotWert());
            depotGewinn += verkaufe(x);
            depotSofort += x;
          }
          if (m === dAb || (m % 12 === 0 && (E.art === 'prozent' || E.art === 'leitplanken'))) {
            const w = depotWert() * (crash ? Math.sqrt(hoch(i) / r) : 1);
            const N = 12 * E.barreserve; // die Rate wird ohne Wissen um den Crash festgelegt
            if (E.art === 'aufbrauchen') {
              let bar = 0;
              let rest = N * p;
              for (let x = ab(E.bis) - 1; x >= m; x--) {
                const b = preis(Math.floor(x / 12));
                const g = Math.min(b, rest);
                rest -= g;
                bar += (b - g) / (1 + i) ** ((x - m) / 12);
              }
              rate = w / (bar + N * p - rest); /* w steht schon in der Monatsmitte, zum Zahltag */
            } else if (E.art === 'erhalten') {
              const z = Math.max(0, ((1 + i) / (1 + inf)) ** (1 / 12) - 1);
              rate = ((w / p) * z) / (1 + N * z);
            } else if (E.art === 'prozent') rate = ((w / p) * E.prozent) / 100 / 12;
            else if (E.art === 'leitplanken') {
              // Quote über 120 % des Startwerts: 10 % weniger, unter 80 %: 10 % mehr, dazu Unter- und Obergrenze
              if (m === dAb) {
                rate = E.betrag;
                quote0 = rate / (w / p);
              } else {
                const q = rate / (w / p);
                if (q > quote0 * 1.2) rate *= 0.9;
                else if (q < quote0 * 0.8) rate *= 1.1;
              }
              rate = Math.min(E.obergrenze, Math.max(E.untergrenze, rate));
            } else rate = E.betrag;
            if (m === dAb && N) {
              reserve = Math.min(w, rate * p * N);
              depotGewinn += verkaufe(reserve);
              depotSofort += reserve;
            }
          }
          const soll = rate * p;
          const bar = Math.min(
            reserve,
            crash || (flau && E.schwachRendite < 0) ? soll : Math.max(0, soll - depotWert()),
          );
          const x = Math.min(soll - bar, depotWert());
          reserve -= bar;
          depotGewinn += verkaufe(x);
          depotVerkauft += x + bar;
          depotAusDepot += x;
          depotEntnahmen.push({ m });
        }
        kurs *= Math.sqrt(r);
      }
    }

    // ── Krankenkasse ──
    const summe = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    const jB = bavs.reduce((s, b) => s + (brutto[b.id] ?? 0), 0);
    const jG = grv ? (brutto[grv.id] ?? 0) : 0;
    if (grv && jG) kasse[grv.id] = Math.min(jG, bbgKV) * (kv / 2 + pvAlter);
    const bavM = Math.max(0, ...bavs.map(b => laeuft[b.id] ?? 0));
    const frei = (bezug / 240) * bavM;
    const bavPfl = Math.min(jB, Math.max(0, bbgKV - jG));
    const kB = bavPfl > frei ? (bavPfl - frei) * kv + bavPfl * pvAlter : 0;
    for (const b of bavs) if (brutto[b.id]) kasse[b.id] = (kB * brutto[b.id]!) / jB;

    // ── Einkommensteuer ──
    if (grv && jG) {
      if (j <= rentenJahr) pflichtig[grv.id] = jG * pflichtanteil;
      else {
        rentenFrei ??= jG * (1 - pflichtanteil);
        pflichtig[grv.id] = Math.max(0, jG - rentenFrei);
      }
    }
    const renteSt = summe(pflichtig);
    const lohnTeil = Math.max(0, lohn - (lohn ? 1230 * (1 + inf) ** Math.max(0, j - 2026) : 0)) - vorsorge;
    const mitRente = (grv && jG) || jB || (avd && brutto[avd.id]) || riester.some(r => brutto[r.id]);
    const zvE = Math.max(0, lohnTeil + renteSt - (mitRente ? 102 : 0) - 36 - (grv ? (kasse[grv.id] ?? 0) : 0) - kB);
    const gesamt = steuer(zvE, j);
    const nurLohn = steuer(Math.max(0, lohnTeil - 36), j);
    const stRente = Math.max(0, gesamt - nurLohn);
    for (const id of Object.keys(pflichtig)) eigeneSteuer[id] = renteSt ? (stRente * pflichtig[id]!) / renteSt : 0;

    // ── Depot: Steuervorteil aus geförderten Verträgen, Vorabpauschale, Steuer auf Gewinne ──
    if (depot) {
      // § 10a EStG: bisher 2.100 € samt Zulage, mit einem neuen Vertrag 1.800 € und dazu die Zulage, immer für alle Verträge zusammen
      if (avd && avdBeitrag)
        inSteuer[avd.id] = { eigen: avdBeitrag + ohneFoerderung, zulage, insDepot: avd.erstattung === 'depot' };
      const neu = !!avd && j >= 2027;
      const dabei = Object.values(inSteuer).filter(q => (neu ? q.eigen : q.zulage) > 0);
      const eigene = dabei.reduce((s, q) => s + q.eigen, 0);
      const zulagen = dabei.reduce((s, q) => s + q.zulage, 0);
      if (eigene + zulagen > 0) {
        const abzug = neu ? Math.min(1800, eigene) + zulagen : Math.min(2100, eigene + zulagen);
        const anteil = dabei.reduce((s, q) => s + (q.insDepot ? q.eigen + q.zulage : 0), 0) / (eigene + zulagen);
        const v = Math.max(0, gesamt - steuer(zvE - abzug, j) - zulagen) * anteil;
        if (v) {
          const s = { anteile: (v / kurs) * Math.sqrt(kurs / jahresanfang) ** 0, kauf: kurs, vorab: 0, jahr: j };
          schichten.push(s);
        }
      }
      const gewinnSt = Math.max(0, depotGewinn * teilfrei + vorabOffen - 1000);
      const abgeltung = ((gewinnSt * 0.25) / (1 + 0.25 * kirche)) * (1 + 0.055 + kirche);
      const guenstiger = steuer(zvE + gewinnSt, j) - gesamt;
      const st = Math.min(abgeltung, guenstiger);
      // Vorabpauschale: 70 % des Basiszinses auf den Wert am Jahresanfang, höchstens der Zuwachs; versteuert im nächsten Jahr
      vorabOffen = 0;
      const basis = (G('basiszins') * 0.7 * monate.length) / 12;
      const zuwachs = kurs - jahresanfang;
      for (const { s } of schichtenAnfang)
        if (s.anteile > 0) {
          const v = Math.max(0, Math.min(jahresanfang * basis, zuwachs));
          s.vorab += v;
          vorabOffen += v * s.anteile * teilfrei;
        }
      for (const s of gekauft) {
        const m = gekauft.indexOf(s);
        const rest = (gekauft.length - m) / gekauft.length;
        const v = Math.max(0, Math.min(s.kauf * basis * rest, kurs - s.kauf));
        s.vorab += v;
        vorabOffen += v * s.anteile * teilfrei;
      }
      if (depotEntnahmen.length) {
        brutto[depot.id] = depotVerkauft;
        laeuft[depot.id] = depotEntnahmen.length;
        const teil = depotAusDepot + depotSofort ? Math.min(1, depotVerkauft / (depotAusDepot + depotSofort)) : 0;
        const daraus = Math.min(st * teil, depotVerkauft);
        eigeneSteuer[depot.id] = daraus;
        if (st - daraus > 0) verkaufe(st - daraus);
      } else if (st > 0) verkaufe(st);
    }

    const netto: Record<string, number> = {};
    const bruttoM: Record<string, number> = {};
    for (const id of Object.keys(laeuft)) {
      bruttoM[id] = brutto[id]! / laeuft[id]!;
      netto[id] = (brutto[id]! - (kasse[id] ?? 0) - (eigeneSteuer[id] ?? 0)) / laeuft[id]!;
    }
    const stand: Record<string, number> = Object.fromEntries([
      ...topfB.map(s => [s.b.id, s.k]),
      ...topfR.map(s => [s.b.id, s.k]),
      ...(avd ? [[avd.id, topfA.k + topfU.k]] : []),
      ...(depot ? [[depot.id, depotWert() + reserve]] : []),
    ]);
    jahre.push({ jahr: j, netto, brutto: bruttoM, stand, steuer: gesamt, preis: p });
  }
  return { jahre, punkte };
}
