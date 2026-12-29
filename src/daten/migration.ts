// Ältere Versionen werden Schritt für Schritt umgebaut. Version 0 ist der Speicherstand des Klick-Prototyps.
import { planAus } from './angleichen';
import type { Plan } from './modell';

export const VERSION = 1;
type Roh = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function von0(alt: Roh): Roh {
  const m = alt.heute.me;
  const art: Record<string, string> = { grv: 'gesetzlich', bav: 'betrieblich', avd: 'avd', dep: 'depot' };
  const vorsorge = (p: Roh) => ({
    id: p.id,
    art: art[p.typ],
    name: p.name,
    beginn: p.ab,
    geschaetzt: Object.keys(p.est ?? {}),
    staende: p.stand != null ? [{ betrag: p.stand, am: p.am ?? '2026-12-01' }] : [],
    ...(p.pauseJ ? { pause: { ab: p.pauseAb, jahre: p.pauseJ, beitrag: p.pauseRate ?? 0 } } : {}),
    ...(p.typ === 'grv'
      ? {
          rente: p.rente,
          versicherungsjahre: p.vj,
          rentenPlus: null,
          schwerbehindert: !!p.sb,
          pauseAnteil: p.pauseAnteil ?? 0,
        }
      : {}),
    ...(p.typ === 'bav'
      ? {
          eigen: p.eigen,
          zuschuss: p.ag,
          rentenfaktor: p.faktor,
          rentenfaktorGarantiert: p.faktorG,
          garantie: p.garantie,
          fondsanteil: p.fonds,
          renditeFonds: p.rF,
          renditeRest: p.rR,
          kosten: p.c,
          dynamik: p.dyn,
          auszahlung: p.art === 'kapital' ? 'kapital' : 'rente',
        }
      : {}),
    ...(p.typ === 'dep'
      ? {
          sparrate: p.beitrag,
          einstand: p.einstand,
          kosten: p.c,
          rendite: p.r,
          dynamik: p.dyn,
          sparBis: p.sparbis ?? null,
          einmalig: p.extra ?? 0,
          freistellung: p.fsa,
        }
      : {}),
    ...(p.typ === 'avd'
      ? {
          beitrag: p.beitrag,
          auszahlung: p.art === 'rente' ? 'rente' : 'plan',
          planBis: p.bis,
          rentenfaktor: p.faktor,
          teil: p.teil,
          rendite: p.r,
          kosten: p.c,
          garantie: p.garantie,
          dynamik: p.dyn,
          erstattung: p.ref === 'aus' ? 'ausgeben' : 'depot',
        }
      : {}),
  });
  return {
    version: 1,
    ich: {
      geburtsdatum: m.geb,
      status: m.status,
      brutto: m.brutto,
      kinder: m.kids,
      alterJuengstes: m.kidAge,
      kvAlter: m.kv === 'pkv' ? 'privat' : 'gesetzlich',
      pkvBeitrag: m.pkv,
      kirche: !!m.kist,
      arbeitBis: m.ende ?? null,
      inflation: m.inf,
      wunsch: m.wunsch,
    },
    vorsorgen: alt.heute.posts.map(vorsorge),
    entnahmen: (alt.plans ?? []).map((p: Roh) => ({
      id: p.id,
      art: p.art,
      ab: p.ab,
      bis: p.bis,
      einmal: p.einmal,
      betrag: p.betrag,
      prozent: p.prozent,
      rendite: p.r,
      boerse: p.boerse === 'mittel' ? 'normal' : p.boerse,
      crash: p.crash,
      crashAlter: p.crashAlter,
      schwachJahre: p.schwachJahre,
      schwachRendite: p.schwachR,
    })),
    einstellungen: { experte: !!alt.expert, kaufkraft: alt.real !== false, szenario: 1 },
  };
}

export function migriere(roh: unknown): Plan {
  let x = roh as Roh;
  if (x?.heute?.posts && x.heute.me) x = von0(x);
  if (typeof x?.version !== 'number') throw new Error('Das ist keine Sicherung von Rentspannt.');
  if (x.version > VERSION)
    throw new Error('Diese Sicherung stammt aus einer neueren Version. Bitte zuerst die App aktualisieren.');
  return planAus(x);
}
