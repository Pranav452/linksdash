'use client';
import { Card } from '@/components/ui';
import type { F } from './WOFile';
import { RouteCard } from './OverviewTab';
import { KV, SrcBadge, FlagIcon, Chip, fmt, dLong } from './parts';

/** value + ERP badge when the value was filled from the Links job file */
const withSrc = (v: string | null | undefined, s: { source: string; method: string } | null | undefined) => (v ? (s?.source === 'erp' ? <span className="flex items-center justify-end gap-1.5 min-w-0"><span className="truncate">{v}</span><SrcBadge s="erp" method={s.method || undefined} className="shrink-0" /></span> : v) : null);

export function RoutingTab({ f }: { f: F }) {
  const ln = f.lane, lv = f.live, b = f.bench.lane, jobs = f.erp?.jobs ?? [];
  return <div className="space-y-4">
    <div className="grid xl:grid-cols-3 gap-4 items-stretch">
      <RouteCard f={f} title="Sea lane" className="xl:col-span-2" />
      <Card title="Ports & lane" className="h-full flex flex-col">
        <KV k="Port of loading" v={<span className="inline-flex items-center gap-1.5"><FlagIcon country="India" />Nhava Sheva <span className="text-mute font-normal">INNSA</span></span>} />
        <KV k="POL terminal (gate)" v={f.polGate} /><KV k="Plant" v={f.plant} />
        <KV k="Port of discharge" v={ln ? <span className="inline-flex items-center gap-1.5"><FlagIcon country={ln.country} />{ln.name} <span className="text-mute font-normal">{ln.code}</span></span> : f.portRaw} />
        <KV k="Destination country" v={f.country} />
        <KV k="Lane distance" v={ln ? <span className="inline-flex items-center gap-1.5">{fmt(ln.km)} km<SrcBadge s="reference" method="Great-circle sum along published sea-route waypoints" /></span> : null} />
        <KV k="Typical transit" v={ln ? <span className="inline-flex items-center gap-1.5">{ln.transit} days<SrcBadge s="reference" method={`Published typical port-to-port transit Nhava Sheva → ${ln.name}. ${ln.note}`} /></span> : null} />
        <KV k="Transshipment hub" v={ln ? <span title={ln.note}>{ln.hubName ?? 'Direct service'}</span> : null} hint={ln?.note} />
        <KV k="Work orders on this lane" v={b ? fmt(b.n) : null} />
        <KV k="Lane median transit" v={b?.transitSheet.med != null && b.transitSheet.n >= 3 ? <span title={`Median ETD→ETA of ${b.transitSheet.n} work orders with a sheet or carrier ETA`}>{fmt(b.transitSheet.med)} days <span className="text-mute font-normal">n {b.transitSheet.n}</span></span> : b ? <span className="text-mute font-normal italic">Too few dated arrivals</span> : null} />
        <KV k="Buffer-stay rate on lane" v={b ? `${fmt(b.bufferPct)}%` : null} />
      </Card>
    </div>
    <div className={`grid gap-4 items-stretch ${lv ? 'xl:grid-cols-3 md:grid-cols-2' : 'md:grid-cols-2'}`}>
      <Card title="Carrier & vessel" className="h-full">
        <KV k="Shipping line" v={f.line} /><KV k="Vessel" v={withSrc(f.vessel, f.prov.vessel)} /><KV k="Voyage" v={withSrc(f.voyage, f.prov.voyage)} mono />
        <KV k="Forwarding agent" v={f.agent} /><KV k="Transporter (to port)" v={f.transporter} /><KV k="Clearance point" v={f.clearance} />
        <KV k="ETD" v={f.etd ? <span className="inline-flex items-center gap-1.5">{dLong(f.etd)}<SrcBadge s={f.prov.etd?.source as 'sheet'} method={f.prov.etd?.method} /></span> : null} />
        <KV k="Sailed (ATD)" v={f.atd ? <span className="inline-flex items-center gap-1.5">{dLong(f.atd)}<SrcBadge s={f.prov.atd?.source as 'sheet'} method={f.prov.atd?.method} /></span> : null} />
      </Card>
      <Card title="References" className="h-full">
        <KV k="Booking no" v={f.booking} mono copy={f.booking} /><KV k="Bill of lading" v={withSrc(f.bl, f.prov.bl)} mono copy={f.bl} />
        <KV k="House BL" v={withSrc(f.hbl, f.prov.hbl ?? (f.erp?.hbl ? { source: 'erp', method: '' } : null))} mono copy={f.hbl} />
        <KV k={jobs.length > 1 ? `Links jobs (${jobs.length})` : 'Links job'} v={jobs.length ? <span className="flex items-center justify-end gap-1.5 min-w-0"><span className="truncate" title={jobs.join(', ')}>{jobs[0]}{jobs.length > 1 && <span className="text-mute font-normal"> +{jobs.length - 1}</span>}</span><SrcBadge s="erp" className="shrink-0" /></span> : null} mono copy={jobs.join(', ') || null} />
        <KV k="Shipping bill" v={f.sb ? `${f.sb}${f.sbDate ? ' · ' + dLong(f.sbDate) : ''}` : null} mono copy={f.sb} />
        {!(f.ffJob && jobs.includes(f.ffJob)) && <KV k="Freight-forwarder job" v={f.ffJob} mono copy={f.ffJob} />}<KV k="Purchase order" v={f.po} mono copy={f.po} />
        <KV k="Letter of credit" v={f.lc} mono copy={f.lc} />
      </Card>
      {lv && <Card title="Carrier live status" className="h-full flex flex-col md:col-span-2 xl:col-span-1" right={<SrcBadge s="carrier-live" method={`${lv.provider} public tracking, checked ${lv.fetchedAt.slice(0, 16).replace('T', ' ')}`} />}>
        <div className="flex items-center gap-3"><span className="w-10 h-10 rounded-full bg-okbg text-ok grid place-items-center shrink-0"><span className="w-2.5 h-2.5 rounded-full bg-ok live" /></span>
          <div className="min-w-0"><div className="font-bold text-[16px] truncate">{lv.status}</div><div className="text-[12.5px] text-mute truncate">{lv.pod || 'Location not published'}</div></div></div>
        <div className="mt-4"><KV k="Provider" v={lv.provider} /><KV k="Tracked container" v={lv.number} mono copy={lv.number} /><KV k="POD confirmed" v={<Chip tone={lv.podConfirmed ? 'ok' : 'warn'}>{lv.podConfirmed ? 'Matches sheet' : 'Not confirmed'}</Chip>} /><KV k="Checked" v={dLong(lv.fetchedAt)} /></div>
        <p className="text-[12px] text-mute mt-auto pt-3">{lv.summary}</p>
      </Card>}
    </div>
  </div>;
}
