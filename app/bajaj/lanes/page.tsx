'use client';
import { Suspense, useEffect } from 'react';
import Link from 'next/link';
import useSWR, { preload } from 'swr';
import { Card, Tile } from '@/components/ui';
import { RouteMap } from '@/components/lazy';
import { fetcher, fmt } from '@/lib/client';
import { dShort } from '@/lib/bajaj/client';
import { useBF, withQS } from '@/lib/bajaj/client';
import { BTitle, Est, Flag } from '@/components/bajaj/bits';
import { useListState, SearchBox, PagerBar, SortTh, nextSort } from '@/components/bajaj/lists/kit';
import { Bars } from '@/components/bajaj/lists/charts';

type Lane = { code: string; name: string; country: string; transit: number; hub: string | null; hubCode: string | null; hubAt: [number, number] | null; km: number; note: string; lat: number; lon: number; wos: number; containers: number; teu: number; units: number; inTransit: number; lastEtd: string | null; lines: { line: string; containers: number }[]; wp: [number, number][] };
type R = { total: number; page: number; pages: number; per: number; rows: Lane[]; co2: { main: number; feeder: number }; lanes: number; totals: { containers: number; wos: number; countries: number; viaHub: number } };
const KEYS = ['lq', 'sort', 'dir', 'lane'] as const;
const td = 'py-2 px-3 first:pl-4 align-middle';

function Lanes() {
  const { qs } = useBF(); const { p, page, go } = useListState(KEYS);
  const sort = p.sort || 'containers', dir = p.sort ? p.dir || 'desc' : 'desc';
  const api = (n: number) => `/api/bajaj/lanes?${[qs, p.lq && `lq=${encodeURIComponent(p.lq)}`, `sort=${sort}`, `dir=${dir}`, `page=${n}`].filter(Boolean).join('&')}`;
  const { data, isValidating } = useSWR<R>(api(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (data && page < data.pages) preload(api(page + 1), fetcher); }, [data, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = data?.rows.find(l => l.code === p.lane) ?? data?.rows[0];
  const onSort = (id: string) => go(nextSort({ sort, dir }, id, ['name', 'country']));
  const H = (id: string | undefined, label: string, w?: number, align?: 'right') => <SortTh id={id} label={label} width={w} align={align} sort={sort} dir={dir} onSort={onSort} sticky={false} />;
  const t = data?.totals;
  const method = `Typical port-to-port transit from published carrier schedules incl. transshipment dwell. Distance along sea-lane waypoints. CO2e: ${data?.co2.main ?? 12} g/tkm mainline, ${data?.co2.feeder ?? 20} g/tkm feeder (GLEC Framework default container-ship intensities). Suez-routed lanes assume Suez; a Cape diversion adds ~10–14 days.`;

  return <div>
    <BTitle title="Lanes & services" sub={<>Nhava Sheva to every port of discharge — typical transit, transshipment hub and sea distance used for ETA, position and CO2e estimates<Est tip={method} /></>} count={data?.lanes} noun="lanes" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Tile label="Lanes in use" v={data?.lanes} loading={!data} first sub={t ? `${fmt(t.countries)} countries` : ''} />
      <Tile label="Containers" v={t?.containers} loading={!data} sub={t ? `${fmt(t.wos)} work orders` : ''} />
      <Tile label="Via a hub" v={t?.viaHub} loading={!data} sub="transshipped lanes" />
      <Tile label="Direct" v={t && data ? data.lanes - t.viaHub : undefined} loading={!data} sub="direct services" />
    </div>
    <div id="lane-preview" className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4 mt-4 scroll-mt-[130px]">
      <Card className="!p-3 sm:!p-4" title={sel ? <span className="inline-flex items-center"><Flag c={sel.country} />Nhava Sheva → {sel.name}{sel.hub && <span className="ml-2 text-[12.5px] font-normal text-mute">via {sel.hub}</span>}</span> : 'Route preview'}
        right={sel && <Link href={withQS(`/bajaj/work-orders?pod=${sel.code}`, qs.replace(/(^|&)pod=[^&]*/g, ''))} className="text-[12.5px] font-bold text-navy hover:underline whitespace-nowrap">{fmt(sel.wos)} work orders →</Link>}>
        {sel ? <RouteMap key={sel.code} route={sel.wp} progress={0} labels={[{ code: 'INNSA', at: sel.wp[0] }, ...(sel.hubAt && sel.hubCode ? [{ code: sel.hubCode, at: sel.hubAt, hub: true, name: sel.hub ?? undefined }] : []), { code: sel.code, at: [sel.lat, sel.lon] as [number, number], name: sel.name }]} /> : <div className="skel w-full aspect-[780/400]" />}
      </Card>
      <Card title={sel ? `${sel.name} lane` : 'Lane'} right={sel && <span className="font-[family-name:var(--font-mono)] text-[12px] text-mute">INNSA → {sel.code}</span>}>
        {sel ? <>
          <div className="grid grid-cols-3 gap-2 text-center">{[['Transit', `${sel.transit} d`], ['Distance', `${fmt(sel.km)} km`], ['In transit now', fmt(sel.inTransit)]].map(([a, b]) => <div key={a} className="rounded-lg bg-ice py-1.5"><div className="lbl !text-[10px]">{a}</div><div className="font-bold tabular-nums text-[14px]">{b}</div></div>)}</div>
          <div className="grid grid-cols-3 gap-2 text-center mt-2">{[['Work orders', fmt(sel.wos)], ['Containers', fmt(sel.containers)], ['TEU', fmt(sel.teu)]].map(([a, b]) => <div key={a} className="rounded-lg bg-ice py-1.5"><div className="lbl !text-[10px]">{a}</div><div className="font-bold tabular-nums text-[14px]">{b}</div></div>)}</div>
          <p className="text-[12.5px] text-mute mt-3">{sel.note}{sel.lastEtd ? ` · last ETD in scope ${dShort(sel.lastEtd)}` : ''}</p>
          <div className="lbl !text-[10.5px] mt-4 mb-2">Containers by shipping line</div>
          <Bars rows={sel.lines.map(x => ({ label: x.line, v: x.containers }))} cap={4} />
        </> : <div className="skel h-[360px]" />}
      </Card>
    </div>
    <div className="mt-4">
      <Card className="!p-0 overflow-hidden">
        <div className="p-3 sm:p-4 flex flex-wrap items-center gap-2 border-b border-line">
          <SearchBox value={p.lq} onCommit={v => go({ lq: v })} placeholder="Port, country, LOCODE, hub or line…" label="Search lanes" />
          <span className="ml-auto text-[12.5px] text-mute">Click a lane to show its route above</span>
        </div>
        <div className={`overflow-x-auto transition-opacity ${isValidating && data ? 'opacity-60' : ''}`}><table className="w-full text-[13px] table-fixed min-w-[900px]">
          <thead><tr>{H('name', 'Port of discharge', 220)}{H(undefined, 'Via', 140)}{H('transit', 'Transit', 88, 'right')}{H('km', 'Distance', 104, 'right')}{H('wos', 'Work orders', 108, 'right')}{H('containers', 'Containers', 108, 'right')}{H(undefined, 'Main lines · containers')}</tr></thead>
          <tbody>{!data && Array.from({ length: 10 }, (_, i) => <tr key={i}><td colSpan={7} className="px-4 py-1.5"><div className="skel h-9" /></td></tr>)}
            {data?.rows.map(l => <tr key={l.code} tabIndex={0} onClick={() => { go({ lane: l.code, page: String(page) }); document.getElementById('lane-preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} onKeyDown={e => e.key === 'Enter' && go({ lane: l.code, page: String(page) })}
              className={`h-[54px] border-b border-line last:border-0 cursor-pointer outline-none ${sel?.code === l.code ? 'bg-mist shadow-[inset_3px_0_0_#D33A35]' : 'hover:bg-ice focus:bg-ice'}`}>
              <td className={td}><div className="font-bold truncate"><Flag c={l.country} />{l.name}</div><div className="text-[11px] text-mute truncate">{l.country} · <span className="font-[family-name:var(--font-mono)]">{l.code}</span></div></td>
              <td className={td}>{l.hub ? <span title={`Transshipment at ${l.hub}`} className="inline-flex max-w-full items-center h-[22px] px-2 rounded-full bg-mist text-navy text-[11.5px] font-bold"><span className="truncate">{l.hub}</span></span> : <span className="text-mute text-[12px]">Direct</span>}</td>
              <td className={`${td} text-right tabular-nums`}>{l.transit} d</td><td className={`${td} text-right tabular-nums`}>{fmt(l.km)} km</td>
              <td className={`${td} text-right tabular-nums`}>{fmt(l.wos)}</td><td className={`${td} text-right tabular-nums font-bold`}>{fmt(l.containers)}</td>
              <td className={td}><span className="block truncate text-[12.5px]" title={l.lines.map(x => `${x.line} ${x.containers}`).join(' · ')}>{l.lines.slice(0, 4).map(x => <span key={x.line} className="mr-2 whitespace-nowrap">{x.line} <span className="text-mute">{fmt(x.containers)}</span></span>)}</span></td>
            </tr>)}</tbody></table>
          {data && !data.rows.length && <p className="text-center text-mute py-12 text-sm">No lanes match these filters.</p>}
        </div>
        {data && <PagerBar page={data.page} pages={data.pages} total={data.total} per={data.per} go={n => go({ page: String(n) })} next={data.page < data.pages ? api(data.page + 1) : undefined} noun="lanes" />}
      </Card>
    </div>
  </div>;
}
export default function Page() { return <Suspense><Lanes /></Suspense>; }
