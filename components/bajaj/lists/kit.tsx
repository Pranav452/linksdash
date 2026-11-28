'use client';
// Shared list primitives for the Bajaj list/feature pages (URL state, search, pager, menus, sortable headers).
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { preload } from 'swr';
import { fetcher, fmt } from '@/lib/client';

/** local (page-level) URL params on top of the global filter bar; any change except `page` resets paging */
export function useListState<K extends string>(keys: readonly K[]) {
  const router = useRouter(), path = usePathname(), sp = useSearchParams();
  const p = useMemo(() => Object.fromEntries(keys.map(k => [k, sp.get(k) ?? ''])) as Record<K, string>, [sp]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const go = (patch: Partial<Record<K | 'page', string>> & Record<string, string | undefined>) => {
    const n = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
    if (!('page' in patch)) n.delete('page');
    const s = n.toString(); router.replace(s ? `${path}?${s}` : path, { scroll: false });
  };
  /** this page's own params as a query string (page excluded) */
  const local = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
  return { p, page, go, local, sp };
}

/** search box whose value is debounced into the URL */
export function SearchBox({ value, onCommit, placeholder, label, className = 'w-full sm:w-[320px]', delay = 250 }: { value: string; onCommit: (v: string) => void; placeholder: string; label: string; className?: string; delay?: number }) {
  const [t, setT] = useState(value);
  useEffect(() => setT(value), [value]);
  useEffect(() => { if (t === value) return; const h = setTimeout(() => onCommit(t.trim()), delay); return () => clearTimeout(h); }, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  return <label className={`flex items-center gap-2 h-9 rounded-[10px] bg-ice px-3 border border-line focus-within:border-navy ${className}`}>
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="#7A84A8" strokeWidth="2" aria-hidden><circle cx="8" cy="8" r="6.5" /><path d="M13 13l4.5 4.5" /></svg>
    <input value={t} onChange={e => setT(e.target.value)} placeholder={placeholder} aria-label={label} className="bg-transparent outline-none w-full text-[13.5px] min-w-0" />
    {t && <button type="button" aria-label="Clear search" onClick={() => { setT(''); onCommit(''); }} className="text-mute hover:text-ink text-[15px] leading-none">×</button>}
  </label>;
}

export const selCls = 'h-9 rounded-[10px] bg-ice border border-line px-2.5 text-[13px] outline-none focus:border-navy cursor-pointer max-w-[200px]';
export const btnCls = 'h-9 px-3 rounded-[10px] border border-line text-[13px] font-bold text-navy hover:bg-ice whitespace-nowrap';

/** Links-style pager footer: range text + first/prev/page/next/last, prefetches the next page on hover */
export function PagerBar({ page, pages, total, per = 20, go, next, noun = 'rows' }: { page: number; pages: number; total: number; per?: number; go: (p: number) => void; next?: string; noun?: string }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] border-t border-line">
    <span className="text-mute">{total ? `${fmt((page - 1) * per + 1)}–${fmt(Math.min(total, page * per))} of ${fmt(total)} ${noun}` : `0 ${noun}`} · {per} per page</span>
    {pages > 1 && <div className="flex items-center gap-1.5">
      <button aria-label="First page" disabled={page <= 1} onClick={() => go(1)} className="h-8 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">«</button>
      <button disabled={page <= 1} onClick={() => go(page - 1)} className="h-8 px-3 rounded-md border border-line disabled:opacity-40 hover:bg-ice">Previous</button>
      <span className="px-2 text-mute whitespace-nowrap">Page {page} of {pages}</span>
      <button disabled={page >= pages} onMouseEnter={() => next && preload(next, fetcher)} onClick={() => go(page + 1)} className="h-8 px-3 rounded-md bg-navy text-white disabled:opacity-40">Next</button>
      <button aria-label="Last page" disabled={page >= pages} onClick={() => go(pages)} className="h-8 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">»</button>
    </div>}
  </div>;
}

/** compact pager for cards (8–10 rows) */
export function MiniPager({ page, pages, total, per, go }: { page: number; pages: number; total: number; per: number; go: (p: number) => void }) {
  if (pages <= 1) return <div className="pt-3 text-[12px] text-mute">{fmt(total)} {total === 1 ? 'item' : 'items'}</div>;
  return <div className="flex items-center justify-between pt-3 text-[12px] text-mute">
    <span>{fmt((page - 1) * per + 1)}–{fmt(Math.min(total, page * per))} of {fmt(total)}</span>
    <div className="flex items-center gap-1.5"><button aria-label="Previous page" disabled={page <= 1} onClick={() => go(page - 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">‹</button><span>{page} / {pages}</span><button aria-label="Next page" disabled={page >= pages} onClick={() => go(page + 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">›</button></div>
  </div>;
}

/** sortable header cell for server-sorted tables */
export function SortTh({ id, label, sort, dir, onSort, align, width, title, sticky = true }: { id?: string; label: React.ReactNode; sort?: string; dir?: string; onSort?: (id: string) => void; align?: 'right' | 'left' | 'center'; width?: number; title?: string; sticky?: boolean }) {
  const on = !!id && sort === id;
  return <th style={width ? { width } : undefined} scope="col" aria-sort={on ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
    className={`${sticky ? 'sticky top-0 z-[1]' : ''} bg-ice font-normal py-2.5 px-3 first:pl-4 whitespace-nowrap border-b border-line ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}`}>
    {id && onSort ? <button onClick={() => onSort(id)} title={title} className={`lbl !text-[11px] inline-flex items-center gap-1 hover:text-ink ${on ? '!text-navy' : ''}`}>{label}<span className={`text-[9px] ${on ? '' : 'opacity-0'}`}>{dir === 'asc' ? '▲' : '▼'}</span></button>
      : <span className="lbl !text-[11px]" title={title}>{label}</span>}
  </th>;
}
/** toggle sort: same column flips direction, new column starts descending (ascending for text) */
export const nextSort = (cur: { sort: string; dir: string }, id: string, textCols: string[] = []) =>
  cur.sort === id ? { sort: id, dir: cur.dir === 'asc' ? 'desc' : 'asc' } : { sort: id, dir: textCols.includes(id) ? 'asc' : 'desc' };

/** popover menu anchored to a button */
export function Menu({ label, children, width = 240, align = 'right' }: { label: React.ReactNode; children: (close: () => void) => React.ReactNode; width?: number; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open]);
  return <div className="relative"><button aria-expanded={open} onClick={() => setOpen(!open)} className={btnCls}>{label}</button>
    {open && <><div className="fixed inset-0 z-30" onClick={() => setOpen(false)} /><div style={{ width }} className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} z-40 mt-1.5 max-w-[calc(100vw-32px)] bg-white rounded-xl border border-line shadow-[0_12px_32px_rgba(15,21,66,.2)] p-1.5 text-[13px]`}>{children(() => setOpen(false))}</div></>}
  </div>;
}

/** filter chip with count (quick filters) */
export function Chip({ on, label, n, onClick, tone = 'navy', title }: { on: boolean; label: string; n?: number; onClick: () => void; tone?: 'navy' | 'red'; title?: string }) {
  const onCls = tone === 'red' ? 'bg-red text-white border-red' : 'bg-navy text-white border-navy';
  return <button onClick={onClick} title={title} aria-pressed={on} className={`h-8 pl-3 pr-2 rounded-full border text-[12.5px] font-bold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${on ? onCls : 'bg-white text-navy border-line hover:border-pale'}`}>
    {label}{n != null && <span className={`min-w-[22px] h-5 px-1.5 rounded-full text-[11px] grid place-items-center tabular-nums ${on ? 'bg-white/20' : 'bg-mist'}`}>{fmt(n)}</span>}
  </button>;
}

/** segmented toggle */
export function Seg<T extends string>({ value, opts, onChange, label }: { value: T; opts: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div role="group" aria-label={label} className="inline-flex h-9 p-1 rounded-[10px] bg-ice border border-line">{opts.map(([k, l]) =>
    <button key={k} aria-pressed={value === k} onClick={() => onChange(k)} className={`px-3 rounded-[7px] text-[12.5px] font-bold whitespace-nowrap ${value === k ? 'bg-white text-navy shadow-[0_1px_3px_rgba(15,21,66,.15)]' : 'text-mute hover:text-ink'}`}>{l}</button>)}</div>;
}

/** truncating cell text with the full value as tooltip */
export const Trunc = ({ v, className = '' }: { v: string | null | undefined; className?: string }) => v ? <span title={v} className={`block truncate ${className}`}>{v}</span> : <span className="text-mute">—</span>;

/** "PLAN VESSEL DELAY HENCE GATE…" → "Plan vessel delay hence gate…" keeping known acronyms */
const KEEP = new Set(['BL', 'SI', 'VGM', 'POD', 'POL', 'ETD', 'ETA', 'DO', 'D/O', 'SB', 'CHA', 'NSICT', 'NSFT', 'GTI', 'BMCT', 'NSA', 'ICD', 'CFS', 'LC', 'MSC', 'ONE', 'CMA', 'CGM', 'PIL', 'OOCL', 'HMM', 'COSCO', 'TEU', 'CKD', 'SKD', 'CBU', 'PLP', 'SOB', 'WO', 'HAZ', 'DG', 'IMO', 'EDI', 'MGH', 'DHL', 'ANL', 'RE', 'KTM', 'UK', 'FORM-13']);
export function sentence(s: string | null | undefined) {
  if (!s) return '';
  const t = s.replace(/\s+/g, ' ').trim();
  const lower = t.split(' ').map(w => (KEEP.has(w.toUpperCase().replace(/[.,;:]$/, '')) ? w.toUpperCase() : w.toLowerCase())).join(' ')
    .replace(/\bcntrs?\b/g, m => (m === 'cntrs' ? 'containers' : 'container')).replace(/\bvsl\b/g, 'vessel');
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** localStorage helpers — never throw (private windows, blocked storage) */
export const lsGet = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
export const lsSet = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

/** small "?" info dot with a tooltip */
export const Info = ({ tip }: { tip: string }) => <span title={tip} aria-label={tip} className="inline-grid place-items-center w-4 h-4 rounded-full bg-mist text-navy text-[10px] font-bold cursor-help align-middle ml-1">?</span>;

/** modal listing every row of a capped bar list, 10 per page */
export function AllModal({ title, rows, fmtv = (v: number) => fmt(v), onClose }: { title: string; rows: { label: string; v: number }[]; fmtv?: (v: number) => string; onClose: () => void }) {
  const [pg, setPg] = useState(1); const per = 10, pages = Math.max(1, Math.ceil(rows.length / per)), m = Math.max(1, ...rows.map(r => r.v)), tot = rows.reduce((s, r) => s + r.v, 0);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return <div className="fixed inset-0 z-50 grid place-items-center p-3" role="dialog" aria-modal aria-label={title}>
    <div className="absolute inset-0 bg-[rgba(15,21,66,.35)]" onClick={onClose} />
    <div className="relative card-in bg-white rounded-[14px] w-full max-w-[520px] shadow-[0_20px_60px_rgba(15,21,66,.35)]">
      <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3"><div><h2 className="font-serif font-bold text-[20px]">{title}</h2><p className="text-[12.5px] text-mute">{fmt(rows.length)} rows · total {fmtv(tot)}</p></div><button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full hover:bg-ice text-mute text-xl">×</button></div>
      <div className="p-5 space-y-2.5 min-h-[420px]">{rows.slice((pg - 1) * per, pg * per).map((r, i) => <div key={r.label} className="grid grid-cols-[28px_minmax(0,1fr)_auto] gap-x-2 items-center text-[13px]">
        <span className="text-mute tabular-nums text-[12px]">{(pg - 1) * per + i + 1}</span><span className="truncate" title={r.label}>{r.label}</span><span className="font-bold tabular-nums">{fmtv(r.v)}</span>
        <span /><span className="col-span-2 h-1.5 rounded-full bg-mist"><span className="block h-full rounded-full bg-navy" style={{ width: `${Math.max(1, (r.v / m) * 100)}%` }} /></span></div>)}</div>
      <div className="px-5 pb-4"><MiniPager page={pg} pages={pages} total={rows.length} per={per} go={setPg} /></div>
    </div>
  </div>;
}
