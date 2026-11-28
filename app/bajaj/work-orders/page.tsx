'use client';
import { Suspense, useEffect, useState } from 'react';
import useSWR, { preload } from 'swr';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Card } from '@/components/ui';
import { fetcher, fmt } from '@/lib/client';
import { useBF, useBMeta } from '@/lib/bajaj/client';
import { BTitle, ExportB } from '@/components/bajaj/bits';
import { WOTable, Pager, type GridRow } from '@/components/bajaj/WOTable';

type G = { total: number; page: number; pages: number; rows: GridRow[] };
function Grid() {
  const { qs } = useBF(), sp = useSearchParams(), router = useRouter(), path = usePathname(); const { data: m } = useBMeta();
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const [q, setQ] = useState(sp.get('q') ?? '');
  const model = sp.get('model') ?? '';
  const setP = (patch: Record<string, string>) => { const p = new URLSearchParams(sp.toString()); Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k))); router.replace(`${path}?${p}`, { scroll: false }); };
  useEffect(() => { const t = setTimeout(() => { if (q !== (sp.get('q') ?? '')) setP({ q, page: '' }); }, 250); return () => clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const base = `${qs}${sp.get('q') ? `&q=${encodeURIComponent(sp.get('q')!)}` : ''}${model ? `&model=${model}` : ''}`;
  const key = (p: number) => `/api/bajaj/grid?${base}&page=${p}`;
  const { data, isValidating } = useSWR<G>(key(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (data && page < data.pages) preload(key(page + 1), fetcher); }, [data, page]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div>
    <BTitle title="Work orders" sub={data ? `${fmt(data.total)} work orders` : '…'} actions={<ExportB extra={sp.get('q') ? `q=${encodeURIComponent(sp.get('q')!)}` : ''} />} />
    <Card>
      <div className="flex flex-wrap gap-2 mb-3">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search WO, container, booking, BL, vessel, PO…" aria-label="Search work orders" className="h-10 flex-1 min-w-[240px] max-w-md rounded-[10px] bg-ice border border-line px-3 text-[14px] outline-none focus:border-navy" />
        <select aria-label="Model" value={model} onChange={e => setP({ model: e.target.value, page: '' })} className="h-10 rounded-[10px] bg-ice border border-line px-2.5 text-[13px] outline-none"><option value="">All models</option>{m?.options?.model.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
      </div>
      <WOTable rows={data?.rows} loading={isValidating && !!data} />
      {data && <Pager page={page} pages={data.pages} total={data.total} set={p => setP({ page: String(p) })} />}
    </Card>
  </div>;
}
export default function Page() { return <Suspense><Grid /></Suspense>; }
