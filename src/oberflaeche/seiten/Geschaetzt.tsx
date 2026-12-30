// Werte, die die App angenommen hat, die wichtigsten zuerst
import type { Vorsorge } from '../../daten/modell';
import { FARBE, FELDER, KURZ, STAND } from '../felder';
import { eur, nf } from '../format';
import { ergebnisVon, useApp } from '../zustand';

// Geschätzte Werte, die wichtigsten zuerst
export function useGeschaetzt() {
  const { plan, heute, ui } = useApp();
  return plan.vorsorgen
    .flatMap(v => v.geschaetzt.map(f => ({ v, f })))
    .map(({ v, f }) => ({
      v,
      f,
      wirkung: () => {
        const q = structuredClone(plan);
        const z = q.vorsorgen.find(x => x.id === v.id) as unknown as Record<string, unknown>;
        if (f === 'stand') {
          const s = (z.staende as { betrag: number }[]).at(-1);
          if (s) s.betrag *= 1.15;
        } else if (typeof z[f] === 'number') z[f] = (z[f] as number) * 1.15;
        const jetzt = ergebnisVon(plan, 'aktuell', ui.entnahme, heute);
        const anders = ergebnisVon(q, 'aktuell', ui.entnahme, heute);
        return Math.abs(anders.nettoImMonat - jetzt.nettoImMonat) / jetzt.preisindex;
      },
    }));
}

export function Geschaetzt() {
  const { zeige } = useApp();
  const liste = useGeschaetzt()
    .map(x => ({ ...x, d: x.wirkung() }))
    .sort((a, b) => b.d - a.d);
  if (!liste.length) return <p>Alle Werte sind von dir. Nichts ist geschätzt.</p>;
  const wert = (v: Vorsorge, f: string) =>
    f === 'stand'
      ? `${nf(v.staende.at(-1)?.betrag ?? 0)} €`
      : `${nf((v as unknown as Record<string, number>)[f] ?? 0, 2)} ${FELDER[`${v.art}.${f}`]?.[1] ?? ''}`;
  return (
    <>
      <p>Die wichtigsten zuerst. Diese Werte ändern dein Ergebnis am stärksten.</p>
      <div>
        {liste.map(({ v, f, d }) => (
          <button
            type="button"
            className="po"
            key={v.id + f}
            onClick={() =>
              zeige(u => ({
                tab: 'vor',
                offen: { ...u.offen, [`g${v.id}`]: true },
                stack: [...u.stack, { p: 'detail', x: v.id }],
              }))
            }
          >
            <i style={{ background: `var(${FARBE[v.art]})` }} />
            <span>
              {f === 'stand' ? STAND[v.art]![0] : (FELDER[`${v.art}.${f}`]?.[0] ?? f)}
              <span className="s">
                {KURZ[v.art]}, geschätzt {wert(v, f)}
              </span>
            </span>
            <span className="s">
              15 % anders:
              <br />± {eur(d)}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
