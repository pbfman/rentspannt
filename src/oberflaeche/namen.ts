import type { Entnahme, Ereignis, Plan, Simulation, Vorsorge } from '../daten/modell';
import { eur, jm, nf } from './format';
import { alterAm } from '../rechnung';
import { KURZ, LANG } from './felder';

export const beitragVon = (v: Vorsorge) =>
  v.art === 'betrieblich'
    ? v.eigen + v.zuschuss
    : v.art === 'depot'
      ? v.sparrate
      : v.art === 'avd' || v.art === 'riester'
        ? v.beitrag
        : v.art === 'einnahme'
          ? v.betrag
          : 0;

export const EREIGNIS: Record<Ereignis['art'], string> = {
  arbeitszeit: 'Arbeitszeit ändern',
  gehalt: 'Gehaltssprung',
  sparrate: 'Sparrate ändern',
  einmalzahlung: 'Einmalzahlung',
  ruhen: 'Vertrag ruhen lassen',
};
export function ereignisText(e: Ereignis, vertraege: Vorsorge[]): string {
  const v = vertraege.find(x => x.id === e.vorsorge)?.name ?? 'Vertrag';
  return e.art === 'arbeitszeit'
    ? `Arbeitszeit ${nf(e.wert, 0)} % ab ${e.ab}`
    : e.art === 'gehalt'
      ? `Gehalt ${e.wert < 0 ? '−' : '+'}${nf(Math.abs(e.wert), 1)} % ab ${e.ab}`
      : e.art === 'sparrate'
        ? `${v}: ${eur(e.wert)} im Monat ab ${e.ab}`
        : e.art === 'einmalzahlung'
          ? `${v}: einmal ${eur(e.wert)} mit ${e.ab}`
          : `${v} ruht ab ${e.ab}`;
}

// Eingeschaltete Ereignisse, deren Alter erreicht ist. Im laufenden Jahr zählen sie noch, danach nicht mehr. Beides soll niemanden
// überraschen: Wer Gehalt oder Stand schon angepasst hat, zählt sonst doppelt, wer es vergisst, verliert die Änderung.
export function erreichteEreignisse(plan: Plan, heute: string): { text: string; vorbei: boolean }[] {
  const alter = alterAm(plan.ich.geburtsdatum, heute);
  const diesesJahr = Number(heute.slice(0, 4)) - Number(plan.ich.geburtsdatum.slice(0, 4));
  return plan.ich.ereignisse
    .filter(e => e.an && e.ab <= diesesJahr)
    .map(e => ({ text: ereignisText(e, plan.vorsorgen), vorbei: e.ab < alter }));
}

export function simName(plan: Plan, s: Simulation): string {
  if (s.name) return s.name;
  const a: string[] = [];
  const abs = Object.values(s.vorsorgen).filter(o => o.beginn != null);
  const alle = abs.length > 1 && new Set(abs.map(o => o.beginn)).size === 1;
  if (alle) a.push(`Alles ab ${jm(abs[0]!.beginn as number)}`);
  if (s.ich.arbeitBis != null) a.push(`Arbeiten bis ${s.ich.arbeitBis}`);
  for (const v of s.dazu) a.push(`${KURZ[v.art]} ${eur(beitragVon(v))} dazu`);
  for (const [id, o] of Object.entries(s.vorsorgen)) {
    const v = plan.vorsorgen.find(x => x.id === id);
    if (!v) continue;
    const n = LANG[v.art];
    const pause = o.pause as { jahre: number } | undefined;
    if (o.aus) {
      a.push(`ohne ${n}`);
      continue;
    }
    if (o.beginn != null && !alle) a.push(`${n} ab ${jm(o.beginn as number)}`);
    if (pause?.jahre) a.push(`${n} ${pause.jahre} ${pause.jahre === 1 ? 'Jahr' : 'Jahre'} Pause`);
    if (['sparrate', 'beitrag', 'eigen', 'zuschuss'].some(k => k in o))
      a.push(`${n} ${eur(beitragVon({ ...v, ...o } as Vorsorge))}`);
    if (Object.keys(o).some(k => !['beginn', 'pause', 'sparrate', 'beitrag', 'eigen', 'zuschuss'].includes(k)))
      a.push(`${n} geändert`);
  }
  const E = plan.entnahmen.find(e => e.id === s.entnahme);
  if (E) a.push(`Entnahme ${E.id}: ${entnahmeName(E)}`);
  for (const e of s.ereignisseDazu ?? []) if (e.an) a.push(ereignisText(e, [...plan.vorsorgen, ...s.dazu]));
  if (Object.keys(s.ereignisAn ?? {}).length || s.ereignisseDazu?.some(e => !e.an)) a.push('Ereignisse geändert');
  if (s.ich.brutto != null) a.push(`Gehalt ${eur(s.ich.brutto)}`);
  if (s.ich.inflation != null) a.push(`Inflation ${nf(s.ich.inflation, 1)} %`);
  if (!a.length && Object.keys(s.ich).length) a.push('Annahmen geändert');
  return a.length ? a.slice(0, 2).join(', ') + (a.length > 2 ? ' …' : '') : 'Noch wie aktuell';
}

export function entnahmeName(e: Entnahme): string {
  if (e.name) return e.name;
  const art = {
    aufbrauchen: `Aufbrauchen bis ${e.bis}`,
    erhalten: 'Kapital erhalten',
    fest: `Fest ${eur(e.betrag)}`,
    prozent: `${nf(e.prozent, 1)} % im Jahr`,
    leitplanken: `Leitplanken ab ${eur(e.betrag)}`,
  }[e.art];
  return (
    art +
    (e.ab != null ? ` ab ${jm(e.ab)}` : '') +
    (e.boerse === 'crash' ? `, Crash mit ${e.crashAlter}` : e.boerse === 'schwach' ? ', schwache Jahre' : '')
  );
}

// Linien im Vergleich: feste Farbe und feste Strichart je Buchstabe oder Nummer. „Aktuell“ ist durchgezogen.
const STRICH = ['8 5', '2 4', '14 5', '9 4 2 4', '5 3'];
export interface Stil {
  f: string;
  d: string;
}
const stil = (i: number): Stil => ({ f: `--s${(i % 5) + 1}`, d: STRICH[(i + Math.floor(i / 5) * 2) % 5]! });
export const stilS = (id: string): Stil => (id === 'aktuell' ? { f: '--c1', d: '' } : stil('ABCDEFGHIJ'.indexOf(id)));
export const stilP = (id: number): Stil => (id === 1 ? { f: '--c1', d: '' } : stil(id - 2));
