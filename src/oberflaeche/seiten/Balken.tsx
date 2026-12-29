import type { Ergebnis, Spanne } from '../../rechnung';
import { useBreite } from '../bausteine/Diagramm';
import { FARBE } from '../felder';
import { e10 } from '../format';
import { useKk } from '../zustand';

export function Balken({
  posten,
  mx,
  wunsch,
}: {
  posten: { id: string; art: string; netto: number }[];
  mx: number;
  wunsch: number;
}) {
  return (
    <div className="bar" role="img" aria-label="Netto nach Herkunft">
      {posten
        .filter(p => p.netto > 0)
        .map(p => (
          <i key={p.id} style={{ width: `${(p.netto / mx) * 100}%`, background: `var(${FARBE[p.art]})` }} />
        ))}
      <u style={{ left: `calc(${(wunsch / mx) * 100}% - 3px)` }} />
    </div>
  );
}

// Drei Säulen: unten der sichere Teil, darüber was an der Börse hängt
export function Saeulen({ e, v }: { e: Ergebnis; v: Spanne }) {
  const [ref, breite] = useBreite<HTMLElement>();
  const kk = useKk();
  const B = Math.max(240, breite);
  const h = B > 440 ? 280 : 250;
  const o = 26;
  const b = 24;
  const gap = B > 440 ? 40 : 26;
  const cw = (B - 2 * gap) / 3;
  const mx = Math.max(v.gut, e.wunsch, 1) * 1.04;
  const H = (x: number) => (x / mx) * (h - o - b);
  const X = (i: number) => i * (cw + gap);
  const art = new Map(e.posten.map(p => [p.id, p.art]));
  const sicherVon = new Map(e.posten.map(p => [p.id, p.netto ? p.sicher / p.netto : 0]));
  const saeulen = (
    [
      ['Schlecht', v.postenSchlecht, v.schlecht],
      ['Erwartet', e.posten, e.nettoImMonat],
      ['Gut', v.postenGut, v.gut],
    ] as const
  ).map(([n, teile, summe]) => ({
    n,
    summe,
    sicher: teile.reduce((s, p) => s + p.netto * Math.min(1, sicherVon.get(p.id) ?? 0), 0),
    teile: teile.filter(p => p.netto > 0.5),
  }));
  const yw = h - b - H(e.wunsch);
  return (
    <figure ref={ref}>
      {breite > 0 && (
        <svg
          viewBox={`0 0 ${B} ${h}`}
          style={{ height: h, cursor: 'auto' }}
          role="img"
          aria-label={`Netto im Monat: schlecht ${e10(kk(v.schlecht, e.preisindex))}, erwartet ${e10(kk(e.nettoImMonat, e.preisindex))}, gut ${e10(kk(v.gut, e.preisindex))}`}
        >
          {[0, 1].map(i => (
            <g key={i}>
              <path
                d={`M${X(i) + cw} ${h - b - H(saeulen[i]!.summe)}L${X(i + 1)} ${h - b - H(saeulen[i + 1]!.summe)}V${h - b - H(saeulen[i + 1]!.sicher)}L${X(i) + cw} ${h - b - H(saeulen[i]!.sicher)}Z`}
                fill="var(--sky)"
                fillOpacity=".4"
              />
              <rect
                x={X(i) + cw}
                width={gap}
                y={h - b - H(saeulen[i]!.sicher)}
                height={H(saeulen[i]!.sicher)}
                fill="var(--ink)"
                fillOpacity=".1"
              />
            </g>
          ))}
          {saeulen.map((s, i) => {
            let y = h - b;
            return (
              <g key={s.n}>
                {s.teile.map(p => {
                  y -= H(p.netto);
                  return (
                    <rect
                      key={p.id}
                      x={X(i)}
                      y={y}
                      width={cw}
                      height={Math.max(0, H(p.netto) - 1.5)}
                      fill={`var(${FARBE[art.get(p.id)!]})`}
                    />
                  );
                })}
              </g>
            );
          })}
          <line x1="0" x2={B} y1={yw} y2={yw} stroke="var(--ab)" strokeWidth="2" />
          <line x1="0" x2={B} y1={h - b} y2={h - b} stroke="var(--edge)" />
          {saeulen.map((s, i) => {
            const ys = h - b - H(s.sicher);
            const y0 = h - b - H(s.summe) - 7;
            const ty = y0 < yw + 17 && y0 > yw - 4 ? yw - 6 : y0;
            const linie = { x1: X(i) - (i ? gap / 2 : 0), x2: X(i) + cw + (i < 2 ? gap / 2 : 0), y1: ys, y2: ys };
            return (
              <g key={s.n}>
                <line {...linie} stroke="var(--bg)" strokeWidth="3.6" />
                <line {...linie} stroke="var(--ink)" strokeWidth="2.2" strokeDasharray="6 4" />
                <text
                  className="z"
                  x={X(i) + cw / 2}
                  y={ty}
                  textAnchor="middle"
                  paintOrder="stroke"
                  stroke="var(--bg)"
                  strokeWidth="4"
                >
                  {e10(kk(s.summe, e.preisindex))}
                </text>
                <text x={X(i) + cw / 2} y={h - 6} textAnchor="middle">
                  {s.n}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </figure>
  );
}
