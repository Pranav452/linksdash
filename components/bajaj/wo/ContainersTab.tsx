'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Card } from '@/components/ui';
import type { F } from './WOFile';
import { KV, Est, SrcBadge, Chip, NP, Empty, fmt } from './parts';

const LoadView = dynamic(() => import('@/components/bajaj/LoadView'), { ssr: false, loading: () => <div className="skel" style={{ height: 420 }} /> });
const PACK: Record<string, string> = { CBU: 'Completely built units', CKD: 'Completely knocked down kits', SKD: 'Semi knocked down', SP: 'Spare parts', PLP: 'Parts kits', PARTS: 'Parts lots', FRAMES: 'Frame lots' };
const PAGE = 20;

function Util({ v, label, tip }: { v: number | null; label: string; tip?: string | null }) {
  return <div className="flex items-center justify-between gap-3 h-9 border-b border-line text-[13px]"><span className="text-mute shrink-0">{label}</span>
    {v == null ? <NP label="No estimate" /> : <span className="flex items-center gap-2 min-w-0"><span className="w-20 h-1.5 rounded-full bg-mist overflow-hidden"><span className="block h-full rounded-full bg-navy" style={{ width: `${Math.min(100, v * 100)}%` }} /></span><b className="tabular-nums">{fmt(v * 100)}%</b><Est tip={tip} className="" /></span>}</div>;
}

export function ContainersTab({ f }: { f: F }) {
  const [sel, setSel] = useState(0), [page, setPage] = useState(1);
  const rows = f.containers, pages = Math.max(1, Math.ceil(rows.length / PAGE)), view = rows.slice((page - 1) * PAGE, page * PAGE);
  const c = rows[sel];
  const plan = f.plan && c ? { ...f.plan, containerNo: c.no ?? 'Not on sheet', checkOk: !!c.valid } : f.plan;
  const e = f.est; const fam = f.family;
  const cargo: [string, React.ReactNode][] = [
    ['Model', f.model ?? f.veh], ['Category', f.category ? f.category.charAt(0).toUpperCase() + f.category.slice(1) : null],
    ['Pack state', f.packState ? <span title={PACK[f.packState]}>{f.packState}{PACK[f.packState] && <span className="text-mute font-normal"> · {PACK[f.packState]}</span>}</span> : null],
    ['Quantity', f.qty != null ? fmt(f.qty) : null], ['Hazardous', f.haz == null ? null : f.haz ? <Chip tone="bad">HAZ · yes</Chip> : 'No'],
    ['Kerb weight (model)', fam ? <span className="inline-flex items-center gap-1">{fmt(fam.kerbKg)} kg<SrcBadge s="reference" method="Manufacturer kerb weight for the model family" /></span> : null],
    ['Weight', e.kg != null ? <span className="inline-flex items-center gap-1">{fmt(e.kg)} kg<Est tip={e.method} /></span> : null],
    ['Volume', e.cbm != null ? <span className="inline-flex items-center gap-1">{fmt(e.cbm, 1)} m³<Est tip={e.method} /></span> : null],
    ['Per unit', e.unitKg != null ? <span className="inline-flex items-center gap-1">{fmt(e.unitKg)} kg · {fmt(e.unitCbm, 2)} m³<Est tip={e.method} /></span> : null],
  ];
  return <div className="space-y-4">
    <Card title="Cargo" right={<span className="hidden sm:inline text-[12px] text-mute">one model per work order · estimates from packed dimensions</span>}>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-x-8">
        {cargo.map(([k, v]) => <KV key={k} k={k} v={v} />)}
        <Util label="Volume utilisation" v={e.volUtil} tip="Packed volume ÷ inner volume of the containers" />
        <Util label="Payload utilisation" v={e.wtUtil} tip="Estimated cargo weight ÷ rated payload of the containers" />
        <KV k="Container type" v={f.ctype ? `${f.ctype}${e.box && e.box !== f.ctype ? ` (planned as ${e.box})` : ''}` : null} />
      </div>
    </Card>
    <Card title={`Containers (${fmt(rows.length)})`} right={rows.length ? <span className="hidden sm:inline text-[12px] text-mute">{rows.filter(x => x.no).length} numbers on sheet · select a row to see its layout</span> : undefined}>
      {rows.length ? <>
        <div className="overflow-x-auto -mx-1 px-1"><table className="w-full text-[13px] min-w-[720px] table-fixed">
          <colgroup><col style={{ width: 44 }} /><col style={{ width: 150 }} /><col style={{ width: 110 }} /><col style={{ width: 90 }} /><col style={{ width: 70 }} /><col style={{ width: 120 }} /><col style={{ width: 120 }} /><col style={{ width: 130 }} /><col /></colgroup>
          <thead><tr className="border-b border-line text-left">{['#', 'Container', 'ISO 6346', 'Type', 'TEU', 'Units', 'Packages', 'Weight', ''].map((h, i) => <th key={i} className={`lbl !text-[11px] font-normal py-2 px-2 first:pl-0 whitespace-nowrap ${i >= 4 && i <= 7 ? 'text-right' : ''}`}>{h}{i >= 5 && i <= 7 && <Est tip={i === 5 ? 'WO quantity split evenly across its containers' : i === 6 ? 'Crates or cases per container in the estimated load plan' : e.method ?? 'Estimated packed weight ÷ containers'} />}</th>)}</tr></thead>
          <tbody>{view.map(r => <tr key={r.i} onClick={() => setSel(r.i)} className={`h-11 border-b border-line last:border-0 cursor-pointer ${r.i === sel ? 'bg-mist' : 'hover:bg-ice'}`}>
            <td className="px-2 pl-0 text-mute tabular-nums">{r.i + 1}</td>
            <td className="px-2 font-[family-name:var(--font-mono)] text-[12.5px] truncate">{r.no ?? <NP />}</td>
            <td className="px-2">{r.valid == null ? <span className="text-mute">—</span> : r.valid ? <Chip tone="ok" title="ISO 6346 check digit verified">✓ valid</Chip> : <Chip tone="bad">✗ invalid</Chip>}</td>
            <td className="px-2">{r.ctype ?? '—'}</td><td className="px-2 text-right tabular-nums">{r.teu || '—'}</td>
            <td className="px-2 text-right tabular-nums">{r.unitsEst != null ? fmt(r.unitsEst) : '—'}</td>
            <td className="px-2 text-right tabular-nums">{r.pkgs != null ? fmt(r.pkgs) : '—'}</td>
            <td className="px-2 text-right tabular-nums">{r.kgEst != null ? `${fmt(r.kgEst / 1000, 1)} t` : '—'}</td>
            <td className="px-2 text-right"><span className={`text-[12px] font-bold ${r.i === sel ? 'text-navy' : 'text-mute'}`}>{r.i === sel ? 'Shown below ↓' : 'View layout'}</span></td>
          </tr>)}</tbody>
        </table></div>
        {pages > 1 && <div className="flex items-center justify-between pt-3 text-[12px] text-mute"><span>{(page - 1) * PAGE + 1}–{Math.min(rows.length, page * PAGE)} of {fmt(rows.length)}</span>
          <div className="flex items-center gap-1.5"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">‹</button><span>{page} / {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40 hover:bg-ice">›</button></div></div>}
      </> : <Empty icon="info" title="No containers on the sheet yet" body="Container count, type and numbers appear here once the booking is stuffed and the numbers are entered on the work-order sheet." />}
    </Card>
    {f.ctype === 'LCL' ? <Card title="Load view"><Empty icon="info" title="Shipped as LCL" body="Less-than-container-load cargo shares a consolidated box with other shippers, so no container stuffing plan applies." /></Card>
      : rows.length > 0 && <Card title={`Load view${c?.no ? ` · ${c.no}` : ''}`}>
        <LoadView plan={plan} />
      </Card>}
  </div>;
}
