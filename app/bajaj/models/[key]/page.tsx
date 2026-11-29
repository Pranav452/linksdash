'use client';
import { Suspense, use, useEffect } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import useSWR, { preload } from 'swr';
import { Card } from '@/components/ui';
import { BarList, SectionTitle } from '@/components/Page';
import { VBars } from '@/components/lazy';
import { fetcher, fmt } from '@/lib/client';
import { useBF, withQS } from '@/lib/bajaj/client';
import { Est, Flag, BTitle } from '@/components/bajaj/bits';
import { WOTable, type GridRow } from '@/components/bajaj/WOTable';
import { useListState, PagerBar, nextSort } from '@/components/bajaj/lists/kit';
import { monLabel } from '@/components/bajaj/lists/charts';
import { modelAsset } from '@/lib/bajaj/modelAssets';
import type { UnitKind, LoadPlan } from '@/components/bajaj/loadTypes';
import LoadView from '@/components/bajaj/LoadView';

const Showcase = dynamic(() => import('@/components/bajaj/ModelShowcase3D'), { ssr: false, loading: () => <div className="skel w-full h-full !rounded-none" /> });
type D = { plan?: LoadPlan | null; planWo?: string | null; key: string; label: string; category: string | null; kind: UnitKind; kerbKg: number | null; crate: [number, number, number] | null; estUnitKg: number | null; wos: number; units: number; containers: number; teu: number; estT: number;
  topDest: { country: string; containers: number }[]; upc: { state: string; achieved: number | null }[]; typicalCbu: number | null; trend: { label: string; v: number }[]; variants: string[]; states?: string[] };
type G = { total: number; page: number; pages: number; per: number; rows: GridRow[] };
const CAT: Record<string, string> = { motorcycle: 'Motorcycle', scooter: 'Electric scooter', '3-wheeler': '3-wheeler', parts: 'Spare parts' };
const STATE: Record<string, string> = { CBU: 'Built-up (CBU)', SKD: 'Semi knocked-down (SKD)', CKD: 'Knocked-down kit (CKD)', PLP: 'Kit (PLP)', SP: 'Spare parts', PARTS: 'Parts lots', FRAMES: 'Frame lots' };
const m = (mm: number) => (mm / 1000).toFixed(2);
const TEXT_SORTS = ['wo', 'model', 'dest', 'line', 'plant', 'agent', 'booking', 'tab', 'country'];

function Spec({ label, children, tip }: { label: string; children: React.ReactNode; tip?: string }) {
  return <div className="rounded-[10px] bg-ice px-3 py-2.5 min-w-0" title={tip}><div className="lbl !text-[10.5px] truncate" title={label}>{label}</div><div className="font-bold text-[16px] mt-0.5 tabular-nums leading-snug break-words">{children}</div></div>;
}

function ModelPage({ k }: { k: string }) {
  const { qs } = useBF();
  const { p, page, go } = useListState(['sort', 'dir'] as const);
  const sort = p.sort || 'etd', dir = p.dir || 'desc';
  const { data: d, error } = useSWR<D>(`/api/bajaj/models/${encodeURIComponent(k)}?page=1`, fetcher, { revalidateOnFocus: false });
  const gq = (n: number) => { const s = new URLSearchParams(qs); s.set('model', k); s.set('sort', sort); s.set('dir', dir); s.set('page', String(n)); return `/api/bajaj/grid?${s}`; };
  const { data: g, isValidating } = useSWR<G>(gq(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (g && page < g.pages) preload(gq(page + 1), fetcher); }, [g, page]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <div className="rounded-[14px] bg-white border border-line p-10 text-center"><p className="font-bold">Model not found</p><Link href={withQS('/bajaj/models', qs)} className="text-navy text-[13px] hover:underline">← Back to vehicle models</Link></div>;
  const a = modelAsset(k);
  const parts = d?.kind === 'parts';
  const cbu = d && (d.kind === 'bike' || d.kind === '3w');
  const crateTxt = d?.crate ? `${m(d.crate[0])} × ${m(d.crate[1])} × ${m(d.crate[2])}` : '—';
  const callouts = d ? [
    ...(d.kerbKg ? [{ k: 'Kerb weight', v: `${fmt(d.kerbKg)} kg` }] : []),
    ...(d.crate ? [{ k: cbu ? 'CBU crate L × W × H' : 'Pallet L × W × H', v: `${crateTxt} m`, est: true }] : []),
    ...(cbu ? [{ k: 'Units per crate', v: '1 (built-up)' }] : []),
    ...(d.typicalCbu ? [{ k: cbu ? 'Crates per 40HC' : 'Pallets per 40HC', v: `≈ ${fmt(d.typicalCbu)}`, est: true }] : []),
  ] : [];

  return <div>
    <Link href={withQS('/bajaj/models', qs)} className="text-[12px] text-navy hover:underline">← Vehicle models</Link>
    {d ? <BTitle title={d.label} sub={<span className="flex flex-wrap items-center gap-x-2 gap-y-1">{(CAT[d.category ?? ''] ?? d.category ?? 'Model') !== d.label && <span>{CAT[d.category ?? ''] ?? d.category ?? 'Model'}</span>}{d.variants.length > 0 && <><span className="text-line">|</span><span className="text-mute">Variants</span>{d.variants.slice(0, 3).map(v => <span key={v} className="inline-flex items-center h-[22px] px-2 rounded-full bg-mist text-navy font-bold text-[11.5px] whitespace-nowrap">{v}</span>)}{d.variants.length > 3 && <span title={d.variants.slice(3).join(' · ')} className="inline-flex items-center h-[22px] px-2 rounded-full bg-ice text-mute font-bold text-[11.5px] cursor-help">+{d.variants.length - 3} more</span>}</>}</span>} count={g?.total ?? null} noun="work orders" />
      : <div className="mb-5"><div className="skel h-8 w-64" /><div className="skel h-4 w-96 mt-3" /></div>}

    {/* hero: showcase + spec panel, equal height */}
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-4 items-stretch">
      <Card className="!p-0 overflow-hidden"><div className="relative h-[360px] sm:h-[440px] lg:h-full lg:min-h-[470px]">
        {d ? <Showcase kind={d.kind} family={k} label={d.label} crate={d.crate} callouts={callouts} packLabel={d.typicalCbu ? `≈ ${fmt(d.typicalCbu)} crates per 40HC · est.` : null} /> : <div className="skel w-full h-full !rounded-none" />}
      </div></Card>
      <Card title="Shipping profile" right={d && <span className="text-[12px] text-mute">all work orders for this model</span>} className="flex flex-col">
        {!d ? <div className="grid grid-cols-2 gap-2">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel h-[58px]" />)}</div> : <>
          <div className="grid grid-cols-2 gap-2">
            {parts ? <>
              <Spec label="Packing">Cartons on pallets</Spec>
              <Spec label="Cargo weight">{fmt(d.estT, 0)} t<Est tip="Sum of the estimated packed weight across this model’s work orders" /></Spec>
              <Spec label="Pallet L×W×H (m)" tip="Typical export pallet with cartons">{crateTxt}{d.crate && <Est tip="Typical export pallet footprint and stack height, not measured" />}</Spec>
              <Spec label="Pallets per 40HC" tip="Pallets on the floor, stacked where the height allows">{d.typicalCbu ? <>≈ {fmt(d.typicalCbu)}<Est tip="Pallets on the floor, stacked where the height allows" /></> : '—'}</Spec>
            </> : <>
              <Spec label="Kerb weight">{d.kerbKg ? `${fmt(d.kerbKg)} kg` : '—'}</Spec>
              <Spec label="Packed per unit">{d.estUnitKg ? <>{fmt(d.estUnitKg)} kg<Est tip="Median packed weight per unit across this model’s work orders (kerb weight plus packing for its pack state)" /></> : '—'}</Spec>
              <Spec label="Crate L×W×H (m)" tip="Typical crate for this model class">{crateTxt}{d.crate && <Est tip="Typical crate dimensions for this model class, not measured" />}</Spec>
              <Spec label="Units per crate">1 · built-up</Spec>
              <Spec label="Crates per 40HC" tip="Crates laid on the floor, stacked where the height allows">{d.typicalCbu ? <>≈ {fmt(d.typicalCbu)}<Est tip="Crates laid flat on the floor, stacked where height allows" /></> : '—'}</Spec>
            </>}
            {!parts && <Spec label="Work orders">{fmt(d.wos)}</Spec>}
            {parts ? <><Spec label="Work orders">{fmt(d.wos)}</Spec><Spec label="Containers">{fmt(d.containers)}</Spec></> : <><Spec label="Units shipped">{fmt(d.units)}</Spec><Spec label="Containers">{fmt(d.containers)}</Spec></>}
            {parts && <><Spec label="TEU">{fmt(d.teu)}</Spec><Spec label="Countries">{d.topDest.length}{d.topDest.length >= 5 ? '+' : ''}</Spec></>}
          </div>
          <div className="mt-4">
            <div className="lbl !text-[10.5px] mb-1.5">Destinations</div>
            <div className="flex flex-wrap gap-1.5">{d.topDest.length ? d.topDest.map(t => <span key={t.country} className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full bg-ice text-[12px] font-semibold text-ink"><Flag c={t.country} />{t.country}<span className="text-mute font-normal tabular-nums">{fmt(t.containers)}</span></span>) : <span className="text-[13px] text-mute">No destinations on the work orders</span>}</div>
          </div>
          {d.upc.length > 0 && <div className="mt-4 lg:mt-auto pt-3">
            <div className="lbl !text-[10.5px] mb-1.5" title="Units shipped ÷ 40-ft equivalent containers, by pack state">Achieved units per 40-ft container</div>
            <div className="divide-y divide-line text-[13px]">{d.upc.map(u => <div key={u.state} className="flex justify-between py-1.5"><span className="text-ink">{STATE[u.state] ?? u.state}</span><span className="font-bold tabular-nums">{u.achieved != null ? fmt(u.achieved, 0) : '—'}</span></div>)}</div>
          </div>}
        </>}
      </Card>
    </div>

    {d?.plan && <>
      <SectionTitle sub={`a typical ${d.plan.box} for this model · work order ${d.planWo}`}>Container loading</SectionTitle>
      <Card><LoadView plan={d.plan} initial="3d" />
        <div className="mt-3 text-right"><Link href={withQS(`/bajaj/work-orders/${encodeURIComponent(d.planWo ?? '')}`, qs) + (qs ? '&' : '?') + 't=containers'} className="text-[12.5px] font-bold text-navy hover:underline">Open work order {d.planWo} →</Link></div>
      </Card>
    </>}

    <SectionTitle sub="every work order for this model, by stuffing month">Volume & destinations</SectionTitle>
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-4 items-stretch">
      <Card title="Monthly volume" right={<span className="text-[12px] text-mute">{parts ? 'containers' : 'units'} by stuffing month</span>}>
        {d ? d.trend.length ? <VBars data={d.trend.map(t => ({ label: monLabel(t.label), v: t.v }))} series={[{ key: 'v', label: parts ? 'Containers' : 'Units', color: '#2D3688' }]} height={260} highlightLast={false} /> : <p className="text-[13px] text-mute py-16 text-center">No dated work orders for this model</p> : <div className="skel h-[260px]" />}
      </Card>
      <Card title="Top destinations" right={<span className="text-[12px] text-mute">containers</span>} className="flex flex-col">
        <BarList rows={d?.topDest.map(t => ({ label: <><Flag c={t.country} />{t.country}</>, v: t.containers, key: t.country }))} fmtv={v => fmt(v)} />
        {d && <div className="mt-auto pt-5">
          <div className="grid grid-cols-3 gap-2">
            <Spec label="TEU">{fmt(d.teu)}</Spec>
            <Spec label="Weight">{fmt(d.estT, 0)} t<Est tip="Sum of the estimated packed weight across this model’s work orders" /></Spec>
            <Spec label={parts ? 'Work orders' : 'Avg load'} tip={parts ? undefined : 'Average units per container across this model’s work orders'}>{parts ? fmt(d.wos) : d.containers ? <>{fmt(d.units / d.containers, 0)}<span className="text-[12px] font-normal text-mute ml-1">units</span></> : '—'}</Spec>
          </div>
          <p className="text-[12px] text-mute mt-3">{d.topDest.length < 5 ? `Shipped to ${d.topDest.length} ${d.topDest.length === 1 ? 'country' : 'countries'}` : 'Top 5 destination countries'} · {fmt(d.containers)} {d.containers === 1 ? 'container' : 'containers'} in total</p>
        </div>}
      </Card>
    </div>

    <SectionTitle sub="for the filters above">Work orders</SectionTitle>
    <Card className="!p-0 overflow-hidden">
      <WOTable rows={g?.rows} loading={isValidating && !!g} cols={['wo', 'qty', 'cont', 'dest', 'line', 'etd', 'eta', 'slip', 'status']} sort={sort} dir={dir}
        onSort={id => go(nextSort({ sort, dir }, id, TEXT_SORTS))} empty="No work orders for this model under the current filters." />
      {g && <PagerBar page={g.page} pages={g.pages} total={g.total} per={g.per} go={n => go({ page: String(n) })} next={g.page < g.pages ? gq(g.page + 1) : undefined} noun="work orders" />}
    </Card>
  </div>;
}

export default function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params);
  return <Suspense fallback={<div className="skel h-[600px]" />}><ModelPage k={decodeURIComponent(key)} /></Suspense>;
}
