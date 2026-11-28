'use client';
import { Card } from '@/components/ui';
import { BarList, Stat } from '@/components/Page';
import { fmt, dLong } from '@/lib/client';
import { useBMeta } from '@/lib/bajaj/client';
import { BTitle } from '@/components/bajaj/bits';

export default function Quality() {
  const { data: m } = useBMeta(); const q = (m?.quality ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const obj = (o: Record<string, number> | undefined) => Object.entries(o ?? {}).map(([label, v]) => ({ label, v })).sort((a, b) => b.v - a.v);
  return <div><BTitle title="Data quality" sub={m?.generatedAt ? `Import of ${dLong(m.generatedAt)} — what was read, corrected and rejected` : ''} />
    <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
      <Stat label="Work orders" value={fmt(q.workOrders)} /><Stat label="Re-entries merged" value={fmt(q.duplicatesMerged)} /><Stat label="Containers" value={fmt(q.containers)} />
      <Stat label="Invalid check digit" value={fmt(q.containersInvalidCheckDigit)} tone={q.containersInvalidCheckDigit ? 'bad' : 'ok'} /><Stat label="Buffer rows linked" value={`${fmt(q.bufferLinked)} / ${fmt(q.bufferRows)}`} /><Stat label="Charges linked" value={`${fmt(q.chargesLinked)} / ${fmt(q.chargeRows)}`} />
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-3">
      <Stat label="ETA: carrier live" value={fmt(q.etaLive)} /><Stat label="Status: carrier live" value={fmt(q.statusLive)} /><Stat label="ETA: sheet" value={fmt(q.etaSheet)} /><Stat label="ETA: estimated" value={fmt(q.etaEstimated)} /><Stat label="No ETA" value={fmt(q.etaNone)} />
    </div>
    <div className="grid lg:grid-cols-3 gap-4 mt-4">
      <Card title="Rows per sheet tab"><BarList rows={obj(q.rowsPerTab)} /></Card>
      <Card title="Values corrected" right={<span className="text-[12px] text-mute">year typos, day/month swaps, swapped columns</span>}><BarList rows={obj(q.corrected)} /></Card>
      <Card title="Values rejected (set to empty)"><BarList rows={obj(q.rejected)} first="#2D3688" /></Card>
    </div>
    <Card title="Fill rates by tab" className="mt-4"><div className="overflow-x-auto"><table className="text-[12px] min-w-[900px] w-full"><thead><tr>{['Field', ...Object.keys(q.fillRates ?? {})].map(h => <th key={h} className="lbl !text-[10.5px] text-left py-1.5 px-2">{h}</th>)}</tr></thead>
      <tbody>{[...new Set(Object.values(q.fillRates ?? {}).flatMap(v => Object.keys(v as object)))].sort().map(f => <tr key={f} className="border-t border-line"><td className="py-1 px-2 font-semibold">{f}</td>{Object.values(q.fillRates ?? {}).map((v, i) => { const x = (v as Record<string, number>)[f]; return <td key={i} className={`py-1 px-2 tabular-nums ${x == null ? 'text-mute' : x < 0.5 ? 'text-red' : ''}`}>{x == null ? '—' : `${Math.round(x * 100)}%`}</td>; })}</tr>)}</tbody></table></div></Card>
  </div>;
}
