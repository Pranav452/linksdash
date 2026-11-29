'use client';
import { Card } from '@/components/ui';
import { RouteMap } from '@/components/lazy';
import type { F } from './WOFile';
import { WTile, Chip, Est, KV, SrcBadge, Empty, FlagIcon, ToOrder, sd, dd, dShort, dLong, fmt, type SrcKind } from './parts';

const STRIP = ['doGiven', 'pickup', 'reported', 'gatedIn', 'departure', 'arrival'];

export function RouteCard({ f, title = 'Route', className = '' }: { f: F; title?: string; className?: string }) {
  const ln = f.lane;
  return <Card title={title} className={`h-full flex flex-col ${className}`} right={ln && <span className="text-[12px] text-mute whitespace-nowrap">{ln.hubName ? `via ${ln.hubName}` : 'direct'} · {fmt(ln.km)} km</span>}>
    {ln ? <>
      <RouteMap route={ln.wp} progress={f.seaProgress} labels={[{ code: 'INNSA', at: [18.95, 72.95], name: 'Nhava Sheva' }, ...(ln.hubAt ? [{ code: ln.hub!, at: ln.hubAt, hub: true, name: ln.hubName ?? undefined }] : []), { code: ln.code, at: [ln.lat, ln.lon], name: ln.name }]} />
      <p className="text-[11.5px] text-mute mt-2">{f.status === 'In transit' ? <>Position interpolated along the sea lane between departure and ETA <Est tip="Not an AIS fix: position = lane point at the elapsed share of (ETA − ATD)." /></> : f.status === 'Arrived' ? 'Voyage completed on this lane.' : 'Not yet departed — the full lane is shown.'}</p>
    </> : <Empty icon="info" className="flex-1 grid place-content-center" title="Port of discharge not on the sheet" body={`The work-order row has no recognised discharge port${f.portRaw ? ` ("${f.portRaw}")` : ''}, so the sea lane cannot be drawn.`} />}
  </Card>;
}

export function OverviewTab({ f, go }: { f: F; go: (t: 'milestones') => void }) {
  const k = f.kpi;
  const laneRef = k.transit.laneMed ?? k.transit.typical;
  const tDelta = k.transit.days != null && laneRef != null ? k.transit.days - laneRef : null;
  const co2Delta = k.co2.perTeu != null && k.co2.laneAvgPerTeu ? (100 * (k.co2.perTeu - k.co2.laneAvgPerTeu)) / k.co2.laneAvgPerTeu : null;
  const strip = STRIP.map(key => f.milestones.find(m => m.key === key)).filter(Boolean) as F['milestones'];
  return <div className="space-y-4">
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
      <WTile first label="Quantity" value={f.qty != null ? fmt(f.qty) : '—'} unit={f.qty != null ? (f.category === 'parts' ? 'pcs' : 'units') : undefined} sub={[f.packState, f.model ?? f.veh].filter(Boolean).join(' · ') || 'not on sheet yet'} />
      <WTile label="Containers" value={f.nContainers || f.ctype ? `${fmt(f.nContainers)} × ${f.ctype ?? '—'}` : '—'} sub={f.nContainers || f.ctype ? (f.ctype === 'LCL' ? 'groupage (LCL)' : `${fmt(f.teu)} TEU`) : 'not on sheet yet'} delay={40} />
      <WTile label="Transit" hint="Departure to arrival; compared with the median of sheet-dated voyages on this lane (or the published lane transit)" value={dd(k.transit.days)}
        badge={k.transit.est ? (k.transit.days != null ? <Est tip={f.prov.eta?.method ?? 'Arrival date is estimated'} className="" /> : undefined) : tDelta != null ? <Chip tone={tDelta > 1 ? 'late' : tDelta < -1 ? 'early' : 'on'}>{sd(tDelta)}</Chip> : undefined}
        sub={laneRef != null ? `${k.transit.laneMed != null ? 'lane median' : 'lane typical'} ${dd(laneRef)}` : 'no lane benchmark'} delay={80} />
      <WTile label="ETD slip" hint="Current ETD minus the ETD given with the D/O" value={sd(k.slip.days)} tone={k.slip.days != null && k.slip.days > 2 ? 'bad' : undefined}
        badge={k.slip.laneMed != null && k.slip.days != null ? <Chip tone="mute" title="Median slip on this lane">lane {sd(k.slip.laneMed)}</Chip> : undefined}
        sub={k.slip.planned && k.slip.current ? `${dShort(k.slip.planned)} → ${dShort(k.slip.current)}` : k.slip.planned ? `ETD at D/O ${dShort(k.slip.planned)}` : k.slip.current ? `current ETD ${dShort(k.slip.current)}` : 'ETDs not on sheet'} delay={120} />
      <WTile label="Cut-off" hint="Gated-in date against the terminal gate cut-off" value={k.cutoff.status === 'Unknown' ? '—' : k.cutoff.status} tone={k.cutoff.status === 'Late' ? 'bad' : k.cutoff.status === 'On time' ? 'ok' : undefined}
        badge={k.cutoff.days != null ? <Chip tone={k.cutoff.days > 0 ? 'late' : 'early'}>{sd(k.cutoff.days)}</Chip> : undefined}
        sub={k.cutoff.status === 'Unknown' ? 'not gated in yet' : k.cutoff.laneOnTimePct != null ? `lane on time ${fmt(k.cutoff.laneOnTimePct)}%` : 'no lane benchmark'} delay={160} />
      <WTile label="CO2e" value={k.co2.kg != null ? fmt(k.co2.kg / 1000, 2) : '—'} unit={k.co2.kg != null ? 't' : undefined} est={k.co2.kg != null ? k.co2.method : undefined}
        badge={co2Delta != null ? <Chip tone={co2Delta > 5 ? 'late' : co2Delta < -5 ? 'early' : 'on'} title="Per TEU vs lane average">{co2Delta > 0 ? '+' : '−'}{fmt(Math.abs(co2Delta))}%/TEU</Chip> : undefined}
        sub={k.co2.kg != null ? (k.co2.laneAvgPerTeu ? `lane ${fmt(k.co2.laneAvgPerTeu)} kg/TEU` : 'no lane average') : 'No weight estimate'} delay={200} />
    </div>

    <Card title="Milestones" right={<button onClick={() => go('milestones')} className="text-[12.5px] font-bold text-navy hover:underline whitespace-nowrap">Full timeline →</button>}>
      <ol className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-y-4">
        {strip.map((m, i) => { const date = m.actual ?? m.planned; const done = m.state === 'done';
          return <li key={m.key} className="relative min-w-0 pr-3">
            <div className="flex items-center"><span className={`w-3.5 h-3.5 rounded-full border-[3px] shrink-0 z-10 ${done ? (m.actualEst ? 'bg-[#E0A030] border-[#E0A030]' : m.tone === 'late' ? 'bg-red border-red' : 'bg-navy border-navy') : 'bg-white border-pale'}`} />
              {i < strip.length - 1 && <span className={`flex-1 h-0.5 ml-1 ${done ? 'bg-navy' : 'bg-mist'}`} />}</div>
            <div className={`text-[12.5px] mt-2 line-clamp-2 xl:line-clamp-none xl:truncate leading-snug ${done ? 'font-bold' : 'text-mute'}`} title={m.label}>{m.label}</div>
            <div className="text-[12px] text-mute tabular-nums mt-0.5 flex items-center gap-1 min-h-[20px]">{date ? <>{dShort(date)}{!m.actual && <span>· {m.plannedLabel ?? 'plan'}</span>}{m.actualEst && <Est tip="Arrival assumed on ETA once the ETA has passed" />}</> : m.state === 'missing' ? 'not on sheet' : m.state === 'plan' ? 'planned' : 'pending'}</div>
            <div className="mt-1 min-h-[20px]">{m.chip && <Chip tone={m.tone}>{m.chip}</Chip>}</div>
          </li>; })}
      </ol>
    </Card>

    <div className="grid xl:grid-cols-3 gap-4 items-stretch">
      <RouteCard f={f} title={`Sea leg · Nhava Sheva → ${f.lane?.name ?? f.portRaw ?? 'port not on sheet'}`} className="xl:col-span-2" />
      <Card title="At a glance" className="h-full">
        <KV k={f.party?.toOrder ? 'Buyer' : 'Consignee'} v={f.party ? <span className="flex items-center justify-end gap-1.5 min-w-0">{f.party.toOrder && <ToOrder className="shrink-0" />}<FlagIcon country={f.party.country} className="shrink-0" /><span className="truncate" title={f.party.name}>{f.party.name}</span><SrcBadge s="erp" className="shrink-0" /></span> : null} />
        <KV k="Shipping line" v={f.line} /><KV k="Vessel / voyage" v={[f.vessel, f.voyage].filter(Boolean).join(' · ') ? <span className="flex items-center justify-end gap-1.5 min-w-0"><span className="truncate">{[f.vessel, f.voyage].filter(Boolean).join(' · ')}</span>{(f.prov.vessel?.source === 'erp' || f.prov.voyage?.source === 'erp') && <SrcBadge s="erp" method={(f.prov.vessel ?? f.prov.voyage)?.method} className="shrink-0" />}</span> : null} />
        <KV k="Booking" v={f.booking} mono copy={f.booking} /><KV k="BL no" v={f.bl ? <span className="inline-flex items-center gap-1.5">{f.bl}{f.prov.bl?.source === 'erp' && <SrcBadge s="erp" method={f.prov.bl.method} />}</span> : null} mono copy={f.bl} />
        <KV k="ETD" v={f.etd ? <span className="inline-flex items-center gap-1.5">{dLong(f.etd)}<SrcBadge s={f.prov.etd?.source as SrcKind} method={f.prov.etd?.method} /></span> : null} />
        <KV k="ETA" v={f.eta ? <span className="inline-flex items-center gap-1.5">{dLong(f.eta)}<SrcBadge s={f.prov.eta?.source as SrcKind} method={f.prov.eta?.method} /></span> : null} />
        <KV k="Plant · terminal" v={[f.plant, f.polGate].filter(Boolean).join(' · ') || null} /><KV k="Agent / transporter" v={[f.agent, f.transporter].filter(Boolean).join(' / ') || null} />
        <KV k="Clearance point" v={f.clearance} /><KV k="Line payment" v={f.payBucket === 'Not provided' ? null : f.payBucket} />
      </Card>
    </div>
  </div>;
}
