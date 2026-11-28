'use client';
import { Card } from '@/components/ui';
import type { F } from './WOFile';
import { SrcBadge, Chip, Empty, dLong, type SrcKind } from './parts';

const LABEL: Record<SrcKind, string> = { sheet: 'Bajaj sheet', estimated: 'Estimated', 'carrier-live': 'Carrier live', reference: 'Lane reference', derived: 'Derived' };
const FIELD: Record<string, string> = { gateCutoff: 'Gate cut-off', doEtd: 'ETD at D/O', gatedIn: 'Gated in', siCutoff: 'SI cut-off', reported: 'Reported', sbDate: 'Shipping-bill date', pickup: 'Pick-up', doGiven: 'D/O given', gateOpen: 'Gate open', dispatch: 'Dispatch', stuffing: 'Stuffing',
  curEtd: 'Current ETD', sob: 'Shipped on board', vgm: 'VGM', si: 'SI', lcDate: 'LC date', blDate: 'BL date', etaSheet: 'ETA (sheet)', blHandover: 'BL handover', line: 'Shipping line', qty: 'Quantity', bl: 'BL no', courier: 'Courier', 'cargo type': 'Cargo type' };
const field = (k: string) => FIELD[k] ?? k.replace(/\(.*?\)/g, m => ` ${m}`).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());

export function ProvenanceTab({ f }: { f: F }) {
  const counts = f.provenance.reduce<Record<string, number>>((a, p) => { a[p.source] = (a[p.source] ?? 0) + 1; return a; }, {});
  return <div className="space-y-4">
    <Card title="Where each value comes from" right={<div className="hidden sm:flex flex-wrap gap-1.5 justify-end">{(Object.keys(LABEL) as SrcKind[]).filter(k => counts[k]).map(k => <span key={k} className="inline-flex items-center gap-1 text-[12px] text-mute"><SrcBadge s={k} />{counts[k]}</span>)}</div>}>
      <div className="overflow-x-auto -mx-1 px-1"><table className="w-full text-[13px] min-w-[720px] table-fixed">
        <colgroup><col style={{ width: 200 }} /><col style={{ width: 230 }} /><col style={{ width: 120 }} /><col /></colgroup>
        <thead><tr className="border-b border-line text-left">{['Field', 'Value', 'Source', 'Method'].map(h => <th key={h} className="lbl !text-[11px] font-normal py-2 px-2 first:pl-0">{h}</th>)}</tr></thead>
        <tbody>{f.provenance.map(p => <tr key={p.field} className="h-11 border-b border-line last:border-0">
          <td className="px-2 pl-0 font-semibold truncate">{p.field}</td>
          <td className="px-2 truncate" title={p.value ?? ''}>{p.value == null ? <span className="text-mute italic">Not on sheet</span> : /^\d{4}-\d{2}-\d{2}$/.test(p.value) ? dLong(p.value) : p.value}</td>
          <td className="px-2"><span className="inline-flex items-center gap-1.5"><SrcBadge s={p.source} method={p.method} /><span className="text-[12px] text-mute truncate">{LABEL[p.source]}</span></span></td>
          <td className="px-2 text-mute text-[12.5px] truncate" title={p.method}>{p.method || '—'}</td>
        </tr>)}</tbody>
      </table></div>
    </Card>
    <Card title={`Import corrections (${f.corrections.length})`} right={<span className="text-[12px] text-mute">from the import log</span>}>
      {f.corrections.length ? <div className="overflow-x-auto -mx-1 px-1"><table className="w-full text-[13px] min-w-[560px] table-fixed">
        <colgroup><col style={{ width: 200 }} /><col /><col /><col style={{ width: 120 }} /></colgroup>
        <thead><tr className="border-b border-line text-left">{['Field', 'Value on the sheet', 'Imported as', 'Action'].map(h => <th key={h} className="lbl !text-[11px] font-normal py-2 px-2 first:pl-0">{h}</th>)}</tr></thead>
        <tbody>{f.corrections.map((c, i) => <tr key={i} className="h-11 border-b border-line last:border-0">
          <td className="px-2 pl-0 font-semibold truncate">{field(c.field)}</td>
          <td className="px-2 font-[family-name:var(--font-mono)] text-[12.5px] truncate" title={c.raw}>{c.raw || '—'}</td>
          <td className="px-2 font-[family-name:var(--font-mono)] text-[12.5px] truncate">{c.value ?? <span className="text-mute font-[family-name:var(--font-sans)] italic">left empty</span>}</td>
          <td className="px-2"><Chip tone={c.kind === 'corrected' ? 'warn' : 'bad'}>{c.kind === 'corrected' ? 'Corrected' : 'Rejected'}</Chip></td>
        </tr>)}</tbody>
      </table></div>
        : <Empty title="No logged corrections for this work order" body="The importer validates every date, port and quantity; the corrections it logged (swapped day/month, port in the country column, impossible dates) did not involve this row." />}
    </Card>
  </div>;
}
