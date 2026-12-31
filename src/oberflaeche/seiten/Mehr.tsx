// Einstellungen, Sicherung und alles, was nicht zum Rechnen gehört
import { useState } from 'react';
import { neuerungen } from '../../gesetz';
import { ansicht, waehleAnsicht } from '../ansicht';
import { Abschnitt, Segment } from '../bausteine/Basis';
import { lies, merke, SCHUTZ, SPERRE } from '../sperre';
import { ANDROID } from '../umgebung';
import { useApp } from '../zustand';
import { Rechtliches } from './Rechtliches';
import { LokalHinweis } from './Lokal';
import { SicherHinweis, SicherPunkt, Sicherung } from './Sicherung';
import { Fassung } from './UeberApp';

// Nur auf Android: Sperre und Bildschirmschutz
function Geraet() {
  const [sperre, setSperre] = useState(() => lies(SPERRE, '0'));
  const [schutz, setSchutz] = useState(() => lies(SCHUTZ, 'an') === 'an');
  return (
    <Abschnitt titel="Schutz auf diesem Gerät">
      <div className="fe">
        <label className="la" htmlFor="sperre">
          App-Sperre
        </label>
        <select
          id="sperre"
          value={sperre}
          onChange={e => {
            setSperre(e.target.value);
            merke(SPERRE, e.target.value);
          }}
        >
          <option value="0">sofort</option>
          <option value="1">nach 1 Minute</option>
          <option value="5">nach 5 Minuten</option>
          <option value="15">nach 15 Minuten</option>
          <option value="aus">aus</option>
        </select>
      </div>
      <div className="fe">
        <span className="la">Vorschau und Screenshots ausblenden</span>
        <button
          type="button"
          className="sc2"
          role="switch"
          aria-checked={schutz}
          aria-label="Vorschau und Screenshots ausblenden"
          onClick={() => {
            setSchutz(!schutz);
            merke(SCHUTZ, schutz ? 'aus' : 'an');
            void import('../geraet').then(g => g.sichtschutz(!schutz));
          }}
        />
      </div>
      <p className="s">
        Die Sperre nutzt Fingerabdruck, Gesicht oder die Geräte-PIN. Ohne Gerätesperre kann sie nicht greifen.
      </p>
    </Abschnitt>
  );
}

function Darstellung() {
  const [wahl, setWahl] = useState(ansicht);
  return (
    <Abschnitt titel="Ansicht">
      <Segment
        label="Ansicht"
        liste={
          [
            ['auto', 'Automatisch'],
            ['light', 'Hell'],
            ['dark', 'Dunkel'],
          ] as const
        }
        wert={wahl}
        wahl={k => {
          setWahl(k);
          waehleAnsicht(k);
        }}
      />
      {wahl === 'auto' && <p className="s">Automatisch richtet sich nach deinem Gerät.</p>}
    </Abschnitt>
  );
}

export function MehrSeite() {
  const { plan, heute, aendere, zeige, setBlatt, speicherFehler } = useApp();
  const push = (p: string) => zeige(u => ({ stack: [...(window.innerWidth >= 820 ? [] : u.stack), { p }] }));
  const E = plan.einstellungen;
  const wartet = neuerungen(plan.gesetz, heute).filter(x => !x.an).length;
  return (
    <>
      {speicherFehler && <p className="warn">{speicherFehler}</p>}
      {window.innerWidth < 820 && <SicherHinweis />}
      <section className="sp">
        <h2>Erklärungen und Felder</h2>
        <Segment
          label="Erklärungen und Felder"
          liste={
            [
              ['0', 'Einfach'],
              ['1', 'Experte'],
            ] as const
          }
          wert={E.experte ? '1' : '0'}
          wahl={k =>
            aendere(p => {
              p.einstellungen.experte = k === '1';
            })
          }
        />
        <p className="s">Experte zeigt Fachbegriffe und alle Felder sofort.</p>
      </section>
      <Abschnitt titel="Beträge zeigen">
        <Segment
          label="Beträge zeigen"
          liste={
            [
              ['1', 'in heutiger Kaufkraft'],
              ['0', 'wie später auf dem Konto'],
            ] as const
          }
          wert={E.kaufkraft ? '1' : '0'}
          wahl={k =>
            aendere(p => {
              p.einstellungen.kaufkraft = k === '1';
            })
          }
        />
        <p className="s">
          {E.kaufkraft
            ? 'Alle Beträge sind so umgerechnet, als würdest du heute damit einkaufen.'
            : 'Alle Beträge enthalten die Inflation bis dahin. Sie sind höher, kaufen aber nicht mehr.'}
        </p>
      </Abschnitt>
      <Darstellung />
      <section className="ab">
        <button type="button" className="lk" onClick={() => push('neu')}>
          <span>Gesetze und neue Werte {wartet > 0 && <span className="pl">{wartet} neu</span>}</span>
        </button>
        <button type="button" className="lk" onClick={() => setBlatt({ t: 'wizfrage' })}>
          Assistent noch einmal starten
        </button>
        <button type="button" className="lk" onClick={() => push('ueber')}>
          Über die App
        </button>
      </section>
      {ANDROID && <Geraet />}
      <Abschnitt
        titel={
          <>
            Sichern und laden <SicherPunkt />
          </>
        }
      >
        <Sicherung />
      </Abschnitt>
      <section className="ab">
        <button type="button" className="bt v" onClick={() => setBlatt({ t: 'alles' })}>
          Alle Daten löschen
        </button>
        <p className="s">Rentspannt ist keine Beratung. Alle Ergebnisse sind Schätzungen ohne Gewähr.</p>
        <Rechtliches />
        <Fassung />
      </section>
      {window.innerWidth < 820 && <LokalHinweis />}
    </>
  );
}
