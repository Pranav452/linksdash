'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import useSWR, { preload, SWRConfig } from 'swr';
import { fetcher, useGF, useMeta, withGF, DEFAULT_FROM, DEFAULT_TO, GF_KEYS, dShort } from '@/lib/client';
import { ToastHost } from './Export';

type NavItem = { label: string; href: string; api?: string; icon: string };
const NAV: { section: string; items: NavItem[]; admin?: boolean }[] = [
  { section: '', items: [{ label: 'Dashboard', href: '/overview', api: 'overview', icon: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z' }] },
  { section: 'Operations', items: [
    { label: 'Shipments', href: '/shipments', icon: 'M3 7l9-4 9 4-9 4-9-4zm0 5l9 4 9-4M3 17l9 4 9-4' },
    { label: 'Track & trace', href: '/tracking', icon: 'M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12zm0-9a3 3 0 100-6 3 3 0 000 6z' },
    { label: 'Live map', href: '/live', icon: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18' }] },
  { section: 'Analytics', items: [
    { label: 'Transit performance', href: '/analytics/transit', api: 'transit', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
    { label: 'Liner performance', href: '/analytics/liners', api: 'liners', icon: 'M2 16l2 4h16l2-4H2zm4-4h12l-1 4H7l-1-4zM12 4v8' },
    { label: 'Transshipment', href: '/analytics/transshipment', api: 'transshipment', icon: 'M4 12h6m4 0h6M10 12a2 2 0 104 0 2 2 0 00-4 0M4 12l3-3m-3 3l3 3m13-3l-3-3m3 3l-3 3' }] },
  { section: 'Business', items: [
    { label: 'Clients', href: '/clients', icon: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0' },
    { label: 'Financials', href: '/financials', api: 'financials', icon: 'M12 3v18M17 7H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6' },
    { label: 'Sustainability', href: '/sustainability', api: 'sustainability', icon: 'M5 21c0-9 6-15 15-16-1 9-7 15-15 16zm0 0l7-7' },
    { label: 'Fleet & equipment', href: '/fleet', api: 'fleet', icon: 'M3 8h18v10H3zM7 8v10M11 8v10M15 8v10' }] },
  { section: 'Output', items: [{ label: 'Reports & exports', href: '/reports', icon: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8' }] },
];
const ALL = NAV.flatMap(n => n.items);
const Icon = ({ d }: { d: string }) => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

function setCookie(k: string, v: string | null) { document.cookie = v == null ? `${k}=; path=/; max-age=0` : `${k}=${encodeURIComponent(v)}; path=/; max-age=604800; samesite=lax`; }

function FilterBar() {
  const router = useRouter(), path = usePathname(), sp = useSearchParams(); const { gf } = useGF(); const { data: meta } = useMeta();
  const [open, setOpen] = useState(false), [q, setQ] = useState(''); const ref = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<Record<string, string>>) => { const p = new URLSearchParams(sp.toString()); Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k))); p.delete('page'); router.replace(`${path}?${p}`, { scroll: false }); };
  useEffect(() => { const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f); }, []);
  const locked = meta?.session?.client;
  const clients = (meta?.clients ?? []).filter(c => !q || (c.name + c.group).toLowerCase().includes(q.toLowerCase()));
  const label = locked ?? (gf.client || (gf.group ? `${gf.group} (group)` : 'All clients'));
  const sel = 'h-9 rounded-[10px] bg-ice border border-line px-2.5 text-[13px] outline-none focus:border-navy cursor-pointer';
  const any = GF_KEYS.some(k => gf[k]);
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 sm:px-6 py-2.5 bg-white border-b border-line">
      <div ref={ref} className="relative">
        <button disabled={!!locked} onClick={() => setOpen(!open)} aria-haspopup="listbox" className={`h-9 rounded-[10px] border px-2.5 text-[13px] font-bold inline-flex items-center gap-2 max-w-[260px] ${locked ? 'bg-mist border-mist text-navy' : 'bg-ice border-line hover:border-navy'}`}>
          <span className="w-5 h-5 rounded-full bg-navy text-white text-[10px] grid place-items-center shrink-0">{label.slice(0, 1)}</span><span className="truncate">{label}</span>{locked ? <span className="text-[10px]">🔒</span> : <span className="text-mute">▾</span>}
        </button>
        {open && <div className="absolute z-40 mt-1.5 w-[320px] bg-white rounded-xl border border-line shadow-[0_12px_32px_rgba(15,21,66,.22)] p-2">
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search clients or groups…" className="w-full h-9 rounded-lg bg-ice border border-line px-2.5 text-[13px] outline-none mb-1.5" />
          <div className="max-h-[340px] overflow-y-auto text-[13px]">
            <button onClick={() => { set({ client: '', group: '' }); setOpen(false); }} className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-mist font-bold">All clients <span className="text-mute font-normal">· {meta?.total.toLocaleString('en-US')}</span></button>
            {!q && meta?.groups.map(g => <button key={g} onClick={() => { set({ group: g, client: '' }); setOpen(false); }} className={`w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-mist ${gf.group === g ? 'bg-mist' : ''}`}><span className="lbl !text-[10px] mr-2">Group</span>{g}</button>)}
            <div className="h-px bg-line my-1.5" />
            {clients.map(c => <button key={c.code} onClick={() => { set({ client: c.name, group: '' }); setOpen(false); }} className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-mist ${gf.client === c.name ? 'bg-mist' : ''}`}>
              <span className="w-7 h-7 rounded-md bg-ice border border-line text-navy text-[10.5px] font-bold grid place-items-center shrink-0">{c.name.split(' ').slice(0, 2).map(w => w[0]).join('')}</span>
              <span className="min-w-0 flex-1 text-left"><span className="block truncate font-semibold">{c.name}</span><span className="block text-[11px] text-mute truncate">{c.group}</span></span><span className="text-[11.5px] text-mute tabular-nums">{c.n}</span></button>)}
          </div>
        </div>}
      </div>
      <select aria-label="Mode" value={gf.mode} onChange={e => set({ mode: e.target.value })} className={sel}><option value="">All modes</option><option>Sea</option><option>Air</option><option>Road</option></select>
      <select aria-label="Office" value={gf.office} onChange={e => set({ office: e.target.value })} className={sel}><option value="">All offices</option>{meta?.offices.map(o => <option key={o}>{o}</option>)}</select>
      <div className="flex items-center gap-1.5 text-[12.5px]"><span className="lbl !text-[10.5px] hidden sm:inline">ETD</span>
        <input aria-label="From" type="date" value={gf.from || DEFAULT_FROM} onChange={e => set({ from: e.target.value === DEFAULT_FROM ? '' : e.target.value })} className={`${sel} w-[136px]`} />
        <span className="text-mute">–</span>
        <input aria-label="To" type="date" value={gf.to || DEFAULT_TO} onChange={e => set({ to: e.target.value === DEFAULT_TO ? '' : e.target.value })} className={`${sel} w-[136px]`} />
      </div>
      <div className="flex gap-1">{[['30d', 30], ['90d', 90], ['YTD', 0], ['12m', 365], ['18m', 548]].map(([l, d]) => <button key={l} onClick={() => set({ from: d === 90 ? '' : d === 0 ? '2024-01-01' : new Date(Date.parse(DEFAULT_TO) - (d as number) * 86400000).toISOString().slice(0, 10), to: '' })} className="h-7 px-2 rounded-md text-[11.5px] font-bold text-navy hover:bg-mist">{l}</button>)}</div>
      {any && <button onClick={() => router.replace(path, { scroll: false })} className="h-8 px-2.5 rounded-md text-[12.5px] text-red hover:bg-badbg">Reset filters</button>}
    </div>
  );
}

function CommandK({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(''), [i, setI] = useState(0); const router = useRouter(); const { qs } = useGF();
  const { data } = useSWR<{ results: { type: string; label: string; sub: string; href: string }[] }>(q.length > 1 ? `/api/search?q=${encodeURIComponent(q)}` : null, fetcher, { keepPreviousData: true });
  const pages = ALL.filter(p => !q || p.label.toLowerCase().includes(q.toLowerCase())).map(p => ({ type: 'Page', label: p.label, sub: 'Go to page', href: withGF(p.href, qs) }));
  const items = [...(q.length > 1 ? data?.results ?? [] : []), ...pages].slice(0, 12);
  const go = (h: string) => { onClose(); router.push(h); };
  return (
    <div className="fixed inset-0 z-[70] p-3 pt-[12vh]" role="dialog" aria-modal aria-label="Search">
      <div className="absolute inset-0 bg-[rgba(15,21,66,.35)]" onClick={onClose} />
      <div className="relative mx-auto max-w-[600px] bg-white rounded-[14px] shadow-[0_20px_60px_rgba(15,21,66,.4)] overflow-hidden card-in">
        <input autoFocus value={q} onChange={e => { setQ(e.target.value); setI(0); }} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(items.length - 1, i + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } if (e.key === 'Enter' && items[i]) go(items[i].href); if (e.key === 'Escape') onClose(); }}
          placeholder="Search job no, container, MBL/HBL, PO, client, port or page…" className="w-full h-14 px-5 text-[15px] outline-none border-b border-line" />
        <ul className="max-h-[50vh] overflow-y-auto p-1.5">{items.map((r, k) => <li key={r.type + r.href + k}><button onMouseEnter={() => setI(k)} onClick={() => go(r.href)} className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-3 ${k === i ? 'bg-mist' : ''}`}><span className="lbl !text-[10px] w-16 shrink-0">{r.type}</span><span className="min-w-0"><span className="block font-semibold text-[14px] truncate">{r.label}</span><span className="block text-[12px] text-mute truncate">{r.sub}</span></span></button></li>)}
          {q.length > 1 && !items.length && <li className="px-3 py-6 text-center text-mute text-sm">No matches</li>}</ul>
        <div className="px-4 py-2 border-t border-line text-[11.5px] text-mute flex gap-4"><span>↑↓ navigate</span><span>↵ open</span><span>esc close</span></div>
      </div>
    </div>
  );
}

function Bell() {
  const [open, setOpen] = useState(false); const { data } = useSWR<{ items: { id: string; kind: string; title: string; body: string; at: string; href: string }[] }>('/api/notifications', fetcher, { revalidateOnFocus: false });
  const [seen, setSeen] = useState(false); const n = seen ? 0 : data?.items.length ?? 0;
  const dot: Record<string, string> = { eta: '#6C7BD0', delay: '#D33A35', arrival: '#2E8B6E', roll: '#C99A1A' };
  return <div className="relative">
    <button aria-label={`Notifications${n ? `, ${n} new` : ''}`} onClick={() => { setOpen(!open); setSeen(true); }} className="relative w-9 h-9 rounded-full hover:bg-ice grid place-items-center text-navy">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0" /></svg>
      {n > 0 && <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red text-white text-[10px] font-bold grid place-items-center">{n}</span>}
    </button>
    {open && <><div className="fixed inset-0 z-30" onClick={() => setOpen(false)} /><div className="absolute right-0 z-40 mt-2 w-[min(360px,90vw)] bg-white rounded-xl border border-line shadow-[0_12px_32px_rgba(15,21,66,.22)]">
      <div className="px-4 py-3 border-b border-line font-bold text-[14px]">Notifications</div>
      <ul className="max-h-[60vh] overflow-y-auto">{data?.items.map(a => <li key={a.id}><Link href={a.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-2.5 hover:bg-ice border-b border-line last:border-0"><span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: dot[a.kind] }} /><span className="min-w-0"><span className="block text-[13px] font-semibold">{a.title}</span><span className="block text-[12px] text-mute truncate">{a.body}</span><span className="block text-[11px] text-mute">{dShort(a.at)}</span></span></Link></li>)}</ul>
    </div></>}
  </div>;
}

function UserMenu() {
  const [open, setOpen] = useState(false); const { data: meta } = useMeta(); const s = meta?.session; const [view, setView] = useState('');
  const reload = () => { const u = new URL(location.href); u.searchParams.delete('client'); u.searchParams.delete('group'); location.href = u.toString(); };
  return <div className="relative">
    <button aria-label="Account" onClick={() => setOpen(!open)} className="flex items-center gap-2 h-9 pl-1 pr-2 rounded-full hover:bg-ice">
      <span className="w-8 h-8 rounded-full bg-navy text-white text-[12px] font-bold grid place-items-center">{(s?.user ?? 'D').slice(0, 1).toUpperCase()}</span>
      <span className="hidden md:block text-left leading-tight"><span className="block text-[12.5px] font-bold max-w-[140px] truncate">{s?.user ?? '…'}</span><span className={`block text-[11px] ${s?.role === 'client' || s?.impersonating ? 'text-red' : 'text-mute'}`}>{s ? (s.role === 'admin' ? (s.impersonating ? `Admin · as ${s.client}` : 'Admin · all clients') : `Client user · ${s.client}`) : ''}</span></span>
    </button>
    {open && s && <><div className="fixed inset-0 z-30" onClick={() => setOpen(false)} /><div className="absolute right-0 z-40 mt-2 w-[300px] bg-white rounded-xl border border-line shadow-[0_12px_32px_rgba(15,21,66,.22)] p-2 text-[13px]">
      <div className="px-3 py-2"><div className="font-bold">{s.user}</div><div className="text-mute text-[12px]">Links Logistics BV · Global workspace</div>
        <span className={`inline-flex mt-1.5 h-5 px-2 rounded-full text-[11px] font-bold items-center ${s.role === 'admin' ? 'bg-mist text-navy' : 'bg-badbg text-red'}`}>{s.role === 'admin' ? 'Role: Admin' : 'Role: Client user'}</span></div>
      <div className="h-px bg-line my-1" />
      {s.role === 'admin' && <div className="px-3 py-2"><div className="lbl !text-[10.5px] mb-1.5">View as client…</div>
        <div className="flex gap-1.5"><select value={view} onChange={e => setView(e.target.value)} className="flex-1 h-8 rounded-lg border border-line px-2 text-[12.5px] min-w-0"><option value="">Choose client</option>{meta?.allClients.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
          <button disabled={!view} onClick={() => { setCookie('links_view', view); reload(); }} className="h-8 px-3 rounded-lg bg-navy text-white text-[12px] font-bold disabled:opacity-40">View</button></div>
        {s.impersonating && <button onClick={() => { setCookie('links_view', null); reload(); }} className="mt-2 w-full h-8 rounded-lg bg-badbg text-red text-[12px] font-bold">Stop viewing as {s.client}</button>}</div>}
      <div className="h-px bg-line my-1" />
      <button onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); location.href = '/login'; }} className="w-full text-left px-3 py-2 rounded-lg hover:bg-mist">Sign out</button>
    </div></>}
  </div>;
}

function Chrome({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter(); const { qs } = useGF(); const { data: meta } = useMeta();
  const [k, setK] = useState(false), [nav, setNav] = useState(false);
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setK(v => !v); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  useEffect(() => setNav(false), [path]);
  const cur = useMemo(() => ALL.find(i => path.startsWith(i.href)), [path]);
  const crumbs = [NAV.find(n => n.items.includes(cur!))?.section || 'Workspace', cur?.label ?? 'Dashboard', ...(path.split('/').length > 2 && !path.startsWith('/analytics') ? [decodeURIComponent(path.split('/')[2])] : [])];
  const warm = (t: NavItem) => { router.prefetch(t.href); if (t.api) preload(`/api/stats/${t.api}?${qs}`, fetcher); };
  const bleed = path.startsWith('/live');
  const side = (
    <nav className="p-3 space-y-4 text-[13.5px]" aria-label="Main">
      {NAV.map(sec => <div key={sec.section || 'home'}>{sec.section && <div className="lbl !text-[10.5px] px-3 mb-1 !text-[#AEB6DA]">{sec.section}</div>}
        {sec.items.filter(i => i.href !== '/clients' || meta?.session?.role !== 'client').map(i => { const on = path.startsWith(i.href); return (
          <Link key={i.href} href={withGF(i.href, qs)} onMouseEnter={() => warm(i)} onFocus={() => warm(i)} onMouseDown={e => { if (e.button === 0 && !e.metaKey && !e.ctrlKey) router.push(withGF(i.href, qs)); }}
            className={`relative flex items-center gap-3 h-9 px-3 rounded-lg transition-colors ${on ? 'bg-white/10 text-white font-bold' : 'text-[#C5CCE8] hover:bg-white/5 hover:text-white'}`}>
            {on && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-red" />}<Icon d={i.icon} />{i.label}</Link>); })}
      </div>)}
    </nav>);
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="hidden lg:flex flex-col sticky top-0 h-dvh bg-deep text-white">
        <Link href={withGF('/overview', qs)} className="h-14 flex items-center gap-2.5 px-5 border-b border-white/10"><span className="bg-white rounded-md px-1.5 py-0.5"><Image src="/linkslogo.png" alt="Links" width={52} height={26} priority className="h-[26px] w-[52px]" /></span><span className="text-[11px] text-[#AEB6DA] leading-tight">Freight<br />analytics</span></Link>
        <div className="flex-1 overflow-y-auto">{side}</div>
        <div className="p-4 text-[11px] text-[#AEB6DA] border-t border-white/10">Links Logistics BV · v2.4</div>
      </aside>
      {nav && <div className="lg:hidden fixed inset-0 z-50"><div className="absolute inset-0 bg-black/40" onClick={() => setNav(false)} /><aside className="absolute left-0 top-0 bottom-0 w-[260px] bg-deep text-white overflow-y-auto slide-in" style={{ animationName: 'none' }}>{side}</aside></div>}
      <div className="min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white">
          <div className="h-14 flex items-center gap-3 px-4 sm:px-6 border-b border-line">
            <button aria-label="Menu" onClick={() => setNav(true)} className="lg:hidden w-9 h-9 grid place-items-center rounded-lg hover:bg-ice"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2D3688" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>
            <ol className="hidden sm:flex items-center gap-1.5 text-[13px] text-mute min-w-0" aria-label="Breadcrumb">{crumbs.map((c, i) => <li key={i} className={`truncate ${i === crumbs.length - 1 ? 'text-ink font-bold' : ''}`}>{i > 0 && <span className="mr-1.5">/</span>}{c}</li>)}</ol>
            <button onClick={() => setK(true)} className="ml-auto flex items-center gap-2 h-9 w-full max-w-[340px] rounded-full bg-ice px-3.5 text-[13px] text-mute hover:ring-1 hover:ring-pale">
              <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="8" cy="8" r="6.5" /><path d="M13 13l4.5 4.5" /></svg><span className="truncate">Search jobs, containers, clients…</span><kbd className="ml-auto hidden sm:inline text-[11px] border border-line rounded px-1.5 bg-white">Ctrl K</kbd></button>
            <span className="hidden xl:flex items-center gap-1.5 text-[12px] text-mute whitespace-nowrap" title="Last ERP sync"><span className="w-2 h-2 rounded-full bg-ok live" />Synced {meta ? new Date(meta.syncedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) : '…'} UTC</span>
            <Bell /><UserMenu />
          </div>
          <FilterBar />
        </header>
        <main className={bleed ? 'flex-1' : 'flex-1 w-full max-w-[1480px] mx-auto px-4 sm:px-6 py-6'}>{children}</main>
        {!bleed && <footer className="text-center text-[12px] text-mute py-4 border-t border-line bg-white">© 2024 Links Logistics BV</footer>}
      </div>
      {k && <CommandK onClose={() => setK(false)} />}
    </div>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig value={{ fetcher, keepPreviousData: true, revalidateOnFocus: false, dedupingInterval: 60000 }}>
      <ToastHost><Suspense fallback={<div className="min-h-dvh bg-ice" />}><Chrome>{children}</Chrome></Suspense></ToastHost>
    </SWRConfig>
  );
}
