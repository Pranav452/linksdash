'use client';
import { Suspense, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import useSWR, { preload } from 'swr';
import { useRouter, useSearchParams } from 'next/navigation';
import { fetcher, fmt, dShort } from '@/lib/client';
import { Pill } from '@/components/ui';
import type { FleetDot, Focus } from '@/components/LiveMap';

const LiveMap = dynamic(() => import('@/components/LiveMap'), { ssr: false, loading: () => <div className="absolute inset-0 bg-deep grid place-items-center text-pale text-sm">Loading globe…</div> });

type Row = { job: string; client: string; lane: string; mode: string; carrier: string; vessel: string; eta: string; ref: string; progress: number; originName: string; destName: string };
type List = { total: number; page: number; pages: number; rows: Row[]; fleet?: FleetDot[]; carriers?: string[] };
type Detail = { job: string; client: string; consignee: string; mode: string; load: string; carrier: string; vessel: string; voyage: string; ref: string; origin: string; dest: string; originName: string; destName: string;
  hub: { code: string; lng: number; lat: number; name: string } | null; etd: string; atd: string | null; eta: string; teu: number; weightKg: number; containers: string[]; distanceKm: number; co2eKg: number;
  events: { label: string; date: string; done: boolean }[]; route: [number, number][]; progress: number; rate: number; carrierUrl: string | null };

function Live() {
  const sp = useSearchParams(), router = useRouter();
  const job = sp.get('job') ?? '';
  const [q, setQ] = useState(''), [dq, setDq] = useState(''), [mode, setMode] = useState(''), [carrier, setCarrier] = useState(''), [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setDq(q); setPage(1); }, 250); return () => clearTimeout(t); }, [q]);
  const key = (p: number) => `/api/live?q=${encodeURIComponent(dq)}&mode=${mode}&carrier=${encodeURIComponent(carrier)}&page=${p}`;
  const { data: fl } = useSWR<List>('/api/live?fleet=1', fetcher, { revalidateOnFocus: false });
  const { data, isValidating } = useSWR<List>(key(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (data && page < data.pages) preload(key(page + 1), fetcher); }, [data, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: d } = useSWR<Detail>(job ? `/api/live/${job}` : null, fetcher);
  const select = (j: string) => router.replace(`/live?job=${j}`, { scroll: false });
  const focus: Focus = d && d.job === job ? { job: d.job, route: d.route, progress: d.progress, rate: d.rate, hub: d.hub, origin: d.origin, dest: d.dest } : null;

  return (
    <div className="flex flex-col-reverse lg:flex-row lg:h-[calc(100dvh-110px)] min-w-0 w-full overflow-hidden">
      <aside className="lg:w-[380px] shrink-0 bg-white border-r border-line flex flex-col min-h-0">
        <div className="p-4 border-b border-line space-y-3">
          <div className="flex items-baseline justify-between"><h1 className="font-serif font-bold text-[22px]">Live shipments</h1><span className="text-[13px] text-mute">{fl?.fleet ? `${fmt(fl.fleet.length)} moving` : '…'}</span></div>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Job, container, client, port…" aria-label="Search live shipments" className="w-full h-10 rounded-[10px] bg-ice border border-line px-3 text-[14px] outline-none focus:border-navy" />
          <div className="flex gap-1.5 flex-wrap">
            {['', 'Sea', 'Air', 'Road'].map(m => <button key={m} onClick={() => { setMode(m); setPage(1); }} className={`h-7 px-3 rounded-full text-[12px] font-bold ${mode === m ? 'bg-navy text-white' : 'bg-mist text-navy'}`}>{m || 'All'}</button>)}
            <select aria-label="Carrier" value={carrier} onChange={e => { setCarrier(e.target.value); setPage(1); }} className="h-7 rounded-full bg-mist text-navy text-[12px] font-bold px-2 outline-none ml-auto max-w-[140px]"><option value="">All carriers</option>{fl?.carriers?.map(c => <option key={c}>{c}</option>)}</select>
          </div>
        </div>
        <div className={`flex-1 overflow-y-auto min-h-0 max-h-[60vh] lg:max-h-none transition-opacity ${isValidating ? 'opacity-70' : ''}`}>
          {!data && Array.from({ length: 8 }, (_, i) => <div key={i} className="skel h-16 m-3" />)}
          {data?.rows.map(r => (
            <button key={r.job} onClick={() => select(r.job)} onMouseEnter={() => preload(`/api/live/${r.job}`, fetcher)} className={`w-full text-left px-4 py-3 border-b border-line hover:bg-ice ${r.job === job ? 'bg-mist border-l-4 border-l-red' : ''}`}>
              <div className="flex justify-between gap-2"><span className="font-[family-name:var(--font-mono)] text-[13px]">{r.job}</span><span className="text-[12px] text-mute">ETA {dShort(r.eta)}</span></div>
              <div className="flex justify-between gap-2 mt-0.5"><span className="font-bold text-[14px] truncate">{r.client}</span><span className="font-[family-name:var(--font-mono)] text-[12px] text-mute whitespace-nowrap">{r.lane}</span></div>
              <div className="flex items-center gap-2 mt-2"><span className="flex-1 h-1.5 rounded-full bg-mist"><span className="block h-full rounded-full bg-navy" style={{ width: `${r.progress * 100}%` }} /></span><span className="text-[11px] text-mute w-24 truncate text-right">{r.carrier}</span></div>
            </button>))}
          {data && !data.rows.length && <p className="p-6 text-center text-mute text-sm">No moving shipments match.</p>}
        </div>
        {data && data.pages > 1 && <div className="flex items-center justify-between px-4 py-2.5 border-t border-line text-[13px]">
          <span className="text-mute">{fmt(data.total)} in transit</span>
          <div className="flex gap-2 items-center"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="h-8 px-3 rounded-full border border-line disabled:opacity-40">Prev</button><span className="text-mute">{page}/{data.pages}</span><button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="h-8 px-3 rounded-full bg-navy text-white disabled:opacity-40">Next</button></div>
        </div>}
      </aside>
      <section className="relative shrink-0 lg:shrink lg:flex-1 h-[58vh] lg:h-auto min-w-0">
        <LiveMap fleet={fl?.fleet ?? []} focus={focus} onSelect={select} />
        {job && (
          <div className="absolute z-10 right-3 top-3 bottom-3 w-[min(380px,calc(100%-24px))] bg-white rounded-[14px] border border-line shadow-[0_8px_30px_rgba(15,21,66,.3)] overflow-y-auto card-in">
            {!d ? <div className="p-5 space-y-3"><div className="skel h-6 w-40" /><div className="skel h-24" /><div className="skel h-48" /></div> : <div className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div><div className="font-[family-name:var(--font-mono)] text-[20px]">{d.job}</div><div className="text-[13px] text-mute">{d.client} · {d.originName} → {d.destName}</div></div>
                <button onClick={() => router.replace('/live', { scroll: false })} aria-label="Close" className="w-8 h-8 rounded-full hover:bg-ice text-mute text-xl">×</button>
              </div>
              <div className="flex gap-2 mt-3"><Pill tone="navy">IN TRANSIT</Pill><Pill>{d.mode} · {d.load}</Pill></div>
              <dl className="grid grid-cols-2 gap-3 mt-4 text-[13px]">
                {[['Carrier', d.carrier], [d.mode === 'Sea' ? 'Vessel' : 'Flight / unit', `${d.vessel} ${d.voyage}`], ['ATD', dShort(d.atd)], ['ETA', dShort(d.eta)], ['TEU / weight', `${d.teu || '—'} / ${fmt(d.weightKg)} kg`], ['CO2e', `${fmt(d.co2eKg)} kg`]].map(([k, v]) =>
                  <div key={k}><dt className="lbl !text-[11px]">{k}</dt><dd className="font-bold mt-0.5">{v}</dd></div>)}
              </dl>
              <div className="lbl mt-5">Voyage progress</div>
              <div className="h-2 rounded-full bg-mist mt-2"><div className="h-full rounded-full bg-red" style={{ width: `${d.progress * 100}%` }} /></div>
              <div className="text-[12px] text-mute mt-1">{Math.round(d.progress * 100)}% of {fmt(d.distanceKm)} km{d.hub ? ` · via ${d.hub.name}` : ''}</div>
              <div className="lbl mt-5 mb-2">Journey</div>
              <ol>{d.events.map((e, i) => { const cur = e.done && !d.events[i + 1]?.done; return (
                <li key={i} className="flex gap-3 pb-3 relative">
                  <span className={`w-3 h-3 mt-1 rounded-full border-2 shrink-0 z-10 ${cur ? 'bg-red border-red' : e.done ? 'bg-navy border-navy' : 'bg-white border-pale'}`} />
                  {i < d.events.length - 1 && <span className="absolute left-[5px] top-4 bottom-0 w-0.5 bg-mist" />}
                  <div className="flex-1 flex justify-between gap-2 text-[13px]"><span className={e.done ? 'font-bold' : 'text-mute'}>{e.label}</span><span className="text-mute">{dShort(e.date)}{e.done ? '' : ' · plan'}</span></div>
                </li>); })}</ol>
              {d.containers.length > 0 && <div className="text-[12px] text-mute mt-1 font-[family-name:var(--font-mono)]">{d.containers.slice(0, 3).join(' · ')}{d.containers.length > 3 ? ` +${d.containers.length - 3}` : ''}</div>}
              <div className="flex flex-wrap gap-2 mt-5">
                <Link href={`/shipments/${d.job}`} className="h-9 px-4 rounded-full bg-navy text-white text-[13px] font-bold grid place-items-center">Open shipment file</Link>
                <Link href={`/tracking?q=${encodeURIComponent(d.ref)}`} className="h-9 px-4 rounded-full border border-navy text-navy text-[13px] font-bold grid place-items-center">Track & trace</Link>
                {d.carrierUrl && <a href={d.carrierUrl} target="_blank" rel="noopener noreferrer" className="h-9 px-3 grid place-items-center text-[13px] text-navy">Carrier ↗</a>}
              </div>
            </div>}
          </div>)}
      </section>
    </div>
  );
}
export default function Page() { return <Suspense fallback={<div className="h-[70vh] skel m-4" />}><Live /></Suspense>; }
