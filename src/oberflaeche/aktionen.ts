// Aktionen, die mehrere Seiten brauchen: Simulationen und Szenarien anlegen, Posten hinzufügen.
import {
  leereSimulation,
  istLeer,
  neueBetriebliche,
  neueEinnahme,
  neueEntnahme,
  neueGesetzliche,
  neueId,
  neuesAvd,
  planBisZu,
  neuesDepot,
  neuesRiester,
  SIM_IDS,
  MAX_PLAENE,
  MAX_ZEIGEN,
  type Art,
  type Plan,
  type SimId,
  type Simulation,
  type Vorsorge,
} from '../daten/modell';
import { alterAm, schaetzeRente, type Aenderung } from '../rechnung';

export function neuerPosten(
  art: Art,
  plan: Plan,
  heute: string,
  beginn = 67,
  entnahme = plan.entnahmen[0]!.id,
): Vorsorge {
  const alter = alterAm(plan.ich.geburtsdatum, heute);
  const n = plan.vorsorgen.filter(v => v.art === art).length + 1;
  const nr = n > 1 ? ` ${n}` : '';
  const stand = (betrag: number) => [{ betrag, am: heute }];
  const b = Math.max(beginn, alter + 1);
  switch (art) {
    case 'gesetzlich':
      return neueGesetzliche({
        rente: schaetzeRente(plan.ich.brutto, plan, heute),
        versicherungsjahre: Math.max(0, alter - 21),
        beginn,
        briefJahr: +heute.slice(0, 4),
        briefHalbjahr: +heute.slice(5, 7) < 7 ? 1 : 2,
        geschaetzt: ['rente', 'versicherungsjahre'],
      });
    case 'betrieblich':
      return neueBetriebliche({
        name: `Betriebliche Altersvorsorge${nr}`,
        beginn: Math.min(75, Math.max(62, b)),
        staende: stand(5000),
        geschaetzt: ['eigen', 'zuschuss', 'stand', 'rentenfaktor', 'kosten'],
      });
    case 'avd':
      return neuesAvd({
        beginn: Math.min(70, Math.max(65, b)),
        planBis: planBisZu(plan.entnahmen.find(e => e.id === entnahme)?.bis ?? 95),
      });
    case 'depot':
      return neuesDepot({
        name: `Depot${nr}`,
        beginn: b,
        staende: stand(5000),
        einstand: 3750,
        geschaetzt: ['sparrate', 'stand', 'einstand'],
      });
    case 'riester':
      return neuesRiester({ name: `Riester-Vertrag${nr}`, beginn: b });
    default:
      return neueEinnahme({ name: `Weitere Einnahme${nr}`, beginn: b });
  }
}

export const freieSim = (plan: Plan): SimId | null =>
  plan.simulationen.length < MAX_PLAENE ? (SIM_IDS.find(i => !plan.simulationen.some(s => s.id === i)) ?? null) : null;
export const platzFuerSim = (plan: Plan) => plan.simulationen.some(istLeer) || !!freieSim(plan);

// Legt eine neue Simulation an (nie über eine vorhandene mit Änderungen) und gibt ihre Kennung zurück
export function legeSimAn(entwurf: Plan, inhalt: Aenderung | Simulation | null): SimId | null {
  const leer = entwurf.simulationen.find(istLeer);
  const id = leer?.id ?? freieSim(entwurf);
  if (!id) return null;
  const s: Simulation = { ...leereSimulation(id), ...structuredClone(inhalt ?? {}), id };
  s.dazu = s.dazu.map(v => ({ ...v, id: entwurf.vorsorgen.some(x => x.id === v.id) ? neueId(v.art) : v.id }));
  entwurf.simulationen = [...entwurf.simulationen.filter(x => x.id !== id), s].sort((a, b) => (a.id < b.id ? -1 : 1));
  return id;
}

export const merkeZeig = <T>(liste: T[], id: T): T[] =>
  liste.includes(id) ? liste : [...liste.slice(liste.length >= MAX_ZEIGEN ? 1 : 0), id];

export type NeuesSzenario = 'kopie' | 'crash' | 'spaeter' | 'erhalten' | 'fest' | 'prozent';
export function legeEntnahmeAn(entwurf: Plan, art: NeuesSzenario, ab: number, vorlage: number): number | null {
  if (entwurf.entnahmen.length >= MAX_PLAENE) return null;
  const id = Array.from({ length: MAX_PLAENE }, (_, i) => i + 1).find(i => !entwurf.entnahmen.some(e => e.id === i))!;
  const basis = entwurf.entnahmen.find(e => e.id === vorlage)!;
  const e =
    art === 'kopie'
      ? { ...structuredClone(basis), id, name: undefined }
      : neueEntnahme(
          id,
          art === 'crash' ? { boerse: 'crash', crashAlter: ab + 1 } : art === 'spaeter' ? { ab: ab + 3 } : { art },
        );
  entwurf.entnahmen = [...entwurf.entnahmen, e].sort((a, b) => a.id - b.id);
  return id;
}
