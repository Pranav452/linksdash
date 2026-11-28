'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import useSWR from 'swr';
import { Card } from '@/components/ui';
import { BarList, Stat } from '@/components/Page';
import { VBars } from '@/components/lazy';
import { fetcher, fmt } from '@/lib/client';
import { Est, Flag, BTitle } from '@/components/bajaj/bits';
import { ModelArt } from '@/components/bajaj/ModelArt';
import { WOTable, Pager, type GridRow } from '@/components/bajaj/WOTable';
import type { UnitKind } from '@/components/bajaj/loadTypes';

const Showcase = dynamic(() => import('@/components/bajaj/ModelShowcase3D'), { ssr: false, loading: () => <div className="skel w-full h-full" /> });
type D = { key: string; label: string; category: string | null; kind: UnitKind; kerbKg: number | null; crate: [number, number, number] | null; estUnitKg: number | null; wos: number; units: number; containers: number; teu: number; estT: number;
  topDest: { country: string; containers: number }[]; upc: { state: string; achieved: number | null }[]; typicalCbu: number | null; trend: { label: string; v: number }[]; variants: string[]; rows: GridRow[]; total: number; page: number; pages: number };

export default function Model({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params); const [page, setPage] = useState(1);
  const { data: d, isValidating } = useSWR<D>(`/api/bajaj/models/${key}?page=${page}`, fetcher, { keepPreviousData: true });
  if (!d) return <div className="skel h-[600px]" />;
  return <div>
    <Link href="/bajaj/models" className="text-[12px] text-navy hover:underline">← Vehicle models</Link>
    <BTitle title={d.label} sub={`${d.category ?? ''} · ${d.variants.join(' · ')}`} />
    <div className="grid lg:grid-cols-[1fr_1.3fr] gap-4">
      <Card className="!p-0 overflow-hidden"><div className="h-[280px] bg-[linear-gradient(135deg,#0C1238,#1D2665)] relative"><Showcase kind={d.kind} /><div className="absolute top-3 left-3 bg-white/95 rounded-lg p-1.5"><ModelArt model={d.label} kind={d.kind} className="w-[90px] h-auto" /></div></div></Card>
      <Card title="Shipping profile">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <Stat label="Units shipped" value={fmt(d.units)} /><Stat label="Containers" value={fmt(d.containers)} /><Stat label="Work orders" value={fmt(d.wos)} />
          <Stat label="Kerb weight" value={d.kerbKg ? `${d.kerbKg} kg` : '—'} /><Stat label="Packed / unit (est.)" value={<>{d.estUnitKg ? `${fmt(d.estUnitKg, 0)} kg` : '—'}<Est tip="Median packed weight per unit from the packing-state factors" /></>} />
          <Stat label="CBU crate (est.)" value={d.crate ? <>{d.crate.map(x => (x / 1000).toFixed(2)).join(' × ')} m<Est tip="Typical crate for this model class (l × w × h)" /></> : '—'} />
        </div>
        <div className="lbl !text-[10.5px] mt-4 mb-2">Units per 40-ft equivalent: achieved vs typical CBU fit</div>
        <div className="space-y-1.5 text-[13px]">{d.upc.map(u => <div key={u.state} className="flex justify-between border-b border-line pb-1"><span>{u.state}</span><span className="font-bold tabular-nums">{fmt(u.achieved, 1)}</span></div>)}
          {d.typicalCbu != null && <div className="flex justify-between text-mute"><span>Typical CBU crates per 40HC <Est tip="Crates laid flat on the floor, stacked where height allows" /></span><span className="tabular-nums">{d.typicalCbu}</span></div>}</div>
      </Card>
    </div>
    <div className="grid lg:grid-cols-[1.5fr_1fr] gap-4 mt-4">
      <Card title="Monthly volume" right={<span className="text-[12px] text-mute">units (or containers for parts)</span>}><VBars data={d.trend.map(t => ({ label: t.label, v: t.v }))} series={[{ key: 'v', label: 'Units', color: '#2D3688' }]} height={240} /></Card>
      <Card title="Top destinations"><BarList rows={d.topDest.map(t => ({ label: <><Flag c={t.country} />{t.country}</>, v: t.containers, key: t.country }))} fmtv={v => `${fmt(v)} cntr`} /></Card>
    </div>
    <Card title="Work orders" className="mt-4"><WOTable rows={d.rows} loading={isValidating} /><Pager page={d.page} pages={d.pages} total={d.total} set={setPage} /></Card>
  </div>;
}
