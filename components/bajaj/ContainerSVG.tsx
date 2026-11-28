'use client';
import { useMemo, useState } from 'react';
import { EST_TIP, modelColors, type LoadPlan, type LoadUnit } from './loadTypes';

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export function Est({ children }: { children: React.ReactNode }) {
  return <span title={EST_TIP} className="cursor-help underline decoration-dotted decoration-mute/60 underline-offset-2">{children} <span className="text-mute text-[10px] font-bold">est.</span></span>;
}
export function UtilBar({ label, v, tip }: { label: string; v: number; tip?: string }) {
  const p = Math.max(0, Math.min(1, v)) * 100;
  return <div title={tip ?? EST_TIP} className="min-w-0">
    <div className="flex justify-between text-[11px] font-bold text-ink"><span>{label}</span><span className="tabular-nums">{p.toFixed(1)}% <span className="text-mute">est.</span></span></div>
    <div className="h-[6px] rounded-full bg-mist overflow-hidden mt-1"><div className={`h-full rounded-full transition-[width] duration-300 ${p > 100 ? 'bg-red' : 'bg-navy'}`} style={{ width: `${Math.min(100, p)}%` }} /></div>
  </div>;
}
export function HazDiamond({ size = 34 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-label="Hazard class 9"><title>Class 9 — miscellaneous dangerous goods (vehicles / lithium batteries)</title>
    <rect x="6" y="6" width="28" height="28" transform="rotate(45 20 20)" fill="#fff" stroke="#161C46" strokeWidth="1.5" />
    {[0, 1, 2, 3, 4, 5, 6].map(i => <rect key={i} x={13 + i * 2} y="9" width="1" height="11" fill="#161C46" />)}
    <text x="20" y="31" textAnchor="middle" fontSize="9" fontWeight="700" fill="#161C46">9</text></svg>;
}
export function CheckBadge({ ok }: { ok: boolean }) {
  return <span title={ok ? 'ISO 6346 check digit valid' : 'ISO 6346 check digit does not match'} className={`inline-flex items-center justify-center w-[20px] h-[20px] rounded-full text-[12px] font-bold ${ok ? 'bg-okbg text-ok' : 'bg-badbg text-red'}`}>{ok ? '✓' : '✗'}</span>;
}

const NOUN: Record<string, string> = { bike: 'crates', '3w': 'crates', crate: 'kit cases', parts: 'pallets' };
type Tip = { u: LoadUnit; x: number; y: number } | null;

/** Precise plan of the estimated load: top + side view at true scale, rows numbered from the front wall, metre ticks, fill. */
export default function ContainerSVG({ plan }: { plan: LoadPlan }) {
  const { inner, units } = plan;
  const colors = useMemo(() => modelColors(units), [units]);
  const [tip, setTip] = useState<Tip>(null);
  const W = 1000, padL = 46, padR = 46, s = (W - padL - padR) / inner.l;
  const topY = 34, topH = inner.w * s, gap = 58, sideY = topY + topH + gap, sideH = inner.h * s, H = sideY + sideH + 46;
  const rows = useMemo(() => [...new Set(units.map(u => u.x))].sort((a, b) => a - b), [units]);
  const tiers = Math.max(1, ...units.map(u => Math.round(u.z / Math.max(1, units[0]?.h ?? 1)) + 1));
  const usedL = units.length ? Math.max(...units.map(u => u.x + u.l)) - Math.min(...units.map(u => u.x)) : 0;
  const sortedTop = useMemo(() => [...units].sort((a, b) => a.z + a.h - (b.z + b.h)), [units]);
  const sortedSide = useMemo(() => [...units].sort((a, b) => b.y - a.y), [units]);
  const hover = (u: LoadUnit) => (e: React.MouseEvent) => { const r = (e.currentTarget.closest('svg') as SVGSVGElement).parentElement!.getBoundingClientRect(); setTip({ u, x: e.clientX - r.left, y: e.clientY - r.top }); };
  const rect = (u: LoadUnit, x: number, y: number, w: number, h: number, k: string) => <rect key={k + u.id} x={x + 0.6} y={y + 0.6} width={Math.max(1, w - 1.2)} height={Math.max(1, h - 1.2)} rx={2.5}
    fill={colors.get(u.model)} fillOpacity={tip?.u.id === u.id ? 0.95 : 0.72} stroke="#fff" strokeWidth={1} onMouseMove={hover(u)} onMouseLeave={() => setTip(null)} className="cursor-crosshair" />;
  const over = plan.cargoKg > plan.payloadKg;
  const ticks = Array.from({ length: Math.floor(inner.l / 1000) + 1 }, (_, i) => i);
  const kind = units[0]?.kind ?? 'crate';
  const validNo = /^[A-Z]{4}\d{7}$/.test(plan.containerNo);

  return <div className="min-w-0 rounded-[12px] border border-line bg-white p-3 sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-2">
      <div className="text-[12.5px] text-ink"><b>{plan.box}</b> <span className="text-mute">· inner {(inner.l / 1000).toFixed(2)} × {(inner.w / 1000).toFixed(2)} × {(inner.h / 1000).toFixed(2)} m · {units.length} {NOUN[kind]} in {rows.length} rows{tiers > 1 ? ` × ${tiers} tiers` : ''}</span></div>
      <div className="flex items-center gap-2 text-[12px] font-bold text-ink">
        {plan.haz && <HazDiamond size={26} />}
        <span className="font-[family-name:var(--font-mono)]">{plan.containerNo || 'Not provided'}</span>{validNo && <CheckBadge ok={plan.checkOk} />}
        <span className="text-mute font-normal">· Seal not provided</span>
      </div>
    </div>
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" role="img" aria-label={`Container plan: ${units.length} ${NOUN[kind]} in a ${plan.box}`}>
        <defs><pattern id="cs-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#E3E7F1" strokeWidth="2" /></pattern></defs>
        {/* top view */}
        <text x={padL} y={topY - 12} fontSize="11" fill="#7A84A8" fontWeight="700" letterSpacing=".06em">TOP VIEW</text>
        <text x={padL - 8} y={topY + topH / 2} fontSize="10" fill="#7A84A8" textAnchor="middle" transform={`rotate(-90 ${padL - 8} ${topY + topH / 2})`}>FRONT</text>
        <text x={W - padR + 10} y={topY + topH / 2} fontSize="10" fill="#D33A35" fontWeight="700" textAnchor="middle" transform={`rotate(90 ${W - padR + 10} ${topY + topH / 2})`}>DOORS</text>
        <rect x={padL} y={topY} width={inner.l * s} height={topH} fill="url(#cs-hatch)" stroke="#2D3688" strokeWidth={1.5} rx={2} />
        {sortedTop.map(u => rect(u, padL + u.x * s, topY + u.y * s, u.l * s, u.w * s, 't'))}
        <line x1={W - padR} y1={topY} x2={W - padR} y2={topY + topH} stroke="#D33A35" strokeWidth={3} />
        {rows.map((x, i) => <text key={x} x={padL + (x + (units.find(u => u.x === x)?.l ?? 0) / 2) * s} y={topY - 3} fontSize="9.5" fill="#7A84A8" textAnchor="middle">{rows.length <= 24 || i % 2 === 0 ? `R${i + 1}` : ''}</text>)}
        {/* loaded-length bracket */}
        {usedL > 0 && <g>
          <line x1={padL + Math.min(...units.map(u => u.x)) * s} x2={padL + (Math.min(...units.map(u => u.x)) + usedL) * s} y1={topY + topH + 14} y2={topY + topH + 14} stroke="#2D3688" strokeWidth={1.2} />
          {[Math.min(...units.map(u => u.x)), Math.min(...units.map(u => u.x)) + usedL].map(x => <line key={x} x1={padL + x * s} x2={padL + x * s} y1={topY + topH + 9} y2={topY + topH + 19} stroke="#2D3688" strokeWidth={1.2} />)}
          <text x={padL + (Math.min(...units.map(u => u.x)) + usedL / 2) * s} y={topY + topH + 32} fontSize="11" fill="#2D3688" fontWeight="700" textAnchor="middle">loaded length {(usedL / 1000).toFixed(2)} m of {(inner.l / 1000).toFixed(2)} m · est.</text>
        </g>}
        {/* side view */}
        <text x={padL} y={sideY - 12} fontSize="11" fill="#7A84A8" fontWeight="700" letterSpacing=".06em">SIDE VIEW</text>
        <rect x={padL} y={sideY} width={inner.l * s} height={sideH} fill="url(#cs-hatch)" stroke="#2D3688" strokeWidth={1.5} rx={2} />
        {sortedSide.map(u => rect(u, padL + u.x * s, sideY + sideH - (u.z + u.h) * s, u.l * s, u.h * s, 's'))}
        <line x1={W - padR} y1={sideY} x2={W - padR} y2={sideY + sideH} stroke="#D33A35" strokeWidth={3} />
        <line x1={padL - 14} x2={padL - 14} y1={sideY} y2={sideY + sideH} stroke="#7A84A8" strokeWidth={1} />
        <text x={padL - 18} y={sideY + sideH / 2} fontSize="10" fill="#7A84A8" textAnchor="middle" transform={`rotate(-90 ${padL - 18} ${sideY + sideH / 2})`}>{(inner.h / 1000).toFixed(2)} m</text>
        {/* metre ticks */}
        {ticks.map(m => <g key={m}><line x1={padL + m * 1000 * s} x2={padL + m * 1000 * s} y1={sideY + sideH} y2={sideY + sideH + (m % 5 === 0 ? 8 : 5)} stroke="#7A84A8" strokeWidth={1} />
          {(m % 2 === 0 || inner.l < 7000) && <text x={padL + m * 1000 * s} y={sideY + sideH + 20} fontSize="10" fill="#7A84A8" textAnchor="middle">{m} m</text>}</g>)}
      </svg>
      {tip && <div className="pointer-events-none absolute z-10 bg-deep text-white rounded-lg px-3 py-2 text-[12px] shadow-lg" style={{ left: tip.x + 12, top: tip.y + 12 }}>
        <div className="font-bold">{tip.u.model}</div>
        <div>{fmt(tip.u.l)} × {fmt(tip.u.w)} × {fmt(tip.u.h)} mm <span className="opacity-60">est.</span></div><div>{fmt(tip.u.kg)} kg <span className="opacity-60">est.</span></div>
      </div>}
    </div>
    <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-x-6 gap-y-3 mt-3 items-start">
      <UtilBar label="Volume used" v={plan.volUtil} /><UtilBar label="Payload used" v={plan.wtUtil} />
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {[...colors].map(([m, c]) => <span key={m} className="inline-flex items-center gap-1.5 text-[12px] text-ink"><i className="w-3 h-3 rounded-[3px] inline-block" style={{ background: c }} />{m} <span className="text-mute">× {units.filter(u => u.model === m).length}</span></span>)}
      </div>
    </div>
    <div className="flex flex-wrap gap-x-6 gap-y-1 mt-3 pt-3 border-t border-line text-[12px] text-ink">
      <span>Cargo <Est>{fmt(plan.cargoKg)} kg</Est> of {fmt(plan.payloadKg)} kg max payload{over && <b className="text-red"> · over payload</b>}</span>
      <span>Gross / VGM <Est>{fmt(plan.grossKg)} kg</Est> <span className="text-mute">(tare {fmt(plan.tareKg)} kg)</span></span>
    </div>
    {plan.note && <p className="text-[12px] text-mute mt-1.5">{plan.note.replace(/^Estimated layout: /, '')}</p>}
  </div>;
}
