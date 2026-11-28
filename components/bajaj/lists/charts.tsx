'use client';
// Small, dependency-free SVG charts for the Bajaj list pages (fixed aspect, sized for their cards).
import { useState } from 'react';
import { fmt } from '@/lib/client';

const C = { navy: '#2D3688', red: '#D33A35', pale: '#B9C2EA', mist: '#E9ECF7', line: '#E3E7F1', ink: '#161C46', mute: '#7A84A8' };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monLabel = (ym: string) => `${MON[Number(ym.slice(5, 7)) - 1] ?? ym} ${ym.slice(2, 4)}`;
/** axis max with 4 round quarter ticks */
const niceMax = (v: number) => { const raw = Math.max(1, v) / 4, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; const st = ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10].find(x => x >= m) ?? 10) * p; return Math.max(4, st * 4); };

/** labelled sparkline on a shared month axis */
export function MonthSpark({ v, months, unit = 'containers', h = 44 }: { v: number[]; months: string[]; unit?: string; h?: number }) {
  const [hov, setHov] = useState<number | null>(null);
  if (!months.length) return <div className="text-[12px] text-mute" style={{ height: h + 18 }}>No dated work orders</div>;
  const W = 240, max = Math.max(1, ...v), step = v.length > 1 ? W / (v.length - 1) : 0;
  const pts = v.map((y, i) => [i * step, h - 3 - (y / max) * (h - 8)]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const peak = v.indexOf(max), sel = hov ?? peak;
  return <div>
    <div className="flex items-baseline justify-between text-[11px] text-mute mb-1"><span className="lbl !text-[10px]">{unit} by month</span><span className="tabular-nums"><b className="text-ink">{fmt(v[sel])}</b> · {monLabel(months[sel])}</span></div>
    <svg viewBox={`-2 0 ${W + 4} ${h}`} preserveAspectRatio="none" className="w-full block" style={{ height: h }} onMouseLeave={() => setHov(null)} role="img" aria-label={`${unit} by month, peak ${fmt(max)} in ${monLabel(months[peak])}`}>
      <rect x={-2} y={h - 1} width={W + 4} height={1} fill={C.line} />
      {v.length > 1 && <path d={`${line}L${W},${h - 1}L0,${h - 1}Z`} fill={C.navy} opacity={0.08} />}
      {v.length > 1 && <path d={line} fill="none" stroke={C.navy} strokeWidth={1.8} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
      {pts.map(([x], i) => <rect key={i} x={x - step / 2} y={0} width={Math.max(step, 4)} height={h} fill="transparent" onMouseEnter={() => setHov(i)} />)}
      <line x1={pts[sel][0]} x2={pts[sel][0]} y1={0} y2={h} stroke={C.pale} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
    </svg>
    <div className="flex justify-between text-[10.5px] text-mute mt-1 tabular-nums">{[0, Math.floor((months.length - 1) / 2), months.length - 1].filter((x, i, a) => a.indexOf(x) === i).map(i => <span key={i}>{monLabel(months[i])}</span>)}</div>
  </div>;
}

/** Pareto: bars (count) + distinct cumulative-% line on a right axis */
export function Pareto({ data, height = 300 }: { data: { label: string; v: number; cum: number }[]; height?: number }) {
  const [hov, setHov] = useState<number | null>(null);
  const W = 720, H = height, top = 24, left = 40, right = 44, ch = H - top - 66, cw = W - left - right;
  const max = niceMax(Math.max(1, ...data.map(d => d.v))), step = cw / Math.max(1, data.length), bw = Math.min(54, step * 0.62);
  const X = (i: number) => left + i * step + step / 2, Y = (v: number) => top + ch - (v / max) * ch, YP = (p: number) => top + ch - (p / 100) * ch;
  const wrap = (s: string) => { const w = s.split(/\s+/); const a: string[] = ['']; w.forEach(x => { if ((a[a.length - 1] + ' ' + x).trim().length > 13 && a[a.length - 1]) a.push(x); else a[a.length - 1] = (a[a.length - 1] + ' ' + x).trim(); }); return a.slice(0, 3); };
  return <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Buffer reasons Pareto chart" onMouseLeave={() => setHov(null)}>
    {[0, 1, 2, 3, 4].map(i => <g key={i}><rect x={left} y={top + ch - (ch * i) / 4} width={cw} height={1} fill={C.line} />
      <text x={left - 8} y={top + ch - (ch * i) / 4 + 4} fontSize={11} textAnchor="end" fill={C.mute}>{fmt((max * i) / 4)}</text>
      <text x={W - right + 8} y={top + ch - (ch * i) / 4 + 4} fontSize={11} fill={C.red}>{i * 25}%</text></g>)}
    {data.map((d, i) => <g key={d.label} onMouseEnter={() => setHov(i)}>
      <rect x={left + i * step} y={top} width={step} height={ch} fill={hov === i ? 'rgba(233,236,247,.6)' : 'transparent'} />
      <rect className="bar-y" style={{ animationDelay: `${i * 40}ms` }} x={X(i) - bw / 2} y={Y(d.v)} width={bw} height={Math.max(1, top + ch - Y(d.v))} rx={3} fill={C.navy} />
      <text x={X(i)} y={Y(d.v) - 6} fontSize={11.5} fontWeight={700} textAnchor="middle" fill={C.ink} stroke="#fff" strokeWidth={3} paintOrder="stroke">{fmt(d.v)}</text>
      {wrap(d.label).map((l, k) => <text key={k} x={X(i)} y={top + ch + 17 + k * 13.5} fontSize={11} textAnchor="middle" fill={hov === i ? C.ink : C.mute}>{l}</text>)}
    </g>)}
    <path d={data.map((d, i) => `${i ? 'L' : 'M'}${X(i)},${YP(d.cum)}`).join('')} fill="none" stroke={C.red} strokeWidth={2.5} strokeLinejoin="round" pointerEvents="none" />
    {data.map((d, i) => <circle key={i} cx={X(i)} cy={YP(d.cum)} r={hov === i ? 5.5 : 4} fill="#fff" stroke={C.red} strokeWidth={2} pointerEvents="none" />)}
    {hov != null && data[hov] && <g pointerEvents="none"><rect x={Math.min(W - 186, Math.max(4, X(hov) - 90))} y={2} width={180} height={40} rx={8} fill={C.ink} opacity={0.96} />
      <text x={Math.min(W - 186, Math.max(4, X(hov) - 90)) + 10} y={18} fontSize={11.5} fontWeight={700} fill="#fff">{data[hov].label.slice(0, 26)}</text>
      <text x={Math.min(W - 186, Math.max(4, X(hov) - 90)) + 10} y={34} fontSize={11} fill="#E9ECF7">{fmt(data[hov].v)} stays · cumulative {fmt(data[hov].cum, 0)}%</text></g>}
  </svg>;
}

/** histogram with labelled bins and a median marker */
export function Hist({ bins, median, height = 300, unit = 'd' }: { bins: { from: number; to: number | null; n: number }[]; median: number | null; height?: number; unit?: string }) {
  const [hov, setHov] = useState<number | null>(null);
  const W = 460, H = height, top = 22, left = 40, ch = H - top - 40, cw = W - left - 8;
  const max = niceMax(Math.max(1, ...bins.map(b => b.n))), step = cw / bins.length, bw = step * 0.78;
  const lab = (b: { from: number; to: number | null }) => (b.to == null ? `${b.from}+` : b.to - b.from === 1 ? `${b.from}` : `${b.from}–${b.to - 1}`);
  const mi = median == null ? -1 : bins.findIndex(b => median >= b.from && (b.to == null || median < b.to));
  return <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Distribution of days" onMouseLeave={() => setHov(null)}>
    {[0, 1, 2, 3, 4].map(i => <g key={i}><rect x={left} y={top + ch - (ch * i) / 4} width={cw} height={1} fill={C.line} /><text x={left - 6} y={top + ch - (ch * i) / 4 + 4} fontSize={11} textAnchor="end" fill={C.mute}>{fmt((max * i) / 4)}</text></g>)}
    {mi >= 0 && (() => { const mx = left + mi * step + step / 2, lx = mx + (mi < bins.length / 2 ? 1 : -1) * (step * 0.55), anchor = mi < bins.length / 2 ? 'start' : 'end'; return <g pointerEvents="none"><line x1={mx} x2={mx} y1={top} y2={top + ch} stroke={C.red} strokeDasharray="4 3" strokeWidth={1.5} />
      <text x={lx} y={top + ch * 0.42} fontSize={11.5} fontWeight={700} fill={C.red} textAnchor={anchor} stroke="#fff" strokeWidth={4} paintOrder="stroke">median {median} {unit}</text></g>; })()}
    {bins.map((b, i) => { const h = (b.n / max) * ch, x = left + i * step + (step - bw) / 2; return <g key={i} onMouseEnter={() => setHov(i)}>
      <rect x={left + i * step} y={top} width={step} height={ch} fill={hov === i ? 'rgba(233,236,247,.6)' : 'transparent'} />
      <rect className="bar-y" style={{ animationDelay: `${i * 40}ms` }} x={x} y={top + ch - h} width={bw} height={Math.max(b.n ? 2 : 0, h)} rx={3} fill={b.to == null || b.from >= 30 ? C.red : C.navy} />
      {(b.n > 0) && <text x={x + bw / 2} y={top + ch - h - 5} fontSize={11} fontWeight={700} textAnchor="middle" fill={C.ink} stroke="#fff" strokeWidth={3} paintOrder="stroke">{fmt(b.n)}</text>}
      <text x={left + i * step + step / 2} y={top + ch + 17} fontSize={11} textAnchor="middle" fill={C.mute}>{lab(b)}</text>
    </g>; })}
    <text x={left + cw / 2} y={H - 4} fontSize={11} textAnchor="middle" fill={C.mute}>days in buffer</text>
  </svg>;
}

/** horizontal bar list capped at `cap` rows (Links BarList look) */
export function Bars({ rows, fmtv = (v: number) => fmt(v), cap = 8, onAll }: { rows?: { label: string; v: number }[]; fmtv?: (v: number) => string; cap?: number; onAll?: () => void }) {
  if (!rows) return <div className="space-y-3">{Array.from({ length: cap }, (_, i) => <div key={i} className="skel h-6" />)}</div>;
  if (!rows.length) return <p className="text-mute text-sm py-6 text-center">No rows for the current filters.</p>;
  const m = Math.max(1, ...rows.map(r => r.v)), view = rows.slice(0, cap);
  return <div className="space-y-2.5">{view.map((r, i) => <div key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 items-center text-[13px]">
    <span className="truncate" title={r.label}>{r.label}</span><span className="font-bold tabular-nums">{fmtv(r.v)}</span>
    <span className="col-span-2 h-2 rounded-full bg-mist"><span className="block h-full rounded-full bar-x" style={{ width: `${Math.max(1, (r.v / m) * 100)}%`, background: i === 0 ? C.red : C.navy, animationDelay: `${i * 50}ms` }} /></span>
  </div>)}
    {rows.length > cap && onAll && <button onClick={onAll} className="text-[12.5px] font-bold text-navy hover:underline">View all {rows.length} →</button>}
  </div>;
}
