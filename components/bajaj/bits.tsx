'use client';
import { useToast } from '@/components/Export';
import { fmt } from '@/lib/client';
import { useBF, flag } from '@/lib/bajaj/client';

type S = { source: string; method: string } | null | undefined;
/** provenance marker: sheet | carrier live | est. — the tooltip carries the method */
export function Src({ s, className = '' }: { s: S; className?: string }) {
  if (!s) return null;
  const t = s.source === 'estimated' ? ['est.', 'bg-[#FFF4D6] text-[#8A6A00]'] : s.source === 'carrier-live' ? ['live', 'bg-okbg text-ok'] : ['sheet', 'bg-ice text-mute'];
  return <span title={`${s.source === 'estimated' ? 'Estimated' : s.source === 'carrier-live' ? 'Carrier live tracking' : 'From the work-order sheet'}: ${s.method}`} className={`inline-flex items-center h-[18px] px-1.5 rounded text-[10.5px] font-bold cursor-help align-middle ${t[1]} ${className}`}>{t[0]}</span>;
}
export const Est = ({ tip }: { tip: string }) => <span title={tip} className="inline-flex items-center h-[18px] px-1.5 rounded text-[10.5px] font-bold cursor-help align-middle bg-[#FFF4D6] text-[#8A6A00] ml-1">est.</span>;
export const Flag = ({ c }: { c: string | null | undefined }) => <span aria-hidden className="mr-1">{flag(c)}</span>;
export const NP = () => <span className="text-mute italic">Not provided</span>;

export function BTitle({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-3 mb-5"><div className="min-w-0"><div className="flex items-center gap-2.5 text-red font-[family-name:var(--font-din)] tracking-[.25em] text-[12px]"><span className="w-7 h-0.5 bg-red" />BAJAJ AUTO LTD</div>
    <h1 className="font-serif font-bold text-[26px] sm:text-[30px] leading-tight mt-1">{title}</h1>{sub && <div className="text-[13px] text-mute mt-0.5">{sub}</div>}</div><div className="flex items-center gap-2">{actions}</div></div>;
}

export function useBDownload() {
  const { push, update } = useToast();
  return async (params: URLSearchParams, label: string) => {
    const id = push({ title: `Preparing ${label}…`, body: 'Building workbook on the server', progress: true });
    try {
      const r = await fetch(`/api/bajaj/export?${params}`); if (!r.ok) throw new Error();
      const blob = await r.blob(), name = r.headers.get('X-File-Name') || 'Bajaj_export.xlsx', rows = Number(r.headers.get('X-Row-Count'));
      const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000);
      update(id, { title: `Downloaded ${name}`, body: `${fmt(rows)} work orders · ${fmt(blob.size / 1024, 0)} KB`, tone: 'ok', progress: false });
    } catch { update(id, { title: 'Export failed', body: 'Please try again', tone: 'bad', progress: false }); }
  };
}
export function ExportB({ sections = 'wos,containers,milestones', title = 'Work_orders', extra = '', label = 'Export' }: { sections?: string; title?: string; extra?: string; label?: string }) {
  const dl = useBDownload(); const { qs } = useBF();
  return <button onClick={() => dl(new URLSearchParams(`${qs}${qs ? '&' : ''}sections=${sections}&title=${title}${extra ? '&' + extra : ''}`), title.replace(/_/g, ' '))} className="h-9 px-3.5 rounded-[10px] bg-navy hover:bg-ink text-white text-[13px] font-bold inline-flex items-center gap-2">
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 13.5h11" /></svg>{label}</button>;
}
const ST: Record<string, string> = { Arrived: 'bg-okbg text-ok', 'In transit': 'bg-mist text-navy', 'Gated in': 'bg-[#FFF4D6] text-[#8A6A00]', 'Pre-carriage': 'bg-ice text-mute', Planned: 'bg-ice text-mute' };
export const BStatus = ({ s, est }: { s: string; est?: boolean }) => <span title={est ? 'Status derived from estimated dates' : undefined} className={`inline-flex items-center h-[23px] px-2.5 rounded-full text-[12px] font-bold whitespace-nowrap ${ST[s] ?? 'bg-ice text-mute'}`}>{s}{est ? ' (est.)' : ''}</span>;
