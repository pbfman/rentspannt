// Gesetzliche Rente: Beginn mit Abschlag oder Zuschlag und die Rentenpunkte gegenüber dem Rentenbrief
import type { Betrieblich, Gesetzlich } from '../daten/modell';
import { wertFuer } from '../gesetz';
import { grenzenFuer } from './annahmen';
import type { Rente } from './ergebnis';
import { P } from './finanz';
import type { Rahmen } from './lauf';
import { rentenart } from './rente';
import { altersText } from './zeit';

const zahl = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 });

// Liegt der Beginn in der Vergangenheit, läuft die Rente schon: Der eingetragene Betrag ist die heutige Bruttorente.
export const laeuftSchon = (r: Rahmen, v: Gesetzlich | undefined) => !!v && r.ab(v.beginn) < r.start;

export function rentenbeginn(r: Rahmen, v: Gesetzlich): Rente {
  const g = grenzenFuer(r.ich.geburtsdatum, r.werte);
  if (laeuftSchon(r, v))
    return {
      art: 'laeuft',
      prozent: 0,
      geht: true,
      ab: v.beginn,
      wunsch: v.beginn,
      versicherungsjahre: v.versicherungsjahre,
      punkte: 0,
      grenzen: g,
    };
  const wunsch = Math.max(v.beginn, r.alterHeute);
  const arbeitBis = r.ich.arbeitBis ?? wunsch;
  const jahreBis = (alter: number) => {
    const bis = Math.min(r.ab(arbeitBis), r.ab(alter));
    let m = Math.max(0, bis - r.start);
    if (v.pauseAnteil <= 0) {
      const [x, y] = r.pauseFenster(v);
      m -= Math.max(0, Math.min(y, bis) - Math.max(x, r.start));
    }
    return v.versicherungsjahre + m / 12;
  };
  const gewuenscht = rentenart(wunsch, jahreBis(wunsch), v.schwerbehindert, g);
  if (gewuenscht.geht)
    return { ...gewuenscht, ab: wunsch, wunsch, versicherungsjahre: jahreBis(wunsch), punkte: 0, grenzen: g };
  r.hinweise.push(`Gesetzliche Rente mit ${zahl(wunsch)} nicht möglich. Gerechnet wird ab ${altersText(g.regel)}.`);
  const regulaer = rentenart(g.regel, jahreBis(g.regel), false, g);
  return {
    ...regulaer,
    geht: false,
    ab: g.regel,
    wunsch,
    versicherungsjahre: jahreBis(g.regel),
    punkte: 0,
    grenzen: g,
  };
}

// Rentenpunkte eines Monats aus Gehalt und Entgeltumwandlung, nach den Werten von heute
function punkteJeMonat(r: Rahmen, brutto: number, gehaelter: number, eigen: number): number {
  const grenze = wertFuer(r.werte, 'rv.beitragsgrenze', r.basisJahr);
  const frei = grenze * wertFuer(r.werte, 'bav.svfrei', r.basisJahr);
  return (
    Math.min(grenze, Math.max(0, brutto * gehaelter - Math.min(eigen * 12, frei))) /
    wertFuer(r.werte, 'entgelt.durchschnitt', r.basisJahr) /
    12
  );
}

// Der Brief nennt Beträge mit dem Rentenwert seiner Zeit. Angenommene künftige Rentenwerte zählen hier nie.
// Er gilt immer ab Juli: Ein Brief (oder eine laufende Rente) aus dem ersten Halbjahr rechnet noch mit dem des Vorjahrs.
export function rentenwertDesBriefs(r: Rahmen, v: Gesetzlich | undefined): number {
  const laeuft = laeuftSchon(r, v);
  const jahr = laeuft ? r.basisJahr : Math.min(v?.briefJahr ?? r.basisJahr, r.basisJahr);
  const vorJuli = laeuft ? r.heute.monat < 7 : v?.briefHalbjahr === 1;
  return wertFuer(r.amtlich, 'rentenwert', jahr - (vorJuli ? 1 : 0));
}

// Was sich gegenüber dem Rentenbrief ändert: Pausen, früheres Aufhören, Gehalt, Entgeltumwandlung, Kinder.
// Die Punkte stehen beim Beginn der Rente fest. Wer vor der Regelaltersgrenze geht, dem fehlen die restlichen Jahre von Anfang an.
export function punkteGegenueberBrief(
  r: Rahmen,
  v: Gesetzlich,
  vertraege: Betrieblich[],
  f: { grvAb: number; arbeitEnde: number; beginn: (v: Betrieblich) => number },
): number {
  const { ich, werte, basisJahr } = r;
  const { referenz } = r.a;
  // Der Brief rechnet bis zur Altersgrenze nach geltendem Recht, auch wenn der Entwurf zugeschaltet ist
  const regelAb = r.ab(grenzenFuer(ich.geburtsdatum, werte, false).regel);
  const bis = Math.min(f.arbeitEnde, f.grvAb);
  const imBrief = punkteJeMonat(r, referenz.brutto, referenz.gehaelter, referenz.eigen);
  const eigenSumme = vertraege.reduce((s, p) => s + p.eigen, 0);
  const selbst = ich.status === 'selbst';
  const normal = selbst ? 0 : punkteJeMonat(r, ich.brutto, ich.gehaelter, eigenSumme);
  const hoechstens =
    wertFuer(werte, 'rv.beitragsgrenze', basisJahr) / wertFuer(werte, 'entgelt.durchschnitt', basisJahr) / 12;

  // Eigener Anteil an den Verträgen im Monatsmittel. Nur was wirklich umgewandelt wird, kostet Punkte: nicht in Pausen, ruhend oder nach dem Beginn
  const umgewandelt = (jahr: number, arbeitsMonate: number) => {
    const alter = jahr - r.geburtsjahr;
    const summe = vertraege.reduce((s, p) => {
      if (r.ruht(alter, p.id)) return s;
      const ende = Math.min(f.beginn(p), bis);
      const m = r.monate(jahr, 0, ende);
      const pause = Math.min(m, r.pauseMonate(p, jahr, 0, ende));
      const gesamt = p.eigen + p.zuschuss;
      const anteil = gesamt ? p.eigen / gesamt : 0;
      return (
        s +
        r.ereignis(alter, p.id, 'sparrate', gesamt) * anteil * (m - pause) +
        (p.pause?.beitrag ?? 0) * anteil * pause
      );
    }, 0);
    return summe / arbeitsMonate;
  };

  let delta = 0;
  for (let j = r.startJahr; j <= Math.floor(Math.max(f.grvAb, regelAb) / 12); j++) {
    const pause = r.pauseMonate(v, j, 0, bis);
    const arbeitsMonate = r.monate(j, 0, bis);
    const arbeit = Math.max(0, arbeitsMonate - pause);
    // Die angenommene Entwicklung des eigenen Gehalts verschiebt die Punkte nicht, nur Änderungen (Ereignisse, Simulation) tun es
    const faktor = r.gehaltFaktor(j) / Math.pow(1 + P(ich.gehaltPlus), j - basisJahr);
    const eigen = arbeitsMonate ? umgewandelt(j, arbeitsMonate) : 0;
    const ist = selbst ? 0 : punkteJeMonat(r, ich.brutto * faktor, ich.gehaelter, eigen);
    // Kindererziehungszeit bis zum dritten Geburtstag des jüngsten Kindes, zusammen höchstens bis zur Beitragsgrenze
    if (v.erziehungsjahre > 0 && ich.kinder > 0) {
      const m = r.monate(j, 0, Math.min(f.grvAb, r.start + Math.max(0, 3 - ich.alterJuengstes) * 12));
      const frei = hoechstens - (arbeit ? ist : 0);
      delta +=
        ((m * v.erziehungsjahre) / 3) * Math.max(0, Math.min(wertFuer(werte, 'rente.kindererziehung', 9999), frei));
    }
    delta += ist * arbeit + normal * P(v.pauseAnteil) * pause - imBrief * r.monate(j, 0, regelAb);
  }
  return delta;
}
