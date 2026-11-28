'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import useSWR, { preload } from 'swr';
import { Card, Tile } from '@/components/ui';
import { fetcher, fmt } from '@/lib/client';
import { dShort } from '@/lib/bajaj/client';
import { inr, inrL, useBF } from '@/lib/bajaj/client';
import { BTitle, ExportB } from '@/components/bajaj/bits';
import { useListState, SearchBox, Seg, PagerBar, SortTh, nextSort, selCls, sentence, AllModal } from '@/components/bajaj/lists/kit';
import { Pareto, Hist, Bars } from '@/components/bajaj/lists/charts';

type R = { label: string; v: number }[];
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type B = { tiles: Record<string, number | null>; pareto: (R[number] & { cum: number })[]; byLine: R; byAgent: R; tatHist: { from: number; to: number | null; n: number }[]; tatMed: number | null; tatOver30: number; tatMax: number | null; tatN: number;
  chargesByLine: R; chargesByReason: R; chargesByAgent: R; options: { agent: string[]; reason: string[] }; scoped: boolean; total: number; page: number; pages: number; per: number; rows: Row[] };
const KEYS = ['q', 'agent', 'reason', 'view', 'sort', 'dir'] as const;
const GROUP_TONE: Record<string, string> = { 'Vessel delay / roll-over': 'bg-badbg text-red', 'Early stuffing / gate not open': 'bg-[#FFF4D6] text-[#8A6A00]', 'Plant / late dispatch': 'bg-mist text-navy', 'Documentation / cut-off': 'bg-mist text-navy', 'Port congestion / traffic': 'bg-[#FFF4D6] text-[#8A6A00]' };
const Group = ({ g }: { g: string }) => <span className={`inline-flex items-center h-[20px] px-2 rounded-full text-[11px] font-bold whitespace-nowrap max-w-full truncate ${GROUP_TONE[g] ?? 'bg-ice text-mute'}`}>{g}</span>;
const WoLink = ({ r }: { r: Row }) => r.linked ? <Link href={`/bajaj/work-orders/${encodeURIComponent(r.wo)}`} className="font-[family-name:var(--font-mono)] text-navy font-semibold hover:underline">{r.wo}</Link> : <span className="font-[family-name:var(--font-mono)]" title="Not matched to a work order in the import">{r.wo}</span>;
const Reason = ({ r }: { r: Row }) => <div className="min-w-0"><Group g={r.reasonGroup} /><div className="text-[12.5px] text-ink mt-1 line-clamp-2" title={r.reason ?? undefined}>{r.reason ? sentence(r.reason) : <span className="text-mute">No reason written on the sheet</span>}</div></div>;
const td = 'py-2.5 px-3 first:pl-4 align-middle';

function Buffer() {
  const { qs } = useBF(); const { p, page, go } = useListState(KEYS);
  const view = p.view === 'charges' ? 'charges' : 'buffer';
  const [all, setAll] = useState<{ title: string; rows: R; money?: boolean } | null>(null);
  const api = (n: number) => `/api/bajaj/buffer?${[qs, p.q && `q=${encodeURIComponent(p.q)}`, p.agent && `agent=${encodeURIComponent(p.agent)}`, p.reason && `reason=${encodeURIComponent(p.reason)}`, `view=${view}`, p.sort && `sort=${p.sort}&dir=${p.dir || 'desc'}`, `page=${n}`].filter(Boolean).join('&')}`;
  const { data: d, isValidating, error } = useSWR<B>(api(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (d && page < d.pages) preload(api(page + 1), fetcher); }, [d, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = d?.tiles;
  const sort = p.sort || (view === 'charges' ? 'payable' : ''), dir = p.sort ? p.dir || 'desc' : 'desc';
  const onSort = (id: string) => go(nextSort({ sort, dir }, id, ['wo', 'line', 'agent', 'reason']));
  const top2 = d && d.pareto.length > 1 ? d.pareto[1].cum : null;
  const H = (id: string | undefined, label: string, align?: 'right', width?: number) => <SortTh id={id} label={label} align={align} width={width} sort={sort} dir={dir} onSort={onSort} />;

  return <div>
    <BTitle title="Buffer yard & detention" sub="Containers held in buffer yards before gate-in, how long they waited and why, and the detention approved (₹ INR, as on the approval sheets)" count={d?.tiles.stays ?? undefined} noun="buffer stays"
      actions={<ExportB sections="buffer,charges" title="Buffer_and_detention" />} />
    <Card className="!p-3 sm:!p-4 mb-4"><div className="flex flex-wrap items-center gap-2">
      <SearchBox value={p.q} onCommit={v => go({ q: v })} placeholder="WO, booking, reason, line, agent…" label="Search buffer and detention" />
      <select aria-label="Agent" value={p.agent} onChange={e => go({ agent: e.target.value })} className={selCls}><option value="">All agents</option>{d?.options.agent.map(x => <option key={x}>{x}</option>)}</select>
      <select aria-label="Reason group" value={p.reason} onChange={e => go({ reason: e.target.value })} className={selCls}><option value="">All reasons</option>{d?.options.reason.map(x => <option key={x}>{x}</option>)}</select>
      {(p.q || p.agent || p.reason) && <button onClick={() => go({ q: '', agent: '', reason: '' })} className="h-8 px-2.5 rounded-md text-[12.5px] text-red hover:bg-badbg">Clear</button>}
      <span className="ml-auto text-[12px] text-mute">{d?.scoped ? 'Rows linked to work orders in the global filters' : 'All buffer and detention rows (filters in the bar narrow this to linked work orders)'}</span>
    </div></Card>
    {error && <p className="mb-4 rounded-[10px] bg-badbg text-red text-sm px-4 py-3">{(error as Error).message}</p>}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Tile label="Buffer stays" v={t?.stays ?? undefined} loading={!d} first sub={t ? `${fmt(t.containers)} containers` : ''} />
      <Tile label="Median days in buffer" v={t?.medTatBuffer ?? undefined} suf=" d" loading={!d} sub={t ? `mean ${fmt(t.avgTatBuffer, 1)} d · to gate open ${fmt(t.avgTatGate, 1)} d` : ''} />
      <Tile label="Detention cases" v={t?.charges ?? undefined} loading={!d} sub={t ? `${fmt(t.detentionDays)} chargeable days · ${fmt(t.avgFree, 0)} free days avg.` : ''} />
      <Tile label="Detention payable" v={t?.payable != null ? t.payable / 1e5 : undefined} dec={2} pre="₹" suf=" L" loading={!d} sub={t ? inr(t.payable) : ''} />
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-4 mt-4">
      <Card title="Why containers went to the buffer yard" right={<span className="flex items-center gap-3 text-[12px] text-mute"><span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-navy" />stays</span><span className="inline-flex items-center gap-1.5"><span className="w-4 h-0.5 bg-red" />cumulative %</span></span>}>
        {d ? d.pareto.length ? <div className="overflow-x-auto -mx-1 px-1"><div className="min-w-[560px]"><Pareto data={d.pareto} height={300} /></div></div> : <p className="text-mute text-sm py-20 text-center">No buffer stays for these filters.</p> : <div className="skel h-[290px]" />}
        <p className="text-[12.5px] text-mute mt-2">{top2 != null && d ? <>The two biggest reasons — <b className="text-ink">{d.pareto[0].label.toLowerCase()}</b> and <b className="text-ink">{d.pareto[1].label.toLowerCase()}</b> — explain <b className="text-ink">{fmt(top2, 0)}%</b> of stays.</> : ' '}</p>
      </Card>
      <Card title="Days in buffer" right={<span className="text-[12px] text-mute">{d ? `${fmt(d.tatN)} stays with dates` : ''}</span>}>
        {d ? <div className="overflow-x-auto -mx-1 px-1"><div className="min-w-[400px]"><Hist bins={d.tatHist} median={d.tatMed} height={300} /></div></div> : <div className="skel h-[290px]" />}
        <div className="grid grid-cols-3 gap-2 mt-2 text-center">{[['Median', d?.tatMed != null ? `${d.tatMed} d` : '—'], ['30 d or more', d ? fmt(d.tatOver30) : '—'], ['Longest', d?.tatMax != null ? `${d.tatMax} d` : '—']].map(([l, v]) => <div key={l} className="rounded-lg bg-ice py-1.5"><div className="lbl !text-[10px]">{l}</div><div className="font-bold tabular-nums text-[14px]">{v}</div></div>)}</div>
      </Card>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mt-4">
      <Card title="Stays by line"><Bars rows={d?.byLine} onAll={() => d && setAll({ title: 'Buffer stays by line', rows: d.byLine })} /></Card>
      <Card title="Stays by agent"><Bars rows={d?.byAgent} onAll={() => d && setAll({ title: 'Buffer stays by agent', rows: d.byAgent })} /></Card>
      <Card title="Detention payable by line"><Bars rows={d?.chargesByLine} fmtv={inrL} onAll={() => d && setAll({ title: 'Detention payable by line', rows: d.chargesByLine, money: true })} /></Card>
      <Card title="Detention payable by reason"><Bars rows={d?.chargesByReason} fmtv={inrL} onAll={() => d && setAll({ title: 'Detention payable by reason', rows: d.chargesByReason, money: true })} /></Card>
    </div>
    <Card className="mt-4 !p-0 overflow-hidden">
      <div className="p-3 sm:p-4 flex flex-wrap items-center gap-2 border-b border-line">
        <Seg label="Table" value={view} opts={[['buffer', 'Buffer stays'], ['charges', 'Detention charges']]} onChange={v => go({ view: v === 'buffer' ? '' : v, sort: '', dir: '' })} />
        <span className="text-[12.5px] text-mute">{view === 'buffer' ? 'Days counted from stuffing to the buffer-yard report; gate open from the original plan.' : 'Charges as approved on the detention sheets, in ₹ INR.'}</span>
      </div>
      <div className={`overflow-x-auto transition-opacity ${isValidating && d ? 'opacity-60' : ''}`}>
        {view === 'buffer' ? <table className="w-full text-[13px] table-fixed min-w-[1020px]">
          <thead><tr>{H('wo', 'WO', undefined, 104)}{H('line', 'Line', undefined, 112)}{H('agent', 'Agent', undefined, 104)}{H('cont', 'Containers', 'right', 96)}{H('stuffed', 'Stuffed', undefined, 84)}{H('reported', 'Reported', undefined, 88)}{H('tat', 'Days in buffer', 'right', 112)}{H('gate', 'Days to gate open', 'right', 132)}{H('reason', 'Reason')}</tr></thead>
          <tbody>{!d && Array.from({ length: 10 }, (_, i) => <tr key={i}><td colSpan={9} className="px-4 py-1.5"><div className="skel h-10" /></td></tr>)}
            {d?.rows.map(r => <tr key={r.id} className="h-[60px] border-b border-line last:border-0 hover:bg-ice">
              <td className={td}><WoLink r={r} /></td><td className={`${td} truncate`}>{r.line ?? '—'}</td><td className={`${td} truncate`}>{r.agent ?? '—'}</td><td className={`${td} text-right tabular-nums`}>{fmt(r.cont)}</td>
              <td className={`${td} tabular-nums`}>{dShort(r.stuffed)}</td><td className={`${td} tabular-nums`}>{dShort(r.reported)}</td>
              <td className={`${td} text-right tabular-nums font-bold ${(r.tatBuffer ?? 0) >= 30 ? 'text-red' : ''}`}>{r.tatBuffer != null ? `${r.tatBuffer} d` : '—'}</td><td className={`${td} text-right tabular-nums`}>{r.tatGateOpen != null ? `${r.tatGateOpen} d` : '—'}</td>
              <td className={td}><Reason r={r} /></td></tr>)}</tbody></table>
          : <table className="w-full text-[13px] table-fixed min-w-[1020px]">
            <thead><tr>{H('wo', 'WO', undefined, 104)}{H('line', 'Line', undefined, 112)}{H('agent', 'Agent', undefined, 104)}{H('free', 'Free days', 'right', 92)}{H('days', 'Detention days', 'right', 124)}{H('perDay', 'Per day', 'right', 104)}{H('payable', 'Payable', 'right', 116)}{H('reason', 'Reason')}</tr></thead>
            <tbody>{!d && Array.from({ length: 10 }, (_, i) => <tr key={i}><td colSpan={8} className="px-4 py-1.5"><div className="skel h-10" /></td></tr>)}
              {d?.rows.map((r, i) => <tr key={`${r.wo}-${i}`} className="h-[60px] border-b border-line last:border-0 hover:bg-ice">
                <td className={td}><WoLink r={r} /></td><td className={`${td} truncate`}>{r.line ?? '—'}</td><td className={`${td} truncate`}>{r.agent ?? '—'}</td>
                <td className={`${td} text-right tabular-nums`}>{r.freeDays ?? '—'}</td><td className={`${td} text-right tabular-nums`}>{r.detentionDays ?? '—'}</td><td className={`${td} text-right tabular-nums`}>{inr(r.perDay)}</td><td className={`${td} text-right tabular-nums font-bold`}>{inr(r.payable)}</td>
                <td className={td}><Reason r={r} /></td></tr>)}</tbody></table>}
        {d && !d.rows.length && <p className="text-center text-mute py-12 text-sm">No {view === 'buffer' ? 'buffer stays' : 'detention charges'} match these filters.</p>}
      </div>
      {d && <PagerBar page={d.page} pages={d.pages} total={d.total} per={d.per} go={n => go({ page: String(n) })} next={d.page < d.pages ? api(d.page + 1) : undefined} noun={view === 'buffer' ? 'buffer stays' : 'detention charges'} />}
    </Card>
    {all && <AllModal title={all.title} rows={all.rows} fmtv={all.money ? inrL : undefined} onClose={() => setAll(null)} />}
  </div>;
}
export default function Page() { return <Suspense><Buffer /></Suspense>; }
