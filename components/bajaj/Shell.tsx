'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import useSWR, { preload, SWRConfig } from 'swr';
import { fetcher } from '@/lib/client';
import { useBMeta, useBF, withQS, BF_KEYS } from '@/lib/bajaj/client';
import { ToastHost } from '@/components/Export';

type Item = { label: string; href: string; api?: string; icon: string };
const NAV: { section: string; items: Item[] }[] = [
  { section: '', items: [{ label: 'Overview', href: '/bajaj/overview', api: '/api/bajaj/overview', icon: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z' }] },
  { section: 'Operations', items: [
    { label: 'Work orders', href: '/bajaj/work-orders', api: '/api/bajaj/grid?page=1', icon: 'M3 7l9-4 9 4-9 4-9-4zm0 5l9 4 9-4M3 17l9 4 9-4' },
    { label: 'Track & trace', href: '/bajaj/tracking', icon: 'M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12zm0-9a3 3 0 100-6 3 3 0 000 6z' },
    { label: 'Live map', href: '/bajaj/live', icon: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18' }] },
  { section: 'Analysis', items: [
    { label: 'Vehicle models', href: '/bajaj/models', api: '/api/bajaj/models', icon: 'M5 17a3 3 0 100-6 3 3 0 000 6zm14 0a3 3 0 100-6 3 3 0 000 6zM5 14l4-6h5l3 6M9 8l2 6h3' },
    { label: 'Lanes & services', href: '/bajaj/lanes', api: '/api/bajaj/lanes', icon: 'M4 12h6m4 0h6M10 12a2 2 0 104 0 2 2 0 00-4 0M4 12l3-3m-3 3l3 3m13-3l-3-3m3 3l-3 3' },
    { label: 'Buffer & detention', href: '/bajaj/buffer', api: '/api/bajaj/buffer', icon: 'M3 8h18v10H3zM7 8v10M11 8v10M15 8v10M12 3v5' }] },
  { section: 'Output', items: [
    { label: 'Reports & exports', href: '/bajaj/reports', icon: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8' },
    { label: 'Data quality', href: '/bajaj/quality', icon: 'M9 12l2 2 4-4M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z' }] },
];
const ALL = NAV.flatMap(n => n.items);
const Icon = ({ d }: { d: string }) => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

type Opt = string | { v: string; l: string };
const SEL = 'h-9 rounded-[10px] bg-ice border border-line px-2.5 text-[13px] outline-none focus:border-navy cursor-pointer';
const SECONDARY: { k: string; label: string; all: string }[] = [
  { k: 'pod', label: 'Port of discharge', all: 'All ports' }, { k: 'status', label: 'Status', all: 'All statuses' }, { k: 'cargo', label: 'Cargo type', all: 'All cargo types' },
  { k: 'model', label: 'Vehicle model', all: 'All models' }, { k: 'plant', label: 'Plant', all: 'All plants' }, { k: 'gate', label: 'POL terminal', all: 'All terminals' }];
const ymd = (d: Date) => d.toISOString().slice(0, 10);
function presets(today: string): { l: string; from: string; to: string }[] {
  const t = new Date(`${today}T00:00:00Z`), y = t.getUTCFullYear(), m = t.getUTCMonth();
  return [
    { l: 'This month', from: ymd(new Date(Date.UTC(y, m, 1))), to: ymd(new Date(Date.UTC(y, m + 1, 0))) },
    { l: 'Last 3 months', from: ymd(new Date(Date.UTC(y, m - 2, 1))), to: '' },
    { l: 'YTD', from: `${y}-01-01`, to: '' },
    { l: 'All', from: '', to: '' }];
}

function FilterBar() {
  const router = useRouter(), path = usePathname(), sp = useSearchParams(); const { f } = useBF(); const { data: m } = useBMeta(); const o = m?.options;
  const [more, setMore] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!more) return; const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMore(false); }; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setMore(false); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k); return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); }; }, [more]);
  const fv = f as Record<string, string>;
  const set = (patch: Record<string, string>) => { const p = new URLSearchParams(sp.toString()); Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k))); p.delete('page'); router.replace(`${path}${p.size ? `?${p}` : ''}`, { scroll: false }); };
  const S = ({ k, label, opts, w = 'max-w-[168px]' }: { k: string; label: string; opts?: Opt[]; w?: string }) => (
    <select aria-label={label} title={fv[k] ? (opts?.find(x => typeof x !== 'string' && x.v === fv[k]) as { l: string } | undefined)?.l ?? fv[k] : undefined} value={fv[k]} onChange={e => set({ [k]: e.target.value })} className={`${SEL} ${w} shrink-0 ${fv[k] ? '!bg-mist !border-pale text-navy font-bold' : ''}`}><option value="">{label}</option>{opts?.map(x => typeof x === 'string' ? <option key={x}>{x}</option> : <option key={x.v} value={x.v}>{x.l}</option>)}</select>);
  if (!m?.hasData) return null;
  const optsOf: Record<string, Opt[] | undefined> = { pod: o?.pod.map(p => ({ v: p.code, l: `${p.name} (${p.code})` })), status: o?.status, cargo: o?.cargo, model: o?.model.map(x => ({ v: x.key, l: x.label })), plant: o?.plant, gate: o?.gate };
  const nMore = SECONDARY.filter(x => fv[x.k]).length;
  const pre = presets(m.today ?? '2026-11-28'); const activePre = pre.find(p => p.from === f.from && p.to === f.to);
  const any = BF_KEYS.some(k => fv[k]);
  return (
    <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 bg-white border-b border-line">
      <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto max-xl:[mask-image:linear-gradient(to_right,#000_88%,transparent)] max-xl:pr-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <S k="tab" label="All business lines" opts={o?.tab} w="max-w-[140px]" />
        <S k="country" label="All destinations" opts={o?.country} w="max-w-[134px]" />
        <S k="line" label="All lines" opts={o?.line} w="max-w-[120px]" />
        <div className="flex items-center gap-1.5 shrink-0 pl-1"><span className="lbl !text-[10.5px]">ETD</span>
          <input aria-label="ETD from" type="date" value={f.from} onChange={e => set({ from: e.target.value })} className={`${SEL} w-[114px] !px-1.5 !text-[12.5px]`} /><span className="text-mute">–</span>
          <input aria-label="ETD to" type="date" value={f.to} onChange={e => set({ to: e.target.value })} className={`${SEL} w-[114px] !px-1.5 !text-[12.5px]`} /></div>
        <div className="flex items-center gap-0.5 shrink-0 rounded-[10px] bg-ice p-0.5" role="group" aria-label="ETD presets">{pre.map(p => { const on = activePre?.l === p.l;
          return <button key={p.l} aria-pressed={on} onClick={() => set({ from: p.from, to: p.to })} className={`h-8 px-2 rounded-lg text-[12px] font-bold whitespace-nowrap transition-colors ${on ? 'bg-white text-navy shadow-[0_1px_3px_rgba(22,28,70,.12)]' : 'text-mute hover:text-navy'}`}>{p.l}</button>; })}</div>
      </div>
      <div ref={ref} className="relative shrink-0">
        <button onClick={() => setMore(!more)} aria-expanded={more} aria-haspopup="dialog" className={`h-9 px-3 rounded-[10px] border text-[13px] font-bold inline-flex items-center gap-2 ${nMore ? 'bg-mist border-pale text-navy' : 'bg-white border-line text-ink hover:border-navy'}`}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg><span className="hidden sm:inline">More filters</span>
          {nMore > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-navy text-white text-[10.5px] grid place-items-center">{nMore}</span>}</button>
        {more && <div role="dialog" aria-label="More filters" className="absolute right-0 z-40 mt-1.5 w-[min(460px,calc(100vw-32px))] bg-white rounded-xl border border-line shadow-[0_12px_32px_rgba(15,21,66,.22)] p-4">
          <div className="grid sm:grid-cols-2 gap-x-3 gap-y-3">{SECONDARY.map(x => <label key={x.k} className="block min-w-0"><span className="lbl !text-[10.5px] block mb-1">{x.label}</span>
            <select value={fv[x.k]} onChange={e => set({ [x.k]: e.target.value })} className={`${SEL} w-full ${fv[x.k] ? '!bg-mist !border-pale text-navy font-bold' : ''}`}><option value="">{x.all}</option>{optsOf[x.k]?.map(v => typeof v === 'string' ? <option key={v}>{v}</option> : <option key={v.v} value={v.v}>{v.l}</option>)}</select></label>)}</div>
          <div className="flex items-center justify-between mt-4 pt-3 border-t border-line"><button disabled={!nMore} onClick={() => set(Object.fromEntries(SECONDARY.map(x => [x.k, ''])))} className="h-8 px-2.5 rounded-md text-[12.5px] text-red hover:bg-badbg disabled:opacity-40 disabled:hover:bg-transparent">Clear these</button>
            <button onClick={() => setMore(false)} className="h-8 px-3.5 rounded-lg bg-navy text-white text-[12.5px] font-bold">Done</button></div>
        </div>}
      </div>
      {any && <button onClick={() => router.replace(path, { scroll: false })} title="Reset all filters" aria-label="Reset all filters" className="shrink-0 h-9 min-w-9 px-2 justify-center rounded-md text-[12.5px] font-bold text-red hover:bg-badbg whitespace-nowrap inline-flex items-center gap-1"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg><span className="hidden 2xl:inline">Reset</span></button>}
    </div>
  );
}

function Search() {
  const router = useRouter(); const { qs } = useBF(); const [q, setQ] = useState('');
  const go = () => { const t = q.trim(); if (!t) return; router.push(withQS(`/bajaj/work-orders?q=${encodeURIComponent(t)}`, qs)); setQ(''); };
  return <form onSubmit={e => { e.preventDefault(); go(); }} className="ml-auto hidden sm:flex items-center gap-2 h-9 w-full max-w-[340px] rounded-full bg-ice px-3.5 text-[13px] text-mute focus-within:ring-1 focus-within:ring-pale" role="search">
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="8" cy="8" r="6.5" /><path d="M13 13l4.5 4.5" /></svg>
    <input value={q} onChange={e => setQ(e.target.value)} onFocus={() => router.prefetch('/bajaj/work-orders')} placeholder="Search WO, container, booking, BL…" aria-label="Search work orders" className="flex-1 min-w-0 bg-transparent outline-none text-ink placeholder:text-mute" />
    <kbd className="hidden md:inline text-[11px] border border-line rounded px-1.5 bg-white">Enter</kbd></form>;
}

export function NoData() {
  return <div className="max-w-xl mx-auto mt-16 bg-white rounded-[14px] border border-line p-8 text-center card-in">
    <div className="w-12 h-12 rounded-full bg-mist text-navy grid place-items-center mx-auto"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h10" /></svg></div>
    <h1 className="font-serif font-bold text-[24px] mt-4">Your workspace is being prepared</h1>
    <p className="text-mute text-[14px] mt-2">Work-order data for Bajaj Auto Ltd has not been published to this workspace yet. Please check back shortly, or contact your Links account manager.</p>
  </div>;
}

/** keeps the sidebar footer clear of the Next.js dev-mode indicator (bottom-left); no effect in production */
const DEV_PAD = process.env.NODE_ENV === 'development' ? 'pb-16' : '';

function Chrome({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter(); const { qs } = useBF(); const { data: m } = useBMeta();
  const [nav, setNav] = useState(false), [menu, setMenu] = useState(false);
  useEffect(() => setNav(false), [path]);
  const cur = ALL.find(i => path.startsWith(i.href));
  const sec = NAV.find(n => cur && n.items.includes(cur))?.section;
  const extra = path.split('/').length > 3 ? decodeURIComponent(path.split('/')[3]) : null;
  // model pages: show the model name, not its key (same SWR key as the page, so no extra request)
  const modelKey = extra && path.startsWith('/bajaj/models/') ? extra : null;
  const { data: md } = useSWR<{ label: string }>(modelKey ? `/api/bajaj/models/${encodeURIComponent(modelKey)}?page=1` : null, fetcher, { revalidateOnFocus: false });
  const crumbs = [sec || 'Workspace', ...(path.startsWith('/bajaj/credits') ? ['Asset credits'] : [cur?.label ?? 'Overview']), ...(extra ? [modelKey ? md?.label ?? '…' : extra] : [])];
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
  const brand = <Link href={withQS('/bajaj/overview', qs)} className="h-14 shrink-0 flex items-center gap-2.5 px-5 border-b border-white/10"><span className="bg-white rounded-md px-1.5 py-0.5"><Image src="/linkslogo.png" alt="Links" width={52} height={26} priority className="h-[26px] w-[52px]" /></span><span className="text-[11px] text-[#AEB6DA] leading-tight"><span className="block text-white font-bold">Bajaj Auto Ltd</span>Export workspace</span></Link>;
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_1fr]">
      <div className="hidden lg:block bg-deep"><aside className="flex flex-col sticky top-0 h-dvh text-white">
        {brand}
        <div className="flex-1 min-h-0 overflow-y-auto">{side}</div>
        <div className={`p-4 ${DEV_PAD} text-[11px] text-[#AEB6DA] border-t border-white/10 leading-relaxed`}>Exports ex Nhava Sheva (INNSA){m?.generatedAt && <><br />Data as of {new Date(m.generatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</>}</div>
      </aside></div>
      {nav && <div className="lg:hidden fixed inset-0 z-50"><div className="absolute inset-0 bg-black/40" onClick={() => setNav(false)} /><aside className="absolute left-0 top-0 bottom-0 w-[260px] bg-deep text-white overflow-y-auto flex flex-col">{brand}{side}</aside></div>}
      <div className="min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white">
          <div className="h-14 flex items-center gap-3 px-4 sm:px-6 border-b border-line">
            <button aria-label="Menu" onClick={() => setNav(true)} className="lg:hidden w-9 h-9 grid place-items-center rounded-lg hover:bg-ice"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2D3688" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>
            <ol className="flex items-center gap-1.5 text-[13px] text-mute min-w-0" aria-label="Breadcrumb">{crumbs.map((c, i) => <li key={i} className={`truncate ${i === crumbs.length - 1 ? 'text-ink font-bold' : 'hidden sm:block'}`}>{i > 0 && <span className="mr-1.5 hidden sm:inline">/</span>}{c}</li>)}</ol>
            <Search />
            {m?.generatedAt && <span className="hidden xl:flex items-center gap-1.5 text-[12px] text-mute whitespace-nowrap" title="Dataset imported from the work-order and buffer workbooks"><span className="w-2 h-2 rounded-full bg-ok" />Imported {new Date(m.generatedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>}
            <div className="relative ml-auto sm:ml-0">
              <button aria-label="Account" onClick={() => setMenu(!menu)} className="flex items-center gap-2 h-9 pl-1 pr-2 rounded-full hover:bg-ice"><span className="w-8 h-8 rounded-full bg-navy text-white text-[12px] font-bold grid place-items-center">{(m?.session.user ?? 'N').slice(0, 1).toUpperCase()}</span>
                <span className="hidden md:block text-left leading-tight"><span className="block text-[12.5px] font-bold max-w-[140px] truncate">{m?.session.user ?? '…'}</span><span className="block text-[11px] text-mute">Bajaj Auto Ltd</span></span></button>
              {menu && <><div className="fixed inset-0 z-30" onClick={() => setMenu(false)} /><div className="absolute right-0 z-40 mt-2 w-[260px] bg-white rounded-xl border border-line shadow-[0_12px_32px_rgba(15,21,66,.22)] p-2 text-[13px]">
                <div className="px-3 py-2"><div className="font-bold">{m?.session.user}</div><div className="text-mute text-[12px]">Bajaj Auto Ltd · export workspace</div></div><div className="h-px bg-line my-1" />
                <Link href="/bajaj/credits" onClick={() => setMenu(false)} className="block px-3 py-2 rounded-lg hover:bg-mist">Asset credits</Link>
                <button onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); location.href = '/login'; }} className="w-full text-left px-3 py-2 rounded-lg hover:bg-mist">Sign out</button></div></>}
            </div>
          </div>
          <FilterBar />
        </header>
        <main className={bleed ? 'flex-1' : 'flex-1 w-full max-w-[1480px] mx-auto px-4 sm:px-6 py-6'}>{m && !m.hasData ? <NoData /> : children}</main>
        {!bleed && <footer className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[12px] text-mute py-4 px-4 border-t border-line bg-white"><span>© 2026 Links Logistics BV</span><span>·</span><span>Bajaj Auto Ltd workspace</span><span>·</span><span>Values marked <span className="inline-flex items-center h-[16px] px-1 rounded text-[10px] font-bold bg-[#FFF4D6] text-[#8A6A00]">est.</span> are estimates</span><span>·</span><Link href="/bajaj/credits" className="text-navy hover:underline">Asset credits</Link></footer>}
      </div>
    </div>
  );
}
export default function BajajShell({ children }: { children: React.ReactNode }) {
  return <SWRConfig value={{ fetcher, keepPreviousData: true, revalidateOnFocus: false, dedupingInterval: 60000 }}><ToastHost><Suspense fallback={<div className="min-h-dvh bg-ice" />}><Chrome>{children}</Chrome></Suspense></ToastHost></SWRConfig>;
}
