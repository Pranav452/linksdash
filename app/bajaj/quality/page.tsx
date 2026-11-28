'use client';
import { Suspense } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { Card } from '@/components/ui';
import { SectionTitle, Stat } from '@/components/Page';
import { fetcher, fmt } from '@/lib/client';
import { dLong } from '@/lib/bajaj/client';
import { useBF } from '@/lib/bajaj/client';
import { BTitle } from '@/components/bajaj/bits';
import { useListState, MiniPager } from '@/components/bajaj/lists/kit';
import { Bars } from '@/components/bajaj/lists/charts';

type Item = { key: string; label: string; group: string; n: number; example: { wo: string; raw: string; value: string | null } | null };
type Pg = { total: number; page: number; pages: number; per: number; rows: Item[] };
type Q = { generatedAt: string; filtered: number; total: number; tabs: string[]; statusLive: number;
  import: { workOrders: number; duplicatesMerged: number; containers: number; invalidCheckDigit: number; bufferRows: number; bufferLinked: number; chargeRows: number; chargesLinked: number; noPod: number; unmappedModels: number; liveQueried: number };
  eta: { label: string; v: number }[]; rowsPerTab: { label: string; v: number }[]; totals: { corrected: number; rejected: number }; corrected: Pg; rejected: Pg;
  completeness: { key: string; label: string; group: string; all: number | null; tabs: Record<string, number | null> }[] };
const KEYS = ['cp', 'rp'] as const;
const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)}%`);
const tone = (x: number | null) => (x == null ? 'text-mute' : x < 0.5 ? 'text-red font-bold' : x < 0.8 ? 'text-[#8A6A00]' : 'text-ink');
const GROUP_DESC: Record<string, string> = { References: 'Numbers that identify the shipment', Shipment: 'What moved and where', Parties: 'Who handled it', Schedule: 'Planned dates', Milestones: 'What actually happened', Documents: 'Paperwork and statuses' };

function Fixes({ title, sub, pg, total, go, kind }: { title: string; sub: string; pg?: Pg; total?: number; go: (p: number) => void; kind: 'corrected' | 'rejected' }) {
  return <Card title={<>{title}{total != null && <span className="ml-2 text-[13px] font-normal text-mute">{fmt(total)} values</span>}</>} className="flex flex-col">
    <p className="text-[12.5px] text-mute -mt-2 mb-3">{sub}</p>
    <div className="overflow-x-auto"><table className="w-full text-[13px] table-fixed min-w-[440px]">
      <colgroup><col /><col style={{ width: 64 }} /><col style={{ width: '46%' }} /></colgroup>
      <thead><tr className="border-b border-line">{['Field', 'Count', 'Example'].map((h, i) => <th key={h} className={`lbl !text-[11px] font-normal py-2 ${i === 1 ? 'text-right pr-3' : 'text-left'}`}>{h}</th>)}</tr></thead>
      <tbody>{!pg && Array.from({ length: 8 }, (_, i) => <tr key={i}><td colSpan={3} className="py-1.5"><div className="skel h-8" /></td></tr>)}
        {pg?.rows.map(r => <tr key={r.key} className="h-[50px] border-b border-line last:border-0">
          <td className="pr-2 align-middle"><div className="font-semibold truncate" title={r.label}>{r.label}</div><div className="text-[11px] text-mute">{r.group}</div></td>
          <td className="text-right pr-3 tabular-nums font-bold align-middle">{fmt(r.n)}</td>
          <td className="align-middle text-[12px] min-w-0">{r.example ? <><div className="truncate font-[family-name:var(--font-mono)]" title={`${r.example.raw} → ${r.example.value ?? 'empty'}`}><span className="text-mute line-through decoration-red/60">{r.example.raw}</span>{kind === 'corrected' && <> → <span className="text-ok font-semibold">{r.example.value}</span></>}</div>
            <div className="text-[11px] text-mute">WO <Link href={`/bajaj/work-orders/${encodeURIComponent(r.example.wo)}`} className="text-navy hover:underline font-[family-name:var(--font-mono)]">{r.example.wo}</Link></div></> : <span className="text-mute">No example kept</span>}</td>
        </tr>)}
        {pg && Array.from({ length: Math.max(0, pg.per - pg.rows.length) }, (_, i) => pg.pages > 1 && <tr key={`pad${i}`} className="h-[50px]" aria-hidden><td colSpan={3} /></tr>)}</tbody></table></div>
    <div className="mt-auto">{pg && <MiniPager page={pg.page} pages={pg.pages} total={pg.total} per={pg.per} go={go} />}</div>
  </Card>;
}

function Quality() {
  const { qs } = useBF(); const { p, go } = useListState(KEYS);
  const { data: q } = useSWR<Q>(`/api/bajaj/quality?${[qs, p.cp && `cp=${p.cp}`, p.rp && `rp=${p.rp}`].filter(Boolean).join('&')}`, fetcher, { keepPreviousData: true });
  const im = q?.import;
  const groups = q ? [...new Set(q.completeness.map(c => c.group))] : [];
  const read = (t: string) => q?.rowsPerTab.find(r => r.label === t)?.v;
  return <div>
    <BTitle title="Data quality" sub={q ? `Import of ${dLong(q.generatedAt)} — what was read, linked, corrected and rejected; field completeness follows the filters` : 'Import checks and field completeness'} count={q?.filtered} noun="work orders" />
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card title="Rows read"><div className="grid grid-cols-2 gap-2">
        <Stat label="Work orders" value={fmt(im?.workOrders)} /><Stat label="Re-entries merged" value={fmt(im?.duplicatesMerged)} />
        <Stat label="Containers" value={fmt(im?.containers)} /><Stat label="Invalid check digit" value={fmt(im?.invalidCheckDigit)} tone={im ? (im.invalidCheckDigit ? 'bad' : 'ok') : undefined} /></div></Card>
      <Card title="Linking"><div className="grid grid-cols-2 gap-2">
        <Stat label="Buffer rows linked" value={im ? `${fmt(im.bufferLinked)} / ${fmt(im.bufferRows)}` : '—'} /><Stat label="Charges linked" value={im ? `${fmt(im.chargesLinked)} / ${fmt(im.chargeRows)}` : '—'} />
        <Stat label="No port of discharge" value={fmt(im?.noPod)} tone={im?.noPod ? 'bad' : undefined} /><Stat label="Model not mapped" value={fmt(im?.unmappedModels)} tone={im?.unmappedModels ? 'bad' : undefined} /></div></Card>
      <Card title="Where arrival dates come from" right={<span className="text-[12px] text-mute">work orders</span>}>
        <Bars rows={q?.eta} cap={4} />
        <p className="text-[12px] text-mute mt-3">{im ? `${fmt(im.liveQueried)} work orders checked with carrier tracking · ${fmt(q?.statusLive)} statuses confirmed live` : ' '}</p></Card>
    </div>

    <SectionTitle sub="fixed automatically during the import, with an example of each">Corrections & rejections</SectionTitle>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Fixes title="Values corrected" kind="corrected" sub="Year typos, day/month swaps and swapped columns repaired to a valid value." pg={q?.corrected} total={q?.totals.corrected} go={n => go({ cp: String(n), rp: p.rp })} />
      <Fixes title="Values rejected" kind="rejected" sub="Values that could not be read safely were left empty rather than guessed." pg={q?.rejected} total={q?.totals.rejected} go={n => go({ rp: String(n), cp: p.cp })} />
    </div>

    <SectionTitle sub="share of work orders in the current filters with the field filled">Field completeness</SectionTitle>
    <Card className="!p-0 overflow-hidden">
      <div className="overflow-x-auto"><table className="w-full text-[13px] table-fixed min-w-[960px]">
        <colgroup><col style={{ width: 220 }} /><col style={{ width: 170 }} />{q?.tabs.map(t => <col key={t} />)}</colgroup>
        <thead className="bg-ice"><tr className="text-left">
          <th className="lbl !text-[11px] font-normal py-2.5 px-3 pl-4 border-b border-line">Field</th><th className="lbl !text-[11px] font-normal py-2.5 px-3 border-b border-line">All in scope{q && <div className="normal-case tracking-normal text-[11px] text-mute font-[family-name:var(--font-sans)]">{fmt(q.filtered)} WOs</div>}</th>
          {q?.tabs.map(t => <th key={t} className="font-normal py-2.5 px-3 border-b border-line text-right align-bottom"><div className="lbl !text-[11px] truncate" title={t}>{t}</div><div className="text-[11px] text-mute">{read(t) != null ? `${fmt(read(t))} rows read` : ''}</div></th>)}
        </tr></thead>
        <tbody>{!q && Array.from({ length: 10 }, (_, i) => <tr key={i}><td colSpan={8} className="px-4 py-1.5"><div className="skel h-7" /></td></tr>)}
          {groups.map(g => [<tr key={g} className="bg-white"><td colSpan={2 + (q?.tabs.length ?? 0)} className="px-4 pt-4 pb-1.5 border-b border-line"><span className="font-bold text-[13.5px]">{g}</span><span className="text-[12px] text-mute ml-2">{GROUP_DESC[g] ?? ''}</span></td></tr>,
            ...q!.completeness.filter(c => c.group === g).map(c => <tr key={c.key} className="h-[38px] border-b border-line hover:bg-ice">
              <td className="px-3 pl-4 truncate" title={c.label}>{c.label}</td>
              <td className="px-3"><div className="flex items-center gap-2"><span className="flex-1 h-1.5 rounded-full bg-mist"><span className={`block h-full rounded-full ${c.all != null && c.all < 0.5 ? 'bg-red' : 'bg-navy'}`} style={{ width: `${(c.all ?? 0) * 100}%` }} /></span><span className={`w-10 text-right tabular-nums ${tone(c.all)}`}>{pct(c.all)}</span></div></td>
              {q!.tabs.map(t => <td key={t} className={`px-3 text-right tabular-nums ${tone(c.tabs[t])}`}>{pct(c.tabs[t])}</td>)}
            </tr>)])}
        </tbody></table></div>
      <p className="px-4 py-3 text-[12px] text-mute border-t border-line"><span className="text-red font-bold">Red</span> under 50 % · <span className="text-[#8A6A00]">amber</span> under 80 % · “—” no work orders of that business line in the current filters. Consignee names, invoice values, Incoterms and HS codes are awaited from Bajaj and are not part of this import.</p>
    </Card>
  </div>;
}
export default function Page() { return <Suspense><Quality /></Suspense>; }
