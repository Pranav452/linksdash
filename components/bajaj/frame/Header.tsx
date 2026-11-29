'use client';
import useSWR from 'swr';
import { fetcher, fmt } from '@/lib/client';
import { useBF, useBMeta } from '@/lib/bajaj/client';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dLong = (iso: string) => `${iso.slice(8, 10)} ${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const SECONDARY = ['pod', 'plant', 'cargo', 'status', 'model', 'gate'] as const;

/** "Whose data is this?" — Bajaj scope line, same visual language as the Links ScopeLine. */
export function BScopeLine({ count, noun = 'work orders' }: { count?: number | null; noun?: string }) {
  const { f, qs } = useBF(); const { data: m } = useBMeta();
  const { data } = useSWR<{ total: number }>(count == null && m?.hasData ? `/api/bajaj/overview/count?${qs}` : null, fetcher, { keepPreviousData: true });
  const n = count ?? data?.total;
  const more = SECONDARY.filter(k => f[k]).length;
  const etd = f.from || f.to ? `ETD ${f.from ? dLong(f.from) : 'start'} – ${f.to ? dLong(f.to) : 'latest'}` : 'All ETDs';
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-mute" data-testid="scope">
      <span className="inline-flex items-center gap-1.5 font-bold text-ink"><span className="w-5 h-5 rounded-full bg-navy text-white text-[10px] grid place-items-center">B</span>{f.tab || 'All business lines'}</span>
      <span>·</span><span>{f.country || 'All destinations'}</span><span>·</span><span>{f.line || 'All lines'}</span><span>·</span><span>{etd}</span>
      {more > 0 && <><span>·</span><span className="text-navy font-semibold">+{more} more filter{more > 1 ? 's' : ''}</span></>}
      <span>·</span><span className="font-bold text-ink tabular-nums">{n == null ? '…' : `${fmt(n)} ${Number(n) === 1 ? noun.replace(/s$/, '') : noun}`}</span>
    </div>
  );
}

/** Page header: serif title, optional sub line, scope line, actions on the right. */
export function BPageHeader({ title, sub, actions, count, noun, scope = true }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode; count?: number | null; noun?: string; scope?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div className="min-w-0"><h1 className="font-serif font-bold text-[26px] sm:text-[30px] leading-tight">{title}</h1>{sub && <div className="text-[13px] text-mute mt-0.5">{sub}</div>}{scope && <div className="mt-2"><BScopeLine count={count} noun={noun} /></div>}</div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
