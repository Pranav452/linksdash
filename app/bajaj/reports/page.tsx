'use client';
import { Suspense, useEffect, useState } from 'react';
import useSWR from 'swr';
import { Card } from '@/components/ui';
import { SectionTitle } from '@/components/Page';
import { Table } from '@/components/Table';
import { useToast } from '@/components/Export';
import { fetcher, fmt } from '@/lib/client';
import { useBF } from '@/lib/bajaj/client';
import { BTitle } from '@/components/bajaj/bits';

type Sec = { sheet: string; rows: number; cols: string[] };
type Prev = { sections: Record<string, Sec>; today: string };
type Rec = { name: string; rows: number; size: number; at: string; report: string };
const T = [
  { id: 'wos', a: 'Work orders', b: 'Every work order in scope with model, route, schedule, ETA provenance, exception flags and estimate methods', sections: ['wos'], kind: 'bars' },
  { id: 'containers', a: 'Containers', b: 'One row per container number with ISO 6346 check-digit validation, size, line and booking', sections: ['containers'], kind: 'grid' },
  { id: 'milestones', a: 'Export milestones', b: 'D/O → gate open → pick-up → dispatch → reported → gated in → SI / VGM → SOB → BL → courier', sections: ['milestones'], kind: 'line' },
  { id: 'buffer', a: 'Buffer-yard stays', b: 'Every buffer stay with days in buffer, days to gate open and the reason as written on the sheet', sections: ['buffer'], kind: 'bars' },
  { id: 'charges', a: 'Detention charges', b: 'Free days, chargeable days, rate per day and payable amount (₹ INR) as approved', sections: ['charges'], kind: 'line' },
  { id: 'full', a: 'Full workbook', b: 'All five sheets above in a single Excel workbook, filtered the same way', sections: ['wos', 'containers', 'milestones', 'buffer', 'charges'], kind: 'grid' },
];
const KEY = 'bajaj.exports';
const readRecs = (): Rec[] => { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch { return []; } };
const writeRecs = (r: Rec[]) => { try { sessionStorage.setItem(KEY, JSON.stringify(r.slice(0, 50))); } catch { /* storage unavailable */ } };

function Preview({ kind, i }: { kind: string; i: number }) {
  return <svg viewBox="0 0 364 96" className="w-full h-full" preserveAspectRatio="none" aria-hidden>
    {kind === 'bars' ? Array.from({ length: 9 }, (_, j) => { const h = 20 + ((j * 37 + i * 13) % 58); return <rect key={j} className="bar-y" x={22 + j * 36} y={86 - h} width={22} height={h} rx={3} fill={j === 8 ? '#D33A35' : '#B9C2EA'} />; })
      : kind === 'line' ? <polyline fill="none" stroke="#2D3688" strokeWidth={3} strokeLinejoin="round" points={Array.from({ length: 10 }, (_, j) => `${22 + j * 36},${70 - ((j * 29 + i * 17) % 40) - j * 1.5 + 8}`).join(' ')} />
        : Array.from({ length: 4 }, (_, r) => Array.from({ length: 6 }, (_, c) => <rect key={`${r}-${c}`} x={22 + c * 55} y={14 + r * 19} width={c === 0 ? 46 : 46} height={11} rx={3} fill={r === 0 ? '#2D3688' : c === 0 ? '#B9C2EA' : '#DDE2F2'} />))}
  </svg>;
}

function Reports() {
  const { qs } = useBF(); const { push, update } = useToast();
  const { data, isValidating } = useSWR<Prev>(`/api/bajaj/export?${[qs, 'preview=1'].filter(Boolean).join('&')}`, fetcher, { keepPreviousData: true });
  const [open, setOpen] = useState<string | null>(null), [recs, setRecs] = useState<Rec[]>([]), [busy, setBusy] = useState<string | null>(null);
  useEffect(() => setRecs(readRecs()), []);
  const rows = (t: (typeof T)[number]) => (data ? t.sections.reduce((s, k) => s + (data.sections[k]?.rows ?? 0), 0) : null);
  async function run(t: (typeof T)[number]) {
    setBusy(t.id);
    const title = t.a.replace(/[^\w]+/g, '_'), id = push({ title: `Preparing ${t.a}.xlsx…`, body: 'Building your workbook', progress: true });
    try {
      const r = await fetch(`/api/bajaj/export?${[qs, `sections=${t.sections.join(',')}`, `title=${title}`].filter(Boolean).join('&')}`); if (!r.ok) throw new Error();
      const blob = await r.blob(), name = r.headers.get('X-File-Name') || `${title}.xlsx`, n = Number(r.headers.get('X-Row-Count'));
      const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000);
      const next = [{ name, rows: n, size: blob.size, at: new Date().toISOString(), report: t.a }, ...readRecs()]; writeRecs(next); setRecs(next);
      update(id, { title: `Downloaded ${name}`, body: `${fmt(n)} rows · ${fmt(blob.size / 1024, 0)} KB`, tone: 'ok', progress: false });
    } catch { update(id, { title: 'Export failed', body: 'Please try again', tone: 'bad', progress: false }); }
    setBusy(null);
  }
  return <div>
    <BTitle title="Reports & exports" sub="Excel workbooks for the Bajaj Auto workspace — every report applies the filters above" />
    <SectionTitle sub="row counts update with the filters">Report catalogue</SectionTitle>
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 auto-rows-fr">
      {T.map((t, i) => { const n = rows(t), cols = t.sections.flatMap(s => data?.sections[s]?.cols ?? []), isOpen = open === t.id, many = t.sections.length > 1;
        return <Card key={t.id} className="!p-[18px] flex flex-col" delay={i * 50}>
          <div className="rounded-[10px] bg-ice h-[96px] overflow-hidden"><Preview kind={t.kind} i={i} /></div>
          <div className="flex items-baseline justify-between gap-2 mt-3"><div className="font-bold text-[16px]">{t.a}</div>
            <span className={`text-[12.5px] font-bold tabular-nums whitespace-nowrap ${isValidating ? 'text-mute' : 'text-navy'}`}>{n == null ? <span className="skel inline-block w-16 h-4 align-middle" /> : `${fmt(n)} rows`}</span></div>
          <p className="text-[13px] text-mute mt-0.5">{t.b}</p>
          <div className="text-[11.5px] text-mute mt-2">{many ? `Sheets: ${t.sections.map(s => data?.sections[s]?.sheet ?? s).join(', ')}` : `Sheet: ${data?.sections[t.sections[0]]?.sheet ?? '…'}`} · {fmt(cols.length)} columns</div>
          <div className="flex flex-wrap gap-1 mt-2">{(isOpen ? cols : cols.slice(0, 6)).map((c, k) => <span key={`${c}-${k}`} className="px-1.5 h-[20px] leading-[20px] rounded bg-mist text-navy text-[11px] font-semibold whitespace-nowrap">{c}</span>)}
            {cols.length > 6 && <button onClick={() => setOpen(isOpen ? null : t.id)} className="px-1.5 h-[20px] leading-[20px] rounded bg-ice text-mute text-[11px] font-bold hover:text-navy">{isOpen ? 'Show fewer' : `+${cols.length - 6} more`}</button>}</div>
          <div className="flex gap-2 mt-auto pt-4"><button disabled={busy === t.id || n === 0} onClick={() => run(t)} className="h-8 px-3 rounded-lg bg-navy hover:bg-ink text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 disabled:opacity-50">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 13.5h11" /></svg>{busy === t.id ? 'Preparing…' : 'Download .xlsx'}</button>
            {n === 0 && <span className="text-[12px] text-mute self-center">Nothing in scope for these filters</span>}</div>
        </Card>; })}
    </div>
    <SectionTitle sub="this browser session">Recent exports</SectionTitle>
    <Card><Table rows={recs} pageSize={10} empty="No exports yet in this session — download a report above or use Export on any page." initialSort={{ key: 'at', dir: -1 }}
      cols={[{ key: 'name', label: 'File', mono: true }, { key: 'report', label: 'Report' }, { key: 'rows', label: 'Rows', align: 'right', render: r => fmt(r.rows) }, { key: 'size', label: 'Size', align: 'right', render: r => `${fmt(r.size / 1024, 0)} KB` }, { key: 'at', label: 'Time', render: r => new Date(r.at).toLocaleTimeString('en-GB') }]} /></Card>
  </div>;
}
export default function Page() { return <Suspense><Reports /></Suspense>; }
