'use client';
import Link from 'next/link';
import { preload } from 'swr';
import { useRouter } from 'next/navigation';
import { fetcher, fmt } from '@/lib/client';
import { dShort } from '@/lib/bajaj/client';
import { inrL } from '@/lib/bajaj/client';
import { Src, Flag, BStatus } from '@/components/bajaj/bits';
import { ModelBadge } from '@/components/bajaj/ModelArt';
import { SortTh, MiniPager } from '@/components/bajaj/lists/kit';
import type { UnitKind } from '@/components/bajaj/loadTypes';

export type GridRow = { wo: string; tab: string; model: string | null; family: string | null; category: string | null; veh: string | null; qty: number | null; cont: number; ctype: string | null; cargo: string | null; country: string | null; pod: string | null; podName: string | null;
  line: string | null; vessel: string | null; voyage: string | null; plant: string | null; gate: string | null; stuffing: string | null; etd: string | null; eta: string | null; etaSrc: 'sheet' | 'carrier-live' | 'estimated' | 'erp' | null; etaMethod: string | null; status: string; statusEst: boolean; haz: boolean | null; cutoff: string;
  agent?: string | null; booking?: string | null; bl?: string | null; teu?: number; slip?: number | null; cutoffDays?: number | null; buffer?: number; bufferDays?: number | null; detention?: number | null; note?: string;
  consignee?: string | null; consigneeAt?: string | null; consigneeCountry?: string | null; toOrder?: boolean; billed?: number | null; billedAlloc?: boolean };

export const kindOfCat = (c: string | null, f?: string | null): UnitKind => (f === 'SPARE_PARTS' || c === 'parts' ? 'parts' : c === '3-wheeler' ? '3w' : 'bike');
const woHref = (wo: string) => `/bajaj/work-orders/${encodeURIComponent(wo)}`;
const mono = 'font-[family-name:var(--font-mono)]';
const Sub = ({ children, title }: { children: React.ReactNode; title?: string }) => <div title={title} className="text-[11px] text-mute truncate">{children}</div>;
const dash = <span className="text-mute">—</span>;

export type WOCol = { id: string; label: string; w: number; align?: 'right' | 'center'; sort?: string; tip?: string; render: (r: GridRow) => React.ReactNode };
/** column catalogue — widths planned from the data profile (max / p95 string lengths), long values truncate with a tooltip */
export const WO_COLS: WOCol[] = [
  { id: 'wo', label: 'WO', w: 104, sort: 'wo', render: r => <><Link href={woHref(r.wo)} onClick={e => e.stopPropagation()} className={`${mono} text-navy font-semibold hover:underline`}>{r.wo}</Link><Sub title={r.tab}>{r.tab}</Sub></> },
  { id: 'model', label: 'Model', w: 168, sort: 'model', render: r => { const m = r.model ?? r.veh ?? 'Not mapped'; return <span className="flex items-center gap-1 min-w-0"><span title={r.veh ?? m} className="inline-flex min-w-0 overflow-hidden rounded-full"><ModelBadge model={m} kind={kindOfCat(r.category, r.family)} /></span>{r.haz && <span title="Hazardous cargo" className="inline-flex items-center h-[18px] px-1.5 rounded text-[10px] font-bold bg-badbg text-red shrink-0">HAZ</span>}</span>; } },
  { id: 'qty', label: 'Qty', w: 64, align: 'right', sort: 'qty', tip: 'Units on the work order (spare-part lots have no unit count)', render: r => (r.qty ? fmt(r.qty) : dash) },
  { id: 'cont', label: 'Containers', w: 92, align: 'right', sort: 'cont', render: r => <>{fmt(r.cont)}<Sub>{[r.ctype, r.cargo].filter(Boolean).join(' · ')}</Sub></> },
  { id: 'ctype', label: 'Size · cargo', w: 104, sort: 'ctype', render: r => <span className="whitespace-nowrap">{r.ctype ?? '—'} <span className="text-mute">{r.cargo ?? ''}</span></span> },
  { id: 'dest', label: 'Destination', w: 144, sort: 'dest', render: r => <><div className="truncate" title={r.podName ?? undefined}>{r.podName ?? '—'}</div><Sub title={r.country ?? undefined}><Flag c={r.country} />{r.country ?? 'Not provided'}</Sub></> },
  { id: 'consignee', label: 'Consignee', w: 200, sort: 'consignee', tip: 'Customer on the bill of lading (the buyer when consigned to order)', render: r => r.consignee ? <><div className="truncate font-semibold" title={r.consignee}>{r.consignee}</div>
    <Sub title={r.consigneeAt ?? undefined}>{r.toOrder && <span className="inline-flex items-center h-[15px] px-1 mr-1 rounded text-[9.5px] font-bold bg-[#ECE8FA] text-[#4B3A9E] align-[1px]">To order</span>}<Flag c={r.consigneeCountry} />{r.consigneeAt ?? ''}</Sub></> : dash },
  { id: 'line', label: 'Line · vessel', w: 144, sort: 'line', render: r => <><div className="truncate">{r.line ?? '—'}</div><Sub title={[r.vessel, r.voyage].filter(Boolean).join(' · ')}>{[r.vessel, r.voyage].filter(Boolean).join(' · ') || 'Vessel not provided'}</Sub></> },
  { id: 'agent', label: 'Agent', w: 112, sort: 'agent', render: r => <span className="block truncate" title={r.agent ?? undefined}>{r.agent ?? '—'}</span> },
  { id: 'plant', label: 'Plant · POL', w: 88, sort: 'plant', render: r => <>{r.plant ?? '—'}<Sub>{r.gate ?? ''}</Sub></> },
  { id: 'booking', label: 'Booking', w: 136, sort: 'booking', render: r => <span className={`${mono} text-[12px] block truncate`} title={r.booking ?? undefined}>{r.booking ?? '—'}</span> },
  { id: 'bl', label: 'BL no', w: 140, render: r => <span className={`${mono} text-[12px] block truncate`} title={r.bl ?? undefined}>{r.bl ?? '—'}</span> },
  { id: 'stuffing', label: 'Stuffing', w: 84, sort: 'stuffing', render: r => dShort(r.stuffing) },
  { id: 'etd', label: 'ETD', w: 80, sort: 'etd', render: r => <span className="tabular-nums whitespace-nowrap">{dShort(r.etd)}</span> },
  { id: 'slip', label: 'ETD slip', w: 72, align: 'right', sort: 'slip', tip: 'Current ETD vs the ETD on the delivery order, in days', render: r => (r.slip == null ? dash : <span className={`tabular-nums font-bold ${r.slip > 0 ? 'text-red' : r.slip < 0 ? 'text-ok' : 'text-mute'}`}>{r.slip > 0 ? `+${r.slip}` : r.slip === 0 ? '±0' : `−${-r.slip}`} d</span>) },
  { id: 'eta', label: 'ETA', w: 108, sort: 'eta', render: r => <span className="tabular-nums whitespace-nowrap">{dShort(r.eta)} {r.etaSrc && <Src s={{ source: r.etaSrc, method: r.etaMethod ?? '' }} />}</span> },
  { id: 'cutoff', label: 'Gate cut-off', w: 104, sort: 'cutoff', tip: 'Gated in vs gate cut-off', render: r => r.cutoff === 'Unknown' ? <span className="text-mute text-[12px]">Not gated</span> : <span className={`text-[12px] font-bold ${r.cutoff === 'Late' ? 'text-red' : 'text-ok'}`}>{r.cutoff}{r.cutoffDays != null && r.cutoff === 'Late' ? ` +${r.cutoffDays} d` : ''}</span> },
  { id: 'buffer', label: 'Buffer', w: 80, align: 'right', sort: 'buffer', tip: 'Longest buffer-yard stay (days) for this work order', render: r => (r.buffer ? <span className="tabular-nums">{r.bufferDays != null ? `${r.bufferDays} d` : `${r.buffer}×`}</span> : dash) },
  { id: 'detention', label: 'Detention', w: 100, align: 'right', sort: 'detention', tip: 'Approved detention payable, INR', render: r => (r.detention != null ? <span className="tabular-nums font-bold">{inrL(r.detention)}</span> : dash) },
  { id: 'billed', label: 'Billed (INR)', w: 112, align: 'right', sort: 'billed', tip: 'Freight & charges billed for this work order', render: r => (r.billed != null ? <span className="tabular-nums font-semibold" title={r.billedAlloc ? 'Container share of a job covering several work orders' : undefined}>{inrL(r.billed)}</span> : dash) },
  { id: 'teu', label: 'TEU', w: 60, align: 'right', sort: 'teu', render: r => fmt(r.teu) },
  { id: 'status', label: 'Status', w: 132, sort: 'status', render: r => <BStatus s={r.status} est={r.statusEst} /> },
  { id: 'note', label: 'Why listed', w: 190, render: r => <span className="block truncate text-[12.5px] font-semibold text-ink" title={r.note}>{r.note ?? '—'}</span> },
];
export const COL = Object.fromEntries(WO_COLS.map(c => [c.id, c])) as Record<string, WOCol>;
export const DEFAULT_WO_COLS = ['wo', 'model', 'qty', 'cont', 'dest', 'line', 'etd', 'eta', 'slip', 'status'];

/** Server-sorted work-order table. `maxH` turns on an internal scroll area with a sticky header. */
export function WOTable({ rows, loading, cols = DEFAULT_WO_COLS, sort, dir, onSort, maxH, skeleton = 10, empty = 'No work orders for the current filters.' }:
  { rows?: GridRow[]; loading?: boolean; cols?: string[]; sort?: string; dir?: string; onSort?: (id: string) => void; maxH?: string; skeleton?: number; empty?: React.ReactNode }) {
  const r = useRouter();
  const cs = cols.map(id => COL[id]).filter(Boolean), minW = cs.reduce((s, c) => s + c.w, 0);
  const open = (wo: string) => r.push(woHref(wo));
  return <div className={`overflow-auto transition-opacity ${loading ? 'opacity-60' : ''}`} style={maxH ? { maxHeight: maxH } : undefined}>
    <table className="w-full text-[13px] table-fixed" style={{ minWidth: minW }}>
      <colgroup>{cs.map(c => <col key={c.id} style={{ width: c.w }} />)}</colgroup>
      <thead><tr>{cs.map(c => <SortTh key={c.id} id={c.sort} label={c.label} title={c.tip} sort={sort} dir={dir} onSort={onSort} align={c.align} sticky={!!maxH} />)}</tr></thead>
      <tbody>
        {!rows && Array.from({ length: skeleton }, (_, i) => <tr key={i}><td colSpan={cs.length} className="px-4 py-1.5"><div className="skel h-9" /></td></tr>)}
        {rows?.map(w => <tr key={w.wo} tabIndex={0} className="h-[54px] border-b border-line last:border-0 cursor-pointer hover:bg-ice focus:bg-mist outline-none"
          onMouseEnter={() => { r.prefetch(woHref(w.wo)); preload(`/api/bajaj/wo/${encodeURIComponent(w.wo)}`, fetcher); }}
          onMouseDown={e => { if (e.button === 0 && !e.metaKey && !e.ctrlKey && !(e.target as HTMLElement).closest('a')) open(w.wo); }}
          onKeyDown={e => e.key === 'Enter' && open(w.wo)}>
          {cs.map(c => <td key={c.id} className={`py-1.5 px-3 first:pl-4 align-middle overflow-hidden ${c.align === 'right' ? 'text-right tabular-nums' : c.align === 'center' ? 'text-center' : ''}`}>{c.render(w)}</td>)}
        </tr>)}
      </tbody>
    </table>
    {!loading && rows && !rows.length && <p className="text-mute text-sm py-10 text-center">{empty}</p>}
  </div>;
}

/** compact pager (kept for embedded tables, e.g. the model detail page) */
export function Pager({ page, pages, total, set }: { page: number; pages: number; total: number; set: (p: number) => void }) {
  return <MiniPager page={page} pages={pages} total={total} per={20} go={set} />;
}
