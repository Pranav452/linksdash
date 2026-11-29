'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import useSWR, { preload } from 'swr';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui';
import { fetcher, fmt } from '@/lib/client';
import { useBF, withQS } from '@/lib/bajaj/client';
import { BTitle, Est, Flag } from '@/components/bajaj/bits';
import { ModelArt } from '@/components/bajaj/ModelArt';
import type { UnitKind } from '@/components/bajaj/loadTypes';
import { useListState, SearchBox, Seg, PagerBar, SortTh, nextSort, selCls } from '@/components/bajaj/lists/kit';
import { MonthSpark, monLabel } from '@/components/bajaj/lists/charts';

const Showcase = dynamic(() => import('@/components/bajaj/ModelShowcase3D'), { ssr: false, loading: () => <div className="skel w-full h-full !rounded-none" /> });
export type M = { key: string; label: string; category: string | null; kind: UnitKind; kerbKg: number | null; crate: [number, number, number] | null; estUnitKg: number | null; wos: number; units: number; pieces: number | null; containers: number; teu: number; estT: number;
  topDest: { country: string; containers: number }[]; upc: { state: string; achieved: number | null }[]; typicalCbu: number | null; spark: number[]; variants: string[]; states: string[] };
type Mix = { cat: string; models: number; units: number; containers: number; wos: number };
type R = { total: number; page: number; pages: number; per: number; rows: M[]; months: string[]; all: number; mix: Mix[]; totals: { units: number; containers: number; wos: number }; top: { key: string; label: string; containers: number } | null };
const MIXC: Record<string, string> = { motorcycle: '#2D3688', '3-wheeler': '#E03A3E', scooter: '#7F8BD6', parts: '#C9CEEA', other: '#E4E7F2' };

function ModelMix({ d, href }: { d?: R; href: (k: string) => string }) {
  const tc = d?.totals.containers || 1;
  const tiles: [string, string][] = d ? [['Models shipped', fmt(d.all)], ['Units', fmt(d.totals.units)], ['Containers', fmt(d.totals.containers)], ['Work orders', fmt(d.totals.wos)]] : [];
  return <Card title="Model mix" right={<span className="text-[12px] text-mute">share of containers</span>} className="h-full">
    {!d ? <div className="skel h-[180px] rounded-[10px]" /> : <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{tiles.map(([k, v]) => <div key={k} className="rounded-[10px] bg-ice px-3 py-2.5 min-w-0"><div className="lbl !text-[10px] truncate">{k}</div><div className="num text-[20px] mt-0.5 tabular-nums">{v}</div></div>)}</div>
      <div className="flex h-2.5 rounded-full overflow-hidden mt-5 bg-mist">{d.mix.map(c => <div key={c.cat} title={`${CAT[c.cat] ?? c.cat} · ${fmt(c.containers)} containers`} style={{ width: `${(c.containers / tc) * 100}%`, background: MIXC[c.cat] ?? MIXC.other }} />)}</div>
      <div className="mt-3 divide-y divide-line">{d.mix.map(c => <div key={c.cat} className="flex items-center gap-3 py-2 text-[13px]">
        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: MIXC[c.cat] ?? MIXC.other }} />
        <span className="font-bold min-w-0 truncate">{CAT[c.cat] ?? c.cat}</span>
        <span className="text-mute text-[12px] hidden sm:inline">{c.models} {c.models === 1 ? 'model' : 'models'}{c.units ? ` · ${fmt(c.units)} units` : ''}</span>
        <span className="ml-auto tabular-nums text-mute text-[12px]">{fmt(c.containers)} ctrs</span>
        <span className="w-12 text-right tabular-nums font-bold">{Math.round((c.containers / tc) * 100)}%</span></div>)}</div>
      {d.top && <Link href={href(d.top.key)} className="mt-2 flex items-center justify-between rounded-[10px] bg-ice px-3 py-2 text-[12.5px] hover:bg-mist"><span className="text-mute">Highest volume</span><span className="font-bold text-navy truncate ml-2">{d.top.label} · {fmt(d.top.containers)} containers →</span></Link>}
    </>}
  </Card>;
}
const CAT: Record<string, string> = { motorcycle: 'Motorcycle', scooter: 'Electric scooter', '3-wheeler': '3-wheeler', parts: 'Spare parts' };
const KEYS = ['mq', 'sort', 'dir', 'view'] as const;
const NOUNIT = 'Spare-part lots are shipped by the container — the work orders carry no unit count';

/** units cell: real units, pieces for parts kits, or an explained dash */
function unitsOf(m: M): { label: string; v: string; tip?: string } {
  if (m.kind === 'parts') return m.pieces ? { label: 'Pieces', v: fmt(m.pieces) } : { label: 'Units', v: '—', tip: NOUNIT };
  return { label: 'Units', v: fmt(m.units) };
}

const PACK_SHORT: Record<string, string> = { CBU: 'CBU', SKD: 'SKD', CKD: 'CKD', PLP: 'kits', SP: 'spares', PARTS: 'parts', FRAMES: 'frames' };
const PACK_FULL: Record<string, string> = { CBU: 'built-up (CBU)', SKD: 'semi knocked-down (SKD)', CKD: 'knocked-down (CKD)', PLP: 'parts kits (PLP)', SP: 'spare parts', PARTS: 'parts lots', FRAMES: 'frame lots' };

function ModelCard({ m, months, href }: { m: M; months: string[]; href: string }) {
  const r = useRouter(); const u = unitsOf(m);
  const extra = m.variants.length - 1;
  return <Link href={href} onMouseEnter={() => { r.prefetch(`/bajaj/models/${m.key}`); preload(`/api/bajaj/models/${m.key}`, fetcher); }} className="block h-full min-w-0 group">
    <Card className="h-full flex flex-col group-hover:border-navy transition-colors !p-[18px]">
      <div className="flex items-start gap-3">
        <div className="w-[104px] h-[68px] rounded-[10px] bg-ice grid place-items-center shrink-0"><ModelArt model={m.label} kind={m.kind} className="w-[92px] h-[60px] object-contain" /></div>
        <div className="min-w-0 flex-1">
          <div className="font-bold text-[16px] truncate" title={m.label}>{m.label}</div>
          <div className="text-[12px] text-mute truncate" title={`Shipped as: ${m.states.map(x => PACK_FULL[x] ?? x).join(', ')}`}>{CAT[m.category ?? ''] ?? m.category ?? 'Model'} · {m.states.length > 3 ? `${m.states.slice(0, 2).map(x => PACK_SHORT[x] ?? x).join(', ')} +${m.states.length - 2}` : m.states.map(x => PACK_SHORT[x] ?? x).join(', ')}</div>
          <div className="text-[12px] mt-1 truncate">{m.kerbKg ? <>Kerb {fmt(m.kerbKg)} kg · packed {fmt(m.estUnitKg, 0)} kg<Est tip="Median packed weight per unit across this model’s work orders" /></> : <span className="text-mute">Packed weight per container<Est tip="Spare-part lots: weight estimated per container, not per unit" /></span>}</div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
        <div className="rounded-lg bg-ice py-1.5" title={u.tip}><div className="lbl !text-[10px]">{u.label}</div><div className={`font-bold tabular-nums ${u.tip ? 'text-mute cursor-help' : ''}`}>{u.v}</div></div>
        <div className="rounded-lg bg-ice py-1.5"><div className="lbl !text-[10px]">Containers</div><div className="font-bold tabular-nums">{fmt(m.containers)}</div></div>
        <div className="rounded-lg bg-ice py-1.5"><div className="lbl !text-[10px]">Work orders</div><div className="font-bold tabular-nums">{fmt(m.wos)}</div></div>
      </div>
      <div className="mt-4 mb-3"><MonthSpark v={m.spark} months={months} /></div>
      <div className="mt-auto pt-3 flex items-center gap-2 text-[12px] border-t border-line min-w-0">
        <span className="text-mute truncate flex-1 min-w-0">{m.topDest.slice(0, 2).map(d => <span key={d.country} className="mr-2 whitespace-nowrap"><Flag c={d.country} />{d.country}</span>)}</span>
        {m.variants.length > 0 && <span title={m.variants.join('\n')} className="shrink-0 inline-flex items-center gap-1 max-w-[46%]"><span className="truncate px-2 h-[22px] leading-[22px] rounded-full bg-mist text-navy font-bold text-[11px]">{m.variants[0]}</span>{extra > 0 && <span className="px-1.5 h-[22px] leading-[22px] rounded-full bg-ice text-mute font-bold text-[11px]">+{extra}</span>}</span>}
      </div>
    </Card>
  </Link>;
}

function Models() {
  const { qs } = useBF(); const { p, page, go } = useListState(KEYS); const router = useRouter();
  const [hero, setHero] = useState<UnitKind>('bike');
  const view = p.view === 'table' ? 'table' : 'cards', sort = p.sort || 'containers', dir = p.sort ? p.dir || 'desc' : 'desc';
  const api = (n: number) => `/api/bajaj/models?${[qs, p.mq && `mq=${encodeURIComponent(p.mq)}`, `sort=${sort}`, `dir=${dir}`, `per=12`, `page=${n}`].filter(Boolean).join('&')}`;
  const { data, isValidating } = useSWR<R>(api(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (data && page < data.pages) preload(api(page + 1), fetcher); }, [data, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const href = (k: string) => withQS(`/bajaj/models/${k}`, qs);
  const range = data?.months.length ? `${monLabel(data.months[0])} – ${monLabel(data.months[data.months.length - 1])}` : '';
  return <div>
    <BTitle title="Vehicle models" sub="Every model shipped — units, containers, destinations and monthly volume" count={data?.all} noun="models" />
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.35fr] gap-4 mb-4">
      <Card className="!p-0 overflow-hidden min-h-[300px] flex"><div className="flex-1 min-h-[300px] bg-[linear-gradient(135deg,#0C1238,#1D2665)] relative"><Showcase kind={hero} />
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-1.5">{([['bike', 'Motorcycle'], ['3w', '3-wheeler'], ['crate', 'CKD kit'], ['parts', 'Parts']] as [UnitKind, string][]).map(([k, l]) => <button key={k} aria-pressed={hero === k} onClick={() => setHero(k)} className={`h-7 px-3 rounded-full text-[12px] font-bold ${hero === k ? 'bg-white text-navy' : 'bg-white/15 text-white hover:bg-white/25'}`}>{l}</button>)}</div></div></Card>
      <ModelMix d={data} href={href} />
    </div>
    <Card className="!p-0 overflow-hidden">
      <div className="p-3 sm:p-4 flex flex-wrap items-center gap-2 border-b border-line">
        <SearchBox value={p.mq} onCommit={v => go({ mq: v })} placeholder="Model, variant or category…" label="Search models" />
        <select aria-label="Sort models" value={`${sort}:${dir}`} onChange={e => { const [s, d] = e.target.value.split(':'); go({ sort: s, dir: d }); }} className={selCls}>
          <option value="containers:desc">Most containers</option><option value="units:desc">Most units</option><option value="wos:desc">Most work orders</option><option value="teu:desc">Most TEU</option><option value="label:asc">Name A–Z</option>
        </select>
        <span className="text-[12.5px] text-mute hidden md:inline">{range && `Trend axis ${range}`}</span>
        <div className="ml-auto"><Seg label="Layout" value={view} opts={[['cards', 'Cards'], ['table', 'Table']]} onChange={v => go({ view: v === 'cards' ? '' : v })} /></div>
      </div>
      <div className={`transition-opacity ${isValidating && data ? 'opacity-60' : ''}`}>
        {view === 'cards' ? <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 auto-rows-fr">
          {!data && Array.from({ length: 6 }, (_, i) => <div key={i} className="skel h-[292px] rounded-[14px]" />)}
          {data?.rows.map(m => <ModelCard key={m.key} m={m} months={data.months} href={href(m.key)} />)}
        </div> : <div className="overflow-x-auto"><table className="w-full text-[13px] table-fixed min-w-[980px]">
          <colgroup><col style={{ width: 250 }} /><col style={{ width: 120 }} /><col style={{ width: 96 }} /><col style={{ width: 104 }} /><col style={{ width: 104 }} /><col style={{ width: 84 }} /><col style={{ width: 200 }} /><col style={{ width: 180 }} /></colgroup>
          <thead><tr>
            <SortTh id="label" label="Model" sort={sort} dir={dir} onSort={id => go(nextSort({ sort, dir }, id, ['label']))} sticky={false} />
            <SortTh label="Category" sticky={false} />
            <SortTh id="units" label="Units" align="right" sort={sort} dir={dir} onSort={id => go(nextSort({ sort, dir }, id))} sticky={false} />
            <SortTh id="containers" label="Containers" align="right" sort={sort} dir={dir} onSort={id => go(nextSort({ sort, dir }, id))} sticky={false} />
            <SortTh id="wos" label="Work orders" align="right" sort={sort} dir={dir} onSort={id => go(nextSort({ sort, dir }, id))} sticky={false} />
            <SortTh id="teu" label="TEU" align="right" sort={sort} dir={dir} onSort={id => go(nextSort({ sort, dir }, id))} sticky={false} />
            <SortTh label="Top destinations" sticky={false} /><SortTh label={`Containers by month`} sticky={false} title={range} />
          </tr></thead>
          <tbody>{!data && Array.from({ length: 8 }, (_, i) => <tr key={i}><td colSpan={8} className="px-4 py-1.5"><div className="skel h-10" /></td></tr>)}
            {data?.rows.map(m => { const u = unitsOf(m); const mx = Math.max(1, ...m.spark); return <tr key={m.key} tabIndex={0} onClick={() => router.push(href(m.key))} onKeyDown={e => e.key === 'Enter' && router.push(href(m.key))} onMouseEnter={() => router.prefetch(`/bajaj/models/${m.key}`)} className="h-[56px] border-b border-line last:border-0 cursor-pointer hover:bg-ice focus:bg-mist outline-none">
              <td className="px-3 pl-4"><span className="flex items-center gap-2.5 min-w-0"><span className="w-[54px] h-[36px] rounded-md bg-ice grid place-items-center shrink-0"><ModelArt model={m.label} kind={m.kind} className="w-[48px] h-[32px]" /></span><span className="min-w-0"><span className="block font-bold truncate">{m.label}</span><span className="block text-[11px] text-mute truncate">{m.variants.slice(0, 1).join('')}{m.variants.length > 1 ? ` +${m.variants.length - 1}` : ''}</span></span></span></td>
              <td className="px-3 truncate">{CAT[m.category ?? ''] ?? m.category}<div className="text-[11px] text-mute truncate" title={m.states.map(x => PACK_FULL[x] ?? x).join(', ')}>{m.states.map(x => PACK_SHORT[x] ?? x).join(', ')}</div></td>
              <td className="px-3 text-right tabular-nums" title={u.tip}>{u.v}{u.label === 'Pieces' && <div className="text-[11px] text-mute">pieces</div>}</td>
              <td className="px-3 text-right tabular-nums font-bold">{fmt(m.containers)}</td><td className="px-3 text-right tabular-nums">{fmt(m.wos)}</td><td className="px-3 text-right tabular-nums">{fmt(m.teu)}</td>
              <td className="px-3"><span className="block truncate text-[12.5px]">{m.topDest.slice(0, 2).map(d => <span key={d.country} className="mr-2 whitespace-nowrap"><Flag c={d.country} />{d.country}</span>)}</span></td>
              <td className="px-3"><svg viewBox={`0 0 ${Math.max(1, m.spark.length - 1)} 20`} preserveAspectRatio="none" className="w-full h-7" role="img" aria-label={`${m.label} containers by month`}><polyline fill="none" stroke="#2D3688" strokeWidth="1.6" vectorEffect="non-scaling-stroke" points={m.spark.map((y, i) => `${i},${19 - (y / mx) * 17}`).join(' ')} /></svg></td>
            </tr>; })}</tbody></table></div>}
        {data && !data.rows.length && <p className="text-center text-mute py-12 text-sm">No models match. <button onClick={() => go({ mq: '' })} className="text-navy font-bold hover:underline">Clear search</button></p>}
      </div>
      {data && <PagerBar page={data.page} pages={data.pages} total={data.total} per={data.per} go={n => go({ page: String(n) })} next={data.page < data.pages ? api(data.page + 1) : undefined} noun="models" />}
    </Card>
  </div>;
}
export default function Page() { return <Suspense><Models /></Suspense>; }
