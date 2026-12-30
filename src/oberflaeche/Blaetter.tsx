// Die Blätter, die von unten aufgehen (am Desktop in der Mitte). Welches offen ist, steht in „blatt“.
import type { ComponentType } from 'react';
import { AllesLoeschenBlatt, VorsorgeLoeschenBlatt } from './blaetter/Loeschen';
import { AssistentBlatt } from './blaetter/Assistent';
import { InfoBlatt } from './blaetter/Info';
import { MenueBlatt, NameBlatt, WaehlenBlatt } from './blaetter/Auswahl';
import { NeueSimulationBlatt, NeuesSzenarioBlatt } from './blaetter/Neu';
import { NeueVorsorgeBlatt } from './blaetter/NeueVorsorge';
import { Blatt } from './bausteine/Basis';
import { DatenschutzBlatt } from './seiten/Datenschutz';
import { LokalBlatt } from './seiten/Lokal';
import { StandBlatt } from './seiten/Stand';
import { PasswortBlatt, Sicherung } from './seiten/Sicherung';
import { useApp, type Blatt as Offen } from './zustand';

export interface BlattProps {
  b: NonNullable<Offen>;
  zu: () => void;
}

const BLAETTER: Record<string, ComponentType<BlattProps>> = {
  info: InfoBlatt,
  posten: NeueVorsorgeBlatt,
  loeschen: VorsorgeLoeschenBlatt,
  alles: AllesLoeschenBlatt,
  simneu: NeueSimulationBlatt,
  planneu: NeuesSzenarioBlatt,
  waehlen: WaehlenBlatt,
  menue: MenueBlatt,
  name: NameBlatt,
  wizfrage: AssistentBlatt,
  sicherung: ({ zu }) => (
    <Blatt titel="Sichern und laden" zu={zu}>
      <Sicherung />
    </Blatt>
  ),
  passwort: ({ b, zu }) => (
    <Blatt titel="Sicherung öffnen" zu={zu}>
      <PasswortBlatt datei={b.datei as string} />
    </Blatt>
  ),
  lokal: ({ zu }) => (
    <Blatt titel="Deine Zahlen bleiben hier" zu={zu}>
      <LokalBlatt />
    </Blatt>
  ),
  datenschutz: ({ zu }) => (
    <Blatt titel="Datenschutz" zu={zu}>
      <DatenschutzBlatt />
    </Blatt>
  ),
  stand: ({ b, zu }) => (
    <Blatt titel="Stand eintragen" zu={zu}>
      <StandBlatt id={b.k!} />
    </Blatt>
  ),
};

export function Blaetter() {
  const { blatt, setBlatt } = useApp();
  const Inhalt = blatt && BLAETTER[blatt.t];
  if (!Inhalt) return null;
  return <Inhalt key={blatt.t + (blatt.k ?? '')} b={blatt} zu={() => setBlatt(null)} />;
}
