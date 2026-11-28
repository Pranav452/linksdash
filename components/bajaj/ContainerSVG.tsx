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
    <div className="flex justify-between text-[11px] font-bold text-ink"><span>{label}</span><span>{p.toFixed(1)}% <span className="text-mute">est.</span></span></div>
    <div className="h-[6px] rounded-full bg-mist overflow-hidden mt-1"><div className={`h-full ${p > 100 ? 'bg-red' : 'bg-navy'}`} style={{ width: `${Math.min(100, p)}%` }} /></div>
  </div>;
}
export function HazDiamond({ size = 34 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-label="Hazard class 9"><title>Class 9 — miscellaneous dangerous goods (vehicles / lithium batteries)</title>
    <rect x="6" y="6" width="28" height="28" transform="rotate(45 20 20)" fill="#fff" stroke="#161C46" strokeWidth="1.5" />
    {[0, 1, 2, 3, 4, 5, 6].map(i => <rect key={i} x={13 + i * 2} y="9" width="1" height="11" fill="#161C46" transform="rotate(0)" />)}
    <text x="20" y="31" textAnchor="middle" fontSize="9" fontWeight="700" fill="#161C46">9</text></svg>;
}
export function CheckBadge({ ok }: { ok: boolean }) {
  return <span title={ok ? 'ISO 6346 check digit valid' : 'ISO 6346 check digit does not match'} className={`inline-flex items-center justify-center w-[20px] h-[20px] rounded-full text-[12px] font-bold ${ok ? 'bg-okbg text-ok' : 'bg-badbg text-red'}`}>{ok ? '✓' : '✗'}</span>;
}

type Tip = { u: LoadUnit; x: number; y: number } | null;
export default function ContainerSVG({ plan }: { plan: LoadPlan }) {
  const { inner, units } = plan;
  const colors = useMemo(() => modelColors(units), [units]);
  const [tip, setTip] = useState<Tip>(null);
  const W = 1000, pad = 20, s = (W - pad * 2) / inner.l;
  const topH = inner.w * s, sideH = inner.h * s, gap = 36;
  const H = pad + topH + gap + sideH + pad + 14;
  const ySide = pad + topH + gap;
  const sortedTop = [...units].sort((a, b) => a.z + a.h - (b.z + b.h));
  const sortedSide = [...units].sort((a, b) => b.y - a.y);
  const hover = (u: LoadUnit) => (e: React.MouseEvent) => { const r = (e.currentTarget.closest("svg") as SVGSVGElement).parentElement!.getBoundingClientRect(); setTip({ u, x: e.clientX - r.left, y: e.clientY - r.top }); };
  const rect = (u: LoadUnit, x: number, y: number, w: number, h: number) => <rect key={u.id} x={x} y={y} width={Math.max(1, w)} height={Math.max(1, h)} fill={colors.get(u.model)} fillOpacity={tip?.u.id === u.id ? 1 : 0.78} stroke="#fff" strokeWidth={0.8} onMouseMove={hover(u)} onMouseLeave={() => setTip(null)} />;
  const over = plan.cargoKg > plan.payloadKg;
  return <div className="min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
      <div className="flex items-center gap-2"><span className="lbl" title={EST_TIP}>Estimated layout</span><span className="text-[12px] text-mute">{plan.box} · inner {fmt(inner.l)}×{fmt(inner.w)}×{fmt(inner.h)} mm · {units.length} units</span></div>
      <div className="flex items-center gap-2 text-[12px] font-bold text-ink">
        {plan.haz && <HazDiamond size={28} />}
        <span className="font-mono">{plan.containerNo || '—'}</span>{plan.containerNo && <CheckBadge ok={plan.checkOk} />}
        <span className="text-mute font-normal">· Seal: not provided</span>
      </div>
    </div>
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" role="img" aria-label="Container top and side view">
        <text x={pad} y={pad - 6} fontSize="11" fill="#7A84A8" fontWeight="700">TOP VIEW</text>
        <text x={W - pad} y={pad - 6} fontSize="11" fill="#7A84A8" textAnchor="end">doors →</text>
        <rect x={pad} y={pad} width={inner.l * s} height={topH} fill="#F3F5FA" stroke="#2D3688" strokeWidth={1.5} />
        {sortedTop.map(u => rect(u, pad + u.x * s, pad + u.y * s, u.l * s, u.w * s))}
        <line x1={W - pad} y1={pad} x2={W - pad} y2={pad + topH} stroke="#D33A35" strokeWidth={3} />
        <text x={pad} y={ySide - 6} fontSize="11" fill="#7A84A8" fontWeight="700">SIDE VIEW</text>
        <rect x={pad} y={ySide} width={inner.l * s} height={sideH} fill="#F3F5FA" stroke="#2D3688" strokeWidth={1.5} />
        {sortedSide.map(u => rect(u, pad + u.x * s, ySide + sideH - (u.z + u.h) * s, u.l * s, u.h * s))}
        <line x1={W - pad} y1={ySide} x2={W - pad} y2={ySide + sideH} stroke="#D33A35" strokeWidth={3} />
        <text x={pad} y={H - 4} fontSize="10" fill="#7A84A8">0 m</text>
        <text x={W - pad} y={H - 4} fontSize="10" fill="#7A84A8" textAnchor="end">{(inner.l / 1000).toFixed(2)} m</text>
      </svg>
      {tip && <div className="pointer-events-none absolute z-10 bg-deep text-white rounded-lg px-3 py-2 text-[12px] shadow-lg" style={{ left: Math.min(tip.x + 12, 9999), top: tip.y + 12 }}>
        <div className="font-bold">{tip.u.model}</div><div className="opacity-80">{tip.u.kind}</div>
        <div>{fmt(tip.u.l)}×{fmt(tip.u.w)}×{fmt(tip.u.h)} mm <span className="opacity-60">est.</span></div><div>{fmt(tip.u.kg)} kg <span className="opacity-60">est.</span></div>
      </div>}
    </div>
    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
      {[...colors].map(([m, c]) => <span key={m} className="inline-flex items-center gap-1.5 text-[12px] text-ink"><i className="w-3 h-3 rounded-[3px] inline-block" style={{ background: c }} />{m} <span className="text-mute">×{units.filter(u => u.model === m).length}</span></span>)}
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4"><UtilBar label="Volume used" v={plan.volUtil} /><UtilBar label="Payload used" v={plan.wtUtil} /></div>
    <div className="flex flex-wrap gap-x-6 gap-y-1 mt-3 text-[12px] text-ink">
      <span>Cargo <Est>{fmt(plan.cargoKg)} kg</Est> / max payload {fmt(plan.payloadKg)} kg{over && <b className="text-red"> · over</b>}</span>
      <span>Gross <Est>{fmt(plan.grossKg)} kg</Est> (tare {fmt(plan.tareKg)} kg)</span>
      <span>VGM <Est>{fmt(plan.grossKg)} kg</Est></span>
    </div>
    {plan.note && <p className="text-[12px] text-mute mt-2">{plan.note}</p>}
  </div>;
}
