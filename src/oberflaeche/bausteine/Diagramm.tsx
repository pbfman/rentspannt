// Eigene SVG-Diagramme nach dem Vorbild des Prototyps. Jedes hat eine Textfassung.
import { useLayoutEffect, useRef, useState } from 'react';
import { e10, e1k, eur, nf } from '../format';

export interface Lage {
  n: string;
  f: string;
  y: number[];
  schraffur?: boolean;
}
export interface Serie {
  n: string;
  f: string;
  d?: string;
  w?: number;
  x0?: number;
  y: number[];
}
export interface DiagrammDaten {
  titel: string;
  x0: number;
  x1: number;
  lagen?: Lage[];
  serien?: Serie[];
  band?: { unten: number[]; oben: number[] } | null;
  wunsch?: number;
  marken?: { x: number; t: string }[];
  stufen?: boolean;
  monat?: boolean;
  rechts?: boolean;
  bandText?: number;
}

export function useBreite<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const o = new ResizeObserver(() => setW(el.clientWidth));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, w] as const;
}

const tippText =
  typeof matchMedia === 'function' && matchMedia('(hover:hover)').matches
    ? 'Fahre über das Diagramm, um Werte zu sehen.'
    : 'Tippe ins Diagramm, um Werte zu sehen.';

export function Diagramm({ o, id }: { o: DiagrammDaten; id: string }) {
  const [ref, breite] = useBreite<HTMLElement>();
  const [bei, setBei] = useState<number | null>(null);
  const w = Math.max(200, breite);
  const h = w > 440 ? 228 : 184;
  const b = 24;
  const t = 12;
  const lag = o.lagen ?? [];
  const serien = o.serien ?? [];
  const X = (a: number) => 3 + ((a - o.x0) / Math.max(1, o.x1 - o.x0)) * (w - 6);
  const summe = lag.length ? lag[0]!.y.map((_, i) => lag.reduce((s, l) => s + (l.y[i] || 0), 0)) : [];
  const mx = Math.max(1, o.wunsch || 0, ...summe, ...serien.flatMap(s => s.y), ...(o.band?.oben ?? [])) * 1.06;
  const Y = (v: number) => h - b - (v / mx) * (h - b - t);
  const schritt =
    [1, 2, 2.5, 5]
      .flatMap(m => [100, 1e3, 1e4, 1e5, 1e6, 1e7].map(x => m * x))
      .sort((a, c) => a - c)
      .find(x => mx / x <= 4) || 1e8;
  const P = (y: number[], x0 = o.x0) =>
    o.stufen
      ? y.flatMap((v, i) => [
          `${X(x0 + i).toFixed(1)} ${Y(v).toFixed(1)}`,
          `${X(Math.min(o.x1, x0 + i + 1)).toFixed(1)} ${Y(v).toFixed(1)}`,
        ])
      : y.map((v, i) => `${X(x0 + i).toFixed(1)} ${Y(v).toFixed(1)}`);
  const halo = { paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3, strokeLinejoin: 'round' } as const;
  const flaeche = (x: number[], y: number[]) => `M${P(x).join('L')}L${P(y).reverse().join('L')}Z`;
  const linien: number[] = [];
  for (let v = schritt; v < mx; v += schritt) linien.push(v);
  const xs = [o.x0];
  for (let a = Math.ceil((o.x0 + 1) / 10) * 10; a < o.x1; a += 10) if (X(a) > 74 && X(a) < w - 34) xs.push(a);
  if (o.x1 > o.x0) xs.push(o.x1);

  const F = (v: number) => (o.monat ? e10(v) : e1k(v));
  const lesen = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const q = o.x0 + Math.min(1, Math.max(0, (e.clientX - r.left - 3) / (r.width - 6))) * (o.x1 - o.x0);
    setBei(o.stufen ? Math.max(o.x0, Math.min(o.x1 - 1, Math.floor(q))) : Math.round(q));
  };
  const teileBei = (a: number) => {
    const i = a - o.x0;
    const z: string[] = [];
    if (lag.length) {
      const n: Record<string, number> = {};
      for (const l of lag) n[l.n] = (n[l.n] || 0) + (l.y[i] || 0);
      z.push(
        `zusammen ${F(summe[i] || 0)}`,
        ...Object.entries(n)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => `${k} ${F(v)}`),
      );
    }
    for (const s of serien) {
      const v = s.y[a - (s.x0 ?? o.x0)];
      if (v != null) z.push(`${s.n} ${F(v)}`);
    }
    if (o.band && o.band.unten[i] != null) z.push(`schlecht ${F(o.band.unten[i]!)}`, `gut ${F(o.band.oben[i]!)}`);
    return z.join(', ');
  };
  // Textfassung für Screenreader: Werte an wenigen Stützstellen
  const stuetzen = [...new Set([o.x0, ...xs, Math.round((o.x0 + o.x1) / 2)])]
    .filter(a => a < o.x1 || !o.stufen)
    .sort((a, c) => a - c);

  let bandTeile = null;
  if (o.band) {
    const B = o.band;
    const n = B.oben.length;
    const k = Math.max(0, Math.round(n * (o.bandText ?? 0.68)) - 1);
    const faellt = B.oben[Math.min(n - 1, k + 3)]! < B.oben[Math.max(0, k - 3)]!;
    const ok = B.unten.map((v, i) => [i, h - b - Y(v)] as const).filter(([i, p]) => i > 1 && i < n * 0.8 && p > 22);
    const u = ok.at(-1)?.[0];
    const untere = lag.length ? B.unten.map((v, i) => Math.min(v, summe[i]!)) : B.unten;
    bandTeile = (
      <>
        <text x={X(o.x0 + k)} y={Math.max(12, Y(B.oben[k]!) - 6)} textAnchor={faellt ? 'start' : 'end'} {...halo}>
          gut
        </text>
        {lag.length
          ? Y(B.unten[k]!) - Y(summe[k]!) > 18 && (
              <text x={X(o.x0 + k)} y={Y(untere[k]!) - 5} textAnchor="end" {...halo}>
                schlecht
              </text>
            )
          : u != null && (
              <text x={X(o.x0 + u) + 4} y={Y(B.unten[u]!) + 16} textAnchor="start" {...halo}>
                schlecht
              </text>
            )}
      </>
    );
  }

  return (
    <figure ref={ref}>
      {breite > 0 && (
        <svg
          viewBox={`0 0 ${w} ${h}`}
          style={{ height: h }}
          role="img"
          aria-label={o.titel}
          onPointerDown={lesen}
          onPointerMove={e => {
            if (e.pointerType === 'mouse' || e.buttons) lesen(e);
          }}
        >
          <defs>
            <pattern id={`hx-${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line y2="6" stroke="var(--bg)" strokeWidth="2.6" strokeOpacity=".42" />
            </pattern>
          </defs>
          {linien.map(v => (
            <line key={v} x1="0" x2={w} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
          ))}
          {lag.map((l, k) => {
            const unter = summe.map((_, i) => lag.slice(0, k).reduce((s, x) => s + (x.y[i] || 0), 0));
            const ober = unter.map((v, i) => v + (l.y[i] || 0));
            const d = flaeche(ober, unter);
            return (
              <g key={l.n + k}>
                <path d={d} fill={`var(${l.f})`} />
                {l.schraffur && <path d={d} fill={`url(#hx-${id})`} />}
              </g>
            );
          })}
          {o.band && !lag.length && <path d={flaeche(o.band.oben, o.band.unten)} fill="var(--sky)" fillOpacity=".45" />}
          {o.band && lag.length > 0 && (
            <>
              <path
                d={flaeche(
                  o.band.oben.map((v, i) => Math.max(v, summe[i]!)),
                  summe,
                )}
                fill="var(--sky)"
                fillOpacity=".42"
              />
              <path
                d={flaeche(
                  summe,
                  o.band.unten.map((v, i) => Math.min(v, summe[i]!)),
                )}
                fill="var(--bg)"
                fillOpacity=".5"
              />
              {[o.band.oben, o.band.unten].map((y, i) => (
                <path
                  key={i}
                  d={`M${P(y).join('L')}`}
                  fill="none"
                  stroke="var(--ink)"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
              ))}
            </>
          )}
          {lag.length > 0 && (
            <path
              d={`M${P(summe).join('L')}`}
              fill="none"
              stroke="var(--ink)"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          )}
          {serien.map(s => (
            <path
              key={s.n}
              d={`M${P(s.y, s.x0).join('L')}`}
              fill="none"
              stroke={`var(${s.f})`}
              strokeWidth={s.w || 2.8}
              strokeDasharray={s.d || undefined}
              strokeLinejoin="round"
            />
          ))}
          {!!o.wunsch && (
            <>
              <line x1="0" x2={w} y1={Y(o.wunsch)} y2={Y(o.wunsch)} stroke="var(--ab)" strokeWidth="2" />
              <text
                x={o.rechts ? 0 : w}
                y={Y(o.wunsch) - 5}
                textAnchor={o.rechts ? 'start' : 'end'}
                {...halo}
                style={{ fill: 'var(--ab)' }}
              >
                Wunsch {eur(o.wunsch)}
              </text>
            </>
          )}
          {linien
            .filter(v => !o.wunsch || Math.abs(Y(v) - Y(o.wunsch)) > 15)
            .map(v => (
              <text key={v} x={o.rechts ? w : 0} y={Y(v) - 4} textAnchor={o.rechts ? 'end' : 'start'} {...halo}>
                {o.monat ? `${nf(v)} €` : v >= 1e6 ? `${nf(v / 1e6, 1)} Mio.` : `${nf(v / 1e3, 1)} T€`}
              </text>
            ))}
          {bandTeile}
          {(o.marken ?? []).map(m => (
            <g key={m.t}>
              <line x1={X(m.x)} x2={X(m.x)} y1={t} y2={h - b} stroke="var(--ab)" strokeWidth="1.5" />
              <text x={X(m.x) + 5} y={t + 9} {...halo} style={{ fill: 'var(--ab)' }}>
                {m.t}
              </text>
            </g>
          ))}
          <line x1="0" x2={w} y1={h - b} y2={h - b} stroke="var(--edge)" />
          {xs.map((a, i) => (
            <text key={a} x={X(a)} y={h - 6} textAnchor={i ? (i === xs.length - 1 ? 'end' : 'middle') : 'start'}>
              {a}
              {i ? '' : ' Jahre'}
            </text>
          ))}
          {bei != null && (
            <line
              y1={t}
              y2={h - b}
              x1={X(bei + (o.stufen ? 0.5 : 0))}
              x2={X(bei + (o.stufen ? 0.5 : 0))}
              stroke="var(--ink)"
              strokeDasharray="3 3"
            />
          )}
        </svg>
      )}
      <figcaption aria-live="polite">{bei != null ? `Mit ${bei}: ${teileBei(bei)}` : tippText}</figcaption>
      <ul className="nurlesen">
        {stuetzen.map(a => (
          <li key={a}>
            Mit {a}: {teileBei(a)}
          </li>
        ))}
      </ul>
    </figure>
  );
}

export const Legende = ({ liste }: { liste: { n: string; f: string; d?: string; linie?: boolean }[] }) => (
  <div className="ml">
    {liste.map(x => (
      <span key={x.n}>
        {x.linie ? (
          <svg className="sw" viewBox="0 0 26 8" aria-hidden="true">
            <line x1="0" x2="26" y1="4" y2="4" stroke={`var(${x.f})`} strokeDasharray={x.d || undefined} />
          </svg>
        ) : (
          <i style={{ background: `var(${x.f})` }} />
        )}
        {x.n}
      </span>
    ))}
  </div>
);
