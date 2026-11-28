'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import useSWR from 'swr';
import { Card } from '@/components/ui';
import { Stat } from '@/components/Page';
import { RouteMap } from '@/components/lazy';
import { fetcher, fmt, dLong, dShort } from '@/lib/client';
import { inr } from '@/lib/bajaj/client';
import { Src, Est, Flag, NP, BStatus, ExportB } from '@/components/bajaj/bits';
import { ModelArt } from '@/components/bajaj/ModelArt';
import { kindOfCat } from '@/components/bajaj/WOTable';
import type { LoadPlan } from '@/components/bajaj/loadTypes';

const LoadView = dynamic(() => import('@/components/bajaj/LoadView'), { ssr: false, loading: () => <div className="skel" style={{ height: 420 }} /> });
type S = { source: 'sheet' | 'carrier-live' | 'estimated'; method: string } | null;
type D = Record<string, any> & { prov: Record<string, S>; plan: LoadPlan | null; containerList: { no: string; valid: boolean }[]; lane: { code: string; name: string; country: string; lat: number; lon: number; transit: number; hub: string | null; hubName: string | null; hubAt: [number, number] | null; note: string; wp: [number, number][]; km: number } | null }; // eslint-disable-line @typescript-eslint/no-explicit-any

const MS: [string, string, 'plan' | 'act'][] = [['doGiven', 'D/O given', 'act'], ['gateOpen', 'Gate open', 'plan'], ['pickup', 'Empty pick-up', 'act'], ['dispatch', 'Dispatched from plant', 'act'], ['reported', 'Reported Nhava Sheva', 'act'],
  ['gatedIn', 'Gated in port', 'act'], ['gateCutoff', 'Gate cut-off', 'plan'], ['si', 'SI submitted', 'act'], ['siCutoff', 'SI cut-off', 'plan'], ['vgm', 'VGM submitted', 'act'], ['sob', 'Shipped on board', 'act'], ['blDate', 'BL issued', 'act'], ['courier', 'Documents couriered', 'act']];
const DAY = 86400000;

function Gantt({ d }: { d: D }) {
  const pts = MS.map(([k]) => d[k] as string | null).filter(Boolean) as string[];
  if (!pts.length) return <p className="text-mute text-sm">No milestone dates on the sheet.</p>;
  const t0 = Math.min(...pts.map(Date.parse)) - DAY, t1 = Math.max(...pts.map(Date.parse), d.etd ? Date.parse(d.etd) : 0) + DAY, span = t1 - t0, x = (iso: string) => ((Date.parse(iso) - t0) / span) * 100;
  const late = (k: string) => (k === 'gatedIn' && d.gatedIn && d.gateCutoff && d.gatedIn > d.gateCutoff) || (k === 'si' && d.si && d.siCutoff && d.si > d.siCutoff) || (k === 'sob' && d.sob && d.doEtd && d.sob > d.doEtd);
  const days: string[] = []; for (let t = t0 + DAY; t < t1; t += DAY) days.push(new Date(t).toISOString().slice(0, 10));
  return <div className="overflow-x-auto"><div className="min-w-[640px]">
    <div className="relative h-5 ml-[170px] text-[10px] text-mute">{days.filter((_, i) => i % Math.max(1, Math.ceil(days.length / 12)) === 0).map(dd => <span key={dd} className="absolute -translate-x-1/2" style={{ left: `${x(dd)}%` }}>{dShort(dd)}</span>)}</div>
    {MS.map(([k, label, kind]) => { const v = d[k] as string | null; const L = late(k);
      return <div key={k} className="flex items-center h-7 text-[12.5px]"><span className="w-[170px] shrink-0 truncate">{label}{kind === 'plan' && <span className="text-mute"> · plan</span>}</span>
        <div className="relative flex-1 h-full border-l border-line">
          {d.gateCutoff && <span className="absolute top-0 bottom-0 w-px bg-red/40" style={{ left: `${x(d.gateCutoff)}%` }} title="Gate cut-off" />}
          {v ? <><span className={`absolute top-[11px] h-[6px] rounded-full ${kind === 'plan' ? 'bg-pale' : L ? 'bg-red' : 'bg-navy'}`} style={{ left: d.doGiven ? `${x(d.doGiven)}%` : 0, width: `${Math.max(0.6, x(v) - (d.doGiven ? x(d.doGiven) : 0))}%` }} />
            <span className={`absolute top-[7px] w-[14px] h-[14px] -ml-[7px] rounded-full border-2 border-white ${kind === 'plan' ? 'bg-pale' : L ? 'bg-red' : 'bg-navy'}`} style={{ left: `${x(v)}%` }} title={`${label}: ${dLong(v)}${L ? ' — after cut-off' : ''}`} /></>
            : <span className="absolute left-2 top-1 text-[11px] text-mute italic">not on sheet</span>}
        </div><span className={`w-[78px] text-right tabular-nums ${L ? 'text-red font-bold' : ''}`}>{dShort(v)}</span></div>; })}
    <div className="flex gap-4 text-[11.5px] text-mute mt-2 ml-[170px]"><span><span className="inline-block w-3 h-1.5 rounded bg-navy mr-1" />actual</span><span><span className="inline-block w-3 h-1.5 rounded bg-pale mr-1" />planned cut-off / window</span><span><span className="inline-block w-3 h-1.5 rounded bg-red mr-1" />after its cut-off</span></div>
  </div></div>;
}

const KV = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="flex justify-between gap-3 py-1.5 border-b border-line last:border-0 text-[13px]"><span className="text-mute">{k}</span><span className="font-semibold text-right min-w-0 truncate">{v ?? <NP />}</span></div>;

export default function WODetail({ params }: { params: Promise<{ wo: string }> }) {
  const { wo } = use(params); const [c, setC] = useState(0);
  const { data: d, error } = useSWR<D>(`/api/bajaj/wo/${wo}?c=${c}`, fetcher, { keepPreviousData: true });
  if (error) return <Card><p className="text-red">{String(error.message)}</p><Link href="/bajaj/work-orders" className="text-navy text-sm">← Work orders</Link></Card>;
  if (!d) return <div className="skel h-[600px]" />;
  const kind = kindOfCat(d.category, d.familyKey);
  const ln = d.lane;
  return <div>
    <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-[120px] h-[76px] rounded-xl bg-white border border-line grid place-items-center shrink-0"><ModelArt model={d.model ?? d.veh ?? ''} kind={kind} className="w-[104px] h-auto" /></div>
        <div className="min-w-0"><Link href="/bajaj/work-orders" className="text-[12px] text-navy hover:underline">← Work orders</Link>
          <h1 className="font-serif font-bold text-[28px] leading-tight"><span className="font-[family-name:var(--font-mono)]">{d.wo}</span> <span className="text-mute text-[18px] font-normal">· {d.model ?? d.veh}</span></h1>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-[13px]"><BStatus s={d.status} est={d.statusEst} /><span className="text-mute">{d.tab}</span><span>·</span><span><Flag c={d.country} />{ln?.name ?? d.portRaw}, {d.country}</span>{d.haz && <span className="px-2 h-5 rounded-full bg-badbg text-red text-[11px] font-bold inline-flex items-center">HAZ</span>}<Src s={d.prov.status} /></div></div>
      </div>
      <ExportB extra={`q=${encodeURIComponent(d.wo)}`} title={`WO_${d.wo}`} label="Export WO" />
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
      <Stat label="Quantity" value={fmt(d.qty)} /><Stat label="Containers" value={`${fmt(d.nContainers)} × ${d.ctype ?? '—'}`} /><Stat label="TEU" value={fmt(d.teu)} />
      <Stat label="Weight (est.)" value={<span title={d.estMethod}>{d.estKg ? `${fmt(d.estKg / 1000, 1)} t` : '—'}<Est tip={d.estMethod ?? 'No estimate'} /></span>} />
      <Stat label="Volume (est.)" value={<span title={d.estMethod}>{d.estCbm ? `${fmt(d.estCbm, 0)} m³` : '—'}<Est tip={d.estMethod ?? 'No estimate'} /></span>} />
      <Stat label="CO2e (est.)" value={<span>{d.co2eKg ? `${fmt(d.co2eKg / 1000, 2)} t` : '—'}<Est tip={d.co2Method ?? 'No estimate'} /></span>} />
    </div>
    <div className="grid lg:grid-cols-[1.5fr_1fr] gap-4 mt-4">
      <Card title="Export milestones" right={<span className={`text-[12px] font-bold ${d.cutoffStatus === 'Late' ? 'text-red' : d.cutoffStatus === 'On time' ? 'text-ok' : 'text-mute'}`}>Gate cut-off: {d.cutoffStatus}</span>}><Gantt d={d} /></Card>
      <Card title="Booking & documents">
        <KV k="Shipping line" v={d.line} /><KV k="Vessel / voyage" v={d.vessel ? `${d.vessel}${d.voyage ? ' · ' + d.voyage : ''}` : null} /><KV k="Booking no" v={d.booking} /><KV k="BL no" v={d.bl} /><KV k="House BL" v={d.hbl} /><KV k="Shipping bill" v={d.sb ? `${d.sb}${d.sbDate ? ' · ' + dShort(d.sbDate) : ''}` : null} />
        <KV k="Agent / transporter" v={[d.agent, d.transporter].filter(Boolean).join(' / ') || null} /><KV k="Plant · POL terminal" v={[d.plant, d.polGate].filter(Boolean).join(' · ') || null} /><KV k="PO no" v={d.po} /><KV k="LC no" v={d.lc} /><KV k="Consignee code" v={d.consignee} />
        <KV k="Line payment status" v={d.payStatus} /><KV k="E-doc status" v={d.edoc} /><KV k="Clearance point" v={d.clearance} /><KV k="FF job" v={d.ffJob} /><KV k="Incoterms · HS code · invoice value" v={null} />
        {d.remark && <p className="text-[12px] text-mute mt-2">Remark: {d.remark}</p>}
      </Card>
    </div>
    <div className="grid lg:grid-cols-[1.5fr_1fr] gap-4 mt-4">
      <Card title={`Sea leg · Nhava Sheva → ${ln?.name ?? d.portRaw ?? '—'}`} right={ln && <span className="text-[12px] text-mute">{ln.hubName ? `via ${ln.hubName}` : 'direct'} · {fmt(ln.km)} km</span>}>
        {ln ? <RouteMap route={ln.wp} progress={d.progress} labels={[{ code: 'INNSA', at: [18.95, 72.95] }, ...(ln.hubAt ? [{ code: ln.hub!, at: ln.hubAt, hub: true }] : []), { code: ln.code, at: [ln.lat, ln.lon] }]} /> : <p className="text-mute text-sm">Port of discharge not recognised.</p>}
        <p className="text-[11.5px] text-mute mt-2">Vessel position interpolated along the sea lane from ETD to ETA <Est tip="Position = route point at (today − ATD) / (ETA − ATD); not an AIS fix." /></p>
      </Card>
      <Card title="Dates & provenance">
        {([['ETD', d.etd, d.prov.etd], ['Departed (ATD)', d.atd, d.prov.atd], ['ETA', d.eta, d.prov.eta], ['Arrived (ATA)', d.ata, d.prov.ata]] as [string, string | null, S][]).map(([k, v, s]) => <KV key={k} k={k} v={v ? <>{dLong(v)} <Src s={s} /></> : null} />)}
        <KV k="Typical transit" v={ln ? <>{ln.transit} days <Est tip={`Published typical port-to-port transit NSA→${ln.name}${ln.hubName ? ' incl. transshipment at ' + ln.hubName : ''}. ${ln.note}`} /></> : null} />
        <KV k="Transshipment hub" v={ln?.hubName ?? (ln ? 'Direct' : null)} />
        {d.live && <p className="text-[12px] text-mute mt-2">Carrier check ({d.live.provider}, {dShort(d.live.fetchedAt)}): {d.live.status}{d.live.pod ? ` at ${d.live.pod}` : ''}.</p>}
        {d.tsLegs?.length > 0 && <div className="mt-3"><div className="lbl !text-[10.5px] mb-1">Carrier events</div>{d.tsLegs.map((e: { date: string; location: string; event: string }, i: number) => <div key={i} className="text-[12.5px] flex gap-2"><span className="tabular-nums text-mute w-16">{dShort(e.date)}</span><span>{e.event} · {e.location}</span></div>)}</div>}
      </Card>
    </div>
    <Card title="Containers & stuffing" className="mt-4" right={<span className="text-[12px] text-mute">{d.containerList.length} container numbers on sheet</span>}>
      <div className="flex flex-wrap gap-1.5 mb-4">{d.containerList.map((x, i) => <button key={x.no} onClick={() => setC(i)} title={x.valid ? 'ISO 6346 check digit valid' : 'ISO 6346 check digit invalid'} className={`h-8 px-2.5 rounded-lg border text-[12.5px] font-[family-name:var(--font-mono)] ${i === c ? 'bg-navy text-white border-navy' : 'bg-ice border-line hover:border-navy'}`}>{x.no} <span className={x.valid ? (i === c ? 'text-white' : 'text-ok') : 'text-red'}>{x.valid ? '✓' : '✗'}</span></button>)}
        {!d.containerList.length && <NP />}</div>
      <LoadView plan={d.plan} />
    </Card>
    {(d.buffer?.length > 0 || d.charges?.length > 0) && <Card title="Buffer yard & detention" className="mt-4">
      {d.buffer.map((b: Record<string, any>) => <div key={b.id} className="text-[13px] border-b border-line py-2"><b>Buffer stay</b> · {b.tatBuffer ?? '—'} d to buffer · {b.tatGateOpen ?? '—'} d to gate open · <span className="text-mute">{b.reasonGroup}: {b.reason}</span></div>) /* eslint-disable-line @typescript-eslint/no-explicit-any */}
      {d.charges.map((x: Record<string, any>, i: number) => <div key={i} className="text-[13px] border-b border-line py-2"><b>Detention</b> · {x.freeDays ?? '—'} free days · {x.detentionDays ?? '—'} applicable · payable <b>{inr(x.payable)}</b> · <span className="text-mute">{x.reason}</span></div>) /* eslint-disable-line @typescript-eslint/no-explicit-any */}
    </Card>}
  </div>;
}
