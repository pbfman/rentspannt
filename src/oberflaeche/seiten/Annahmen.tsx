// Wunschbetrag und Annahmen für die Zukunft, einzeln oder als fertiges Paket
import { gemischteRendite } from '../../daten/modell';
import { gueltigeWerte, tabelle } from '../../gesetz';
import { Abschnitt, Auf, Gruppe } from '../bausteine/Basis';
import { Feld, Schalter } from '../bausteine/Feld';
import { nf } from '../format';
import { useApp } from '../zustand';
import { Ereignisse } from './Ereignisse';

export function Annahmen() {
  const { plan } = useApp();
  const paket = <Pakete />;
  const satz = tabelle(gueltigeWerte(plan.gesetz), 'rv.beitragssatz');
  const saetze = Object.entries(satz)
    .filter(([, x], i, a) => i === 0 || a[i - 1]![1] !== x)
    .map(([j, x]) => `${nf(x * 100, 1)} % ab ${j}`)
    .join(', ');
  const rest = (
    <>
      <Gruppe titel="Gehalt und Rente">
        <Feld pfad="aktuell.ich.gehaltPlus" />
        <Feld pfad="aktuell.ich.lohnPlus" />
        <Feld pfad="aktuell.ich.rentenPlus" />
      </Gruppe>
      <Gruppe titel="Steuern und Beiträge">
        <Schalter pfad="aktuell.ich.steuergrenzenWachsen" label="Steuergrenzen wachsen mit der Inflation" />
        {plan.ich.kvAlter === 'gesetzlich' && <Feld pfad="aktuell.ich.zusatzbeitrag" />}
        <p className="s">
          Rentenbeitrag laut Vorausberechnung: {saetze}. Krankenkasse und Pflege werden in der Rechnung jedes Jahr etwas
          teurer, um 0,03 und 0,02 Punkte.
        </p>
      </Gruppe>
      <Gruppe titel="Wenn sich Gesetze ändern">
        <Feld pfad="aktuell.ich.avdFoerderungBis" />
        <Feld pfad="aktuell.ich.kapSteuerAb" />
        {plan.ich.kapSteuerAb != null && <Feld pfad="aktuell.ich.kapSteuerSatz" />}
      </Gruppe>
    </>
  );
  return (
    <>
      <div>
        <Feld pfad="aktuell.ich.wunsch" />
        <Feld pfad="aktuell.ich.wunschAlter" />
        <Feld pfad="aktuell.ich.inflation" />
      </div>
      {paket}
      {plan.einstellungen.experte ? (
        <div className="ang">{rest}</div>
      ) : (
        <Auf
          k="annahmen"
          art="angaben"
          icon="regler"
          titel="Weitere Annahmen"
          unter="Gehalt, Rente, Steuern, geänderte Gesetze"
        >
          {() => rest}
        </Auf>
      )}
      <p className="s">Rendite und Kosten stehen bei der jeweiligen Vorsorge.</p>
      <Abschnitt titel="Ereignisse">
        <Ereignisse z="aktuell" />
      </Abschnitt>
    </>
  );
}

// Drei Pakete für alle, die nicht einzeln einstellen wollen
const PAKETE = {
  vorsichtig: { r: 4, inflation: 2.5, lohn: 2.5, gehalt: 2 },
  mittel: { r: 6, inflation: 2, lohn: 3, gehalt: 2.5 },
  optimistisch: { r: 8, inflation: 2, lohn: 3, gehalt: 3 },
} as const;

function Pakete() {
  const { plan, aendere, ersetze, melde } = useApp();
  return (
    <div className="sp">
      <p className="s">Oder alles auf einmal:</p>
      <div className="seg">
        {(Object.keys(PAKETE) as (keyof typeof PAKETE)[]).map(k => (
          <button
            type="button"
            key={k}
            onClick={() => {
              const x = PAKETE[k];
              aendere(p => {
                Object.assign(p.ich, { inflation: x.inflation, lohnPlus: x.lohn, gehaltPlus: x.gehalt });
                for (const v of p.vorsorgen) {
                  if (v.art === 'depot' || v.art === 'avd') v.rendite = x.r;
                  if (v.art === 'betrieblich') {
                    v.renditeFonds = x.r;
                    if (v.gesamtrendite != null) v.gesamtrendite = gemischteRendite(v);
                  }
                }
              });
              melde(
                `Annahmen „${k}“ übernommen: ${x.r} % Rendite, ${nf(x.inflation, 1)} % Inflation.`,
                'Rückgängig',
                () => ersetze(plan),
              );
            }}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}
