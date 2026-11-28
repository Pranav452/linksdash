'use client';
import { Suspense, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import useSWR, { preload } from 'swr';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { fetcher, fmt } from '@/lib/client';
import { dShort } from '@/lib/bajaj/client';
import { useBF, withQS } from '@/lib/bajaj/client';
import { Src, Est, Flag } from '@/components/bajaj/bits';
import { ModelBadge } from '@/components/bajaj/ModelArt';
import { kindOfCat } from '@/components/bajaj/WOTable';
import type { FleetDot, Focus } from '@/components/LiveMap';

const LiveMap = dynamic(() => import('@/components/LiveMap'), { ssr: false, loading: () => <div className="absolute inset-0 bg-[#E8ECF6] grid place-items-center text-mute text-sm">Loading map…</div> });
type Row = { job: string; model: string | null; family: string | null; category: string | null; qty: number | null; containers: number; ctype: string | null; country: string | null; pod: string; destName: string; carrier: string | null; vessel: string; eta: string | null; etaSrc: 'sheet' | 'carrier-live' | 'estimated' | null; etaMethod: string; progress: number; daysLeft: number | null };
type L = { total: number; page: number; pages: number; rows: Row[]; fleet?: FleetDot[]; byLine?: { line: string; n: number }[]; byStatus?: Record<string, number>; moving?: number };
type D = { job: string; route: [number, number][]; progress: number; rate: number; hub: { code: string; lng: number; lat: number; name?: string | null } | null; origin: string; originName: string; dest: string; destName: string; client: string; vessel: string; voyage: string; carrier: string; etd: string; eta: string; prov: Record<string, { source: string; method: string } | null>; containers: string[]; co2eKg: number | null };
const MODES = ['Sea'];
const STATUS = ['Planned', 'Pre-carriage', 'Gated in', 'In transit', 'Arrived'];

function Live() {
  const sp = useSearchParams(), router = useRouter(), path = usePathname(), { qs } = useBF();
  const job = sp.get('wo') ?? '', vline = sp.get('vline') ?? '';
  const [q, setQ] = useState(''), [dq, setDq] = useState(''), [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setDq(q.trim()); setPage(1); }, 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => setPage(1), [qs, vline]);
  const setP = (patch: Record<string, string>) => { const n = new URLSearchParams(sp.toString()); Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); router.replace(`${path}?${n}`, { scroll: false }); };
  const base = [qs, vline && `vline=${encodeURIComponent(vline)}`].filter(Boolean).join('&');
  const key = (p: number) => `/api/bajaj/live?${[base, dq && `q=${encodeURIComponent(dq)}`, `page=${p}`].filter(Boolean).join('&')}`;
  const { data: fl } = useSWR<L>(`/api/bajaj/live?${[base, 'fleet=1'].filter(Boolean).join('&')}`, fetcher, { keepPreviousData: true });
  const { data, isValidating } = useSWR<L>(key(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (data && page < data.pages) preload(key(page + 1), fetcher); }, [data, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: d } = useSWR<D>(job ? `/api/bajaj/live/${encodeURIComponent(job)}` : null, fetcher);
  const focus: Focus = d && d.job === job ? { job: d.job, route: d.route, progress: d.progress, rate: d.rate, hub: d.hub ? { ...d.hub, code: d.hub.name ?? d.hub.code } : null, origin: d.originName ?? d.origin, dest: d.destName ?? d.dest } : null;
  const lines = fl?.byLine ?? [], maxL = Math.max(1, ...lines.map(l => l.n));
  const inT = fl?.byStatus?.['In transit'] ?? 0, unplaced = Math.max(0, inT - (fl?.moving ?? 0));

  return <div className="flex flex-col-reverse lg:flex-row lg:h-[calc(100dvh-112px)] min-w-0 w-full overflow-hidden">
    <aside className="lg:w-[400px] shrink-0 bg-white border-r border-line flex flex-col min-h-0">
      <div className="p-4 border-b border-line space-y-3">
        <div className="flex items-baseline justify-between gap-2"><h1 className="font-serif font-bold text-[22px]">On the water</h1><span className="text-[13px] text-mute whitespace-nowrap">{fl?.moving != null ? (inT > fl.moving ? `${fmt(fl.moving)} of ${fmt(inT)} in transit` : `${fmt(fl.moving)} in transit`) : '…'}</span></div>
        <p className="text-[12px] text-mute leading-snug">Each vessel is placed along its sea lane by the share of the voyage elapsed between departure and ETA <Est tip="Not an AIS fix: position = lane point at the elapsed share of (ETA − ATD)." /></p>
        <label className="flex items-center gap-2 h-10 rounded-[10px] bg-ice border border-line px-3 focus-within:border-navy">
          <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="#7A84A8" strokeWidth="2" aria-hidden><circle cx="8" cy="8" r="6.5" /><path d="M13 13l4.5 4.5" /></svg>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="WO, container, vessel, model, country…" aria-label="Search work orders on the water" className="bg-transparent outline-none w-full text-[13.5px]" /></label>
        {vline && <button onClick={() => setP({ vline: '' })} className="h-7 pl-3 pr-2 rounded-full bg-navy text-white text-[12px] font-bold inline-flex items-center gap-2">Line: {vline}<span className="text-pale">×</span></button>}
      </div>
      <div className={`flex-1 overflow-y-auto min-h-0 max-h-[62vh] lg:max-h-none transition-opacity ${isValidating && data ? 'opacity-60' : ''}`}>
        {!data && Array.from({ length: 7 }, (_, i) => <div key={i} className="skel h-[92px] m-3" />)}
        {data && !data.rows.length && <div className="p-6 text-sm text-mute text-center">No work orders are on the water for these filters{fl?.byStatus ? ` — ${STATUS.filter(s => fl.byStatus![s]).map(s => `${fmt(fl.byStatus![s])} ${s.toLowerCase()}`).join(', ')}` : ''}.</div>}
        {data?.rows.map(r => <button key={r.job} onClick={() => setP({ wo: r.job })} onMouseEnter={() => preload(`/api/bajaj/live/${encodeURIComponent(r.job)}`, fetcher)} className={`w-full text-left px-4 py-3 border-b border-line hover:bg-ice block ${r.job === job ? 'bg-mist shadow-[inset_4px_0_0_#D33A35]' : ''}`}>
          <div className="flex items-center justify-between gap-2"><span className="font-[family-name:var(--font-mono)] text-[13px] font-semibold text-navy">{r.job}</span><span className="text-[12px] text-mute whitespace-nowrap">ETA {dShort(r.eta)} {r.etaSrc && <Src s={{ source: r.etaSrc, method: r.etaMethod }} />}</span></div>
          <div className="flex items-center justify-between gap-2 mt-1.5 min-w-0"><span className="min-w-0 overflow-hidden rounded-full inline-flex"><ModelBadge model={r.model ?? 'Model not mapped'} kind={kindOfCat(r.category, r.family)} /></span><span className="text-[12px] text-mute whitespace-nowrap shrink-0">{r.qty ? `${fmt(r.qty)} units · ` : ''}{r.containers} × {r.ctype ?? 'ctr'}</span></div>
          <div className="flex items-center justify-between gap-2 mt-1.5 text-[12.5px] min-w-0"><span className="truncate font-semibold"><Flag c={r.country} />Nhava Sheva → {r.destName}</span><span className="text-[11.5px] text-mute shrink-0">{r.daysLeft == null ? '' : r.daysLeft === 0 ? 'due today' : `${r.daysLeft} d to go`}</span></div>
          <div className="flex items-center gap-2 mt-2"><span className="flex-1 h-1.5 rounded-full bg-mist"><span className="block h-full rounded-full bg-navy" style={{ width: `${Math.max(2, r.progress * 100)}%` }} /></span><span className="text-[11px] text-mute w-28 truncate text-right" title={r.vessel}>{r.carrier ?? 'Line not provided'}</span></div>
        </button>)}
      </div>
      {data && data.pages > 1 && <div className="flex justify-between items-center px-4 py-2.5 border-t border-line text-[12px]"><button aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">‹</button><span className="text-mute">{fmt((page - 1) * 20 + 1)}–{fmt(Math.min(data.total, page * 20))} of {fmt(data.total)}</span><button aria-label="Next page" disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">›</button></div>}
    </aside>
    <section className="relative flex-1 min-h-[58vh] lg:min-h-0 bg-[#E8ECF6]">
      <LiveMap start="2026-11-28T08:00:00Z" modes={MODES} fleet={fl?.fleet ?? []} focus={focus} onSelect={j => setP({ wo: j })} />
      {!(d && d.job === job) && lines.length > 0 && <div className="absolute top-3 right-3 z-[6] w-[236px] bg-white/95 rounded-[10px] border border-line shadow-[0_2px_8px_rgba(15,21,66,.25)] p-3 text-[12px] hidden sm:block">
        <div className="flex items-center justify-between"><span className="lbl !text-[10.5px]">Legend</span>{vline && <button onClick={() => setP({ vline: '' })} className="text-navy font-bold hover:underline">All lines</button>}</div>
        <div className="mt-1.5 space-y-1"><div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-red border border-white shadow" />In transit · estimated position</div>
          <div className="flex items-center gap-2"><span className="w-4 h-1 rounded bg-navy" />Sailed · <span className="w-4 border-t-2 border-dashed border-navy" />remaining (selected)</div></div>
        <div className="lbl !text-[10.5px] mt-3 mb-1">By shipping line · click to filter</div>
        <div className="space-y-1 max-h-[200px] overflow-y-auto">{lines.slice(0, 8).map(l => <button key={l.line} onClick={() => setP({ vline: vline === l.line ? '' : l.line })} className={`w-full grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 items-center text-left rounded px-1 py-0.5 hover:bg-mist ${vline === l.line ? 'bg-mist font-bold text-navy' : ''}`}>
          <span className="truncate">{l.line}</span><span className="tabular-nums font-bold">{l.n}</span><span className="col-span-2 h-1 rounded-full bg-mist"><span className="block h-full rounded-full bg-navy" style={{ width: `${(l.n / maxL) * 100}%` }} /></span></button>)}</div>
        {fl?.byStatus && <div className="mt-3 pt-2 border-t border-line text-mute leading-relaxed">{unplaced > 0 && <Link href={withQS('/bajaj/work-orders', [qs, 'status=In%20transit'].filter(Boolean).join('&'))} className="block text-navy font-bold hover:underline mb-1" title="Sailed, but the sheet has no recognised port of discharge or ETA, so the vessel cannot be placed on a lane">{fmt(unplaced)} in transit without a port of discharge — not drawn →</Link>}{STATUS.filter(s => s !== 'In transit' && fl.byStatus![s]).map(s => `${fmt(fl.byStatus![s])} ${s.toLowerCase()}`).join(' · ')} — not on the water</div>}
      </div>}
      {d && d.job === job && <div className="absolute top-3 right-3 z-[6] w-[300px] max-w-[calc(100%-24px)] bg-white rounded-xl shadow-[0_12px_32px_rgba(0,0,0,.35)] p-4 text-[13px]">
        <div className="flex justify-between"><Link href={withQS(`/bajaj/work-orders/${encodeURIComponent(d.job)}`, qs)} className="font-[family-name:var(--font-mono)] font-bold text-navy hover:underline">{d.job} →</Link><button aria-label="Close" onClick={() => setP({ wo: '' })} className="text-mute text-lg leading-none">×</button></div>
        <div className="font-bold mt-1">{d.client}</div><div className="text-mute">{d.carrier} · {d.vessel} {d.voyage}</div>
        <div className="mt-2">Nhava Sheva → {d.destName}</div><div>ETD {dShort(d.etd)} <Src s={d.prov.etd} /> · ETA {dShort(d.eta)} <Src s={d.prov.eta} /></div>
        <div className="text-mute text-[12px] mt-1">{d.containers.length} {d.containers.length === 1 ? 'container' : 'containers'}{d.co2eKg ? ` · CO2e ${fmt(d.co2eKg / 1000, 2)} t` : ''}{d.co2eKg ? <Est tip="CO2e estimated from lane distance and GLEC default intensities" /> : null}</div></div>}
    </section>
  </div>;
}
export default function Page() { return <Suspense><Live /></Suspense>; }
