'use client';
import { Card } from '@/components/ui';
import type { F } from './WOFile';
import { Chip, CopyBtn, Awaiting, KV, dLong } from './parts';

const ICON = {
  done: ['bg-okbg text-ok', <path key="d" d="M3 8.5l3.2 3L13 4.5" />],
  pending: ['bg-mist text-navy', <path key="p" d="M8 4.5V8l2.4 1.6M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 8 1.8z" />],
  missing: ['bg-[#FFF4D6] text-[#8A6A00]', <path key="m" d="M8 4.5v4.2M8 11.2v.3" />],
  na: ['bg-ice text-mute', <path key="n" d="M4.5 8h7" />],
} as const;
const STATE: Record<string, [string, 'ok' | 'navy' | 'warn' | 'mute']> = { done: ['Done', 'ok'], pending: ['Pending', 'navy'], missing: ['Not on sheet', 'warn'], na: ['Not applicable', 'mute'] };

export function DocumentsTab({ f }: { f: F }) {
  const done = f.docs.filter(d => d.state === 'done').length, applicable = f.docs.filter(d => d.state !== 'na').length;
  return <div className="space-y-4">
    <Card title="Export document checklist" right={<span className="text-[12px] text-mute">{done} of {applicable} complete · derived from sheet dates</span>}>
      <div className="h-1.5 rounded-full bg-mist mb-3"><div className="h-full rounded-full bg-ok bar-x" style={{ width: `${applicable ? (100 * done) / applicable : 0}%` }} /></div>
      <ul>{f.docs.map(d => { const [cls, path] = ICON[d.state as keyof typeof ICON]; const [lab, tone] = STATE[d.state];
        return <li key={d.key} className="grid grid-cols-[32px_minmax(0,1fr)_auto] sm:grid-cols-[32px_minmax(0,1.2fr)_minmax(0,1fr)_120px_120px] items-center gap-x-3 h-[52px] border-b border-line last:border-0 text-[13px]">
          <span className={`w-8 h-8 rounded-full grid place-items-center ${cls}`}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{path}</svg></span>
          <span className="min-w-0"><span className="block font-semibold truncate">{d.label}</span>{d.extra && <span className="block text-[11.5px] text-mute truncate">{d.extra.replace(/(\d{4}-\d{2}-\d{2})/, m => dLong(m))}</span>}</span>
          <span className="hidden sm:flex items-center gap-1 min-w-0 font-[family-name:var(--font-mono)] text-[12.5px]">{d.ref ? <><span className="truncate" title={d.ref}>{d.ref}</span><CopyBtn text={d.ref} /></> : <span className="text-mute font-[family-name:var(--font-sans)]">—</span>}</span>
          <span className="hidden sm:block text-right tabular-nums">{d.date ? dLong(d.date) : '—'}</span>
          <span className="text-right"><Chip tone={tone}>{lab}</Chip></span>
        </li>; })}</ul>
    </Card>
    <div className="grid md:grid-cols-2 gap-4 items-stretch">
      <Card title="Commercial details" className="h-full" right={<span className="text-[12px] text-mute">pending from client</span>}>
        <KV k="Consignee code" v={f.consignee} />
        {f.pending.map(p => <div key={p} className="flex items-center justify-between gap-3 h-9 border-b border-line last:border-0 text-[13px]"><span className="text-mute">{p}</span><Awaiting /></div>)}
      </Card>
      <Card title="Status on the sheet" className="h-full">
        <KV k="Line payment" v={f.payStatus ? <span title={f.payStatus}>{f.payBucket}</span> : null} hint={f.payStatus ?? undefined} />
        <KV k="Payment note (sheet)" v={f.payStatus} />
        <KV k="E-doc" v={f.edoc ? f.edocBucket : null} /><KV k="Clearance point" v={f.clearance} />
        <KV k="Purchase order" v={f.po} mono copy={f.po} />
        <KV k="Remark" v={f.remark ? <span title={f.remark} className="font-normal">{f.remark}</span> : <span className="text-mute font-normal">None</span>} />
      </Card>
    </div>
  </div>;
}
