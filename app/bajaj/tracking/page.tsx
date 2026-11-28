'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import useSWR, { preload } from 'swr';
import { Card } from '@/components/ui';
import { fetcher, fmt } from '@/lib/client';
import { useBF, withQS } from '@/lib/bajaj/client';
import { BTitle } from '@/components/bajaj/bits';
import { WOTable, type GridRow } from '@/components/bajaj/WOTable';
import { useListState, PagerBar, lsGet, lsSet } from '@/components/bajaj/lists/kit';

type P = { total: number; page: number; pages: number; per: number; rows: GridRow[]; exact?: number };
type Ex = { examples: { kind: string; ref: string }[]; counts: Record<string, number> };
const KEYS = ['ref', 'rp', 'ex', 'xp'] as const;
const RK = 'bajaj.track.recent';
const EXC: [string, string, string][] = [['late', 'Late at gate cut-off', 'Gated in after the gate cut-off, latest first'], ['slip', 'ETD slipped 7+ days', 'Current ETD at least a week after the ETD on the delivery order'], ['buffer', 'Buffer stay 10+ days', 'Containers that waited 10 days or more in a buffer yard']];

function Track() {
  const { qs } = useBF(); const { p, go } = useListState(KEYS);
  const [q, setQ] = useState(p.ref), [recent, setRecent] = useState<string[]>([]);
  useEffect(() => setRecent(lsGet<string[]>(RK, [])), []);
  useEffect(() => setQ(p.ref), [p.ref]);
  const rp = Math.max(1, Number(p.rp) || 1), xp = Math.max(1, Number(p.xp) || 1), ex = EXC.some(e => e[0] === p.ex) ? p.ex : 'late';
  const rKey = (n: number) => `/api/bajaj/track?q=${encodeURIComponent(p.ref)}&page=${n}`;
  const xKey = (n: number) => `/api/bajaj/track?${[qs, `ex=${ex}`, `page=${n}`].filter(Boolean).join('&')}`;
  const { data: res, error: rErr, isValidating: rLoad } = useSWR<P>(p.ref.length >= 4 ? rKey(rp) : null, fetcher, { keepPreviousData: true });
  const { data: xs, isValidating: xLoad } = useSWR<P>(xKey(xp), fetcher, { keepPreviousData: true });
  const { data: info } = useSWR<Ex>(`/api/bajaj/track?examples=1${qs ? `&${qs}` : ''}`, fetcher);
  useEffect(() => { if (xs && xp < xs.pages) preload(xKey(xp + 1), fetcher); }, [xs, xp]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (res && res.total && p.ref) { const n = [p.ref, ...lsGet<string[]>(RK, []).filter(x => x !== p.ref)].slice(0, 6); lsSet(RK, n); setRecent(n); } }, [res, p.ref]);
  const submit = (v: string) => { const t = v.trim().toUpperCase(); if (t.length >= 4) go({ ref: t, rp: '' }); };
  const chip = 'h-7 px-2.5 rounded-full text-[12px] font-bold inline-flex items-center gap-1.5 border whitespace-nowrap';

  return <div>
    <BTitle title="Track & trace" sub="Find a work order by container, booking, BL or work-order number — or work through today’s exceptions" />
    <Card>
      <form onSubmit={e => { e.preventDefault(); submit(q); }} className="flex flex-col sm:flex-row gap-2">
        <label className="flex-1 flex items-center gap-2 h-12 rounded-[10px] bg-ice border border-line px-3 focus-within:border-navy">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#7A84A8" strokeWidth="2" aria-hidden><circle cx="8" cy="8" r="6.5" /><path d="M13 13l4.5 4.5" /></svg>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Container, booking, BL or work-order number" aria-label="Reference" className="bg-transparent outline-none w-full text-[15px] font-[family-name:var(--font-mono)] min-w-0" />
          {q && <button type="button" aria-label="Clear" onClick={() => { setQ(''); go({ ref: '', rp: '' }); }} className="text-mute hover:text-ink text-lg leading-none">×</button>}
        </label>
        <button disabled={q.trim().length < 4} className="h-12 px-6 rounded-[10px] bg-navy hover:bg-ink text-white font-bold disabled:opacity-50">Track</button>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px]">
        <div className="flex flex-wrap items-center gap-1.5"><span className="lbl !text-[10.5px] mr-1">Try</span>
          {info ? info.examples.map(x => <button key={x.ref} type="button" onClick={() => submit(x.ref)} className={`${chip} bg-white border-line text-navy hover:border-pale`}><span className="text-mute font-normal">{x.kind}</span><span className="font-[family-name:var(--font-mono)]">{x.ref}</span></button>)
            : [0, 1, 2].map(i => <span key={i} className="skel inline-block w-28 h-7 !rounded-full" />)}</div>
        {recent.length > 0 && <div className="flex flex-wrap items-center gap-1.5"><span className="lbl !text-[10.5px] mr-1">Recent</span>
          {recent.map(r => <button key={r} type="button" onClick={() => submit(r)} className={`${chip} bg-mist border-mist text-navy font-[family-name:var(--font-mono)]`}>{r}</button>)}
          <button type="button" onClick={() => { lsSet(RK, []); setRecent([]); }} className="text-[12px] text-mute hover:text-red px-1">Clear</button></div>}
      </div>
    </Card>

    {p.ref && <Card className="mt-4 !p-0 overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-line flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold text-[16px]">Results for <span className="font-[family-name:var(--font-mono)] text-navy">{p.ref}</span></h2>
        <span className="text-[12.5px] text-mute">{res ? `${fmt(res.total)} work orders · ${fmt(res.exact ?? 0)} exact match${res.exact === 1 ? '' : 'es'}` : rErr ? '' : 'Searching…'}</span>
      </div>
      {rErr ? <p className="px-5 py-10 text-center text-mute text-sm">{p.ref.length < 4 ? 'Enter at least 4 characters.' : 'No work order matches that reference. Check the number, or try the container prefix (first 4 letters + digits).'}</p>
        : <><WOTable rows={res?.rows} loading={rLoad && !!res} cols={['wo', 'note', 'model', 'dest', 'line', 'etd', 'eta', 'status']} skeleton={3} />
          {res && res.pages > 1 && <PagerBar page={res.page} pages={res.pages} total={res.total} per={res.per} go={n => go({ rp: String(n), ref: p.ref })} next={rKey(res.page + 1)} noun="matches" />}</>}
    </Card>}

    <Card className="mt-4 !p-0 overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-line">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-bold text-[16px]">Exceptions to chase</h2><span className="text-[12.5px] text-mute">Scoped to the filters in the bar · worst first</span></div>
        <div role="tablist" className="flex flex-wrap gap-1.5 mt-3">{EXC.map(([k, l, tip]) => <button key={k} role="tab" aria-selected={ex === k} title={tip} onClick={() => go({ ex: k === 'late' ? '' : k, xp: '', ref: p.ref, rp: p.rp })}
          className={`h-8 pl-3 pr-2 rounded-full border text-[12.5px] font-bold inline-flex items-center gap-2 ${ex === k ? 'bg-red text-white border-red' : 'bg-white text-navy border-line hover:border-pale'}`}>{l}<span className={`min-w-[22px] h-5 px-1.5 rounded-full text-[11px] grid place-items-center tabular-nums ${ex === k ? 'bg-white/20' : 'bg-mist'}`}>{info ? fmt(info.counts[k]) : '…'}</span></button>)}</div>
        <p className="text-[12px] text-mute mt-2">{EXC.find(e => e[0] === ex)?.[2]}</p>
      </div>
      <WOTable rows={xs?.rows} loading={xLoad && !!xs} cols={['wo', 'note', 'model', 'cont', 'dest', 'line', 'etd', 'status']} empty="No exceptions of this kind for the current filters." />
      {xs && <PagerBar page={xs.page} pages={xs.pages} total={xs.total} per={xs.per} go={n => go({ xp: String(n), ex: p.ex, ref: p.ref, rp: p.rp })} next={xs.page < xs.pages ? xKey(xs.page + 1) : undefined} noun="work orders" />}
    </Card>
    <p className="text-[12px] text-mute mt-2">Carrier status is checked through public carrier tracking where available (MSC, COSCO); other lines show sheet dates and an estimated arrival. Open a work order for its milestone timeline, route and container layout, or see the <Link href={withQS('/bajaj/live', qs)} className="text-navy hover:underline">live map</Link>.</p>
  </div>;
}
export default function Page() { return <Suspense><Track /></Suspense>; }
