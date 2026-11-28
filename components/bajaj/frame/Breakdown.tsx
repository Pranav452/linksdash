'use client';
import Link from 'next/link';
import useSWR, { preload } from 'swr';
import { useEffect, useState } from 'react';
import { fetcher, fmt } from '@/lib/client';
import { useBF, withQS, inrL } from '@/lib/bajaj/client';
import { Flag } from './Flag';

type Row = { key: string; label: string; v: number; wos: number; share: number; sub?: string; filter?: string; rank: number };
type Res = { dim: string; title: string; measure: 'containers' | 'units' | 'inr' | 'cases'; total: number; max: number; count: number; page: number; pages: number; rows: Row[] };
const M: Record<Res['measure'], string> = { containers: 'Containers', units: 'Units', inr: 'Detention', cases: 'Cases' };
const FLAGGED = new Set(['country', 'detention']);

/** Right-hand drawer listing every value of one overview dimension — server-paged (20/page), debounced search, current global filters applied. */
export function BreakdownDrawer({ dim, onClose }: { dim: string | null; onClose: () => void }) {
  const { qs } = useBF(); const [q, setQ] = useState(''), [dq, setDq] = useState(''), [page, setPage] = useState(1);
  useEffect(() => { setQ(''); setDq(''); setPage(1); }, [dim]);
  useEffect(() => { const t = setTimeout(() => { setDq(q.trim()); setPage(1); }, 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (!dim) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.removeEventListener('keydown', k); document.body.style.overflow = o; }; }, [dim, onClose]);
  const key = (p: number) => (dim ? `/api/bajaj/overview/breakdown?dim=${dim}&page=${p}${dq ? `&q=${encodeURIComponent(dq)}` : ''}${qs ? `&${qs}` : ''}` : null);
  const { data, isValidating } = useSWR<Res>(key(page), fetcher, { keepPreviousData: true });
  useEffect(() => { const nk = key(page + 1); if (data && nk && page < data.pages) preload(nk, fetcher); }, [data, page, dim]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!dim) return null;
  const fv = (v: number) => (data?.measure === 'inr' ? inrL(v) : fmt(v));
  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal aria-label={data?.title ?? 'Breakdown'}>
      <div className="absolute inset-0 bg-[rgba(15,21,66,.35)]" onClick={onClose} />
      <aside className="absolute right-0 top-0 bottom-0 w-full sm:w-[560px] bg-white shadow-[0_0_60px_rgba(15,21,66,.35)] flex flex-col slide-in">
        <header className="px-5 pt-5 pb-4 border-b border-line">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-serif font-bold text-[22px] leading-tight">{data?.title ?? '…'}</h2>
            <p className="text-[12.5px] text-mute mt-0.5">{data ? `${fmt(data.count)} ${data.count === 1 ? 'value' : 'values'} · ${data.measure === 'inr' ? inrL(data.total) : fmt(data.total)} ${data.measure === 'inr' ? 'total' : M[data.measure].toLowerCase()} · current filters` : 'Loading…'}</p></div>
            <button onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full hover:bg-ice grid place-items-center text-mute shrink-0"><svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2"><path d="M3 3l10 10M13 3L3 13" /></svg></button></div>
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search…" aria-label="Search values" className="mt-3 w-full h-10 rounded-[10px] bg-ice border border-line px-3 text-[14px] outline-none focus:border-navy" />
        </header>
        <div className={`flex-1 overflow-y-auto px-5 transition-opacity ${isValidating && data ? 'opacity-60' : ''}`}>
          <table className="w-full text-[13px]"><thead className="sticky top-0 bg-white"><tr className="border-b border-line">
            <th className="lbl !text-[10.5px] font-normal text-left py-2 w-8">#</th><th className="lbl !text-[10.5px] font-normal text-left py-2">Value</th>
            <th className="lbl !text-[10.5px] font-normal text-right py-2 px-2 w-16">WOs</th><th className="lbl !text-[10.5px] font-normal text-right py-2 w-[150px]">{data ? M[data.measure] : ''}</th></tr></thead>
            <tbody>{!data ? Array.from({ length: 10 }, (_, i) => <tr key={i}><td colSpan={4} className="py-1.5"><div className="skel h-8" /></td></tr>) : data.rows.map(r => {
              const lab = <span className="truncate">{FLAGGED.has(data.dim) && <Flag c={r.key} />}{r.label}</span>;
              return <tr key={r.key} className="border-b border-line last:border-0 hover:bg-ice">
                <td className="py-2 text-mute tabular-nums text-[12px]">{r.rank}</td>
                <td className="py-2 pr-2 max-w-0"><div className="flex items-baseline gap-2 min-w-0" title={r.label}>{r.filter ? <Link href={withQS(`/bajaj/work-orders?${r.filter}`, qs)} className="truncate font-semibold text-ink hover:text-navy hover:underline">{lab}</Link> : <span className="truncate font-semibold">{lab}</span>}{r.sub && <span className="text-[11.5px] text-mute truncate">{r.sub}</span>}</div></td>
                <td className="py-2 px-2 text-right tabular-nums text-mute">{fmt(r.wos)}</td>
                <td className="py-2"><div className="flex items-center gap-2 justify-end"><span className="w-16 h-1.5 rounded-full bg-mist overflow-hidden hidden sm:block"><span className="block h-full rounded-full bg-navy" style={{ width: `${Math.max(2, (r.v / Math.max(1, data.max)) * 100)}%` }} /></span><span className="font-bold tabular-nums w-[72px] text-right">{fv(r.v)}</span></div></td>
              </tr>; })}</tbody></table>
          {data && !data.rows.length && <p className="text-mute text-sm py-10 text-center">No values match “{dq}”.</p>}
        </div>
        {data && <footer className="px-5 py-3 border-t border-line flex items-center justify-between text-[12px] text-mute">
          <span>{data.count ? `${(data.page - 1) * 20 + 1}–${Math.min(data.count, data.page * 20)} of ${fmt(data.count)}` : '0 values'}</span>
          <div className="flex items-center gap-1.5"><button disabled={data.page <= 1} onClick={() => setPage(data.page - 1)} aria-label="Previous page" className="h-8 px-3 rounded-md border border-line disabled:opacity-40 hover:bg-ice">‹</button><span className="tabular-nums">{data.page} / {data.pages}</span>
            <button disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)} aria-label="Next page" className="h-8 px-3 rounded-md border border-line disabled:opacity-40 hover:bg-ice">›</button></div>
        </footer>}
      </aside>
    </div>
  );
}
