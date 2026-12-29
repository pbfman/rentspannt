// Prüft eine Wertedatei: Aufbau, amtliche Quelle, plausible Größenordnung.
import { schluessel, type Wert, type Wertedatei } from './format';

export const AMTLICHE_HOSTS = [
  'www.gesetze-im-internet.de',
  'www.recht.bund.de',
  'dserver.bundestag.de',
  'www.bundestag.de',
  'www.bmas.de',
  'www.bundesgesundheitsministerium.de',
  'www.bundesfinanzministerium.de',
  'www.bundesanzeiger.de',
  'www.bundesregierung.de',
  'www.deutsche-rentenversicherung.de',
  'www.bundesrat.de',
];

// Entwürfe veröffentlichen die Ministerien nicht immer dauerhaft. Für sie gilt auch diese Dokumentensammlung, sonst nie.
export const ENTWURF_HOSTS = ['www.portal-sozialpolitik.de'];

// Erlaubter Bereich je Wert, damit offensichtliche Lesefehler auffallen
export const BEREICHE: Record<string, [number, number]> = {
  'rv.beitragsgrenze': [60_000, 200_000],
  'rv.beitragsgrenze.knappschaft': [70_000, 250_000],
  'kv.beitragsgrenze': [40_000, 150_000],
  'entgelt.durchschnitt': [30_000, 100_000],
  bezugsgroesse: [30_000, 100_000],
  rentenwert: [30, 80],
  'rv.beitragssatz': [0.15, 0.3],
  'kv.allgemein': [0.1, 0.2],
  'kv.zusatz': [0.005, 0.08],
  'pv.beitragssatz': [0.02, 0.07],
  'pv.kinderlos': [0, 0.02],
  'pv.abschlagKind': [0, 0.01],
  'alv.beitragssatz': [0.01, 0.07],
  'pv.sachsenMehr': [0, 0.02],
  'bav.zuschuss': [0, 0.5],
  'bav.freibetrag': [100, 500],
  'bav.svfrei': [0.01, 0.1],
  'bav.steuerfrei': [0.02, 0.2],
  basiszins: [-0.01, 0.1],
  'sparer.pauschbetrag': [500, 5000],
  'teilfreistellung.aktien': [0, 0.8],
  'rente.abschlagMonat': [0.001, 0.01],
  'rente.zuschlagMonat': [0.001, 0.01],
  'lst.klasse5.grenze1': [8000, 30000],
  'lst.klasse5.grenze2': [20000, 60000],
  'lst.klasse5.grenze3': [150000, 400000],
  'est.alleinerziehend': [1000, 10000],
  'est.alleinerziehendJeKind': [0, 2000],
  'rente.regelalter': [65, 72],
  'rente.kindererziehung': [0.05, 0.12],
  'reform.abschlagLang35': [0.001, 0.01],
  'reform.monateJeJahrgang': [0, 3],
  'rente.besteuerungsanteil': [0.5, 1],
  'avd.zulage1': [0, 2],
  'avd.zulage1Bis': [0, 2000],
  'avd.zulage2': [0, 2],
  'avd.foerderBis': [500, 10_000],
  'avd.mindestbeitrag': [0, 1000],
  'avd.kinderzulage': [0, 2000],
  'avd.hoechstbeitrag': [1000, 30_000],
  'avd.auszahlungAb': [60, 70],
  'avd.auszahlungBis': [65, 75],
  'avd.planMindestens': [75, 100],
  'avd.teilauszahlung': [0, 1],
  'avd.kostenStandard': [0, 0.03],
  'avd.haelfteNachJahren': [0, 30],
  'avd.haelfteAbAlter': [55, 70],
};

export function pruefeWert(w: Wert): string[] {
  const f: string[] = [];
  const n = schluessel(w);
  if (!w.id || !Number.isInteger(w.jahr)) f.push(`${n}: id oder Jahr fehlt`);
  if (!['geltend', 'beschlossen', 'entwurf', 'annahme'].includes(w.status)) f.push(`${n}: unbekannter Status`);
  let host = '';
  try {
    const u = new URL(w.quelle);
    host = u.protocol === 'https:' ? u.host : '';
  } catch {
    /* unten gemeldet */
  }
  if (!AMTLICHE_HOSTS.includes(host) && !(w.status === 'entwurf' && ENTWURF_HOSTS.includes(host)))
    f.push(`${n}: keine amtliche Quelle`);
  if (!w.zitat?.trim()) f.push(`${n}: Zitat fehlt`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w.geprueftAm)) f.push(`${n}: Prüfdatum fehlt`);
  if (!w.erklaerung?.trim()) f.push(`${n}: Erklärung fehlt`);
  if (w.id === 'est.tarif') {
    const p = w.wert as Record<string, number>;
    if (
      typeof p !== 'object' ||
      !['gfb', 'e2', 'e3', 'e4', 'a', 'b', 'c', 'd4', 'd5'].every(k => Number.isFinite(p[k])) ||
      !(p.gfb! < p.e2! && p.e2! < p.e3! && p.e3! < p.e4!)
    )
      f.push(`${n}: Tarif unvollständig oder unplausibel`);
  } else if (w.id === 'rente.ertragsanteil') {
    const e = Object.entries(typeof w.wert === 'object' ? w.wert : {})
      .map(([a, x]) => [Number(a), x] as const)
      .sort((a, b) => a[0] - b[0]);
    if (
      e.length < 5 ||
      !e.every(([a, x], i) => a >= 0 && a <= 120 && x > 0 && x < 0.6 && (i === 0 || x <= e[i - 1]![1]))
    )
      f.push(`${n}: Tabelle unvollständig oder unplausibel`);
  } else {
    const b = BEREICHE[w.id];
    if (!b) f.push(`${n}: unbekannter Wert`);
    else if (typeof w.wert !== 'number' || !(w.wert >= b[0] && w.wert <= b[1]))
      f.push(`${n}: ${String(w.wert)} liegt außerhalb von ${b[0]} bis ${b[1]}`);
  }
  return f;
}

export function pruefeDatei(d: unknown): string[] {
  const x = d as Wertedatei;
  if (!x || x.format !== 1 || !Array.isArray(x.werte) || !x.paket) return ['Keine Wertedatei im Format 1'];
  const f = x.werte.flatMap(pruefeWert);
  const da = new Set<string>();
  for (const w of x.werte) {
    if (da.has(schluessel(w))) f.push(`${schluessel(w)}: doppelt`);
    da.add(schluessel(w));
  }
  return f;
}
