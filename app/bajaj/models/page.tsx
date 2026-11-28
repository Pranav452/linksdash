'use client';
import { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import useSWR, { preload } from 'swr';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui';
import { fetcher, fmt } from '@/lib/client';
import { BTitle, Est, Flag } from '@/components/bajaj/bits';
import { ModelArt } from '@/components/bajaj/ModelArt';
import type { UnitKind } from '@/components/bajaj/loadTypes';

const Showcase = dynamic(() => import('@/components/bajaj/ModelShowcase3D'), { ssr: false, loading: () => <div className="skel w-full h-full" /> });
export type M = { key: string; label: string; category: string | null; kind: UnitKind; kerbKg: number | null; crate: [number, number, number] | null; estUnitKg: number | null; wos: number; units: number; containers: number; teu: number; estT: number;
  topDest: { country: string; containers: number }[]; upc: { state: string; achieved: number | null }[]; typicalCbu: number | null; spark: number[]; variants: string[]; states: string[] };
const Spark = ({ v }: { v: number[] }) => { if (v.length < 2) return null; const m = Math.max(...v, 1); return <svg viewBox={`0 0 ${v.length - 1} 20`} preserveAspectRatio="none" className="w-full h-6"><polyline fill="none" stroke="#2D3688" strokeWidth="1.5" vectorEffect="non-scaling-stroke" points={v.map((y, i) => `${i},${20 - (y / m) * 18}`).join(' ')} /></svg>; };
const CAT: Record<string, string> = { motorcycle: 'Motorcycle', scooter: 'Electric scooter', '3-wheeler': '3-wheeler', parts: 'Parts / frames' };

export default function Models() {
  const { data } = useSWR<{ models: M[] }>('/api/bajaj/models', fetcher); const r = useRouter();
  const [hero, setHero] = useState<UnitKind>('bike');
  return <div>
    <BTitle title="Vehicle models" sub="Every model in the work orders — units, containers, destinations and the packed weights used in estimates" />
    <div className="grid lg:grid-cols-[1fr_1.4fr] gap-4 mb-4">
      <Card className="!p-0 overflow-hidden"><div className="h-[260px] bg-[linear-gradient(135deg,#0C1238,#1D2665)] relative"><Showcase kind={hero} />
        <div className="absolute bottom-3 left-3 flex gap-1.5">{([['bike', 'Motorcycle'], ['3w', '3-wheeler'], ['crate', 'CKD kit'], ['parts', 'Parts']] as [UnitKind, string][]).map(([k, l]) => <button key={k} onClick={() => setHero(k)} className={`h-7 px-3 rounded-full text-[12px] font-bold ${hero === k ? 'bg-white text-navy' : 'bg-white/15 text-white'}`}>{l}</button>)}</div></div></Card>
      <Card title="How model estimates work">
        <ul className="text-[13px] text-mute space-y-1.5 list-disc pl-4">
          <li>Kerb weights from published Bajaj Auto, KTM and Triumph specifications (rounded).</li>
          <li>Packed weight per unit: CBU crate = kerb + 25 kg; SKD = kerb × 1.03 + 12 kg; CKD/PLP kit = kerb × 1.02 + 6 kg; parts kit = kerb × 0.55 + 4 kg; frame = 14 kg.</li>
          <li>Packed volume: CBU crate dims below; SKD 52 %, bike CKD 26 %, 3-wheeler CKD 32 %, parts 22 %, frames 7 % of the CBU crate.</li>
          <li>Totals capped at the container’s max payload. All such values are marked <Est tip="Estimated: computed from the model table, not weighed." />.</li>
        </ul>
      </Card>
    </div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {!data && Array.from({ length: 6 }, (_, i) => <div key={i} className="skel h-[260px] rounded-[14px]" />)}
      {data?.models.map(m => <Link key={m.key} href={`/bajaj/models/${m.key}`} onMouseEnter={() => { r.prefetch(`/bajaj/models/${m.key}`); preload(`/api/bajaj/models/${m.key}`, fetcher); }} className="block">
        <Card className="h-full hover:border-navy transition-colors">
          <div className="flex items-start gap-3"><div className="w-[110px] h-[70px] rounded-lg bg-ice grid place-items-center shrink-0"><ModelArt model={m.label} kind={m.kind} className="w-[96px] h-auto" /></div>
            <div className="min-w-0"><div className="font-bold text-[16px] truncate">{m.label}</div><div className="text-[12px] text-mute">{CAT[m.category ?? ''] ?? m.category} · {m.states.join(' / ')}</div>
              <div className="text-[12px] mt-1">{m.kerbKg ? <>kerb {m.kerbKg} kg · packed {fmt(m.estUnitKg, 0)} kg<Est tip="Median packed weight per unit across this model’s work orders" /></> : <>packed per container<Est tip="Spare-part lots: typical kg per container" /></>}</div></div></div>
          <div className="grid grid-cols-3 gap-2 mt-4 text-center">{[['Units', m.units], ['Containers', m.containers], ['WOs', m.wos]].map(([l, v]) => <div key={l as string} className="rounded-lg bg-ice py-1.5"><div className="lbl !text-[10px]">{l}</div><div className="font-bold tabular-nums">{fmt(v as number)}</div></div>)}</div>
          <div className="mt-3"><Spark v={m.spark} /></div>
          <div className="text-[12px] text-mute mt-1 truncate">{m.topDest.slice(0, 3).map(d => <span key={d.country} className="mr-2"><Flag c={d.country} />{d.country}</span>)}</div>
        </Card></Link>)}
    </div>
  </div>;
}
