'use client';
import { Suspense, useEffect, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { fetcher, dShort } from '@/lib/client';
import { Card, Pill, ErrorNote } from '@/components/ui';
import { PageHeader } from '@/components/Page';
import BulkTrack from './BulkTrack';
import { RouteMap } from '@/components/lazy';
import { TrackS } from '@/components/skeletons';

const DEFAULT = 'MSKU 448210 1';
const NOW = Date.parse('2024-12-09T08:47:00Z');
type T = {
  job: string; client: string; mode: string; load: string; carrier: string; vessel: string; voyage: string; origin: string; dest: string; hub: string | null; ref: string;
  originName: string; destName: string; hubName: string | null; etd: string; atd: string | null; eta: string; ata: string | null; status: string; refreshedAt: string;
  container: { no: string; type: string; weightKg: number } | null; route: [number, number][]; carrierUrl: string | null; events: { label: string; date: string; done: boolean }[];
};

function Track() {
  const sp = useSearchParams(), router = useRouter();
  const q = sp.get('q') || DEFAULT;
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);
  const { data, error, isLoading, mutate, isValidating } = useSWR<T>(`/api/track?q=${encodeURIComponent(q)}`, fetcher, { keepPreviousData: true });
  const { data: sugg } = useSWR<{ rows: { ref: string; lane: string }[] }>('/api/grid?mode=Sea&status=In%20transit&window=all&sort=eta&dir=asc', fetcher);
  const [refreshed, setRefreshed] = useState<number | null>(null);
  useEffect(() => setRefreshed(null), [q]);

  const s = data;
  const start = s ? Date.parse(s.atd ?? s.etd) : 0, end = s ? Date.parse(s.ata ?? s.eta) : 1;
  const prog = !s ? 0 : s.ata ? 1 : s.atd ? Math.min(0.97, (NOW - start) / (end - start)) : 0;
  const agoH = s ? Math.max(1, Math.round((NOW - Date.parse(s.refreshedAt)) / 3600000)) : 0;
  const onTime = s && (s.ata ? Date.parse(s.ata) <= Date.parse(s.eta) + 864e5 : true);
  const labels = s ? [{ code: s.origin, at: s.route[0] }, ...(s.hub ? [{ code: s.hub, at: HUBS[s.hub] as [number, number], hub: true }] : []), { code: s.dest, at: s.route[s.route.length - 1] }].filter(l => l.at) : [];
  const ms = s?.events.filter(e => e.label !== 'Delivered' || s.status === 'Delivered') ?? [];
  const lastDone = ms.reduce((a, e, i) => (e.done ? i : a), -1);

  return (
    <>
      <PageHeader title="Track & trace" sub="Carrier status pulled in automatically, refreshed every six hours" exportOpts={false} />
      <form onSubmit={e => { e.preventDefault(); if (text.trim()) router.replace(`/tracking?q=${encodeURIComponent(text.trim())}`, { scroll: false }); }} className="flex flex-wrap items-center gap-3 mb-4">
        <label className="flex items-center gap-2.5 h-11 w-full sm:w-[420px] rounded-full bg-white border-[1.5px] border-line focus-within:border-navy px-4">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#7A84A8" strokeWidth="2"><circle cx="8" cy="8" r="6.5" /><path d="M13 13l4.5 4.5" strokeLinecap="round" /></svg>
          <input value={text} onChange={e => setText(e.target.value)} placeholder="Booking or container no." className="bg-transparent outline-none w-full font-[family-name:var(--font-mono)] text-[16px]" />
        </label>
        <button className="h-11 px-6 rounded-full bg-navy text-white font-bold text-[14px]">Track</button>
        <div className="flex flex-wrap gap-2 text-[13px]"><span className="text-mute self-center">Try:</span>
          {[DEFAULT, ...(sugg?.rows.filter(r => !r.ref.startsWith('MSKU 448210')).slice(0, 3).map(r => r.ref) ?? [])].map(r => <button type="button" key={r} onClick={() => router.replace(`/tracking?q=${encodeURIComponent(r)}`, { scroll: false })} className="h-7 px-3 rounded-full bg-mist text-navy font-[family-name:var(--font-mono)]">{r}</button>)}
        </div>
      </form>
      {error && <ErrorNote msg={`${error.message}. Check the number and try again.`} />}
      {isLoading && !s && <TrackS />}
      {s && <div className={`transition-opacity ${isValidating ? 'opacity-70' : ''}`}>
        <div className="grid lg:grid-cols-[1.95fr_1fr] gap-4">
          <Card title="Route" right={<span className="text-[13px] sm:text-[14px] text-mute text-right">{[s.originName, s.hubName, s.destName].filter(Boolean).join('  >  ')}</span>}>
            <RouteMap key={s.job} route={s.route} progress={prog} labels={labels} />
          </Card>
          <Card delay={120}>
            <Pill tone={s.status === 'Delivered' ? 'ok' : s.status === 'Customs' ? 'bad' : 'navy'}>{s.status.toUpperCase()}</Pill>
            <div className="font-[family-name:var(--font-mono)] text-[24px] sm:text-[28px] mt-6 break-all">{s.container?.no ?? s.ref}</div>
            <div className="text-mute text-[15px] mt-1">{s.container ? `${s.container.type}  ·  ${s.mode} ${s.load}` : `${s.mode} · ${s.load}`}</div>
            <dl className="mt-5">
              {[['Carrier', s.carrier], [s.mode === 'Air' ? 'Flight' : s.mode === 'Road' ? 'Equipment' : 'Vessel', `${s.vessel} ${s.voyage}`.trim()], ['Port of loading', s.originName], ['Port of discharge', s.destName],
                [s.ata ? 'ATA' : 'ETA', `${dShort(s.ata ?? s.eta)}  ·  ${onTime ? 'on schedule' : 'late'}`]].map(([k, v], i) => (
                <div key={k} className="flex justify-between gap-4 py-2.5 border-b border-line pop" style={{ animationDelay: `${200 + i * 80}ms` }}>
                  <dt className="text-mute text-[14px]">{k}</dt><dd className={`font-bold text-[15px] text-right ${i === 4 ? (onTime ? 'text-ok' : 'text-red') : ''}`}>{v}</dd></div>))}
            </dl>
            <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
              <button type="button" title="Refresh now" onClick={async () => { await mutate(); setRefreshed(Date.now()); }} className="flex items-center gap-2.5 text-[14px]">
                <span className="w-2.5 h-2.5 rounded-full bg-red live" />Live  ·  refreshed {refreshed ? 'just now' : `${agoH} h ago`}
              </button>
              {s.carrierUrl && <a href={s.carrierUrl} target="_blank" rel="noopener noreferrer" className="h-[34px] px-4 rounded-full border-[1.5px] border-navy text-navy text-[13px] font-bold grid place-items-center hover:bg-mist">Carrier site ↗</a>}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-4 text-[13px]">{s.status === 'In transit' && <Link href={`/live?job=${s.job}`} className="text-navy font-bold hover:underline">View on live map →</Link>}<Link href={`/shipments/${s.job}`} className="text-navy hover:underline">Open shipment file {s.job} →</Link></div>
          </Card>
        </div>
        <Card title="Milestones" className="mt-4" delay={240}>
          <div className="overflow-x-auto"><div className="relative min-w-[640px] px-4 pt-4 pb-1">
            <div className="absolute left-[calc(8.33%)] right-[calc(8.33%)] top-[27px] h-1 bg-mist" />
            <div className="absolute left-[calc(8.33%)] top-[27px] h-1 bg-navy bar-x" style={{ width: `${(Math.max(0, lastDone) / Math.max(1, ms.length - 1)) * (100 - 16.66)}%`, animationDelay: '400ms', animationDuration: '1.4s' }} />
            <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${ms.length}, 1fr)` }}>
              {ms.map((e, i) => (
                <li key={i} className="flex flex-col items-center text-center">
                  <span className={`pop w-[22px] h-[22px] rounded-full border-[3px] ${e.done ? (i === lastDone ? 'bg-red border-red' : 'bg-navy border-navy') : 'bg-white border-pale'}`} style={{ animationDelay: `${400 + i * 200}ms` }} />
                  <span className={`mt-5 font-bold text-[14px] sm:text-[15px] ${e.done ? 'text-ink' : 'text-mute'}`}>{e.label}</span>
                  <span className="text-[13px] text-mute mt-1">{dShort(e.date)}</span>
                </li>))}
            </ol>
          </div></div>
        </Card>
      </div>}
      <BulkTrack />
    </>
  );
}
const HUBS: Record<string, [number, number]> = { LKCMB: [6.95, 79.85], SGSIN: [1.26, 103.84], AEJEA: [25.01, 55.06], MYPKG: [3.0, 101.39], MYTPP: [1.36, 103.55] };

export default function Page() { return <Suspense fallback={<TrackS />}><Track /></Suspense>; }
