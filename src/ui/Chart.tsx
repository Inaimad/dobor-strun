// Wykres równowagi naciągu: słupki pogrupowane według strun, po jednym na konfigurację.
// Jedna oś Y; podziałka opisana jednocześnie w lbs i kg (to ta sama wielkość, inna jednostka).
import { useEffect, useRef, useState } from 'preact/hooks';
import { fmtKg, fmtLbs, num } from '../core/format';
import { nameFromMidi } from '../core/notes';
import { lbsToKg } from '../core/units';

export interface ChartSeries {
  name: string;
  color: string; // zmienna CSS, np. var(--series-1)
  tensions: Array<number | null>;
  notes: number[];
}

function niceStep(max: number): number {
  const raw = max / 5;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

export function TensionChart({ series, title }: { series: ChartSeries[]; title: string }) {
  const [hover, setHover] = useState<{ s: number; i: number } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(720);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBoxW(Math.max(280, Math.round(el.getBoundingClientRect().width)));
    measure();
    if (typeof ResizeObserver === 'undefined') {
      addEventListener('resize', measure);
      return () => removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = Math.max(0, ...series.map((s) => s.tensions.length));
  const maxT = Math.max(5, ...series.flatMap((s) => s.tensions.filter((t): t is number => t !== null)));
  const step = niceStep(maxT * 1.08);
  const yMax = Math.ceil((maxT * 1.08) / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= yMax + 1e-9; v += step) ticks.push(v);

  // Rysujemy w rzeczywistych pikselach kontenera, żeby tekst nie malał na telefonie.
  const W = boxW;
  const narrow = W < 520;
  const H = narrow ? 260 : 300;
  const padL = narrow ? 62 : 80;
  const padR = 12;
  const padT = 12;
  const padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const groupW = plotW / Math.max(n, 1);
  const k = series.length;
  const gap = 2;
  const barW = Math.max(4, Math.min(28, (groupW * 0.72 - gap * (k - 1)) / Math.max(k, 1)));
  const y = (v: number) => padT + plotH - (v / yMax) * plotH;

  const tip = hover ? { s: series[hover.s], i: hover.i, t: series[hover.s].tensions[hover.i] } : null;

  return (
    <figure class="chart viz-root">
      <figcaption class="chart-title">{title}</figcaption>
      <ul class="legend" aria-label="Legenda">
        {series.map((s) => (
          <li>
            <span class="swatch" style={{ background: s.color }} aria-hidden="true" />
            {s.name}
          </li>
        ))}
      </ul>
      <div class="chart-box" ref={boxRef}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="group" aria-label={title} preserveAspectRatio="xMidYMid meet">
          {ticks.map((v) => (
            <g class="tick">
              <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} class={v === 0 ? 'axis' : 'grid'} />
              <text x={padL - 8} y={y(v) - 2} text-anchor="end" class="tick-lbs">
                {num(v, step < 1 ? 1 : 0)} lbs
              </text>
              <text x={padL - 8} y={y(v) + 11} text-anchor="end" class="tick-kg">
                {num(lbsToKg(v), 1)} kg
              </text>
            </g>
          ))}
          {Array.from({ length: n }, (_, i) => {
            const gx = padL + i * groupW + (groupW - (k * barW + (k - 1) * gap)) / 2;
            return (
              <g>
                {series.map((s, si) => {
                  const t = s.tensions[i];
                  if (t === null || t === undefined) return null;
                  const x = gx + si * (barW + gap);
                  const top = y(t);
                  const h = Math.max(1, y(0) - top);
                  const r = Math.min(4, barW / 2, h);
                  // zaokrąglony tylko koniec z danymi (góra), podstawa prosta
                  const d = `M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${y(0)} Z`;
                  const label = `${s.name}, struna ${i + 1} (${nameFromMidi(s.notes[i])}): ${fmtLbs(t)}, ${fmtKg(t)}`;
                  const on = hover && hover.s === si && hover.i === i;
                  return (
                    <g
                      class={`bar ${on ? 'on' : ''}`}
                      tabindex={0}
                      role="img"
                      aria-label={label}
                      onMouseEnter={() => setHover({ s: si, i })}
                      onClick={() => setHover({ s: si, i })}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover({ s: si, i })}
                      onBlur={() => setHover(null)}
                    >
                      {/* większe pole trafienia niż sam słupek */}
                      <rect x={x - gap / 2} y={padT} width={barW + gap} height={plotH} fill="transparent" />
                      <path d={d} style={{ fill: s.color }} />
                    </g>
                  );
                })}
                <text x={padL + i * groupW + groupW / 2} y={H - padB + 16} text-anchor="middle" class="xlab">
                  {narrow ? i + 1 : `Struna ${i + 1}`}
                </text>
              </g>
            );
          })}
        </svg>
        {tip && tip.t !== null && (
          <div
            class="tooltip"
            role="status"
            style={{
              left: `${((padL + tip.i * groupW + groupW / 2) / W) * 100}%`,
              top: `${(y(tip.t) / H) * 100}%`,
            }}
          >
            <strong>{tip.s.name}</strong>
            <span>
              Struna {tip.i + 1} · {nameFromMidi(tip.s.notes[tip.i])}
            </span>
            <span>
              {fmtLbs(tip.t)} / {fmtKg(tip.t)}
            </span>
          </div>
        )}
      </div>
      {narrow && <p class="small muted">Oś pozioma: numer struny (1 = najcieńsza).</p>}
    </figure>
  );
}
