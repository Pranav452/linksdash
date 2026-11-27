'use client';
import useSWR, { preload } from 'swr';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetcher, fmt, dShort, eur, signed, useGF, useMeta, withGF } from '@/lib/client';
import { COLUMNS, COL_BY_ID, PRESETS } from '@/lib/columns';
import { Card, StatusPill, ErrorNote, Pill } from './ui';
import { PageHeader } from './Page';
import { ExportButton } from './Export';

/* eslint-disable @typescript-eslint/no-explicit-any */
type List = { total: number; page: number; pages: number; rows: any[] };
const GRID_KEYS = ['q', 'status', 'lane', 'carrier', 'flag', 'sort', 'dir', 'page'];
const DEFAULT_COLS = ['job', 'client', 'office', 'mode', 'ref', 'lane', 'carrier', 'etd', 'eta', 'delay', 'teu', 'status'];
type View = { name: string; cols: string[]; params: string };
const BUILTIN: View[] = [
  { name: 'All shipments', cols: DEFAULT_COLS, params: '' },
  { name: 'In transit', cols: DEFAULT_COLS, params: 'status=In transit&sort=eta&dir=asc' },
  { name: 'Late / overdue', cols: ['job', 'client', 'lane', 'carrier', 'eta', 'ata', 'delay', 'status'], params: 'flag=late&sort=delay&dir=desc' },
  { name: 'Rolled bookings', cols: ['job', 'client', 'lane', 'carrier', 'vessel', 'etd', 'atd', 'status'], params: 'flag=rolled' },
  { name: 'Finance review', cols: PRESETS.Finance.filter(c => c !== 'cost' && c !== 'clientCode'), params: 'sort=margin&dir=asc' },
];
const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

function cell(id: string, r: any) {
  switch (id) {
    case 'job': return <span className="font-[family-name:var(--font-mono)] text-navy font-semibold">{r.job}</span>;
    case 'status': return <StatusPill s={r.status} />;
    case 'etd': case 'atd': case 'eta': case 'ata': return <span className="whitespace-nowrap">{dShort(r[id])}{id === 'eta' && r.etaChanged && <span title="ETA revised by carrier" className="ml-1 text-peri">●</span>}{id === 'ata' && r.ataMissing && <span title="ATA not received" className="ml-1 text-red">!</span>}</span>;
    case 'delay': return r.delay == null ? <span className="text-mute">—</span> : <span className={r.delay > 1 ? 'text-red font-bold' : 'text-ok'}>{signed(r.delay, 1)}</span>;
    case 'transit': return r.transit == null ? '—' : fmt(r.transit, 1);
    case 'revenue': case 'margin': return eur(r[id]);
    case 'marginPct': return r.revenue ? `${fmt((100 * r.margin) / r.revenue, 1)}%` : '—';
    case 'cost': return eur(r.revenue - r.margin);
    case 'weight': case 'co2': return fmt(r[id]);
    case 'volume': return fmt(r.volume, 1);
    case 'group': return r.group ?? '—';
    case 'mode': return <span className="inline-flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${r.mode === 'Sea' ? 'bg-navy' : r.mode === 'Air' ? 'bg-red' : 'bg-pale'}`} />{r.mode}</span>;
    case 'vessel': return <span className="whitespace-nowrap">{r.vessel}{r.rolled && <Pill tone="bad" className="ml-1.5 !h-[18px] !text-[10px] !px-1.5">rolled</Pill>}</span>;
    case 'client': return <span className="whitespace-nowrap"><b className="font-semibold">{r.client}</b><span className="block text-[11px] text-mute">{r.shipper}</span></span>;
    default: return r[id] ?? '—';
  }
}

export default function ShipmentsView() {
  const router = useRouter(), path = usePathname(), sp = useSearchParams(); const { qs } = useGF(); const { data: meta } = useMeta();
  const gp = Object.fromEntries(GRID_KEYS.map(k => [k, sp.get(k) ?? ''])) as Record<string, string>;
  const page = Number(gp.page) || 1;
  const gridQs = new URLSearchParams(Object.entries(gp).filter(([k, v]) => v && k !== 'page') as [string, string][]).toString();
  const api = (p: number) => `/api/grid?${qs}${gridQs ? '&' + gridQs : ''}&page=${p}`;
  const [text, setText] = useState(gp.q);
  const [cols, setCols] = useState<string[]>(DEFAULT_COLS), [views, setViews] = useState<View[]>([]), [chooser, setChooser] = useState(false), [viewMenu, setViewMenu] = useState(false);
  useEffect(() => { setCols(load('links.grid.cols', DEFAULT_COLS)); setViews(load('links.grid.views', [])); }, []);
  useEffect(() => setText(gp.q), [gp.q]);
  const go = (patch: Record<string, string>) => { const p = new URLSearchParams(sp.toString()); Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k))); if (!('page' in patch)) p.delete('page'); router.replace(`${path}?${p}`, { scroll: false }); };
  useEffect(() => { if (text === gp.q) return; const t = setTimeout(() => go({ q: text }), 280); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error, isValidating } = useSWR<List>(api(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (data && page < data.pages) preload(api(page + 1), fetcher); }, [data, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const setColsP = (c: string[]) => { setCols(c); save('links.grid.cols', c); };
  const applyView = (v: View) => { setColsP(v.cols); const p = new URLSearchParams(qs); new URLSearchParams(v.params).forEach((val, k) => p.set(k, val)); router.replace(`${path}?${p}`, { scroll: false }); setViewMenu(false); };
  const saveView = () => { const name = prompt('Name this view'); if (!name) return; const v = [...views.filter(x => x.name !== name), { name, cols, params: gridQs }]; setViews(v); save('links.grid.views', v); };
  const sortBy = (id: string) => { const s = COL_BY_ID[id]?.sort; if (!s) return; go({ sort: s, dir: gp.sort === s && gp.dir !== 'asc' ? 'asc' : 'desc' }); };
  const sel = 'h-9 rounded-[10px] bg-ice border border-line px-2.5 text-[13px] outline-none cursor-pointer';
  const chips = [gp.status && ['status', `Status: ${gp.status}`], gp.lane && ['lane', `Lane: ${gp.lane}`], gp.carrier && ['carrier', `Carrier: ${gp.carrier}`], gp.flag && ['flag', { late: 'Late / overdue', rolled: 'Rolled bookings', ts: 'Transshipped', nodata: 'ATA missing' }[gp.flag] ?? gp.flag]].filter(Boolean) as [string, string][];

  return (
    <>
      <PageHeader title="Shipments" count={data?.total} exportOpts={false} actions={<ExportButton title="Shipments" scope="view" extra={gridQs} preset="Operations" />} />
      <Card className="!p-0 overflow-hidden">
        <div className="p-3 sm:p-4 flex flex-wrap items-center gap-2 border-b border-line">
          <label className="flex items-center gap-2 h-9 w-full sm:w-[320px] rounded-[10px] bg-ice px-3 border border-line focus-within:border-navy">
            <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="#7A84A8" strokeWidth="2"><circle cx="8" cy="8" r="6.5" /><path d="M13 13l4.5 4.5" /></svg>
            <input value={text} onChange={e => setText(e.target.value)} placeholder="Job, MBL/HBL, container, PO, port, client…" aria-label="Search shipments" className="bg-transparent outline-none w-full text-[13.5px]" />
          </label>
          <select aria-label="Status" value={gp.status} onChange={e => go({ status: e.target.value })} className={sel}><option value="">All statuses</option>{['Booked', 'In transit', 'Customs', 'Delivered'].map(s => <option key={s}>{s}</option>)}</select>
          <select aria-label="Carrier" value={gp.carrier} onChange={e => go({ carrier: e.target.value })} className={sel}><option value="">All carriers</option>{meta?.carriers.map(c => <option key={c}>{c}</option>)}</select>
          <select aria-label="Exceptions" value={gp.flag} onChange={e => go({ flag: e.target.value })} className={sel}><option value="">No exception filter</option><option value="late">Late / overdue</option><option value="rolled">Rolled bookings</option><option value="ts">Transshipped</option><option value="nodata">ATA missing</option></select>
          <div className="ml-auto flex items-center gap-2">
            <div className="relative"><button onClick={() => setViewMenu(!viewMenu)} className="h-9 px-3 rounded-[10px] border border-line text-[13px] font-bold text-navy hover:bg-ice">Views ▾</button>
              {viewMenu && <><div className="fixed inset-0 z-30" onClick={() => setViewMenu(false)} /><div className="absolute right-0 z-40 mt-1.5 w-[230px] bg-white rounded-xl border border-line shadow-[0_12px_32px_rgba(15,21,66,.2)] p-1.5 text-[13px]">
                <div className="lbl !text-[10px] px-2 py-1">Built-in</div>{BUILTIN.map(v => <button key={v.name} onClick={() => applyView(v)} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-mist">{v.name}</button>)}
                {views.length > 0 && <><div className="lbl !text-[10px] px-2 py-1 mt-1">Saved</div>{views.map(v => <div key={v.name} className="flex items-center"><button onClick={() => applyView(v)} className="flex-1 text-left px-2.5 py-1.5 rounded-lg hover:bg-mist">{v.name}</button><button aria-label={`Delete ${v.name}`} onClick={() => { const n = views.filter(x => x.name !== v.name); setViews(n); save('links.grid.views', n); }} className="px-2 text-mute hover:text-red">×</button></div>)}</>}
                <div className="h-px bg-line my-1" /><button onClick={saveView} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-mist text-navy font-bold">+ Save current view</button></div></>}
            </div>
            <div className="relative"><button onClick={() => setChooser(!chooser)} className="h-9 px-3 rounded-[10px] border border-line text-[13px] font-bold text-navy hover:bg-ice">Columns ({cols.length})</button>
              {chooser && <><div className="fixed inset-0 z-30" onClick={() => setChooser(false)} /><div className="absolute right-0 z-40 mt-1.5 w-[280px] bg-white rounded-xl border border-line shadow-[0_12px_32px_rgba(15,21,66,.2)] p-3 text-[13px]">
                <div className="flex flex-wrap gap-1 mb-2">{Object.keys(PRESETS).map(k => <button key={k} onClick={() => setColsP(PRESETS[k])} className="text-[11px] px-2 h-6 rounded-full bg-mist text-navy font-bold">{k}</button>)}<button onClick={() => setColsP(DEFAULT_COLS)} className="text-[11px] px-2 h-6 rounded-full bg-ice text-mute font-bold">Reset</button></div>
                <div className="max-h-[300px] overflow-y-auto">{COLUMNS.map(c => <label key={c.id} className="flex items-center gap-2 py-1 cursor-pointer"><input type="checkbox" className="accent-[#2D3688]" checked={cols.includes(c.id)} onChange={() => setColsP(cols.includes(c.id) ? cols.filter(x => x !== c.id) : COLUMNS.map(x => x.id).filter(x => x === c.id || cols.includes(x)))} />{c.label}<span className="ml-auto text-[10.5px] text-mute font-[family-name:var(--font-mono)]">{c.erp}</span></label>)}</div></div></>}
            </div>
          </div>
          {chips.length > 0 && <div className="w-full flex flex-wrap gap-2">{chips.map(([k, l]) => <button key={k} onClick={() => go({ [k]: '' })} className="h-7 pl-3 pr-2 rounded-full bg-navy text-white text-[12.5px] font-bold flex items-center gap-2">{l}<span className="text-pale">×</span></button>)}</div>}
        </div>
        {error && <div className="p-4"><ErrorNote msg={error.message} /></div>}
        <div className={`overflow-x-auto transition-opacity ${isValidating && data ? 'opacity-60' : ''}`}>
          <table className="w-full text-[13px]">
            <thead className="bg-ice"><tr className="text-left">{cols.map(id => { const c = COL_BY_ID[id]; const on = c.sort && gp.sort === c.sort; return (
              <th key={id} className={`font-normal py-2.5 px-3 first:pl-4 whitespace-nowrap border-b border-line ${['int', 'num1', 'eur', 'pct'].includes(c.type) || id === 'delay' ? 'text-right' : ''}`}>
                <button onClick={() => sortBy(id)} disabled={!c.sort} title={c.erp} className={`lbl !text-[11px] inline-flex items-center gap-1 ${c.sort ? 'hover:text-ink' : ''} ${on ? '!text-navy' : ''}`}>{c.label}{on && (gp.dir === 'asc' ? '▴' : '▾')}</button></th>); })}</tr></thead>
            <tbody>
              {!data && Array.from({ length: 12 }, (_, i) => <tr key={i}><td colSpan={cols.length} className="px-4 py-1.5"><div className="skel h-7" /></td></tr>)}
              {data?.rows.map(r => (
                <tr key={r.job} tabIndex={0} onKeyDown={e => e.key === 'Enter' && router.push(withGF(`/shipments/${r.job}`, qs))} onMouseEnter={() => { preload(`/api/shipment/${r.job}`, fetcher); router.prefetch(`/shipments/${r.job}`); }} onClick={() => router.push(withGF(`/shipments/${r.job}`, qs))}
                  className="border-b border-line cursor-pointer hover:bg-ice focus:bg-mist outline-none">
                  {cols.map(id => { const c = COL_BY_ID[id]; return <td key={id} className={`py-2 px-3 first:pl-4 ${['int', 'num1', 'eur', 'pct'].includes(c.type) || id === 'delay' ? 'text-right tabular-nums' : ''} ${c.type === 'mono' && id !== 'job' ? 'font-[family-name:var(--font-mono)] text-[12.5px] whitespace-nowrap' : ''}`}>{cell(id, r)}</td>; })}
                </tr>))}
            </tbody>
          </table>
          {data && !data.rows.length && <p className="text-center text-mute py-12">No shipments match these filters. Widen the ETD range or clear a filter.</p>}
        </div>
        {data && <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] border-t border-line">
          <span className="text-mute">{data.total ? `${fmt((data.page - 1) * 20 + 1)}–${fmt(Math.min(data.total, data.page * 20))} of ${fmt(data.total)}` : '0 results'} · 20 per page</span>
          <div className="flex items-center gap-1.5">
            <button disabled={page <= 1} onClick={() => go({ page: '1' })} className="h-8 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">«</button>
            <button disabled={page <= 1} onClick={() => go({ page: String(page - 1) })} className="h-8 px-3 rounded-md border border-line disabled:opacity-40 hover:bg-ice">Previous</button>
            <span className="px-2 text-mute">Page {data.page} of {data.pages}</span>
            <button disabled={page >= data.pages} onMouseEnter={() => preload(api(page + 1), fetcher)} onClick={() => go({ page: String(page + 1) })} className="h-8 px-3 rounded-md bg-navy text-white disabled:opacity-40">Next</button>
            <button disabled={page >= data.pages} onClick={() => go({ page: String(data.pages) })} className="h-8 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">»</button>
          </div>
        </div>}
      </Card>
      <p className="text-[12px] text-mute mt-2">● ETA revised by carrier · ! ATA not received · Click a row for the full shipment file · <Link className="text-navy hover:underline" href={withGF('/reports', qs)}>Scheduled reports →</Link></p>
    </>
  );
}
