// Welche Seite zu welchem Kürzel gehört
import { Icon } from './bausteine/Basis';
import { Detail, ListeAktuell } from './seiten/Aktuell';
import { Annahmen } from './seiten/Annahmen';
import { BesteSeite } from './seiten/BesteAufteilung';
import { Entnahme } from './seiten/Entnahme';
import { Geschaetzt } from './seiten/Geschaetzt';
import { GesetzeSeite } from './seiten/Gesetze';
import { MehrSeite } from './seiten/Mehr';
import { Simulation } from './seiten/Simulation';
import { Ueber } from './seiten/UeberApp';
import { Ich } from './seiten/UeberMich';
import { Uebersicht } from './seiten/Uebersicht';
import { useApp, type Seite } from './zustand';

export function useSeite() {
  const { plan } = useApp();
  return (s: Seite): { titel: string; inhalt: React.ReactNode } => {
    switch (s.p) {
      case 'ov':
        return { titel: 'Übersicht', inhalt: <Uebersicht /> };
      case 'sim':
        return { titel: 'Simulation', inhalt: <Simulation /> };
      case 'ent':
        return { titel: 'Entnahme', inhalt: <Entnahme /> };
      case 'vor':
        return { titel: 'Aktuell', inhalt: <ListeAktuell /> };
      case 'mehr':
        return { titel: 'Mehr', inhalt: <MehrSeite /> };
      case 'detail':
        return { titel: plan.vorsorgen.find(v => v.id === s.x)?.name ?? '', inhalt: <Detail id={s.x!} key={s.x} /> };
      case 'ich':
        return { titel: 'Über mich', inhalt: <Ich /> };
      case 'annahmen':
        return { titel: 'Wunsch und Annahmen', inhalt: <Annahmen /> };
      case 'est':
        return { titel: 'Geschätzte Werte', inhalt: <Geschaetzt /> };
      case 'neu':
        return { titel: 'Gesetze und neue Werte', inhalt: <GesetzeSeite /> };
      case 'best':
        return { titel: 'Beste Aufteilung', inhalt: <BesteSeite /> };
      case 'ueber':
        return { titel: 'Über die App', inhalt: <Ueber /> };
      default:
        return { titel: '', inhalt: null };
    }
  };
}

export const Papierkorb = ({ s }: { s: Seite }) => {
  const { plan, setBlatt } = useApp();
  return s.p === 'detail' && plan.vorsorgen.some(v => v.id === s.x) ? (
    <button type="button" className="lo" aria-label="Löschen" onClick={() => setBlatt({ t: 'loeschen', k: s.x })}>
      <Icon name="weg" />
    </button>
  ) : null;
};
