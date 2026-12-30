// Liest die CSV-Datei der Digitalen Rentenübersicht (rentenuebersicht.de), Aufbau laut Datensatzbeschreibung und amtlicher Musterdatei.
import {
  neueBetriebliche,
  neueEinnahme,
  neueGesetzliche,
  neuesAvd,
  neuesRiester,
  type Plan,
  type Stand,
  type Vorsorge,
} from './modell';
import { istDatum } from './angleichen';
import { raeumeSimulationen } from './ereignisse';

export interface Fund {
  posten: Vorsorge[];
  hinweise: string[];
}

// Semikolon als Trenner, Anführungszeichen möglich, CRLF oder LF
export function zeilenAus(text: string): string[][] {
  const zeilen: string[][] = [];
  let feld = '';
  let zeile: string[] = [];
  let inQuote = false;
  const t = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (inQuote) {
      if (c === '"' && t[i + 1] === '"') {
        feld += '"';
        i++;
      } else if (c === '"') inQuote = false;
      else feld += c;
    } else if (c === '"' && !feld) inQuote = true;
    else if (c === ';') {
      zeile.push(feld);
      feld = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      zeile.push(feld);
      zeilen.push(zeile);
      feld = '';
      zeile = [];
    } else feld += c;
  }
  if (feld || zeile.length) {
    zeile.push(feld);
    zeilen.push(zeile);
  }
  return zeilen.filter(z => z.some(x => x.trim()));
}

export const betragAus = (s: string | undefined): number | null => {
  const t = (s ?? '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(t)) return null;
  const x = Number(t.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(x) && x >= 0 && x < 1e9 ? x : null;
};
export const datumAus = (s: string | undefined): string | null => {
  const m = /^(\d{1,2})[.-](\d{1,2})[.-](\d{4})$/.exec((s ?? '').trim());
  const d = m ? `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : '';
  return istDatum(d) ? d : null;
};

const BETRIEBLICH =
  /direktzusage|unterst(ü|ue)tzungskasse|pensionsfonds|pensionskasse|direktversicherung|zusatzversorgung|betrieblich/i;
const MONATE: Record<string, number> = { Monatsrente: 1, Quartalsrente: 3, Halbjahresrente: 6, Jahresrente: 12 };

export function leseRentenuebersicht(text: string, heute: string, geburtsdatum: string | null): Fund {
  const [kopf, ...zeilen] = zeilenAus(text);
  const spalte = new Map((kopf ?? []).map((n, i) => [n.trim(), i]));
  if (!['Produktart', 'Leistungsbeginn Rente', 'Stichtag Wertangaben'].every(n => spalte.has(n)))
    throw new Error('Das ist keine CSV-Datei von rentenuebersicht.de.');
  const posten: Vorsorge[] = [];
  const hinweise: string[] = [];
  for (const z of zeilen) {
    const f = (n: string) => {
      const s = (z[spalte.get(n) ?? -1] ?? '').trim();
      return s || undefined;
    };
    const art = f('Produktart') ?? '';
    const name = (
      f('Produktbezeichnung') ??
      f('Bezeichnung der Gesellschaft / Marke / Firma') ??
      (art || 'Vorsorge')
    ).slice(0, 60);
    const stichtag = datumAus(f('Stichtag Wertangaben'));
    const am = stichtag && stichtag <= heute ? stichtag : heute;
    const teiler = MONATE[f('Intervall Rentenangabe') ?? ''] ?? 1;
    const rente = (n: string) => {
      const x = betragAus(f(n));
      return x == null ? null : x / teiler;
    };
    const erreicht = rente('Garantiert erreichte Rente');
    const erreichbar = rente('Garantiert erreichbare Rente');
    const prognose = rente('Prognostiziert erreichbare Rente');
    const kapital =
      [
        'Stand Kapital',
        'Garantiert erreichter Kapitalwert',
        'Prognostiziert erreichter Kapitalwert',
        'Garantiert erreichter Einmalbetrag',
      ]
        .map(n => betragAus(f(n)))
        .find(x => x != null) ?? null;
    const start = datumAus(f('Leistungsbeginn Rente')) ?? datumAus(f('Leistungsbeginn Einmalbetrag'));
    // Alter beim Beginn: Renten beginnen zum Monatsersten nach dem Geburtstag
    const alter =
      start && geburtsdatum
        ? Math.round(
            ((+start.slice(0, 4) - +geburtsdatum.slice(0, 4)) * 12 + +start.slice(5, 7) - +geburtsdatum.slice(5, 7)) /
              12,
          )
        : 67;
    const beginn = (lo: number, hi: number) => Math.min(hi, Math.max(lo, alter));
    const ruht = f('Keine Beitragszahlung') === 'Ja';
    const stand = (betrag: number): Stand[] => [{ betrag: Math.round(betrag * 100) / 100, am }];

    if (/gesetzliche rentenversicherung/i.test(art)) {
      const betrag = erreichbar ?? prognose ?? erreicht;
      if (betrag == null) {
        hinweise.push('Zur gesetzlichen Rente steht kein Betrag in der Datei.');
        continue;
      }
      if (posten.some(p => p.art === 'gesetzlich')) continue;
      if (erreichbar == null)
        hinweise.push(
          'Gesetzliche Rente: Es fehlt der Betrag bei gleichen Beiträgen bis zur Rente. Bitte mit dem Rentenbrief vergleichen.',
        );
      posten.push(
        neueGesetzliche({
          rente: Math.round(betrag),
          briefJahr: Math.min(+heute.slice(0, 4), Math.max(2023, +am.slice(0, 4))),
          briefHalbjahr: am < '2023' || +am.slice(5, 7) >= 7 ? 2 : 1,
          beginn: beginn(60, 75),
          geschaetzt: ['versicherungsjahre'],
        }),
      );
      if (+am.slice(0, 4) < +heute.slice(0, 4) - 1)
        hinweise.push(`Die Angaben zur gesetzlichen Rente sind von ${am.slice(0, 4)}. Eine neue Abfrage ist genauer.`);
    } else if (BETRIEBLICH.test(art)) {
      const ausRente = erreicht != null ? (erreicht / 27) * 1e4 : null;
      if (kapital == null && ausRente == null)
        hinweise.push(`„${name}“: Das Guthaben fehlt in der Datei, bitte nachtragen.`);
      posten.push(
        neueBetriebliche({
          name,
          beginn: beginn(62, 75),
          staende: stand(kapital ?? ausRente ?? 0),
          ...(ruht ? { eigen: 0, zuschuss: 0 } : {}),
          geschaetzt: [
            ...(kapital == null ? ['stand'] : []),
            ...(ruht ? [] : ['eigen', 'zuschuss']),
            'rentenfaktor',
            'kosten',
          ],
        }),
      );
    } else if (/riester/i.test(art)) {
      posten.push(
        neuesRiester({
          name,
          beginn: beginn(60, 75),
          staende: stand(kapital ?? 0),
          geschaetzt: kapital == null ? ['stand'] : [],
        }),
      );
      if (!ruht)
        hinweise.push(`„${name}“ ist als ruhend eingetragen. Zahlst du noch ein, stelle das bei der Vorsorge um.`);
    } else if (/altersvorsorgedepot/i.test(art)) {
      if (!posten.some(p => p.art === 'avd'))
        posten.push(neuesAvd({ name, beginn: beginn(65, 70), staende: stand(kapital ?? 0), geschaetzt: ['beitrag'] }));
    } else {
      const betrag = prognose ?? erreichbar ?? erreicht;
      if (betrag == null) {
        hinweise.push(`„${name}“ hat keinen Monatsbetrag in der Datei und fehlt deshalb.`);
        continue;
      }
      // Der Betrag aus der Datei gilt ab dem Beginn, deshalb steigt er bis dahin nicht
      posten.push(neueEinnahme({ name, betrag: Math.round(betrag), beginn: beginn(17, 100), waechst: 0 }));
      hinweise.push(`„${name}“ (${art}) ist als weitere Einnahme eingetragen, ohne Krankenkasse. Bitte prüfen.`);
    }
  }
  if (!posten.length) hinweise.push('In der Datei steht keine Vorsorge, die sich übernehmen lässt.');
  return { posten, hinweise };
}

// Überträgt die Funde in den Plan. Bekannte Verträge bekommen einen neuen Stand, neue kommen dazu.
export function uebernehmeFunde(plan: Plan, posten: Vorsorge[]): void {
  for (const n of posten) {
    const da = plan.vorsorgen.find(
      v => v.art === n.art && (n.art === 'gesetzlich' || n.art === 'avd' || v.name === n.name),
    );
    if (!da) {
      plan.vorsorgen.push(n);
      continue;
    }
    if (da.art === 'gesetzlich' && n.art === 'gesetzlich') {
      da.rente = n.rente;
      da.briefJahr = n.briefJahr;
      da.briefHalbjahr = n.briefHalbjahr;
      da.geschaetzt = da.geschaetzt.filter(g => g !== 'rente');
    } else if (da.art === 'einnahme' && n.art === 'einnahme') {
      da.betrag = n.betrag;
    } else if (n.staende[0] && !n.geschaetzt.includes('stand')) {
      const s = n.staende[0];
      da.staende = [...da.staende.filter(x => x.am !== s.am), s].sort((a, b) => (a.am < b.am ? -1 : 1));
      da.geschaetzt = da.geschaetzt.filter(g => g !== 'stand');
    }
  }
  raeumeSimulationen(plan);
}

// Die Datei kommt laut Beschreibung in UTF-8. Ältere oder in Excel gespeicherte Dateien nutzen den Windows-Zeichensatz.
export function textAus(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
