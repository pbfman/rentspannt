// Jeder Betrag lässt sich bis zu seiner Formel zurückverfolgen: je Posten eine Liste aus Wert, Rechnung und Herkunft.
import { planBisZu, type Plan } from '../daten/modell';
import { wertFuer, type Wert } from '../gesetz';
import { istKinderlos } from './abgaben';
import type { Ergebnis, Herkunft, Schritt } from './ergebnis';
import { jahreswerte } from './annahmen';
import type { Auftrag, Lauf } from './lauf';
import { altersText } from './zeit';

const de = (x: number, d = 0) =>
  (Math.abs(x) < 1e-9 ? 0 : x)
    .toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d })
    .replace('-', '−');

// Der Rentenwert eines Jahres gilt ab Juli
const rentenwertSeit = (heute: string) => Number(heute.slice(0, 4)) - (Number(heute.slice(5, 7)) < 7 ? 1 : 0);

export function rechenweg(plan: Plan, a: Auftrag, r: Lauf, e: Ergebnis): Record<string, Schritt[]> {
  const teiler = plan.einstellungen.kaufkraft ? e.preisindex : 1;
  const jahr = r.jahre[r.vollIndex]!.jahr;
  const g = (x: number, d = 2) => `${de(x / teiler, d)} €`; // Geldbetrag im Jahr „alles läuft“
  const roh = (x: number, d = 2) => `${de(x, d)} €`; // Eingabe oder Gesetzeswert, nicht umgerechnet
  const gesetz = (id: string) => {
    let w: Wert | undefined;
    for (const x of a.welt.werte.values()) if (x.id === id && x.jahr <= jahr && (!w || x.jahr > w.jahr)) w = x;
    return w ?? [...a.welt.werte.values()].find(x => x.id === id)!;
  };
  const G = (id: string): { herkunft: Herkunft; quelle: string } => ({
    herkunft: gesetz(id).status === 'annahme' ? 'annahme' : 'gesetz',
    quelle: gesetz(id).quelle,
  });
  const prozent = (x: number, d = 1) => `${de(x * 100, d)} %`;
  const out: Record<string, Schritt[]> = {};

  for (const p of e.posten) {
    const v = a.vorsorgen.find(x => x.id === p.id)!;
    const d = r.detail.get(p.id)!;
    const z: Schritt[] = [];
    const eingabe = (
      label: string,
      wert: string,
      feld: string,
      formel = 'deine Angabe',
      herkunft: Herkunft = 'eingabe',
    ): void => {
      z.push({
        teil: 'angabe',
        label,
        wert,
        formel,
        herkunft: v.geschaetzt.includes(feld) ? 'geschaetzt' : herkunft,
        feld,
      });
    };
    const plus = (
      label: string,
      wert: string,
      formel: string,
      herkunft: Herkunft = 'gerechnet',
      extra: Partial<Schritt> = {},
    ) => z.push({ teil: 'rechnung', label, wert, formel, herkunft, ...extra });
    const ab = (label: string, wert: string, formel: string, herkunft: Herkunft, extra: Partial<Schritt> = {}) =>
      plus(label, wert, formel, herkunft, { teil: 'abzug', ...extra });

    // In den Beträgen, die wirklich fließen; die Umrechnung in heutige Kaufkraft kommt zum Schluss
    const herkunftKapital = (k: number, name: string, kosten: number) => {
      const zufluss = r.jahre.reduce(
        (s, j) => s + (j.jahr <= jahr ? (j.posten.find(x => x.id === p.id)?.zufluss ?? 0) : 0),
        0,
      );
      const rest = k - d.stand0 - d.einzahlungen - d.zulagen;
      return (
        [
          `${roh(d.stand0 - d.uebertragen, 0)} Stand`,
          ...(d.uebertragen ? [`${roh(d.uebertragen, 0)} aus Riester`] : []),
          `${roh(d.einzahlungen, 0)} ${name}`,
          ...(d.zulagen ? [`${roh(d.zulagen, 0)} Zulagen`] : []),
        ].join(' + ') +
        ` ${rest < 0 ? '−' : '+'} ${roh(Math.abs(rest), 0)} Rendite${zufluss > 1 ? ', Zuflüsse' : ''} nach ${de(kosten, 2)} % Kosten${v.art === 'depot' ? ' und Steuern' : ''} = ${roh(k, 0)}${teiler === 1 ? '' : `, umgerechnet in heutige Kaufkraft mit den Preisen von ${jahr}`}`
      );
    };

    if (v.art === 'gesetzlich' && r.rente) {
      const R = r.rente;
      eingabe(R.art === 'laeuft' ? 'Heutige Bruttorente' : 'Rente laut Rentenbrief', roh(v.rente), 'rente');
      plus(
        'Rentenpunkte laut Brief',
        de(d.punkteBrief, 2),
        `${roh(v.rente)} ÷ ${roh(d.briefWert)} ${R.art === 'laeuft' ? 'heutiger Rentenwert' : 'Rentenwert des Briefs'}`,
        'gerechnet',
        { quelle: gesetz('rentenwert').quelle },
      );
      if (Math.abs(d.punkteDelta) > 0.005)
        plus(
          'Änderung der Punkte',
          de(d.punkteDelta, 2),
          'Pausen, Arbeitsende, Gehaltsänderungen und Entgeltumwandlung',
        );
      if (R.prozent)
        plus(
          R.prozent < 0 ? 'Abschlag' : 'Zuschlag',
          `${de(R.prozent, 1)} %`,
          `${Math.round(Math.abs(R.ab - R.grenzen.regel) * 12)} Monate ${R.prozent < 0 ? 'früher' : 'später'} als mit ${altersText(R.grenzen.regel)}`,
          'gesetz',
          G(
            R.prozent > 0
              ? 'rente.zuschlagMonat'
              : R.art === 'lang35' && R.grenzen.abschlagLang35 !== R.grenzen.abschlag
                ? 'reform.abschlagLang35'
                : 'rente.abschlagMonat',
          ),
        );
      plus(
        `Rentenwert ${jahr}, Mittel des Jahres`,
        g(d.rentenwert),
        `${roh(wertFuer(a.welt.werte, 'rentenwert', rentenwertSeit(a.heute)))} heute, danach steigt er jeden Juli mit der angenommenen Rentenanpassung`,
        'annahme',
        { quelle: gesetz('rentenwert').quelle },
      );
      plus(
        'Rente brutto',
        g(p.brutto),
        `(${de(d.punkteBrief, 2)} ${d.punkteDelta < 0 ? '−' : '+'} ${de(Math.abs(d.punkteDelta), 2)}) Punkte × ${de(1 + R.prozent / 100, 3)} × ${g(d.rentenwert)}`,
      );
    } else if (v.art === 'betrieblich') {
      eingabe('Vertragsguthaben', roh(v.staende.at(-1)?.betrag ?? 0, 0), 'stand');
      eingabe('Dein Anteil im Monat', roh(v.eigen, 0), 'eigen');
      eingabe(
        'Zuschuss vom Arbeitgeber',
        roh(v.zuschuss, 0),
        'zuschuss',
        `deine Angabe, zusammen ${roh(v.eigen + v.zuschuss, 0)} im Monat`,
      );
      if (v.gesamtrendite != null)
        eingabe(
          'Rendite im ganzen Vertrag',
          `${de(v.gesamtrendite, 1)} %`,
          'gesamtrendite',
          `Annahme vor ${de(v.kosten, 2)} % Kosten`,
          'annahme',
        );
      else
        eingabe(
          'Rendite der Fonds',
          `${de(v.renditeFonds, 1)} %`,
          'renditeFonds',
          `Annahme für ${de(v.fondsanteil)} % des Guthabens, der Rest mit ${de(v.renditeRest, 1)} %`,
          'annahme',
        );
      plus('Guthaben zum Beginn', g(d.kapitalBeginn, 0), herkunftKapital(d.kapitalBeginn, 'Beiträge', v.kosten));
      if (v.auszahlung === 'rente') {
        eingabe('Rentenfaktor mit 67', roh(v.rentenfaktor), 'rentenfaktor', 'Monatsrente je 10.000 € Guthaben');
        if (Math.abs(d.rentenfaktor - v.rentenfaktor) > 0.005)
          plus(
            `Rentenfaktor mit ${altersText(p.beginn)}`,
            roh(d.rentenfaktor),
            'je Jahr früher oder später 3 % weniger oder mehr',
            'annahme',
          );
        plus(
          'Rente brutto',
          g(p.brutto),
          p.garantiert > (d.kapitalBeginn / 1e4) * d.rentenfaktor + 0.005
            ? 'die garantierte Rente, weil sie höher ist als Guthaben × Rentenfaktor'
            : `${g(d.kapitalBeginn, 0)} ÷ 10.000 × ${de(d.rentenfaktor, 2)}`,
        );
      }
    } else if (v.art === 'avd') {
      eingabe('Eigener Beitrag im Monat', roh(v.beitrag, 0), 'beitrag');
      if (d.uebertragen)
        plus(
          'Aus dem Riester-Vertrag',
          roh(d.uebertragen, 0),
          'Guthaben, hochgerechnet bis heute, abzüglich der Kosten beim Übertrag',
        );
      eingabe(
        'Rendite im Jahr',
        `${de(v.rendite, 1)} %`,
        'rendite',
        `Annahme vor ${de(v.kosten, 2)} % Kosten`,
        'annahme',
      );
      plus(
        'Zulagen bis zum Beginn',
        roh(d.zulagen, 0),
        `${prozent(wertFuer(a.welt.werte, 'avd.zulage1', jahr), 0)} auf die ersten ${roh(wertFuer(a.welt.werte, 'avd.zulage1Bis', jahr), 0)}, ${prozent(wertFuer(a.welt.werte, 'avd.zulage2', jahr), 0)} bis ${roh(wertFuer(a.welt.werte, 'avd.foerderBis', jahr), 0)} im Jahr, je Kind bis ${roh(wertFuer(a.welt.werte, 'avd.kinderzulage', jahr), 0)}`,
        'gesetz',
        { quelle: gesetz('avd.zulage1').quelle },
      );
      plus('Guthaben zum Beginn', g(d.kapitalBeginn, 0), herkunftKapital(d.kapitalBeginn, 'Beiträge', v.kosten));
      const sofort = r.einmalig.find(x => x.id === p.id)?.brutto ?? 0;
      const rest = d.kapitalBeginn - sofort;
      if (sofort)
        plus('Davon zu Beginn auf einmal', g(-sofort, 0), `${de((sofort / d.kapitalBeginn) * 100)} % vom Guthaben`);
      if (v.auszahlung === 'rente' && Math.abs(d.rentenfaktor - v.rentenfaktor) > 0.005)
        plus(
          `Rentenfaktor mit ${altersText(p.beginn)}`,
          roh(d.rentenfaktor),
          `${roh(v.rentenfaktor)} mit 67, je Jahr früher oder später 3 % weniger oder mehr`,
          'annahme',
        );
      plus(
        'Rate brutto',
        g(p.brutto),
        v.auszahlung === 'plan'
          ? `Auszahlplan bis ${v.planBis}: restliches Guthaben geteilt durch die restlichen Monate`
          : `${g(rest, 0)} ÷ 10.000 × ${de(d.rentenfaktor, 2)}`,
      );
    } else if (v.art === 'depot') {
      eingabe('Depotwert', roh(v.staende.at(-1)?.betrag ?? 0, 0), 'stand');
      eingabe('Sparrate im Monat', roh(v.sparrate, 0), 'sparrate');
      eingabe(
        'Rendite im Jahr',
        `${de(v.rendite, 1)} %`,
        'rendite',
        `Annahme vor ${de(v.kosten, 2)} % Kosten`,
        'annahme',
      );
      plus(
        'Depot zum Beginn',
        g((p.kapital * e.preisindex) / p.kapitalIndex, 0),
        herkunftKapital(d.kapitalBeginn, 'Sparraten', v.kosten),
      );
      plus('Rate brutto', g(p.brutto), beschreibeEntnahme(a));
    } else if (v.art === 'riester') {
      eingabe('Riester-Guthaben', roh(v.staende.at(-1)?.betrag ?? 0, 0), 'stand');
      eingabe(
        'Rendite im Jahr',
        `${de(v.rendite, 1)} %`,
        'rendite',
        `Annahme vor ${de(v.kosten, 2)} % Kosten`,
        'annahme',
      );
      plus(
        'Guthaben zum Beginn',
        g(d.kapitalBeginn, 0),
        herkunftKapital(d.kapitalBeginn, 'Beiträge und Zulagen', v.kosten),
      );
      plus(
        'Rente brutto',
        g(p.brutto),
        v.verwendung === 'uebertragen'
          ? `Ins Altersvorsorgedepot übertragen: Auszahlplan bis ${planBisZu(a.entnahme.bis)}, Guthaben geteilt durch die restlichen Monate`
          : `${g(d.kapitalBeginn, 0)} ÷ 10.000 × ${de(d.rentenfaktor, 2)}`,
      );
    } else if (v.art === 'einnahme') {
      eingabe('Betrag heute', roh(v.betrag, 0), 'betrag');
      plus('Einnahme brutto', g(p.brutto), `steigt um ${de(v.waechst, 1)} % im Jahr`, 'annahme');
    }

    if (p.krankenkasse > 0.005) {
      if (a.ich.kvAlter === 'privat')
        ab(
          'Private Krankenkasse',
          g(-p.krankenkasse),
          `${roh(a.ich.pkvBeitrag, 0)} heute, abzüglich Zuschuss der Rentenversicherung`,
          v.geschaetzt.includes('pkvBeitrag') ? 'geschaetzt' : 'eingabe',
        );
      else {
        const L = jahreswerte(a.welt, jahr);
        const kv = a.welt.K.SV.kvGen + L.zus;
        const pv = L.pv + (istKinderlos(a.ich, jahr) ? a.welt.K.SV.pvKinderlos : 0);
        const kinderlos = istKinderlos(a.ich, jahr) ? ', mit Zuschlag für Kinderlose' : '';
        if (v.art === 'gesetzlich')
          ab(
            'Krankenkasse',
            g(p.pflege - p.krankenkasse),
            `${g(p.brutto)} × ${prozent(kv / 2, 2)}, der halbe Beitrag`,
            'gesetz',
            G('kv.allgemein'),
          );
        else
          ab(
            'Krankenkasse',
            g(p.pflege - p.krankenkasse),
            `${e.posten.filter(x => x.art === 'betrieblich' && x.brutto > 0).length > 1 ? 'anteilig: ' : ''}Teil über ${g(L.bez / 240)} Freibetrag × ${prozent(kv, 2)}`,
            'gesetz',
            G('bav.freibetrag'),
          );
        ab(
          'Pflegeversicherung',
          g(-p.pflege),
          `${g(p.brutto)} × ${prozent(pv, 2)}${kinderlos}`,
          'gesetz',
          G('pv.beitragssatz'),
        );
      }
    } else if (v.art === 'betrieblich' && p.brutto > 0 && a.ich.kvAlter !== 'privat')
      ab('Kranken- und Pflegekasse', g(0), 'unter dem Freibetrag', 'gesetz', G('bav.freibetrag'));
    if (v.art === 'depot')
      ab(
        'Steuer auf Gewinne',
        g(-p.steuer),
        `25 % plus Soli auf den Gewinn${v.aktienfonds ? ', 30 % davon frei' : ''}, ${roh(v.freistellung, 0)} Freibetrag`,
        'gesetz',
        G('sparer.pauschbetrag'),
      );
    else {
      const gesamt = e.posten.filter(x => x.art !== 'depot').reduce((s, x) => s + x.steuer, 0);
      ab(
        'Einkommensteuer',
        g(-p.steuer),
        `Anteil an ${g(gesamt)} im Monat, verteilt nach steuerpflichtigem Betrag (zu versteuern im Jahr: ${g(r.steuerVoll.zvE, 0)})`,
        'gesetz',
        G('est.tarif'),
      );
    }
    plus(
      'Netto',
      g(p.netto),
      plan.einstellungen.kaufkraft ? 'in heutiger Kaufkraft' : `Betrag im Jahr ${jahr}`,
      'gerechnet',
      { teil: 'netto', summe: true },
    );
    out[p.id] = z;
  }
  return out;
}

function beschreibeEntnahme(a: Auftrag): string {
  const E = a.entnahme;
  return E.art === 'aufbrauchen'
    ? `gleichbleibend in heutiger Kaufkraft, aufgebraucht mit ${E.bis}`
    : E.art === 'erhalten'
      ? 'nur das Wachstum nach Inflation'
      : E.art === 'fest'
        ? `fester Betrag von ${E.betrag.toLocaleString('de-DE')} €`
        : E.art === 'prozent'
          ? `${de(E.prozent, 1)} % vom Rest im Jahr`
          : 'Leitplanken: Rate passt sich an';
}
