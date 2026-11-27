'use client';
import { useState } from 'react';
import useSWR from 'swr';
import { fetcher, fmt, useRange, RANGE_LABEL } from '@/lib/client';
import { Card, PageTitle } from '@/components/ui';

const R = [
  { a: 'Monthly volume', b: 'TEU and shipments by month', kind: 'bars', f: {} },
  { a: 'Lane performance', b: 'Transit, delays and dwell', kind: 'line', f: { mode: 'Sea' } },
  { a: 'Client P&L', b: 'Revenue, cost, margin', kind: 'line', f: {} },
  { a: 'Carbon statement', b: 'CO2e by mode and lane', kind: 'bars', f: {} },
  { a: 'Carrier scorecard', b: 'Share and reliability', kind: 'bars', f: { mode: 'Sea' } },
  { a: 'Exceptions', b: 'Late, held and rolled boxes', kind: 'line', f: { status: 'Customs' } },
] as const;

type Toast = { name: string; state: 'prep' | 'done' | 'err'; rows?: number };

export default function Reports() {
  const { range } = useRange();
  const [sel, setSel] = useState(1);
  const [menu, setMenu] = useState(false);
  const [mode, setMode] = useState<string>('Sea'), [status, setStatus] = useState(''), [client, setClient] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);
  const { data: meta } = useSWR<{ clients: string[] }>('/api/meta', fetcher);
  const qs = new URLSearchParams({ range, ...(mode && { mode }), ...(status && { status }), ...(client && { client }) }).toString();
  const { data: count } = useSWR<{ total: number }>(`/api/shipments?${qs}`, fetcher, { keepPreviousData: true });

  const pick = (i: number) => { setSel(i); const f = R[i].f as { mode?: string; status?: string }; setMode(f.mode ?? ''); setStatus(f.status ?? ''); };
  const quarter = `Q${Math.floor(11 / 3) + 1}`;
  const name = `${R[sel].a.replace(/[^\w]+/g, '_')}_${quarter}`;

  async function exportAs(fmtx: 'csv' | 'xlsx' | 'pdf') {
    setMenu(false);
    if (fmtx === 'pdf') { window.print(); return; }
    const file = `${name}.${fmtx}`; setToast({ name: file, state: 'prep' });
    try {
      const r = await fetch(`/api/export?${qs}&format=${fmtx}&name=${encodeURIComponent(name)}`);
      if (!r.ok) throw new Error();
      const blob = await r.blob(), url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      setToast({ name: file, state: 'done', rows: Number(r.headers.get('X-Row-Count')) });
    } catch { setToast({ name: file, state: 'err' }); }
    setTimeout(() => setToast(t => (t && t.state !== 'prep' ? null : t)), 5000);
  }
  const sel_ = 'h-9 rounded-full bg-mist text-navy text-[13px] font-bold px-3 outline-none cursor-pointer';

  return (
    <>
      <PageTitle eyebrow="10  REPORTS & EXPORT" title="Board-ready in one click." sub="CSV and Excel, filtered exactly as you see it." />
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <h2 className="font-bold text-[22px] mr-auto">Saved reports</h2>
        <select aria-label="Mode" value={mode} onChange={e => setMode(e.target.value)} className={sel_}><option value="">All modes</option><option>Sea</option><option>Air</option><option>Road</option></select>
        <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)} className={sel_}><option value="">All statuses</option>{['Booked', 'In transit', 'Customs', 'Delivered'].map(s => <option key={s}>{s}</option>)}</select>
        <select aria-label="Client" value={client} onChange={e => setClient(e.target.value)} className={sel_}><option value="">All clients</option>{meta?.clients.map(c => <option key={c}>{c}</option>)}</select>
        <span className="text-[13px] text-mute">{count ? `${fmt(count.total)} rows` : '…'} · {RANGE_LABEL[range]}</span>
        <div className="relative">
          <button onClick={() => setMenu(!menu)} className={`h-10 w-[136px] rounded-[10px] text-white font-bold text-[15px] transition-colors ${menu ? 'bg-ink' : 'bg-navy hover:bg-ink'}`}>Export  ▾</button>
          {menu && <>
            <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
            <div className="absolute right-0 mt-2 w-[220px] bg-white rounded-xl shadow-[0_8px_24px_rgba(15,21,66,.2)] p-1.5 z-20 card-in" style={{ animationDuration: '.2s' }}>
              {([['CSV', '.csv', 'csv'], ['Excel', '.xlsx', 'xlsx'], ['PDF summary', '.pdf', 'pdf']] as const).map(([a, b, k]) => (
                <button key={k} onClick={() => exportAs(k)} className="w-full flex justify-between items-center h-10 px-4 rounded-lg hover:bg-mist"><span className="font-bold text-[15px]">{a}</span><span className="font-[family-name:var(--font-mono)] text-[13px] text-mute">{b}</span></button>))}
            </div></>}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {R.map((r, i) => (
          <button key={r.a} onClick={() => pick(i)} className={`text-left card-in bg-white rounded-[14px] border shadow-[0_4px_18px_rgba(22,28,70,.06)] p-[18px] transition-colors ${sel === i ? 'border-navy ring-1 ring-navy' : 'border-line hover:border-pale'}`} style={{ animationDelay: `${i * 80}ms` }}>
            <div className="rounded-[10px] bg-ice h-[140px] relative overflow-hidden">
              <svg viewBox="0 0 364 140" className="w-full h-full" preserveAspectRatio="none">
                {r.kind === 'bars' ? Array.from({ length: 9 }, (_, j) => { const h = 30 + ((j * 37 + i * 13) % 80); return <rect key={j} className="bar-y" style={{ animationDelay: `${j * 40}ms` }} x={22 + j * 36} y={122 - h} width={22} height={h} fill={j === 8 ? '#D33A35' : '#B9C2EA'} />; })
                  : <polyline fill="none" stroke="#2D3688" strokeWidth={3} strokeLinejoin="round" points={Array.from({ length: 10 }, (_, j) => `${22 + j * 36},${92 - ((j * 29 + i * 17) % 50) - j * 3 + 18}`).join(' ')} />}
              </svg>
            </div>
            <div className="font-bold text-[18px] mt-4">{r.a}</div>
            <div className="text-[14px] text-mute">{r.b}</div>
            <div className="lbl mt-3">Updated today</div>
          </button>))}
      </div>
      {toast && (
        <div className="fixed z-50 bottom-5 right-4 left-4 sm:left-auto sm:w-[396px] bg-ink text-white rounded-xl p-4 flex gap-3.5 items-center card-in" role="status">
          <span className={`w-8 h-8 rounded-full grid place-items-center shrink-0 ${toast.state === 'done' ? 'bg-ok' : toast.state === 'err' ? 'bg-red' : 'bg-navy'}`}>
            {toast.state === 'done' ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="2.5"><path d="M3 8.5l3 3 7-7" /></svg> : <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="2.5"><path d="M8 2v10M3 7l5 5 5-5" /></svg>}
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-bold text-[15px] truncate">{toast.name}</div>
            <div className="text-[13px] text-pale">{toast.state === 'prep' ? 'Preparing…' : toast.state === 'done' ? `Downloaded · ${fmt(toast.rows ?? 0)} rows` : 'Export failed — try again'}</div>
            <div className="h-[3px] bg-white/15 mt-2"><div className={`h-full bg-redl transition-[width] duration-[1200ms] ${toast.state === 'prep' ? 'w-3/4' : 'w-full'}`} /></div>
          </div>
        </div>)}
    </>
  );
}
