'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { preload, SWRConfig } from 'swr';
import { fetcher } from '@/lib/client';
import { useBMeta, useBF, withQS, BF_KEYS } from '@/lib/bajaj/client';
import { ToastHost } from '@/components/Export';

type Item = { label: string; href: string; api?: string; icon: string };
const NAV: { section: string; items: Item[] }[] = [
  { section: '', items: [{ label: 'Overview', href: '/bajaj/overview', api: '/api/bajaj/overview', icon: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z' }] },
  { section: 'Operations', items: [
    { label: 'Work orders', href: '/bajaj/work-orders', api: '/api/bajaj/grid?page=1', icon: 'M3 7l9-4 9 4-9 4-9-4zm0 5l9 4 9-4M3 17l9 4 9-4' },
    { label: 'Vehicle models', href: '/bajaj/models', api: '/api/bajaj/models', icon: 'M5 17a3 3 0 100-6 3 3 0 000 6zm14 0a3 3 0 100-6 3 3 0 000 6zM5 14l4-6h5l3 6M9 8l2 6h3' },
    { label: 'Buffer & detention', href: '/bajaj/buffer', api: '/api/bajaj/buffer', icon: 'M3 8h18v10H3zM7 8v10M11 8v10M15 8v10M12 3v5' },
    { label: 'Track & trace', href: '/bajaj/tracking', icon: 'M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12zm0-9a3 3 0 100-6 3 3 0 000 6z' },
    { label: 'Live map', href: '/bajaj/live', icon: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18' }] },
  { section: 'Network', items: [
    { label: 'Lanes & services', href: '/bajaj/lanes', api: '/api/bajaj/lanes', icon: 'M4 12h6m4 0h6M10 12a2 2 0 104 0 2 2 0 00-4 0M4 12l3-3m-3 3l3 3m13-3l-3-3m3 3l-3 3' },
    { label: 'Data quality', href: '/bajaj/quality', icon: 'M9 12l2 2 4-4M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z' }] },
  { section: 'Output', items: [{ label: 'Reports & exports', href: '/bajaj/reports', icon: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8' }] },
];
const ALL = NAV.flatMap(n => n.items);
const Icon = ({ d }: { d: string }) => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

function FilterBar() {
  const router = useRouter(), path = usePathname(), sp = useSearchParams(); const { f } = useBF(); const { data: m } = useBMeta(); const o = m?.options;
  const set = (patch: Record<string, string>) => { const p = new URLSearchParams(sp.toString()); Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k))); p.delete('page'); router.replace(`${path}?${p}`, { scroll: false }); };
  const sel = 'h-9 rounded-[10px] bg-ice border border-line px-2.5 text-[13px] outline-none focus:border-navy cursor-pointer max-w-[170px]';
  const S = ({ k, label, opts }: { k: string; label: string; opts?: (string | { v: string; l: string })[] }) => (
    <select aria-label={label} value={(f as Record<string, string>)[k]} onChange={e => set({ [k]: e.target.value })} className={sel}><option value="">{label}</option>{opts?.map(x => typeof x === 'string' ? <option key={x}>{x}</option> : <option key={x.v} value={x.v}>{x.l}</option>)}</select>);
  if (!m?.hasData) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 sm:px-6 py-2.5 bg-white border-b border-line">
      <S k="tab" label="All business lines" opts={o?.tab} />
      <S k="country" label="All countries" opts={o?.country} />
      <S k="pod" label="All ports" opts={o?.pod.map(p => ({ v: p.code, l: p.name }))} />
      <S k="line" label="All lines" opts={o?.line} />
      <S k="plant" label="All plants" opts={o?.plant} />
      <S k="cargo" label="All cargo types" opts={o?.cargo} />
      <S k="status" label="All statuses" opts={o?.status} />
      <div className="flex items-center gap-1.5 text-[12.5px]"><span className="lbl !text-[10.5px] hidden sm:inline">ETD</span>
        <input aria-label="From" type="date" value={f.from} onChange={e => set({ from: e.target.value })} className={`${sel} w-[136px]`} /><span className="text-mute">–</span>
        <input aria-label="To" type="date" value={f.to} onChange={e => set({ to: e.target.value })} className={`${sel} w-[136px]`} /></div>
      {BF_KEYS.some(k => (f as Record<string, string>)[k]) && <button onClick={() => router.replace(path, { scroll: false })} className="h-8 px-2.5 rounded-md text-[12.5px] text-red hover:bg-badbg">Reset filters</button>}
    </div>
  );
}

export function NoData() {
  return <div className="max-w-xl mx-auto mt-16 bg-white rounded-[14px] border border-line p-8 text-center card-in">
    <div className="w-12 h-12 rounded-full bg-mist text-navy grid place-items-center mx-auto"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h10" /></svg></div>
    <h1 className="font-serif font-bold text-[24px] mt-4">No data loaded</h1>
    <p className="text-mute text-[14px] mt-2">The Bajaj Auto workspace reads its work-order dataset from private storage on the server. No dataset has been supplied to this deployment yet.</p>
    <p className="text-mute text-[13px] mt-3">Run <code className="font-[family-name:var(--font-mono)] bg-ice px-1.5 rounded">scripts/import-bajaj.py</code> and provide the output through <code className="font-[family-name:var(--font-mono)] bg-ice px-1.5 rounded">BAJAJ_DATA_URL</code> or <code className="font-[family-name:var(--font-mono)] bg-ice px-1.5 rounded">BAJAJ_DATA_PATH</code>.</p>
  </div>;
}

function Chrome({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter(); const { qs } = useBF(); const { data: m } = useBMeta();
  const [nav, setNav] = useState(false), [menu, setMenu] = useState(false);
  useEffect(() => setNav(false), [path]);
  const cur = ALL.find(i => path.startsWith(i.href));
  const crumbs = ['Bajaj Auto Ltd', cur?.label ?? 'Overview', ...(path.split('/').length > 3 ? [decodeURIComponent(path.split('/')[3])] : [])];
  const warm = (t: Item) => { router.prefetch(t.href); if (t.api) preload(withQS(t.api, qs), fetcher); };
  const bleed = path.startsWith('/bajaj/live');
  const side = (
    <nav className="p-3 space-y-4 text-[13.5px]" aria-label="Main">
      {NAV.map(sec => <div key={sec.section || 'home'}>{sec.section && <div className="lbl !text-[10.5px] px-3 mb-1 !text-[#AEB6DA]">{sec.section}</div>}
        {sec.items.map(i => { const on = path.startsWith(i.href); return (
          <Link key={i.href} href={withQS(i.href, qs)} onMouseEnter={() => warm(i)} onFocus={() => warm(i)} onMouseDown={e => { if (e.button === 0 && !e.metaKey && !e.ctrlKey) router.push(withQS(i.href, qs)); }}
            className={`relative flex items-center gap-3 h-9 px-3 rounded-lg transition-colors ${on ? 'bg-white/10 text-white font-bold' : 'text-[#C5CCE8] hover:bg-white/5 hover:text-white'}`}>
            {on && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-red" />}<Icon d={i.icon} />{i.label}</Link>); })}
      </div>)}
    </nav>);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="hidden lg:flex flex-col sticky top-0 h-dvh bg-deep text-white">
        <Link href={withQS('/bajaj/overview', qs)} className="h-14 flex items-center gap-2.5 px-5 border-b border-white/10"><span className="bg-white rounded-md px-1.5 py-0.5"><Image src="/linkslogo.png" alt="Links" width={64} height={26} priority className="h-[26px] w-auto" /></span><span className="text-[11px] text-[#AEB6DA] leading-tight">Bajaj Auto<br />workspace</span></Link>
        <div className="flex-1 overflow-y-auto">{side}</div>
        <div className="p-4 text-[11px] text-[#AEB6DA] border-t border-white/10">Bajaj Auto Ltd · exports ex Nhava Sheva</div>
      </aside>
      {nav && <div className="lg:hidden fixed inset-0 z-50"><div className="absolute inset-0 bg-black/40" onClick={() => setNav(false)} /><aside className="absolute left-0 top-0 bottom-0 w-[260px] bg-deep text-white overflow-y-auto">{side}</aside></div>}
      <div className="min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white">
          <div className="h-14 flex items-center gap-3 px-4 sm:px-6 border-b border-line">
            <button aria-label="Menu" onClick={() => setNav(true)} className="lg:hidden w-9 h-9 grid place-items-center rounded-lg hover:bg-ice"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2D3688" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>
            <ol className="hidden sm:flex items-center gap-1.5 text-[13px] text-mute min-w-0" aria-label="Breadcrumb">{crumbs.map((c, i) => <li key={i} className={`truncate ${i === crumbs.length - 1 ? 'text-ink font-bold' : ''}`}>{i > 0 && <span className="mr-1.5">/</span>}{c}</li>)}</ol>
            <span className="ml-auto inline-flex items-center gap-2 h-8 px-3 rounded-full bg-mist text-navy text-[12.5px] font-bold"><span className="w-5 h-5 rounded-full bg-navy text-white text-[10px] grid place-items-center">B</span>Bajaj Auto Ltd</span>
            {m?.generatedAt && <span className="hidden xl:flex items-center gap-1.5 text-[12px] text-mute whitespace-nowrap" title="Dataset imported from the work-order and buffer workbooks"><span className="w-2 h-2 rounded-full bg-ok" />Imported {new Date(m.generatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>}
            <div className="relative">
              <button aria-label="Account" onClick={() => setMenu(!menu)} className="flex items-center gap-2 h-9 pl-1 pr-2 rounded-full hover:bg-ice"><span className="w-8 h-8 rounded-full bg-navy text-white text-[12px] font-bold grid place-items-center">{(m?.session.user ?? 'N').slice(0, 1).toUpperCase()}</span><span className="hidden md:block text-[12.5px] font-bold">{m?.session.user ?? '…'}</span></button>
              {menu && <><div className="fixed inset-0 z-30" onClick={() => setMenu(false)} /><div className="absolute right-0 z-40 mt-2 w-[260px] bg-white rounded-xl border border-line shadow-[0_12px_32px_rgba(15,21,66,.22)] p-2 text-[13px]">
                <div className="px-3 py-2"><div className="font-bold">{m?.session.user}</div><div className="text-mute text-[12px]">Bajaj Auto Ltd workspace</div></div><div className="h-px bg-line my-1" />
                <button onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); location.href = '/login'; }} className="w-full text-left px-3 py-2 rounded-lg hover:bg-mist">Sign out</button></div></>}
            </div>
          </div>
          <FilterBar />
        </header>
        <main className={bleed ? 'flex-1' : 'flex-1 w-full max-w-[1480px] mx-auto px-4 sm:px-6 py-6'}>{m && !m.hasData ? <NoData /> : children}</main>
        {!bleed && <footer className="text-center text-[12px] text-mute py-4 border-t border-line bg-white">Links · Bajaj Auto Ltd workspace · values marked est. are estimates</footer>}
      </div>
    </div>
  );
}
export default function BajajShell({ children }: { children: React.ReactNode }) {
  return <SWRConfig value={{ fetcher, keepPreviousData: true, revalidateOnFocus: false, dedupingInterval: 60000 }}><ToastHost><Suspense fallback={<div className="min-h-dvh bg-ice" />}><Chrome>{children}</Chrome></Suspense></ToastHost></SWRConfig>;
}
