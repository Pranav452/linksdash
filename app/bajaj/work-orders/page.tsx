'use client';
import { Suspense, useEffect, useState } from 'react';
import useSWR, { preload } from 'swr';
import { Card } from '@/components/ui';
import { fetcher } from '@/lib/client';
import { useBF, useBMeta } from '@/lib/bajaj/client';
import { BTitle, ExportB } from '@/components/bajaj/bits';
import { WOTable, WO_COLS, DEFAULT_WO_COLS, type GridRow } from '@/components/bajaj/WOTable';
import { useListState, SearchBox, Menu, Chip, PagerBar, nextSort, lsGet, lsSet, selCls } from '@/components/bajaj/lists/kit';

type Counts = { status: Record<string, number>; statusAll: number; flags: Record<string, number>; flagAll: number };
type G = { total: number; page: number; pages: number; per: number; rows: GridRow[]; counts?: Counts };
type View = { name: string; cols: string[]; params: string; builtin?: boolean };
const KEYS = ['q', 'flag', 'sort', 'dir'] as const;
const STATUSES = ['Planned', 'Pre-carriage', 'Gated in', 'In transit', 'Arrived'];
const FLAG_CHIPS: [string, string, string][] = [['late', 'Late at cut-off', 'Gated in after the gate cut-off'], ['slip', 'ETD slipped', 'Current ETD later than the ETD on the delivery order'], ['buffer', 'Has buffer', 'At least one buffer-yard stay'], ['detention', 'Has detention', 'Detention charges approved'], ['est', 'Estimated ETA', 'ETA estimated from lane transit (no sheet or carrier ETA)']];
const BUILTIN: View[] = [
  { name: 'All work orders', cols: DEFAULT_WO_COLS, params: '' },
  { name: 'In transit', cols: ['wo', 'model', 'qty', 'cont', 'dest', 'line', 'etd', 'eta', 'slip', 'status'], params: 'status=In transit&sort=eta&dir=asc' },
  { name: 'Late at cut-off', cols: ['wo', 'model', 'cont', 'dest', 'line', 'plant', 'etd', 'cutoff', 'status'], params: 'flag=late&sort=cutoff&dir=desc' },
  { name: 'ETD slipped', cols: ['wo', 'model', 'cont', 'dest', 'line', 'etd', 'slip', 'eta', 'status'], params: 'flag=slip&sort=slip&dir=desc' },
  { name: 'Has buffer', cols: ['wo', 'model', 'cont', 'dest', 'line', 'agent', 'etd', 'buffer', 'status'], params: 'flag=buffer&sort=buffer&dir=desc' },
  { name: 'Has detention', cols: ['wo', 'model', 'cont', 'dest', 'line', 'agent', 'etd', 'detention', 'status'], params: 'flag=detention&sort=detention&dir=desc' },
  { name: 'Estimated ETA', cols: ['wo', 'model', 'cont', 'dest', 'line', 'etd', 'eta', 'status'], params: 'flag=est&sort=eta&dir=asc' },
].map(v => ({ ...v, builtin: true }));
const TEXT = ['wo', 'model', 'dest', 'line', 'agent', 'plant', 'booking', 'tab', 'ctype', 'consignee'];
const CK = 'bajaj.wo.cols', VK = 'bajaj.wo.views';

function Grid() {
  const { qs, f } = useBF(); const { data: m } = useBMeta();
  const { p, page, go } = useListState(KEYS);
  const [cols, setCols] = useState<string[]>(DEFAULT_WO_COLS), [views, setViews] = useState<View[]>([]), [vname, setVname] = useState('');
  useEffect(() => { setCols(lsGet(CK, DEFAULT_WO_COLS).filter(c => WO_COLS.some(x => x.id === c))); setViews(lsGet(VK, [])); }, []);
  // a flag-only deep link (e.g. overview chips: ?flag=late) takes the matching built-in view's sort
  const flagView = !p.sort && p.flag ? BUILTIN.find(v => new URLSearchParams(v.params).get('flag') === p.flag) : undefined;
  const fv = new URLSearchParams(flagView?.params ?? '');
  const sort = p.sort || fv.get('sort') || '', dir = p.sort ? p.dir : fv.get('dir') || '';
  const gridQs = new URLSearchParams([['q', p.q], ['flag', p.flag], ['sort', sort], ['dir', dir]].filter(([, v]) => v) as [string, string][]).toString();
  const api = (n: number) => `/api/bajaj/grid?${[qs, gridQs, 'counts=1', `page=${n}`].filter(Boolean).join('&')}`;
  const { data, error, isValidating } = useSWR<G>(api(page), fetcher, { keepPreviousData: true });
  useEffect(() => { if (data && page < data.pages) preload(api(page + 1), fetcher); }, [data, page]); // eslint-disable-line react-hooks/exhaustive-deps
  const setColsP = (c: string[]) => { setCols(c); lsSet(CK, c); };
  const cur = new URLSearchParams([['status', f.status], ['flag', p.flag], ['sort', sort], ['dir', dir]].filter(([, v]) => v) as [string, string][]).toString();
  const all = [...BUILTIN, ...views];
  const active = all.find(v => new URLSearchParams(v.params).toString() === cur);
  const applyView = (v: View) => { setColsP(v.cols); const patch: Record<string, string> = { status: '', flag: '', sort: '', dir: '' }; new URLSearchParams(v.params).forEach((val, k) => { patch[k] = val; }); go(patch); };
  const saveView = () => { const name = vname.trim(); if (!name) return; const v = [...views.filter(x => x.name !== name), { name, cols, params: cur }]; setViews(v); lsSet(VK, v); setVname(''); };
  // deep links (overview chips, shared URLs) show the view's columns when the sorted column is hidden
  const shown = active?.builtin && active.params && sort && !cols.includes(sort) ? active.cols : cols;
  const c = data?.counts;
  const exportExtra = gridQs;

  return <div>
    <BTitle title="Work orders" sub={`Every work order in scope${active && active.params ? ` · view: ${active.name}` : ''} — click a row for the full work-order file`} count={data?.total} noun="work orders"
      actions={<ExportB extra={exportExtra} title="Work_orders" label="Export view" />} />
    <Card className="!p-0 overflow-hidden">
      <div className="p-3 sm:p-4 flex flex-wrap items-center gap-2 border-b border-line">
        <SearchBox value={p.q} onCommit={v => go({ q: v })} placeholder="WO, consignee, container, BL, vessel, PO…" label="Search work orders" />
        <select aria-label="Model" value={f.model} onChange={e => go({ model: e.target.value })} className={selCls}><option value="">All models</option>{m?.options?.model.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
        <div className="ml-auto flex items-center gap-2">
          <Menu label={<>{active ? active.name : 'Custom view'} ▾</>} width={250}>{close => <>
            <div className="lbl !text-[10px] px-2 py-1">Built-in views</div>
            {BUILTIN.map(v => <button key={v.name} onClick={() => { applyView(v); close(); }} className={`w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-mist flex items-center justify-between ${active?.name === v.name ? 'font-bold text-navy' : ''}`}>{v.name}{active?.name === v.name && <span aria-hidden>✓</span>}</button>)}
            {views.length > 0 && <><div className="lbl !text-[10px] px-2 py-1 mt-1">Saved views</div>{views.map(v => <div key={v.name} className="flex items-center"><button onClick={() => { applyView(v); close(); }} className="flex-1 text-left px-2.5 py-1.5 rounded-lg hover:bg-mist truncate">{v.name}</button><button aria-label={`Delete view ${v.name}`} onClick={() => { const n = views.filter(x => x.name !== v.name); setViews(n); lsSet(VK, n); }} className="px-2 text-mute hover:text-red">×</button></div>)}</>}
            <div className="h-px bg-line my-1.5" />
            <form onSubmit={e => { e.preventDefault(); saveView(); }} className="flex gap-1.5 p-1"><input value={vname} onChange={e => setVname(e.target.value)} placeholder="Name this view" aria-label="View name" className="flex-1 min-w-0 h-8 rounded-lg border border-line px-2 text-[12.5px] outline-none focus:border-navy" /><button disabled={!vname.trim()} className="h-8 px-2.5 rounded-lg bg-navy text-white text-[12px] font-bold disabled:opacity-40">Save</button></form>
          </>}</Menu>
          <Menu label={`Columns (${cols.length})`} width={260}>{() => <div className="p-1.5">
            <div className="flex justify-between items-center mb-1.5"><span className="lbl !text-[10px]">Show columns</span><button onClick={() => setColsP(DEFAULT_WO_COLS)} className="text-[11px] px-2 h-6 rounded-full bg-ice text-mute font-bold">Reset</button></div>
            <div className="max-h-[320px] overflow-y-auto">{WO_COLS.filter(x => x.id !== 'note').map(x => <label key={x.id} className="flex items-center gap-2 py-1 cursor-pointer"><input type="checkbox" className="accent-[#2D3688]" disabled={x.id === 'wo'} checked={cols.includes(x.id)} onChange={() => setColsP(cols.includes(x.id) ? cols.filter(y => y !== x.id) : WO_COLS.map(y => y.id).filter(y => y === x.id || cols.includes(y)))} />{x.label}{x.tip && <span className="ml-auto text-[10.5px] text-mute truncate max-w-[110px]" title={x.tip}>{x.tip}</span>}</label>)}</div>
          </div>}</Menu>
        </div>
        <div className="w-full flex flex-wrap items-center gap-1.5 pt-1">
          <Chip on={!f.status} label="All" n={c?.statusAll} onClick={() => go({ status: '' })} />
          {STATUSES.map(s => <Chip key={s} on={f.status === s} label={s} n={c?.status[s] ?? 0} onClick={() => go({ status: f.status === s ? '' : s })} />)}
          <span className="hidden md:block w-px h-6 bg-line mx-1.5" aria-hidden />
          {FLAG_CHIPS.map(([k, l, tip]) => <Chip key={k} tone="red" title={tip} on={p.flag === k} label={l} n={c?.flags[k] ?? 0} onClick={() => go({ flag: p.flag === k ? '' : k })} />)}
        </div>
      </div>
      {error && <p className="m-4 rounded-[10px] bg-badbg text-red text-sm px-4 py-3">{(error as Error).message}</p>}
      <WOTable rows={data?.rows} loading={isValidating && !!data} cols={shown} sort={sort || 'etd'} dir={sort ? dir : 'desc'} maxH="calc(100dvh - 250px)" skeleton={12}
        onSort={id => go(nextSort({ sort: sort || 'etd', dir: sort ? dir : 'desc' }, id, TEXT))}
        empty={<>No work orders match. <button onClick={() => go({ q: '', flag: '', status: '' })} className="text-navy font-bold hover:underline">Clear search and quick filters</button></>} />
      {data && <PagerBar page={data.page} pages={data.pages} total={data.total} per={data.per} go={n => go({ page: String(n) })} next={data.page < data.pages ? api(data.page + 1) : undefined} noun="work orders" />}
    </Card>
    <p className="text-[12px] text-mute mt-2"><span className="inline-flex items-center h-[16px] px-1 rounded text-[10px] font-bold bg-[#FFF4D6] text-[#8A6A00]">est.</span> Estimated value, hover for the method · ETD slip compares the current ETD with the ETD on the delivery order</p>
  </div>;
}
export default function Page() { return <Suspense><Grid /></Suspense>; }
