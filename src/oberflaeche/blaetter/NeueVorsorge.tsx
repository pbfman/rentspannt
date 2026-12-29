import { raeumeEreignisse } from '../../daten/ereignisse';
import type { Art, Welt } from '../../daten/modell';
import { uebernehmeFunde, type Fund } from '../../daten/rentenuebersicht';
import { merkeZeig, neuerPosten } from '../aktionen';
import { Blatt } from '../bausteine/Basis';
import type { BlattProps } from '../Blaetter';
import { CsvImport, fundText } from '../seiten/CsvImport';
import { useApp } from '../zustand';

export function NeueVorsorgeBlatt({ b, zu }: BlattProps) {
  const { plan, heute, ui, aendere, ersetze, zeige, melde } = useApp();
  const z = b.k as Welt;
  const vorhanden = [...plan.vorsorgen, ...(plan.simulationen.find(s => s.id === z)?.dazu ?? [])];
  const hat = (a: Art) => vorhanden.some(v => v.art === a);

  const waehle = (art: Art) => {
    const neu = neuerPosten(art, plan, heute, plan.ich.wunschAlter, ui.entnahme);
    if (z === 'aktuell') {
      aendere(p => {
        p.vorsorgen.push(neu);
        // Ein AVD gibt es nur einmal: Das echte ersetzt die nur simulierten
        if (art === 'avd') {
          for (const s of p.simulationen) s.dazu = s.dazu.filter(x => x.art !== 'avd');
          raeumeEreignisse(p);
        }
      });
      zeige(u => ({ tab: 'vor', stack: [...(window.innerWidth >= 820 ? [] : u.stack), { p: 'detail', x: neu.id }] }));
    } else {
      aendere(p => {
        p.simulationen.find(s => s.id === z)!.dazu.push({ ...neu, geschaetzt: [] });
      });
      zeige(u => ({ offen: { ...u.offen, [`p${neu.id}`]: true }, zeigS: merkeZeig(u.zeigS, z) }));
    }
    zu();
  };
  const uebernimm = (f: Fund) => {
    aendere(p => uebernehmeFunde(p, f.posten));
    zu();
    melde([fundText(f), ...f.hinweise].join(' '), 'Rückgängig', () => ersetze(plan));
  };

  const auswahl: [Art, string, boolean][] = [
    ['gesetzlich', 'Gesetzliche Rente', hat('gesetzlich')],
    ['betrieblich', 'Betriebliche Altersvorsorge', false],
    ['avd', 'Altersvorsorgedepot (AVD)', hat('avd')],
    ['depot', hat('depot') ? 'Weiteres Depot' : 'Depot', false],
    ['riester', 'Riester-Vertrag', false],
    ['einnahme', 'Weitere Einnahme', false],
  ];
  return (
    <Blatt titel="Was kommt dazu?" zu={zu}>
      <p className="s">{z === 'aktuell' ? 'Nur eintragen, was du wirklich hast.' : 'Nur für die Simulation.'}</p>
      {z === 'aktuell' && (
        <CsvImport geburtsdatum={plan.ich.geburtsdatum} titel="Aus rentenuebersicht.de übernehmen" fertig={uebernimm} />
      )}
      {auswahl.map(([art, name, schonDa]) => (
        <button type="button" className="lk" key={art} disabled={schonDa} onClick={() => waehle(art)}>
          {name}
          {schonDa ? ', schon da' : ''}
        </button>
      ))}
      <p className="s">Rürup, private Rentenversicherungen und andere folgen in einer späteren Version.</p>
    </Blatt>
  );
}
