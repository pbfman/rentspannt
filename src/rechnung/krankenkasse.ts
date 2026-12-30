// Kranken- und Pflegeversicherung im Alter: Krankenversicherung der Rentner oder privat
import { istKinderlos } from './abgaben';
import type { Jahreslage } from './lauf';

interface Einkommen {
  rente: number; // gesetzliche Rente im Jahr
  betrieblich: number; // betriebliche Renten im Jahr
  betrieblichMonate: number;
  einmalbetrag: number; // betriebliche Einmalbeträge
  ruhestandMonate: number; // nicht mehr in Arbeit
}
export interface Kassenbeitrag {
  rente: number;
  rentePflege: number; // davon Pflegeversicherung
  betrieblich: number;
  betrieblichPflege: number;
  einmalbetrag: number;
  privat: number;
}

export function kassenbeitrag(l: Jahreslage, x: Einkommen): Kassenbeitrag {
  const { L } = l;
  const { ich, K } = l.r;
  const pflege = L.pv + (istKinderlos(ich, l.j) ? K.SV.pvKinderlos : 0);
  const voll = K.SV.kvGen + L.zus;
  const b: Kassenbeitrag = {
    rente: 0,
    rentePflege: 0,
    betrieblich: 0,
    betrieblichPflege: 0,
    einmalbetrag: 0,
    privat: 0,
  };
  if (ich.kvAlter === 'privat') {
    // Privat Versicherte zahlen, sobald sie nicht mehr arbeiten, gleich woher das Einkommen kommt. Die Rentenversicherung gibt einen Zuschuss.
    b.privat = Math.max(0, ich.pkvBeitrag * l.preis * x.ruhestandMonate - (x.rente * voll) / 2);
    return b;
  }
  // Auf die gesetzliche Rente der halbe Beitrag, die Pflege ganz
  const rente = Math.min(x.rente, L.bbgKV);
  b.rente = rente * (voll / 2 + pflege);
  b.rentePflege = rente * pflege;
  // Auf betriebliche Renten der volle Beitrag über dem Freibetrag. Über der Grenze zahlt man die Pflege aber auf alles.
  const freibetrag = L.bez / 240;
  const pflichtig = Math.min(x.betrieblich, Math.max(0, L.bbgKV - x.rente));
  const frei = freibetrag * x.betrieblichMonate;
  if (pflichtig > frei) {
    b.betrieblich = (pflichtig - frei) * voll + pflichtig * pflege;
    b.betrieblichPflege = pflichtig * pflege;
  }
  // Einmalbetrag: zehn Jahre lang mit je 1/120 im Monat, hier sofort in einer Summe abgezogen
  const imMonat = x.einmalbetrag / 120;
  if (imMonat > freibetrag) b.einmalbetrag = ((imMonat - freibetrag) * voll + imMonat * pflege) * 120;
  return b;
}
