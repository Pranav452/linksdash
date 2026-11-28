'use client';
import Link from 'next/link';
import { preload } from 'swr';
import { useRouter } from 'next/navigation';
import { fetcher, fmt, dShort } from '@/lib/client';
import { Src, Flag, BStatus } from '@/components/bajaj/bits';
import { ModelBadge } from '@/components/bajaj/ModelArt';
import type { UnitKind } from '@/components/bajaj/loadTypes';

export type GridRow = { wo: string; tab: string; model: string | null; family: string | null; category: string | null; veh: string | null; qty: number | null; cont: number; ctype: string | null; cargo: string | null; country: string | null; pod: string | null; podName: string | null;
  line: string | null; vessel: string | null; voyage: string | null; plant: string | null; gate: string | null; stuffing: string | null; etd: string | null; eta: string | null; etaSrc: 'sheet' | 'carrier-live' | 'estimated' | null; etaMethod: string | null; status: string; statusEst: boolean; haz: boolean | null; cutoff: string };

export const kindOfCat = (c: string | null, f?: string | null): UnitKind => (f === 'SPARE_PARTS' || c === 'parts' ? 'parts' : c === '3-wheeler' ? '3w' : 'bike');

export function WOTable({ rows, loading }: { rows?: GridRow[]; loading?: boolean }) {
  const r = useRouter();
  return <div className={`overflow-x-auto -mx-1 px-1 transition-opacity ${loading ? 'opacity-60' : ''}`}><table className="w-full text-[13px] min-w-[1100px]">
    <thead><tr className="border-b border-line text-left">{['WO', 'Model', 'Qty', 'Cntr', 'Type', 'Destination', 'Line / vessel', 'Plant', 'ETD', 'ETA', 'Status'].map(h => <th key={h} className="lbl !text-[11px] font-normal py-2 px-2 first:pl-0 whitespace-nowrap">{h}</th>)}</tr></thead>
    <tbody>{rows?.map(w => <tr key={w.wo} className="border-b border-line last:border-0 hover:bg-ice cursor-pointer" onMouseEnter={() => { r.prefetch(`/bajaj/work-orders/${encodeURIComponent(w.wo)}`); preload(`/api/bajaj/wo/${encodeURIComponent(w.wo)}`, fetcher); }} onMouseDown={e => { if (e.button === 0) r.push(`/bajaj/work-orders/${encodeURIComponent(w.wo)}`); }}>
      <td className="py-2 px-2 pl-0"><Link href={`/bajaj/work-orders/${encodeURIComponent(w.wo)}`} className="font-[family-name:var(--font-mono)] text-navy font-semibold hover:underline">{w.wo}</Link><div className="text-[11px] text-mute">{w.tab}</div></td>
      <td className="py-2 px-2"><ModelBadge model={w.model ?? w.veh ?? 'Not provided'} kind={kindOfCat(w.category, w.family)} />{w.haz && <span title="Hazardous cargo (HAZ = YES)" className="ml-1 text-[10.5px] font-bold text-red">HAZ</span>}</td>
      <td className="py-2 px-2 text-right tabular-nums">{fmt(w.qty)}</td><td className="py-2 px-2 text-right tabular-nums">{fmt(w.cont)}</td>
      <td className="py-2 px-2 whitespace-nowrap">{w.ctype ?? '—'} <span className="text-mute">{w.cargo ?? ''}</span></td>
      <td className="py-2 px-2 whitespace-nowrap"><Flag c={w.country} />{w.podName ?? '—'}<div className="text-[11px] text-mute">{w.country}</div></td>
      <td className="py-2 px-2 whitespace-nowrap">{w.line ?? '—'}<div className="text-[11px] text-mute truncate max-w-[180px]">{[w.vessel, w.voyage].filter(Boolean).join(' · ')}</div></td>
      <td className="py-2 px-2">{w.plant ?? '—'}<div className="text-[11px] text-mute">{w.gate}</div></td>
      <td className="py-2 px-2 whitespace-nowrap tabular-nums">{dShort(w.etd)}</td>
      <td className="py-2 px-2 whitespace-nowrap tabular-nums">{dShort(w.eta)} {w.etaSrc && <Src s={{ source: w.etaSrc, method: w.etaMethod ?? '' }} />}</td>
      <td className="py-2 px-2"><BStatus s={w.status} est={w.statusEst} /></td></tr>)}</tbody></table>
    {!loading && rows && !rows.length && <p className="text-mute text-sm py-6 text-center">No work orders for the current filters.</p>}
    {!rows && Array.from({ length: 10 }, (_, i) => <div key={i} className="skel h-10 mt-2" />)}
  </div>;
}

export function Pager({ page, pages, total, set }: { page: number; pages: number; total: number; set: (p: number) => void }) {
  return <div className="flex items-center justify-between pt-3 text-[12px] text-mute"><span>{total ? `${(page - 1) * 20 + 1}–${Math.min(total, page * 20)} of ${fmt(total)}` : '0'}</span>
    <div className="flex items-center gap-1.5"><button disabled={page <= 1} onClick={() => set(page - 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">‹</button><span>{page} / {pages}</span><button disabled={page >= pages} onClick={() => set(page + 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">›</button></div></div>;
}

