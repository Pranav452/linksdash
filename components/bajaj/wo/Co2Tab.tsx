'use client';
import { Card } from '@/components/ui';
import type { F } from './WOFile';
import { WTile, Chip, Est, KV, Empty, SrcBadge, fmt } from './parts';

export function Co2Tab({ f }: { f: F }) {
  const c = f.kpi.co2;
  if (c.kg == null) return <Card title="Carbon footprint"><Empty icon="info" title="No CO2e estimate for this work order" body={`CO2e is estimated from the packed cargo weight. ${f.model ?? f.veh ?? 'This model'} has no per-model packing data${f.qty ? '' : ' and the quantity is not on the sheet'}, so no weight — and therefore no emission — can be estimated without guessing.`} /></Card>;
  const d = c.perTeu != null && c.laneAvgPerTeu ? (100 * (c.perTeu - c.laneAvgPerTeu)) / c.laneAvgPerTeu : null;
  const bars: [string, number | null, string, string][] = [['This work order', c.perTeu, '#D33A35', `${fmt(f.teu)} TEU`], [`Lane average · ${f.lane?.name ?? 'same POD'}`, c.laneAvgPerTeu, '#2D3688', `${fmt(c.laneN)} WOs`], ['All Bajaj work orders', c.allAvgPerTeu, '#7A84A8', 'network']];
  const max = Math.max(1, ...bars.map(b => b[1] ?? 0));
  const eff = c.tkm ? (c.kg * 1000) / c.tkm : null;
  return <div className="space-y-4">
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
      <WTile first label="CO2e" value={fmt(c.kg / 1000, 2)} unit="t" est={c.method} sub={`${fmt(c.kg)} kg for the whole WO`} />
      <WTile label="Per TEU" value={c.perTeu != null ? fmt(c.perTeu) : '—'} unit="kg" badge={d != null ? <Chip tone={d > 5 ? 'late' : d < -5 ? 'early' : 'on'}>{d > 0 ? '+' : '−'}{fmt(Math.abs(d))}% vs lane</Chip> : undefined} sub={c.laneAvgPerTeu ? `lane avg ${fmt(c.laneAvgPerTeu)} kg` : 'no lane average'} delay={40} />
      <WTile label="Per unit shipped" value={c.perUnit != null ? fmt(c.perUnit, 1) : '—'} unit={c.perUnit != null ? 'kg' : undefined} sub={f.qty ? `${fmt(f.qty)} units` : 'quantity not on sheet'} delay={80} />
      <WTile label="Transport work" value={c.tkm != null ? fmt(c.tkm) : '—'} unit={c.tkm != null ? 't·km' : undefined} sub={c.distanceKm ? `${fmt(c.distanceKm)} km × ${fmt((f.est.kg ?? 0) / 1000, 1)} t` : 'distance unknown'} delay={120} />
    </div>
    <div className="grid xl:grid-cols-3 gap-4 items-stretch">
      <Card title="Intensity compared" className="xl:col-span-2 h-full" right={<span className="text-[12px] text-mute">kg CO2e per TEU · all estimated</span>}>
        <div className="space-y-5">{bars.map(([l, v, col, sub], i) => <div key={l}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]"><span className="min-w-0 truncate"><span className={i === 0 ? 'font-bold' : ''}>{l}</span> <span className="text-mute text-[12px]">· {sub}</span></span><b className="tabular-nums shrink-0">{v != null ? `${fmt(v)} kg` : '—'}</b></div>
          <div className="h-3 rounded-full bg-mist mt-1.5"><div className="h-full rounded-full bar-x" style={{ width: `${v != null ? Math.max(2, (v / max) * 100) : 0}%`, background: col, animationDelay: `${i * 80}ms` }} /></div>
        </div>)}</div>
        <p className="text-[12.5px] text-mute mt-5">Per-TEU intensity removes the effect of shipment size. Differences on the same lane come from cargo density (model and pack state) and from the share of the voyage on feeder vessels.</p>
      </Card>
      <Card title="Method" className="h-full flex flex-col">
        <KV k="Distance" v={c.distanceKm ? <span className="inline-flex items-center gap-1.5">{fmt(c.distanceKm)} km<SrcBadge s="reference" method="Along the published sea-route waypoints" /></span> : null} />
        <KV k="Cargo weight" v={f.est.kg != null ? <span className="inline-flex items-center gap-1">{fmt(f.est.kg / 1000, 1)} t<Est tip={f.est.method} /></span> : null} />
        <KV k="Mainline factor" v={`${c.factors.main} g / t·km`} /><KV k="Feeder factor" v={`${c.factors.feeder} g / t·km`} />
        <KV k="Effective intensity" v={eff != null ? `${fmt(eff, 1)} g / t·km` : null} />
        <p className="text-[12px] text-mute mt-auto pt-3 leading-relaxed">{c.method}</p>
      </Card>
    </div>
  </div>;
}
