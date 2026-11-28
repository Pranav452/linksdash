'use client';
import { useEffect, useRef, useState } from 'react';

export function Card({ title, right, children, className = '', delay = 0 }: { title?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <section className={`card-in bg-white rounded-[14px] border border-line shadow-[0_4px_18px_rgba(22,28,70,.06)] p-5 sm:p-[22px] min-w-0 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      {(title || right) && <header className="flex items-start justify-between gap-3 mb-4"><h2 className="font-bold text-[16px] text-ink">{title}</h2>{right}</header>}
      {children}
    </section>
  );
}
export function Pill({ children, tone = 'mist', className = '' }: { children: React.ReactNode; tone?: 'mist' | 'navy' | 'ink' | 'ok' | 'bad' | 'ice'; className?: string }) {
  const t = { mist: 'bg-mist text-navy', navy: 'bg-navy text-white', ink: 'bg-ink text-white', ok: 'bg-okbg text-ok', bad: 'bg-badbg text-red', ice: 'bg-ice text-mute' }[tone];
  return <span className={`inline-flex items-center h-[25px] px-[11px] rounded-full text-[12px] font-bold whitespace-nowrap ${t} ${className}`}>{children}</span>;
}
const ST: Record<string, 'mist' | 'ok' | 'bad' | 'ice'> = { 'In transit': 'mist', Delivered: 'ok', Customs: 'bad', Booked: 'ice' };
export const StatusPill = ({ s }: { s: string }) => <Pill tone={ST[s] ?? 'ice'}>{s}</Pill>;

/** count up once when value first arrives / changes; ~900ms, rAF only while running */
export function useCount(target: number | undefined, ms = 900) {
  const [v, setV] = useState(0); const from = useRef(0);
  useEffect(() => {
    if (target == null || Number.isNaN(target)) return;
    const a = from.current, t0 = performance.now(); let raf = 0;
    const step = (t: number) => { const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 5; setV(a + (target - a) * e); if (p < 1) raf = requestAnimationFrame(step); else from.current = target; };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}
export function Count({ v, dec = 0, pre = '', suf = '' }: { v?: number; dec?: number; pre?: string; suf?: string }) {
  const x = useCount(v);
  return <>{pre}{x.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}{suf}</>;
}
export function Tile({ label, v, dec = 0, pre = '', suf = '', delta, good, first, delay = 0, loading, sub, py, hint, tag }: { label: string; v?: number | null; dec?: number; pre?: string; suf?: string; delta?: string | null; good?: boolean; first?: boolean; delay?: number; loading?: boolean; sub?: string; py?: string | null; hint?: string; tag?: React.ReactNode }) {
  return (
    <Card delay={delay} className="relative !p-4 sm:!p-[18px]">
      <div className="flex items-start justify-between gap-2">{tag ? <span className="inline-flex items-center gap-1 min-w-0"><span className="lbl" title={hint}>{label}</span>{tag}</span> : <span className="lbl" title={hint}>{label}</span>}{delta && <Pill tone={good ? 'ok' : 'bad'} className="!h-[22px] !px-2 !text-[11px]">{delta}</Pill>}</div>
      <div className="num text-[26px] sm:text-[30px] leading-none mt-3 text-ink whitespace-nowrap">{loading || v == null ? (loading ? <span className="skel inline-block w-24 h-7 align-middle" /> : '—') : <Count v={v} dec={dec} pre={pre} suf={suf} />}</div>
      <div className="flex items-center justify-between mt-3 gap-2">
        <div className={`h-[3px] w-8 ${first ? 'bg-red' : 'bg-navy'} bar-x`} style={{ animationDelay: `${delay + 200}ms` }} />
        <span className="text-[11px] text-mute truncate">{sub ?? (delta ? 'vs prev. period' : '')}{py ? ` · ${py} vs PY` : ''}</span>
      </div>
    </Card>
  );
}
export const Skel = ({ className = '' }: { className?: string }) => <div className={`skel ${className}`} />;
export function ChartSkel({ h = 320 }: { h?: number }) { return <div className="skel w-full" style={{ height: h }} />; }
export function ErrorNote({ msg }: { msg: string }) { return <div className="rounded-[10px] bg-badbg text-red text-sm px-4 py-3">{msg}</div>; }
export function PageTitle({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2.5 text-red font-[family-name:var(--font-din)] tracking-[.25em] text-[12px]"><span className="w-7 h-0.5 bg-red" />{eyebrow}</div>
      <h1 className="font-serif font-bold text-[28px] sm:text-[34px] leading-tight mt-1">{title}</h1>
      {sub && <p className="text-mute text-[15px] mt-1">{sub}</p>}
    </div>
  );
}
