'use client';
import { Card } from '@/components/ui';
import type { F } from './WOFile';
import { WTile, Chip, Empty, CopyBtn, SrcBadge, dShort, dLong, dd, fmt, pretty, inr } from './parts';

const GROUP_TONE: Record<string, 'late' | 'warn' | 'navy' | 'mute'> = { 'Vessel delay / roll-over': 'late', 'Early stuffing / gate not open': 'warn', 'Plant / late dispatch': 'warn', 'Port congestion / traffic': 'late', 'Documentation / cut-off': 'navy', 'Space / booking issue': 'navy' };

function Steps({ b }: { b: F['buffer'][number] }) {
  const steps: [string, string | null][] = [['Stuffed', b.stuffed], ['Reported at port', b.reported], ['Gate opened', b.actualGateOpen ?? b.gateOpen], ['Departed', b.actualEtd ?? b.etd]];
  return <ol className="grid grid-cols-2 sm:grid-cols-4 gap-y-3 mt-4">{steps.map(([l, d], i) => <li key={l} className="min-w-0 pr-2">
    <div className="flex items-center"><span className={`w-3 h-3 rounded-full border-[3px] shrink-0 ${d ? 'bg-navy border-navy' : 'bg-white border-pale'}`} />{i < steps.length - 1 && <span className={`flex-1 h-0.5 ml-1 ${d ? 'bg-navy' : 'bg-mist'}`} />}</div>
    <div className="text-[12px] text-mute mt-1.5 truncate">{l}{i === 2 && !b.actualGateOpen && b.gateOpen ? ' (plan)' : ''}{i === 3 && !b.actualEtd && b.etd ? ' (plan)' : ''}</div>
    <div className="text-[13px] font-semibold tabular-nums">{d ? dShort(d) : '—'}</div></li>)}</ol>;
}

function Billed({ f }: { f: F }) {
  const b = f.erp?.billed;
  return <Card title="Freight & charges billed"  right={b ? <span className="inline-flex items-center gap-2">{b.allocated && <span className="hidden sm:inline-flex"><Chip tone="navy" title="This job file covers several work orders: the amount shown is this work order's share by container count">Allocated by container share</Chip></span>}<SrcBadge s="erp" /></span> : undefined}>
    {b && b.invoices.length ? <>
      <ul className="sm:hidden">{b.invoices.map(iv => <li key={iv.no} className="py-2.5 border-b border-line flex items-center justify-between gap-3 text-[13px]">
        <span className="min-w-0"><span className="flex items-center gap-1 font-[family-name:var(--font-mono)] text-[12.5px]"><span className="truncate">{iv.no}</span><CopyBtn text={iv.no} label="invoice number" /></span>
          <span className="block text-[11.5px] text-mute">{iv.date ? dLong(iv.date) : '—'}{iv.cur !== 'INR' ? ` · ${iv.cur} ${fmt(iv.amount, 2)}` : ''}</span></span>
        <span className="font-semibold tabular-nums shrink-0">{inr(iv.inr)}</span></li>)}
        <li className="pt-2.5 flex items-center justify-between font-bold text-[13px]"><span>Total</span><span className="tabular-nums">{inr(b.inr)}</span></li>
        {b.allocated && <li className="pt-2"><Chip tone="navy">Allocated by container share</Chip></li>}</ul>
      <div className="hidden sm:block overflow-x-auto -mx-1 px-1"><table className="w-full text-[13px] min-w-[560px] table-fixed">
      <colgroup><col /><col style={{ width: 120 }} /><col style={{ width: 80 }} /><col style={{ width: 130 }} /><col style={{ width: 130 }} /></colgroup>
      <thead><tr className="border-b border-line text-left">{['Invoice', 'Date', 'Currency', 'Amount', 'INR'].map((h, i) => <th key={h} className={`lbl !text-[11px] font-normal py-2 px-2 first:pl-0 whitespace-nowrap ${i >= 3 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
      <tbody>{b.invoices.map(iv => <tr key={iv.no} className="h-11 border-b border-line">
        <td className="px-2 pl-0"><span className="inline-flex items-center gap-1 min-w-0 font-[family-name:var(--font-mono)] text-[12.5px]"><span className="truncate">{iv.no}</span><CopyBtn text={iv.no} label="invoice number" /></span></td>
        <td className="px-2 tabular-nums whitespace-nowrap">{iv.date ? dLong(iv.date) : '—'}</td><td className="px-2">{iv.cur}</td>
        <td className="px-2 text-right tabular-nums">{fmt(iv.amount, Number.isInteger(iv.amount) ? 0 : 2)}</td><td className="px-2 text-right tabular-nums font-semibold">{inr(iv.inr)}</td></tr>)}
        <tr className="h-11 bg-ice font-bold"><td className="px-2">Total{b.allocated ? ' · this work order' : ''}</td><td /><td /><td /><td className="px-2 text-right tabular-nums">{inr(b.inr)}</td></tr>
      </tbody></table></div></>
      : <Empty icon="info" title="No freight invoices on this work order yet" />}
  </Card>;
}

export function BufferTab({ f }: { f: F }) {
  const bl = f.bench.lane, bb = f.bench.buffer, ct = f.chargeTotals, billed = f.erp?.billed ?? null;
  const maxTat = Math.max(0, ...f.buffer.map(b => b.tatBuffer ?? 0));
  return <div className="space-y-4">
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
      <WTile first label="Freight billed" hint="Freight & charges billed for this work order" value={billed ? inr(billed.inr) : '—'}
        sub={billed ? `${billed.invoices.length} invoice${billed.invoices.length === 1 ? '' : 's'}` : 'No invoices yet'} />
      <WTile label="Detention payable" value={f.charges.length ? inr(ct.payable) : '—'} tone={f.charges.length ? 'bad' : undefined} sub={f.charges.length ? `${fmt(ct.detentionDays)} detention days` : 'None approved'} delay={40} />
      <WTile label="Buffer-yard stays" value={fmt(f.buffer.length)} sub={f.buffer[0]?.reasonGroup ?? 'No buffer stay'} delay={80} />
      <WTile label="Days in buffer" hint="Days from reporting at the port to the buffer yard (TAT till date of buffer)" value={f.buffer.length ? dd(maxTat) : '—'} tone={maxTat > (bb.tatMed ?? 99) ? 'bad' : undefined}
        sub={bb.tatMed != null ? `network median ${dd(bb.tatMed)}` : undefined} delay={120} />
    </div>
    <Billed f={f} />
    {!f.buffer.length && !f.charges.length ? <Card title="Buffer yard & detention">
      <Empty title="No buffer-yard stay or detention on this work order" body={<>The containers went from the plant to the terminal without a recorded buffer stay, and no additional detention charge was approved.{bl ? <> On the {f.lane?.name ?? 'same'} lane, {fmt(bl.bufferPct)}% of work orders needed a buffer stay and {fmt(bl.chargesPct, 1)}% incurred detention.</> : null}</>} />
    </Card> : <>
    <Card title={`Buffer yard (${f.buffer.length})`}>
      {f.buffer.length ? <div className="divide-y divide-line">{f.buffer.map(b => <div key={b.id} className="py-4 first:pt-0 last:pb-0">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Chip tone={GROUP_TONE[b.reasonGroup] ?? 'mute'}>{b.reasonGroup}</Chip>{b.plannedVsl && <span className="text-[12px] text-mute">Planned vessel {b.plannedVsl}</span>}</div>
            <p className="text-[13px] mt-1.5 line-clamp-2" title={b.reason ?? ''}>{pretty(b.reason) ?? 'Reason not stated on the sheet'}</p></div>
          <div className="flex gap-2 shrink-0"><div className="flex-1 sm:flex-none rounded-[10px] bg-ice px-3 py-2 text-right min-w-[96px]"><div className="lbl !text-[10.5px]">TAT to buffer</div><div className="font-bold tabular-nums">{dd(b.tatBuffer)}</div></div>
            <div className="flex-1 sm:flex-none rounded-[10px] bg-ice px-3 py-2 text-right min-w-[96px]"><div className="lbl !text-[10.5px]">To gate open</div><div className="font-bold tabular-nums">{dd(b.tatGateOpen)}</div></div></div>
        </div>
        <Steps b={b} />
      </div>)}</div> : <Empty title="No buffer-yard stay" body="Containers were gated in without a recorded buffer stay." />}
    </Card>
    <Card title={`Detention charges (${f.charges.length})`} right={f.charges.length ? <span className="hidden sm:inline text-[12px] text-mute">INR · as approved on the additional-charges sheet</span> : undefined}>
      {f.charges.length ? <div className="overflow-x-auto -mx-1 px-1"><table className="w-full text-[13px] min-w-[760px] table-fixed">
        <colgroup><col /><col style={{ width: 86 }} /><col style={{ width: 64 }} /><col style={{ width: 56 }} /><col style={{ width: 80 }} /><col style={{ width: 96 }} /><col style={{ width: 116 }} /><col style={{ width: 120 }} /></colgroup>
        <thead><tr className="border-b border-line text-left">{['Reason', 'Gated in', 'Days', 'Free', 'Detention', 'Per day', 'Charge', 'Payable'].map((h, i) => <th key={h} className={`lbl !text-[11px] font-normal py-2 px-2 first:pl-0 whitespace-nowrap ${i >= 2 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
        <tbody>{f.charges.map((c, i) => <tr key={i} className="h-11 border-b border-line">
          <td className="px-2 pl-0 truncate" title={c.reason ?? ''}>{pretty(c.reason)?.replace(/^\(detention\)\s*/i, '') ?? 'Not stated'}</td><td className="px-2 tabular-nums">{dShort(c.gateIn)}</td>
          <td className="px-2 text-right tabular-nums">{c.totalDays ?? '—'}</td><td className="px-2 text-right tabular-nums">{c.freeDays ?? '—'}</td><td className="px-2 text-right tabular-nums font-semibold">{c.detentionDays ?? '—'}</td>
          <td className="px-2 text-right tabular-nums">{inr(c.perDay)}</td><td className="px-2 text-right tabular-nums">{inr(c.total)}</td><td className="px-2 text-right tabular-nums font-bold">{inr(c.payable)}</td></tr>)}
          <tr className="h-11 bg-ice font-bold"><td className="px-2">Total</td><td /><td /><td /><td className="px-2 text-right tabular-nums">{fmt(ct.detentionDays)}</td><td /><td className="px-2 text-right tabular-nums">{inr(ct.total)}</td><td className="px-2 text-right tabular-nums text-red">{inr(ct.payable)}</td></tr>
        </tbody></table></div>
        : <Empty title="No detention charges" body={`No additional charge was approved for this work order${f.charges.length === 0 && bl ? ` — ${fmt(bl.chargesPct, 1)}% of work orders on this lane incurred one` : ''}.`} />}
    </Card>
    </>}
  </div>;
}
