'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import useSWR, { preload } from 'swr';
import { Card, Tile } from '@/components/ui';
import { BarList } from '@/components/Page';
import { VBars } from '@/components/lazy';
import { fetcher, fmt, dShort } from '@/lib/client';
import { inr, inrL } from '@/lib/bajaj/client';
import { BTitle, ExportB } from '@/components/bajaj/bits';
import { Pager } from '@/components/bajaj/WOTable';

type R = { label: string; v: number }[];
type B = { tiles: Record<string, number | null>; pareto: (R[number] & { cum: number })[]; byLine: R; byAgent: R; byMonth: R; tatHist: { from: number; to: number | null; n: number }[]; chargesByLine: R; chargesByReason: R; chargesByAgent: R;
  options: { line: string[]; agent: string[]; reason: string[] }; total: number; page: number; pages: number; rows: Record<string, any>[] }; // eslint-disable-line @typescript-eslint/no-explicit-any

export default function Buffer() {
  const [f, setF] = useState({ line: '', agent: '', reason: '', q: '', view: 'buffer' }), [page, setPage] = useState(1);
  const key = (p: number) => `/api/bajaj/buffer?${new URLSearchParams({ ...f, page: String(p) })}`;
  const { data: d, isValidating } = useSWR<B>(key(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (d && page < d.pages) preload(key(page + 1), fetcher); }, [d, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = d?.tiles; const set = (p: Partial<typeof f>) => { setF({ ...f, ...p }); setPage(1); };
  const sel = 'h-9 rounded-[10px] bg-ice border border-line px-2.5 text-[13px] outline-none';
  return <div>
    <BTitle title="Buffer yard & detention" sub="Containers held in buffer yards before gate-in, turnaround and the detention charges approved (₹ INR, as on the approval sheets)" actions={<ExportB sections="buffer,charges" title="Buffer_and_detention" />} />
    <div className="flex flex-wrap gap-2 mb-4">
      <select aria-label="Line" value={f.line} onChange={e => set({ line: e.target.value })} className={sel}><option value="">All lines</option>{d?.options.line.map(x => <option key={x}>{x}</option>)}</select>
      <select aria-label="Agent" value={f.agent} onChange={e => set({ agent: e.target.value })} className={sel}><option value="">All agents</option>{d?.options.agent.map(x => <option key={x}>{x}</option>)}</select>
      <select aria-label="Reason" value={f.reason} onChange={e => set({ reason: e.target.value })} className={sel}><option value="">All reasons</option>{d?.options.reason.map(x => <option key={x}>{x}</option>)}</select>
      <input value={f.q} onChange={e => set({ q: e.target.value })} placeholder="Search WO, booking, reason…" className={`${sel} min-w-[220px]`} />
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Tile label="Buffer stays" v={t?.stays ?? undefined} loading={!d} first sub={t ? `${fmt(t.containers)} containers` : ''} />
      <Tile label="Avg. TAT to buffer" v={t?.avgTatBuffer ?? undefined} dec={1} suf=" d" loading={!d} sub={t ? `to gate open ${fmt(t.avgTatGate, 1)} d` : ''} />
      <Tile label="Detention cases" v={t?.charges ?? undefined} loading={!d} sub={t ? `${fmt(t.detentionDays)} chargeable days · ${fmt(t.avgFree, 0)} free days avg` : ''} />
      <Tile label="Payable detention" v={t?.payable != null ? t.payable / 1e5 : undefined} dec={2} pre="₹" suf=" L" loading={!d} sub={t ? inr(t.payable) : ''} />
    </div>
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-4 mt-4">
      <Card title="Buffer reasons — Pareto" right={<span className="text-[12px] text-mute">stays · cumulative %</span>}>
        <div className="space-y-2">{d?.pareto.map((p, i) => <div key={p.label} className="grid grid-cols-[1fr_auto_auto] gap-3 items-center text-[13px]"><span className="truncate">{p.label}</span><span className="font-bold tabular-nums">{fmt(p.v)}</span><span className="text-mute tabular-nums w-12 text-right">{fmt(p.cum, 0)}%</span>
          <span className="col-span-3 h-2 rounded-full bg-mist relative"><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(p.v / (d.pareto[0]?.v || 1)) * 100}%`, background: i === 0 ? '#D33A35' : '#2D3688' }} /><span className="absolute -top-0.5 w-0.5 h-3 bg-ink" style={{ left: `${p.cum}%` }} /></span></div>)}</div>
      </Card>
      <Card title="TAT till date of buffer" right={<span className="text-[12px] text-mute">days</span>}>{d && <VBars data={d.tatHist.map(h => ({ label: h.to == null ? `${h.from}+` : `${h.from}–${h.to - 1}`, v: h.n }))} series={[{ key: 'v', label: 'Stays', color: '#2D3688' }]} height={240} />}</Card>
    </div>
    <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 mt-4">
      <Card title="Stays by line"><BarList rows={d?.byLine.slice(0, 8)} /></Card>
      <Card title="Stays by agent"><BarList rows={d?.byAgent.slice(0, 8)} /></Card>
      <Card title="Detention payable by line"><BarList rows={d?.chargesByLine} fmtv={inrL} /></Card>
      <Card title="Detention payable by reason"><BarList rows={d?.chargesByReason} fmtv={inrL} /></Card>
    </div>
    <Card className="mt-4" title={<div className="flex gap-1.5">{[['buffer', 'Buffer stays'], ['charges', 'Detention charges']].map(([k, l]) => <button key={k} onClick={() => set({ view: k })} className={`h-8 px-3 rounded-full text-[12.5px] font-bold ${f.view === k ? 'bg-navy text-white' : 'bg-mist text-navy'}`}>{l}</button>)}</div>}>
      <div className={`overflow-x-auto transition-opacity ${isValidating ? 'opacity-60' : ''}`}><table className="w-full text-[13px] min-w-[900px]"><thead><tr className="border-b border-line text-left">{(f.view === 'buffer' ? ['WO', 'Line', 'Agent', 'Cntr', 'Stuffed', 'Reported', 'TAT buffer', 'TAT gate open', 'Reason'] : ['WO', 'Line', 'Agent', 'Free d', 'Detention d', 'Per day', 'Payable', 'Reason']).map(h => <th key={h} className="lbl !text-[11px] font-normal py-2 px-2 first:pl-0">{h}</th>)}</tr></thead>
        <tbody>{d?.rows.map((r, i) => <tr key={i} className="border-b border-line last:border-0 hover:bg-ice align-top">
          <td className="py-2 px-2 pl-0">{r.linked ? <Link href={`/bajaj/work-orders/${r.wo}`} className="font-[family-name:var(--font-mono)] text-navy hover:underline">{r.wo}</Link> : <span className="font-[family-name:var(--font-mono)]">{r.wo}</span>}</td>
          <td className="py-2 px-2">{r.line ?? '—'}</td><td className="py-2 px-2">{r.agent ?? '—'}</td>
          {f.view === 'buffer' ? <><td className="py-2 px-2 tabular-nums">{fmt(r.cont)}</td><td className="py-2 px-2">{dShort(r.stuffed)}</td><td className="py-2 px-2">{dShort(r.reported)}</td><td className="py-2 px-2 tabular-nums">{r.tatBuffer ?? '—'}</td><td className="py-2 px-2 tabular-nums">{r.tatGateOpen ?? '—'}</td></>
            : <><td className="py-2 px-2 tabular-nums">{r.freeDays ?? '—'}</td><td className="py-2 px-2 tabular-nums">{r.detentionDays ?? '—'}</td><td className="py-2 px-2 tabular-nums">{inr(r.perDay)}</td><td className="py-2 px-2 tabular-nums font-bold">{inr(r.payable)}</td></>}
          <td className="py-2 px-2 max-w-[420px]"><div className="text-[11px] lbl !text-[10px]">{r.reasonGroup}</div><div className="text-mute text-[12px] whitespace-normal">{r.reason ?? '—'}</div></td></tr>)}</tbody></table></div>
      {d && <Pager page={page} pages={d.pages} total={d.total} set={setPage} />}
    </Card>
  </div>;
}
