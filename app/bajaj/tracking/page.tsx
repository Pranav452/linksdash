'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui';
import { fetcher } from '@/lib/client';
import { BTitle } from '@/components/bajaj/bits';
import { WOTable, type GridRow } from '@/components/bajaj/WOTable';

export default function Track() {
  const [q, setQ] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [res, setRes] = useState<GridRow[] | null>(null);
  const go = async (e?: React.FormEvent) => { e?.preventDefault(); setBusy(true); setErr(''); try { const j = await fetcher(`/api/bajaj/track?q=${encodeURIComponent(q)}`); setRes(j.results); } catch (x) { setErr((x as Error).message); setRes(null); } setBusy(false); };
  return <div>
    <BTitle title="Track & trace" sub="Find a work order by container, booking, BL or WO number" />
    <Card>
      <form onSubmit={go} className="flex gap-2"><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="e.g. container number, booking no, BL no or WO" aria-label="Reference" className="h-11 flex-1 rounded-[10px] bg-ice border border-line px-3 text-[15px] outline-none focus:border-navy font-[family-name:var(--font-mono)]" />
        <button disabled={busy || q.length < 4} className="h-11 px-5 rounded-[10px] bg-navy text-white font-bold disabled:opacity-50">{busy ? 'Searching…' : 'Track'}</button></form>
      {err && <p className="text-red text-sm mt-3">{err}</p>}
      {res && <div className="mt-4"><WOTable rows={res} /></div>}
      <p className="text-[12px] text-mute mt-4">Carrier status is checked through public carrier tracking where available (MSC, COSCO); other lines show sheet dates and estimated arrival. Open a work order for its full milestone timeline, route and container layout, or see the <Link href="/bajaj/live" className="text-navy hover:underline">live map</Link>.</p>
    </Card>
  </div>;
}
