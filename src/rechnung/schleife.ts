// Die Jahresschleife: geht jedes Jahr bis ins hohe Alter durch. Vom Rechenkern nutzt sie nur einzelne Bausteine (Steuer, AVD, Depot).
// Gerechnet wird in späteren Beträgen; die Umrechnung in heutige Kaufkraft geschieht über den Preisindex.
import type { Avd, Betrieblich, Depot, Einnahme, Gesetzlich, Riester, Vorsorge } from '../daten/modell';
import { kirchensatz, sozialabgaben } from './abgaben';
import { jahreswerte } from './annahmen';
import { Altersvorsorgedepot, avdAlterAusRiester, KEIN_AVD } from './avd';
import { Depots, type Steuerlage } from './depot';
import type { Einmalig, Jahr, PostenJahr } from './ergebnis';
import { P } from './finanz';
import type { Steuerprofil } from './kern';
import { kassenbeitrag, type Kassenbeitrag } from './krankenkasse';
import { Jahreslage, Rahmen, type Auftrag, type Lauf } from './lauf';
import { laeuftSchon, punkteGegenueberBrief, rentenbeginn, rentenwertDesBriefs } from './rentenpunkte';
import { KEIN_ANTEIL, NEUES_RECHT, steuervorteile, verteileZulage } from './foerderung';
import { BetrieblicheVertraege, RiesterVertraege, type Fristen } from './vertraege';
import { altersText, monatVon } from './zeit';

const summe = <T>(liste: Iterable<T>, wert: (x: T) => number) => [...liste].reduce((s, x) => s + wert(x), 0);

export function laufe(a: Auftrag): Lauf {
  const r = new Rahmen(a);
  const { ich, K, werte, start } = r;
  a.welt.stelleEin(r.startJahr);
  const E = a.entnahme;
  const nach = <V extends Vorsorge>(art: V['art']) => a.vorsorgen.filter((v): v is V => v.art === art);
  const grv = nach<Gesetzlich>('gesetzlich')[0];
  const bavs = nach<Betrieblich>('betrieblich');
  const riester = nach<Riester>('riester');
  const einnahmen = nach<Einnahme>('einnahme');
  const eigenesAvd = nach<Avd>('avd')[0];

  // ── Wann was beginnt ──
  const rente = grv ? rentenbeginn(r, grv) : null;
  const grvAb = rente ? r.ab(rente.ab) : Infinity;
  // Das AVD zahlt frühestens mit 65 aus, früher nur zusammen mit der gesetzlichen Rente (§ 1 Abs. 1 Nr. 2 AltZertG)
  const avdAlter = (beginn: number, mindestens = r.alterHeute) =>
    Math.max(beginn, mindestens, Math.min(K.AVD.payMin, rente?.ab ?? K.AVD.payMin));
  if (eigenesAvd && avdAlter(eigenesAvd.beginn) > Math.max(eigenesAvd.beginn, r.alterHeute))
    r.hinweise.push(
      `Das Altersvorsorgedepot zahlt frühestens ab ${altersText(avdAlter(eigenesAvd.beginn))} aus. So ist es gerechnet.`,
    );
  const uebertragen = riester.filter(v => v.verwendung === 'uebertragen');
  // Ein übertragener Riester-Vertrag beginnt mit dem Altersvorsorgedepot
  const imAvd = (v: Vorsorge) => v.art === 'riester' && v.verwendung === 'uebertragen';
  const avdBeginn = eigenesAvd?.beginn ?? (uebertragen[0] ? avdAlterAusRiester(uebertragen[0].beginn) : 0);
  const beginn = (v: Vorsorge): number => {
    if (v.art === 'gesetzlich') return grvAb;
    if (v.art === 'avd' || imAvd(v)) return r.ab(avdAlter(avdBeginn));
    return r.ab(Math.max(v.art === 'depot' ? (E.ab ?? v.beginn) : v.beginn, r.alterHeute));
  };
  const ersterBeginn = a.vorsorgen.length ? Math.min(...a.vorsorgen.map(beginn)) : r.ab(67);
  const arbeitEnde = ich.arbeitBis != null ? r.ab(ich.arbeitBis) : Number.isFinite(grvAb) ? grvAb : ersterBeginn;
  // Bis wann eingezahlt wurde, zählt beim Hochrechnen eines älteren Stands. Das kann in der Vergangenheit liegen.
  const echterBeginn = (v: Vorsorge) => {
    if (v.art === 'gesetzlich') return grvAb;
    if (v.art === 'avd' || imAvd(v)) return r.ab(avdAlter(avdBeginn, 0));
    return r.ab(v.art === 'depot' ? (E.ab ?? v.beginn) : v.beginn);
  };
  const arbeitBisher =
    ich.arbeitBis == null && !Number.isFinite(grvAb) ? Math.min(...a.vorsorgen.map(echterBeginn)) : arbeitEnde;
  const eingezahltBis = (v: Vorsorge) => Math.min(echterBeginn(v), arbeitBisher);
  // Mit einem Altersvorsorgedepot gilt ab 2027 für alle Verträge zusammen die neue Förderung
  const neueFoerderung = !!(eigenesAvd || uebertragen.length);
  const seitStand = verteileZulage(
    K,
    new Map(
      [eigenesAvd, ...riester.filter(v => v.verwendung === 'behalten')].flatMap(v =>
        v ? [[v.id, v.beitrag * 12]] : [],
      ),
    ),
    0,
  );
  const zulageSeitStand: Fristen['zulageSeitStand'] = (v, m) =>
    (v.art === 'riester' && !(neueFoerderung && m >= NEUES_RECHT) ? v.zulageImJahr : seitStand(v.id).zulage) / 12;
  const fristen: Fristen = { beginn, arbeitEnde, eingezahltBis, zulageSeitStand };

  // ── Töpfe ──
  const bav = new BetrieblicheVertraege(r, bavs, fristen);
  const avd = Altersvorsorgedepot.aus(r, eigenesAvd, uebertragen, avdAlter, fristen);
  const riesterVertraege = new RiesterVertraege(
    r,
    riester.filter(v => v.verwendung !== 'uebertragen'),
    fristen,
  );
  const depots = new Depots(r, nach<Depot>('depot'), { beginn, arbeitEnde, eingezahltBis });

  // ── Wie weit gerechnet wird und ab wann alles läuft ──
  const planBis = avd?.p.auszahlung === 'plan' ? avd.p.planBis : 0;
  const bisAlter = Math.max(E.bis, 95, planBis, Math.min(105, r.alterHeute + 2));
  const laufend = a.vorsorgen.filter(v => !imAvd(v) && !(v.art === 'betrieblich' && v.auszahlung === 'kapital'));
  const letzterBeginn = Math.max(...laufend.map(beginn), avd?.ab ?? -Infinity);
  const vollAb = Math.max(
    Number.isFinite(letzterBeginn) ? letzterBeginn : arbeitEnde,
    Math.min(arbeitEnde, r.ab(75)),
    start,
  );
  const vollJahr = Math.ceil(vollAb / 12);
  const endJahr = Math.max(Math.floor(r.ab(bisAlter) / 12), vollJahr);

  // ── Gesetzliche Rente ──
  const briefWert = rentenwertDesBriefs(r, grv);
  const punkteBrief = grv ? grv.rente / briefWert : 0;
  const punkteDelta =
    grv && !laeuftSchon(r, grv) ? punkteGegenueberBrief(r, grv, bavs, { grvAb, arbeitEnde, beginn }) : 0;
  const punkte = Math.max(0, punkteBrief + punkteDelta);
  const zugangsfaktor = rente ? 1 + rente.prozent / 100 : 1;
  if (rente) rente.punkte = punkte;
  // Der Rentenfreibetrag steht seit dem Jahr nach dem Beginn fest. Bei laufender Rente kennen wir nur den heutigen Betrag.
  const rentenJahr = Math.floor(grvAb / 12);
  const freibetrag: { fb: number | null } = {
    fb:
      grv && laeuftSchon(r, grv) && rentenJahr < r.startJahr
        ? grv.rente * 12 * (1 - K.LAW.besteuerungsanteil(rentenJahr))
        : null,
  };

  const profil: Steuerprofil = { split: false, nKids: 0, kfbF: 1, kgF: 1, kist: kirchensatz(ich), eb24b: 0 };
  const ids = [...new Set([...a.vorsorgen.map(v => v.id), ...(avd ? [avd.p.id] : [])])];
  const jahre: Jahr[] = [];
  const einmalig: Einmalig[] = [];
  const vorStand = new Map([...r.detail].map(([id, d]) => [id, d.stand0]));
  let steuerVoll = { zvE: 0, steuer: 0, kassenbeitragRente: 0 };

  for (let j = r.startJahr; j <= endJahr; j++) {
    const l = new Jahreslage(r, j, jahreswerte(a.welt, j), ids);

    // ── Was ausgezahlt wird ──
    const lohn = jahreslohn(l, grv, arbeitEnde);
    const grvBrutto =
      grv && r.monate(j, grvAb, Infinity) ? K.grvYear(punkte, zugangsfaktor, j, Math.max(grvAb, start), r.A) : 0;
    if (grv && grvBrutto) {
      l.monate.set(grv.id, r.monate(j, grvAb, Infinity));
      l.zeile(grv.id).brutto = grvBrutto;
    }
    const b = bav.jahr(l);
    const neu = avd && j * 12 >= NEUES_RECHT ? foerderung(l, avd, riesterVertraege) : null;
    const { brutto: riesterBrutto, sonderausgaben } = riesterVertraege.jahr(l, neu);
    const v = avd?.jahr(l, neu?.(avd.p.id) ?? KEIN_ANTEIL) ?? KEIN_AVD;
    const einnahmenSteuerpflichtig = zahleEinnahmen(l, einnahmen);

    // ── Kranken- und Pflegeversicherung ──
    const ruhestandMonate = r.monate(j, Math.min(arbeitEnde, grvAb), Infinity);
    const bavEinmal = summe(b.einmal, x => x.wert);
    const kasse = kassenbeitrag(l, {
      rente: grvBrutto,
      betrieblich: b.brutto,
      betrieblichMonate: bav.monateMitRente(j),
      einmalbetrag: bavEinmal,
      ruhestandMonate,
    });

    // ── Einkommensteuer ──
    const grvSteuerpflichtig = !grvBrutto
      ? 0
      : freibetrag.fb != null && l.teilJahr < 1
        ? Math.max(0, grvBrutto - freibetrag.fb * l.teilJahr)
        : K.taxablePension(grvBrutto, rentenJahr, j, freibetrag);
    const steuer = einkommensteuer(l, {
      lohn,
      vorsorge: sozialabgaben(K, l.L, ich, werte, lohn, K.monthsIn(j, 0, arbeitEnde)).abziehbar,
      renten: grvSteuerpflichtig + b.brutto + v.steuerpflichtig + riesterBrutto + einnahmenSteuerpflichtig,
      versorgung: !!(grvBrutto || b.brutto || v.brutto || riesterBrutto),
      kasse,
      profil,
    });
    const verteile = (id: string, steuerpflichtig: number) => {
      if (steuer.renten > 0) l.zeile(id).steuer += (steuer.aufRenten * steuerpflichtig) / steuer.renten;
    };
    if (grv && grvBrutto) {
      verteile(grv.id, grvSteuerpflichtig);
      l.zeile(grv.id).krankenkasse = kasse.rente;
      l.zeile(grv.id).pflege = kasse.rentePflege;
    }
    for (const id of bav.zahlende(l)) {
      const Z = l.zeile(id);
      verteile(id, Z.brutto);
      Z.krankenkasse = (kasse.betrieblich * Z.brutto) / b.brutto;
      Z.pflege = (kasse.betrieblichPflege * Z.brutto) / b.brutto;
    }
    for (const id of riesterVertraege.zahlende(l)) verteile(id, l.zeile(id).brutto);
    if (avd && v.brutto) verteile(avd.p.id, v.steuerpflichtig);
    for (const p of einnahmen) if (p.steuerpflichtig && l.zeile(p.id).brutto) verteile(p.id, l.zeile(p.id).brutto);

    // ── Was ins Depot fließt: Steuervorteil der geförderten Verträge und Einmalbeträge ──
    if (avd && v.abzug)
      sonderausgaben.push({ id: avd.p.id, erstattung: avd.p.erstattung, zulage: v.zulage, abzug: v.abzug });
    const vorteile = steuervorteile(sonderausgaben, abzug => steuerersparnis(l, steuer, abzug));
    for (const [id, x] of vorteile) l.zeile(id).steuervorteil = x;
    let zufluss = summe(sonderausgaben, x => (x.erstattung === 'depot' ? vorteile.get(x.id)! : 0));
    const einmalbetraege = [
      ...b.einmal.map(x => ({
        id: x.id,
        brutto: x.wert,
        steuerpflichtig: x.wert,
        kasse: (kasse.einmalbetrag * x.wert) / bavEinmal,
      })),
      ...(avd && v.einmal.brutto ? [{ id: avd.p.id, ...v.einmal, kasse: 0 }] : []),
    ];
    for (const x of versteuere(l, steuer, einmalbetraege)) {
      einmalig.push({
        ...x,
        name: a.vorsorgen.find(p => p.id === x.id)?.name ?? '',
        alter: l.alter,
        preisindex: l.preis,
        insDepot: depots.gibtEs,
      });
      if (!depots.gibtEs) continue;
      zufluss += x.netto;
      depots.nimmEinmalbetrag();
    }

    // ── Depots ──
    const ziel =
      a.ziel == null
        ? null
        : {
            netto: a.ziel,
            sonstNetto: summe(l.zeilen.values(), Z => Z.brutto - Z.steuer - Z.krankenkasse),
            renteMonate: grv ? r.monate(j, grvAb, Infinity) : 0,
          };
    depots.jahr(l, zufluss, steuer, ziel);

    if (kasse.privat) verteilePrivateKasse(l, kasse.privat / ruhestandMonate);
    for (const p of a.vorsorgen) gleicheAb(l, p, vorStand, p.id === avd?.p.id ? avd.p.kosten : undefined);
    jahre.push(imMonat(l));

    if (j === vollJahr) {
      steuerVoll = { zvE: steuer.zvE, steuer: steuer.steuer, kassenbeitragRente: kasse.rente + kasse.privat };
      for (const p of a.vorsorgen) {
        const D = r.D(p.id);
        const Z = l.zeile(p.id);
        D.vollBrutto = Z.brutto;
        D.vollMonate = l.monate.get(p.id) ?? 0;
        D.steuerpflichtig = Z.brutto;
        if (p.art === 'avd' && D.vollMonate) D.steuerpflichtig = v.steuerpflichtig / D.vollMonate;
        if (p.art === 'gesetzlich') {
          if (D.vollMonate) D.steuerpflichtig = grvSteuerpflichtig / D.vollMonate;
          // Der Rentenwert steigt immer im Juli. Damit sich die Rente nachrechnen lässt, zählt sein Mittel in diesem Jahr.
          const mitZugang = punkte * zugangsfaktor;
          D.rentenwert = mitZugang && Z.brutto ? Z.brutto / mitZugang : K.SV.rw[j];
          Object.assign(D, { briefWert, punkteBrief, punkteDelta });
        }
      }
    }
  }

  const verloren = (v?: Avd | Riester) =>
    v?.erstattung === 'depot' && jahre.some(x => x.posten.some(p => p.id === v.id && p.steuervorteil > 0));
  if (!depots.gibtEs && [eigenesAvd, ...riester].some(verloren))
    r.hinweise.push(
      `Der Steuervorteil ${verloren(eigenesAvd) ? 'aus dem Altersvorsorgedepot' : 'auf deine Riester-Beiträge'} zählt nicht mit, weil du kein Depot eingetragen hast.`,
    );
  if (ich.status === 'selbst' && grv && !laeuftSchon(r, grv))
    r.hinweise.push('Als selbstständig gerechnet: Es kommen keine Rentenpunkte mehr dazu.');
  return {
    avdAb: avd?.alterAb ?? null,
    jahre,
    einmalig,
    rente,
    detail: r.detail,
    alterHeute: r.alterHeute,
    hinweise: r.hinweise,
    steuerVoll,
    vollIndex: Math.max(
      0,
      jahre.findIndex(x => x.jahr === vollJahr),
    ),
    arbeitBis: ich.arbeitBis ?? rente?.ab ?? Math.floor((arbeitEnde - monatVon(ich.geburtsdatum)) / 12),
    entnahme: depots.ergebnis(),
  };
}

function foerderung(l: Jahreslage, avd: Altersvorsorgedepot, riester: RiesterVertraege) {
  const endet = l.r.ich.avdFoerderungBis;
  const beitraege = riester.beitraege(l).set(avd.p.id, avd.beitrag(l));
  return verteileZulage(l.r.K, beitraege, avd.kinder(l), endet == null || l.j <= endet);
}

// Gehalt im ganzen Jahr, auch vor heute: Die Steuer gilt für das Jahr
function jahreslohn(l: Jahreslage, grv: Gesetzlich | undefined, arbeitEnde: number): number {
  const { r, j } = l;
  const { ich } = r;
  const monate = r.K.monthsIn(j, 0, arbeitEnde);
  // Wer arbeitslos oder ohne Einkommen ist, verdient wieder, sobald die Pause der gesetzlichen Rente vorbei ist
  const ohneArbeit = ich.status === 'alg' || ich.status === 'ohne';
  if (ohneArbeit && grv?.pause && r.pauseMonate(grv, j, 0, arbeitEnde) >= monate) return 0;
  return (ich.brutto * r.gehaltFaktor(j) * ich.gehaelter * monate) / 12;
}

// Weitere Einnahmen, mit dem steuerpflichtigen Teil als Ergebnis
function zahleEinnahmen(l: Jahreslage, einnahmen: Einnahme[]): number {
  const { r, j } = l;
  let steuerpflichtig = 0;
  for (const p of einnahmen) {
    const m = r.monate(j, r.ab(Math.max(p.beginn, r.alterHeute)), p.bis != null ? r.ab(p.bis) : Infinity);
    if (!m) continue;
    const brutto = p.betrag * Math.pow(1 + P(p.waechst), r.abstand(j)) * m; // im selben Takt wie die Preise
    l.zeile(p.id).brutto = brutto;
    l.monate.set(p.id, m);
    if (p.steuerpflichtig) steuerpflichtig += brutto;
  }
  return steuerpflichtig;
}

interface Einkuenfte {
  lohn: number;
  vorsorge: number; // Sozialabgaben auf den Lohn, soweit sie die Steuer mindern
  renten: number; // steuerpflichtiger Teil aller Renten und Einnahmen
  versorgung: boolean; // dann gilt der Pauschbetrag für Rentner
  kasse: Kassenbeitrag;
  profil: Steuerprofil;
}
interface Einkommensteuer extends Steuerlage {
  renten: number;
  aufRenten: number; // was davon auf die Renten entfällt: die Steuer mit ihnen weniger die Steuer nur auf den Lohn
}

function einkommensteuer(l: Jahreslage, x: Einkuenfte): Einkommensteuer {
  const { K } = l.r;
  const { kasse, renten, profil } = x;
  const tarif = (zvE: number) => K.incomeTax(zvE, l.L, profil).total;
  const sonderausgaben = K.LAW.pausch.sonderausg / 2;
  const pauschale = x.versorgung ? K.LAW.pausch.rentnerWK : 0;
  const lohn = Math.max(0, x.lohn - (x.lohn ? l.L.anPausch : 0)) - x.vorsorge;
  const zvE = Math.max(
    0,
    lohn + renten - pauschale - sonderausgaben - kasse.rente - kasse.betrieblich - (renten ? kasse.privat : 0),
  );
  const steuer = tarif(zvE);
  const nurLohn = tarif(Math.max(0, lohn - sonderausgaben));
  let aufRenten = 0;
  if (renten > 0) {
    // Läuft die Rente schon und beginnt die Rechnung mitten im Jahr, gilt der Steuersatz des ganzen Jahres
    const aufJahr = l.teilJahr < 1 && !x.lohn ? 1 / l.teilJahr : 1;
    const mitRenten =
      aufJahr === 1
        ? steuer
        : tarif(
            Math.max(
              0,
              (renten - kasse.rente - kasse.betrieblich - kasse.privat) * aufJahr - pauschale - sonderausgaben,
            ),
          );
    aufRenten = Math.max(0, mitRenten - nurLohn) / aufJahr;
  }
  return { zvE, steuer, profil, renten, aufRenten };
}

// So viel weniger Steuer, wenn vom Einkommen noch etwas abgeht
function steuerersparnis(l: Jahreslage, { zvE, profil }: Steuerlage, abzug: number): number {
  const tarif = (x: number) => l.r.K.incomeTax(Math.max(0, x), l.L, profil).total;
  return tarif(zvE) - tarif(zvE - abzug);
}

// Alle Einmalbeträge eines Jahres werden zusammen versteuert, jeder trägt seinen Anteil
function versteuere(
  l: Jahreslage,
  { zvE, steuer, profil }: Steuerlage,
  liste: { id: string; brutto: number; steuerpflichtig: number; kasse: number }[],
) {
  const pflichtig = summe(liste, x => x.steuerpflichtig);
  const zusammen = pflichtig ? l.r.K.incomeTax(zvE + pflichtig, l.L, profil).total - steuer : 0;
  return liste.map(({ id, brutto, steuerpflichtig, kasse }) => {
    const anteil = pflichtig ? (zusammen * steuerpflichtig) / pflichtig : 0;
    return { id, brutto, steuer: anteil, krankenkasse: kasse, netto: brutto - anteil - kasse };
  });
}

// Private Krankenkasse je Monat nach Einkommen auf alle zahlenden Posten verteilen
function verteilePrivateKasse(l: Jahreslage, imMonat: number) {
  const zahlend = [...l.zeilen.values()].filter(Z => Z.brutto > 0 && l.monate.get(Z.id));
  const jeMonat = (Z: PostenJahr) => Z.brutto / l.monate.get(Z.id)!;
  const zusammen = summe(zahlend, jeMonat);
  for (const Z of zahlend) Z.krankenkasse += ((imMonat * jeMonat(Z)) / zusammen) * l.monate.get(Z.id)!;
}

// Was im Jahr mit jedem Topf geschah: Stand vorher + Zugänge + Rendite − Kosten − Abgänge = Stand nachher
function gleicheAb(l: Jahreslage, v: Vorsorge, vorStand: Map<string, number>, kostenAvd?: number) {
  const Z = l.zeile(v.id);
  const vor = vorStand.get(v.id) ?? 0;
  if (v.art === 'gesetzlich' || v.art === 'einnahme' || (!vor && !Z.stand && !Z.einzahlung)) return;
  // Steuern, die das Depot selbst bezahlt hat (die auf die Auszahlung trägt der Empfänger)
  const ausTopf = v.art === 'depot' ? Math.max(0, Z.steuerJahr - (l.monate.get(v.id) ? Z.steuer : 0)) : 0;
  const zuwachs = Z.stand + Z.auszahlung + ausTopf - vor - Z.einzahlung - Z.zulage - Z.zufluss;
  // Kosten auf das mittlere Guthaben. Ist der Topf am Ende leer (bis auf Rundungsreste), zählt statt des Stands, was herausging.
  const amEnde = Z.stand > 0.005 ? Z.stand : Z.auszahlung;
  Z.kosten = (P(kostenAvd ?? v.kosten) * l.teilJahr * (vor + amEnde)) / 2;
  Z.rendite = zuwachs + Z.kosten;
  vorStand.set(v.id, Z.stand);
}

// Aus Jahresbeträgen werden Monatsbeträge, geteilt durch die Monate mit Zahlung
function imMonat(l: Jahreslage): Jahr {
  const posten = [...l.zeilen.values()].map(Z => {
    const m = l.monate.get(Z.id) ?? 0;
    const jeMonat = (x: number) => (m ? x / m : 0);
    Z.netto = jeMonat(Z.brutto - Z.steuer - Z.krankenkasse);
    Z.brutto = jeMonat(Z.brutto);
    Z.steuer = jeMonat(Z.steuer);
    Z.krankenkasse = jeMonat(Z.krankenkasse);
    Z.pflege = jeMonat(Z.pflege);
    if (!Z.steuerJahr) Z.steuerJahr = Z.steuer * m;
    return Z;
  });
  return {
    jahr: l.j,
    alter: l.alter,
    preisindex: l.preis,
    posten,
    netto: summe(posten, x => x.netto),
    brutto: summe(posten, x => x.brutto),
  };
}
