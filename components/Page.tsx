'use client';
import Link from 'next/link';
import useSWR from 'swr';
import { fetcher, useGF, useMeta, fmt, dLong, withGF } from '@/lib/client';
import { ExportButton, ExportOpts } from './Export';

/** "Whose data is this?" — explicit scope line on every page. */
export function ScopeLine({ count }: { count?: number }) {
  const { gf, qs, from, to } = useGF(); const { data: meta } = useMeta();
  const { data } = useSWR<{ total: number }>(count == null ? `/api/grid?${qs}` : null, fetcher, { keepPreviousData: true });
  const forced = meta?.session?.client;
  const c = meta?.clients.find(x => x.name === (forced || gf.client));
  const who = c ? `${c.name} (${c.group})` : gf.group ? `${gf.group} (group)` : 'All clients';
  const n = count ?? data?.total;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-mute" data-testid="scope">
      <span className="inline-flex items-center gap-1.5 font-bold text-ink"><span className="w-5 h-5 rounded-full bg-navy text-white text-[10px] grid place-items-center">{who.slice(0, 1)}</span>{who}</span>
      <span>·</span><span>{gf.office ? `${gf.office} office` : 'All offices'}</span><span>·</span><span>{gf.mode || 'All modes'}</span><span>·</span><span>ETD {dLong(from)} – {dLong(to)}</span>
      <span>·</span><span className="font-bold text-ink">{n == null ? '…' : `${fmt(n)} shipments`}</span>
      {meta?.session?.impersonating && <span className="ml-1 px-2 h-5 rounded-full bg-badbg text-red text-[11px] font-bold inline-flex items-center">Viewing as client</span>}
      {(gf.client || gf.group) && !forced && c && <Link href={withGF(`/clients/${c.code}`, qs)} className="text-navy hover:underline ml-1">Client profile →</Link>}
    </div>
  );
}
export function PageHeader({ title, sub, exportOpts, actions, count }: { title: string; sub?: string; exportOpts?: ExportOpts | false; actions?: React.ReactNode; count?: number }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div className="min-w-0"><h1 className="font-serif font-bold text-[26px] sm:text-[30px] leading-tight">{title}</h1>{sub && <p className="text-[13px] text-mute mt-0.5">{sub}</p>}<div className="mt-2"><ScopeLine count={count} /></div></div>
      <div className="flex items-center gap-2">{actions}{exportOpts !== false && <ExportButton {...(exportOpts ?? { title })} />}</div>
    </div>
  );
}
export function SectionTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return <div className="flex items-baseline gap-3 mt-8 mb-3"><h2 className="font-serif font-bold text-[19px]">{children}</h2>{sub && <span className="text-[12.5px] text-mute">{sub}</span>}<span className="flex-1 h-px bg-line" /></div>;
}
export function BarList({ rows, max, color = '#2D3688', fmtv = (v: number) => fmt(v), first = '#D33A35', href }: { rows: { label: React.ReactNode; v: number; sub?: React.ReactNode; key?: string }[] | undefined; max?: number; color?: string; fmtv?: (v: number) => string; first?: string; href?: (i: number) => string | undefined }) {
  if (!rows) return <div className="space-y-3">{[0, 1, 2, 3, 4].map(i => <div key={i} className="skel h-6" />)}</div>;
  const m = max ?? Math.max(1, ...rows.map(r => r.v));
  return <div className="space-y-2.5">{rows.map((r, i) => { const h = href?.(i); const lab = <span className="truncate">{r.label}</span>; return (
    <div key={r.key ?? i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 items-center text-[13px]">
      <div className="flex items-baseline gap-2 min-w-0">{h ? <Link href={h} className="truncate font-semibold text-ink hover:text-navy hover:underline">{r.label}</Link> : lab}{r.sub && <span className="text-[11.5px] text-mute truncate">{r.sub}</span>}</div>
      <span className="font-bold tabular-nums">{fmtv(r.v)}</span>
      <span className="col-span-2 h-2 rounded-full bg-mist"><span className="block h-full rounded-full bar-x" style={{ width: `${Math.max(1, (r.v / m) * 100)}%`, background: i === 0 ? first : color, animationDelay: `${i * 50}ms` }} /></span>
    </div>); })}{!rows.length && <p className="text-mute text-sm">No data for the current filters.</p>}</div>;
}
export const Legend = ({ items }: { items: [string, string][] }) => <div className="flex flex-wrap gap-3 text-[12px]">{items.map(([l, c]) => <span key={l} className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: c }} />{l}</span>)}</div>;
export const Stat = ({ label, value, tone }: { label: string; value: React.ReactNode; tone?: 'ok' | 'bad' }) => <div className="rounded-[10px] bg-ice px-3 py-2.5"><div className="lbl !text-[10.5px]">{label}</div><div className={`font-bold text-[16px] mt-0.5 tabular-nums ${tone === 'ok' ? 'text-ok' : tone === 'bad' ? 'text-red' : ''}`}>{value}</div></div>;
