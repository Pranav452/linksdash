'use client';
import { fmt } from '@/lib/client';

/** Crisp HTML column chart for small cards (text stays 11–12px at any card width). */
export function ColumnBars({ data, height = 168, color = '#2D3688', hi, unit = '' }: { data: { label: string; n: number }[]; height?: number; color?: string; hi?: (i: number) => string | undefined; unit?: string }) {
  const max = Math.max(1, ...data.map(d => d.n)), tot = data.reduce((s, d) => s + d.n, 0) || 1;
  return (
    <div>
      <div className="flex items-end gap-1.5 sm:gap-2 border-b border-line" style={{ height }}>
        {data.map((d, i) => <div key={d.label} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center group" title={`${d.label}: ${fmt(d.n)}${unit} (${Math.round((100 * d.n) / tot)}%)`}>
          <span className="text-[11.5px] font-bold tabular-nums text-ink mb-1">{fmt(d.n)}</span>
          <span className="w-full max-w-[44px] rounded-t-[4px] bar-y group-hover:opacity-80" style={{ height: `${Math.max(1.5, (d.n / max) * (height - 22))}px`, background: hi?.(i) ?? color, animationDelay: `${i * 40}ms` }} />
        </div>)}
      </div>
      <div className="flex gap-1.5 sm:gap-2 mt-1.5">{data.map(d => <span key={d.label} className="flex-1 min-w-0 text-center text-[11px] text-mute truncate">{d.label}</span>)}</div>
    </div>
  );
}

/** One horizontal 100% bar with labelled segments + legend rows. */
export function StackBar({ parts, h = 12, legend = true }: { parts: { label: string; v: number; color: string; tag?: React.ReactNode }[]; h?: number; legend?: boolean }) {
  const tot = parts.reduce((s, p) => s + p.v, 0) || 1;
  return (
    <div>
      <div className="flex w-full rounded-full overflow-hidden bg-mist" style={{ height: h }}>{parts.filter(p => p.v > 0).map(p => <span key={p.label} title={`${p.label}: ${fmt(p.v)} (${Math.round((100 * p.v) / tot)}%)`} className="h-full bar-x border-r-2 border-white last:border-r-0" style={{ width: `${(100 * p.v) / tot}%`, background: p.color, minWidth: 3 }} />)}</div>
      {legend && <div className="mt-3 space-y-1.5">{parts.map(p => <div key={p.label} className="flex items-center gap-2 text-[13px]"><span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: p.color }} /><span className="min-w-0 truncate">{p.label}</span>{p.tag}
        <span className="ml-auto font-bold tabular-nums">{fmt(p.v)}</span><span className="w-10 text-right text-mute text-[12px] tabular-nums">{Math.round((100 * p.v) / tot)}%</span></div>)}</div>}
    </div>
  );
}

/** "View all (34)" header action for capped bar-list cards. */
export const ViewAll = ({ n, onClick, shown = 8 }: { n?: number; onClick: () => void; shown?: number }) => (n != null && n > shown ? <button onClick={onClick} className="text-[12px] font-bold text-navy hover:underline whitespace-nowrap shrink-0">View all {fmt(n)} →</button> : null);
