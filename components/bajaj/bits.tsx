'use client';
import { useToast } from '@/components/Export';
import { fmt } from '@/lib/client';
import { useBF } from '@/lib/bajaj/client';
import { Flag as SvgFlag } from '@/components/bajaj/frame/Flag';
import { BPageHeader, BScopeLine } from '@/components/bajaj/frame/Header';
export { BPageHeader, BScopeLine };
export { SectionTitle as BSection } from '@/components/Page';

type S = { source: string; method: string } | null | undefined;
/** provenance marker: sheet | ERP | carrier live | est. — the tooltip carries the method */
const SRC_T: Record<string, [string, string, string]> = {
  estimated: ['est.', 'bg-[#FFF4D6] text-[#8A6A00]', 'Estimated'], 'carrier-live': ['live', 'bg-okbg text-ok', 'Carrier live tracking'],
  erp: ['ERP', 'bg-[#ECE8FA] text-[#4B3A9E]', 'From the Links job file'], sheet: ['sheet', 'bg-ice text-mute', 'From the work-order sheet'],
};
export function Src({ s, className = '' }: { s: S; className?: string }) {
  if (!s) return null;
  const t = SRC_T[s.source] ?? SRC_T.sheet;
  return <span title={s.method ? `${t[2]}: ${s.method}` : t[2]} className={`inline-flex items-center h-[18px] px-1.5 rounded text-[10.5px] font-bold cursor-help align-middle ${t[1]} ${className}`}>{t[0]}</span>;
}
export const Est = ({ tip }: { tip: string }) => <span title={tip} className="inline-flex items-center h-[18px] px-1.5 rounded text-[10.5px] font-bold cursor-help align-middle bg-[#FFF4D6] text-[#8A6A00] ml-1">est.</span>;
/** SVG country flag; `c` is a country name or ISO alpha-2 code */
export const Flag = ({ c, className }: { c: string | null | undefined; className?: string }) => <SvgFlag c={c} className={className} />;
export const NP = () => <span className="text-mute italic">Not provided</span>;

/** Page title for every Bajaj page — thin wrapper over the Links-style page header (serif title + scope line).
 *  `count`/`noun` override the scope-line count (defaults to the filtered work-order count); `scope={false}` hides it. */
export function BTitle({ title, sub, actions, count, noun, scope }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode; count?: number | null; noun?: string; scope?: boolean }) {
  return <BPageHeader title={title} sub={sub} actions={actions} count={count} noun={noun} scope={scope} />;
}

export function useBDownload() {
  const { push, update } = useToast();
  return async (params: URLSearchParams, label: string) => {
    const id = push({ title: `Preparing ${label}…`, body: 'Building your workbook', progress: true });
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
/** status pill + a separate "est." badge when the status rests on estimated dates (same badge as estimated ETAs everywhere) */
export const BStatus = ({ s, est }: { s: string; est?: boolean }) => <span className="inline-flex items-center gap-1 whitespace-nowrap"><span className={`inline-flex items-center h-[23px] px-2.5 rounded-full text-[12px] font-bold ${ST[s] ?? 'bg-ice text-mute'}`}>{s}</span>{est && <span title={s === 'Arrived' ? 'Arrival not yet confirmed by the carrier: assumed on the estimated ETA (ETD + typical lane transit)' : 'Sailed; arrival date is estimated (ETD + typical lane transit)'} className="inline-flex items-center h-[18px] px-1.5 rounded text-[10.5px] font-bold cursor-help bg-[#FFF4D6] text-[#8A6A00]">est.</span>}</span>;
