'use client';
import { Suspense, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import useSWR, { preload } from 'swr';
import { useRouter, useSearchParams } from 'next/navigation';
import { fetcher, fmt, dShort } from '@/lib/client';
import { Src, Est } from '@/components/bajaj/bits';
import type { FleetDot, Focus } from '@/components/LiveMap';

const LiveMap = dynamic(() => import('@/components/LiveMap'), { ssr: false, loading: () => <div className="absolute inset-0 bg-deep grid place-items-center text-pale text-sm">Loading globe…</div> });
type Row = { job: string; client: string; lane: string; carrier: string; vessel: string; eta: string; etaSrc: 'sheet' | 'carrier-live' | 'estimated'; progress: number; destName: string; containers: number };
type L = { total: number; page: number; pages: number; rows: Row[]; fleet?: FleetDot[]; lines?: string[]; arrived?: number };
type D = { job: string; route: [number, number][]; progress: number; rate: number; hub: { code: string; lng: number; lat: number } | null; origin: string; dest: string; destName: string; client: string; vessel: string; voyage: string; carrier: string; etd: string; eta: string; prov: Record<string, { source: string; method: string } | null>; containers: string[]; co2eKg: number | null };

function Live() {
  const sp = useSearchParams(), router = useRouter(), job = sp.get('wo') ?? '';
  const [q, setQ] = useState(''), [dq, setDq] = useState(''), [line, setLine] = useState(''), [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setDq(q); setPage(1); }, 250); return () => clearTimeout(t); }, [q]);
  const key = (p: number) => `/api/bajaj/live?q=${encodeURIComponent(dq)}&line=${encodeURIComponent(line)}&page=${p}`;
  const { data: fl } = useSWR<L>('/api/bajaj/live?fleet=1', fetcher);
  const { data } = useSWR<L>(key(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (data && page < data.pages) preload(key(page + 1), fetcher); }, [data, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: d } = useSWR<D>(job ? `/api/bajaj/live/${job}` : null, fetcher);
  const focus: Focus = d && d.job === job ? { job: d.job, route: d.route, progress: d.progress, rate: d.rate, hub: d.hub, origin: d.origin, dest: d.dest } : null;
  return <div className="flex flex-col-reverse lg:flex-row lg:h-[calc(100dvh-110px)] min-w-0 w-full overflow-hidden">
    <aside className="lg:w-[380px] shrink-0 bg-white border-r border-line flex flex-col min-h-0">
      <div className="p-4 border-b border-line space-y-3">
        <div className="flex items-baseline justify-between"><h1 className="font-serif font-bold text-[22px]">On the water</h1><span className="text-[13px] text-mute">{fl?.fleet ? `${fmt(fl.fleet.length)} work orders` : '…'}</span></div>
        <p className="text-[11.5px] text-mute">Positions interpolated along the sea lane between departure and ETA<Est tip="Not an AIS fix: position = lane point at elapsed share of (ETA − ATD)." />. {fl?.arrived != null && `${fmt(fl.arrived)} work orders have already arrived.`}</p>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="WO, container, vessel, country…" aria-label="Search" className="w-full h-10 rounded-[10px] bg-ice border border-line px-3 text-[14px] outline-none focus:border-navy" />
        <select aria-label="Line" value={line} onChange={e => { setLine(e.target.value); setPage(1); }} className="h-8 rounded-full bg-mist text-navy text-[12px] font-bold px-2 outline-none"><option value="">All lines</option>{fl?.lines?.map(c => <option key={c}>{c}</option>)}</select>
      </div>
      <div className="flex-1 overflow-y-auto min-h-0 max-h-[60vh] lg:max-h-none">
        {!data && Array.from({ length: 8 }, (_, i) => <div key={i} className="skel h-16 m-3" />)}
        {data && !data.rows.length && <p className="p-6 text-sm text-mute">No work orders are on the water today (28 Nov 2026) for these filters.</p>}
        {data?.rows.map(r => <button key={r.job} onClick={() => router.replace(`/bajaj/live?wo=${r.job}`, { scroll: false })} onMouseEnter={() => preload(`/api/bajaj/live/${r.job}`, fetcher)} className={`w-full text-left px-4 py-3 border-b border-line hover:bg-ice ${r.job === job ? 'bg-mist border-l-4 border-l-red' : ''}`}>
          <div className="flex justify-between gap-2"><span className="font-[family-name:var(--font-mono)] text-[13px]">{r.job}</span><span className="text-[12px] text-mute">ETA {dShort(r.eta)} <Src s={{ source: r.etaSrc, method: '' }} /></span></div>
          <div className="flex justify-between gap-2 mt-0.5"><span className="font-bold text-[14px] truncate">{r.client}</span><span className="text-[12px] text-mute whitespace-nowrap">→ {r.destName}</span></div>
          <div className="flex items-center gap-2 mt-2"><span className="flex-1 h-1.5 rounded-full bg-mist"><span className="block h-full rounded-full bg-navy" style={{ width: `${r.progress * 100}%` }} /></span><span className="text-[11px] text-mute w-24 truncate text-right">{r.carrier}</span></div></button>)}
      </div>
      {data && data.pages > 1 && <div className="flex justify-between items-center p-3 border-t border-line text-[12px]"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40">‹</button><span>{page} / {data.pages}</span><button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40">›</button></div>}
    </aside>
    <section className="relative flex-1 min-h-[55vh] lg:min-h-0 bg-deep">
      <LiveMap start="2026-11-28T08:00:00Z" fleet={fl?.fleet ?? []} focus={focus} onSelect={j => router.replace(`/bajaj/live?wo=${j}`, { scroll: false })} />
      {d && d.job === job && <div className="absolute top-3 right-3 w-[300px] bg-white rounded-xl shadow-[0_12px_32px_rgba(0,0,0,.35)] p-4 text-[13px]">
        <div className="flex justify-between"><Link href={`/bajaj/work-orders/${d.job}`} className="font-[family-name:var(--font-mono)] font-bold text-navy hover:underline">{d.job}</Link><button aria-label="Close" onClick={() => router.replace('/bajaj/live', { scroll: false })} className="text-mute">×</button></div>
        <div className="font-bold mt-1">{d.client}</div><div className="text-mute">{d.carrier} · {d.vessel} {d.voyage}</div>
        <div className="mt-2">NSA → {d.destName}</div><div>ETD {dShort(d.etd)} <Src s={d.prov.etd} /> · ETA {dShort(d.eta)} <Src s={d.prov.eta} /></div>
        <div className="text-mute text-[12px] mt-1">{d.containers.length} containers{d.co2eKg ? ` · CO2e ${fmt(d.co2eKg / 1000, 2)} t est.` : ''}</div></div>}
    </section>
  </div>;
}
export default function Page() { return <Suspense><Live /></Suspense>; }
