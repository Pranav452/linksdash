'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';

export type Col<T> = { key: string; label: string; align?: 'right' | 'left'; mono?: boolean; render?: (r: T) => React.ReactNode; sort?: (r: T) => number | string | null; width?: string };
/** Dense drill-down table: client-side sort + pagination over a server-computed aggregate. */
export function Table<T extends Record<string, unknown>>({ rows, cols, pageSize = 10, href, empty = 'No rows for the current filters.', dense = true, initialSort }: { rows: T[] | undefined; cols: Col<T>[]; pageSize?: number; href?: (r: T) => string; empty?: string; dense?: boolean; initialSort?: { key: string; dir: 1 | -1 } }) {
  const [sort, setSort] = useState(initialSort ?? null), [page, setPage] = useState(1);
  const sorted = useMemo(() => {
    if (!rows || !sort) return rows ?? [];
    const c = cols.find(x => x.key === sort.key); const g = c?.sort ?? ((r: T) => r[sort.key] as number | string | null);
    return [...rows].sort((a, b) => { const x = g(a), y = g(b); if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
  }, [rows, sort, cols]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize)), p = Math.min(page, pages), view = sorted.slice((p - 1) * pageSize, p * pageSize);
  if (!rows) return <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <div key={i} className="skel h-8" />)}</div>;
  return (
    <div>
      <div className="overflow-x-auto -mx-1 px-1"><table className="w-full text-[13px] min-w-[520px]">
        <thead><tr className="border-b border-line">{cols.map(c => (
          <th key={c.key} style={{ width: c.width }} className={`lbl !text-[11px] font-normal py-2 px-2 first:pl-0 whitespace-nowrap ${c.align === 'right' ? 'text-right' : 'text-left'}`}>
            <button className="hover:text-ink inline-flex items-center gap-1" onClick={() => setSort(s => ({ key: c.key, dir: s?.key === c.key ? (-s.dir as 1 | -1) : -1 }))}>{c.label}{sort?.key === c.key && <span className="text-navy">{sort.dir < 0 ? '▾' : '▴'}</span>}</button>
          </th>))}</tr></thead>
        <tbody>{view.map((r, i) => (
          <tr key={i} className="border-b border-line last:border-0 hover:bg-ice">
            {cols.map((c, j) => { const v = c.render ? c.render(r) : (r[c.key] as React.ReactNode); const content = j === 0 && href ? <Link href={href(r)} className="text-navy font-semibold hover:underline">{v}</Link> : v;
              return <td key={c.key} className={`${dense ? 'py-2' : 'py-3'} px-2 first:pl-0 whitespace-nowrap ${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.mono ? 'font-[family-name:var(--font-mono)] text-[12.5px]' : ''}`}>{content ?? '—'}</td>; })}
          </tr>))}</tbody>
      </table></div>
      {!sorted.length && <p className="text-mute text-sm py-6 text-center">{empty}</p>}
      {pages > 1 && <div className="flex items-center justify-between pt-3 text-[12px] text-mute">
        <span>{(p - 1) * pageSize + 1}–{Math.min(sorted.length, p * pageSize)} of {sorted.length.toLocaleString('en-US')}</span>
        <div className="flex items-center gap-1.5">
          <button disabled={p <= 1} onClick={() => setPage(p - 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">‹</button>
          <span>{p} / {pages}</span>
          <button disabled={p >= pages} onClick={() => setPage(p + 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">›</button>
        </div>
      </div>}
    </div>
  );
}
