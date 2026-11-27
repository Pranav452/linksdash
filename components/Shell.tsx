'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { preload, SWRConfig } from 'swr';
import { fetcher, Range, RangeCtx, RANGE_LABEL } from '@/lib/client';

const TABS = [
  { label: 'Overview', href: '/overview', api: 'performance' },
  { label: 'Tracking', href: '/tracking' },
  { label: 'Live map', href: '/live' },
  { label: 'Shipments', href: '/shipments' },
  { label: 'Analytics', href: '/analytics/transit', match: '/analytics', api: 'transit' },
  { label: 'Financials', href: '/financials', api: 'financials' },
  { label: 'Sustainability', href: '/sustainability', api: 'sustainability' },
  { label: 'Fleet', href: '/fleet', api: 'fleet' },
  { label: 'Reports', href: '/reports' },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter();
  const [range, setRangeS] = useState<Range>('90d');
  const [menu, setMenu] = useState<'' | 'range' | 'user'>('');
  const [q, setQ] = useState('');
  useEffect(() => { try { const r = localStorage.getItem('links.range') as Range | null; if (r && r in RANGE_LABEL) setRangeS(r); } catch {} }, []);
  const setRange = (r: Range) => { setRangeS(r); setMenu(''); try { localStorage.setItem('links.range', r); } catch {} };

  const active = TABS.findIndex(t => path.startsWith(t.match ?? t.href));
  const refs = useRef<(HTMLAnchorElement | null)[]>([]), row = useRef<HTMLDivElement>(null);
  const [ul, setUl] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => { const el = refs.current[active]; if (el) setUl({ left: el.offsetLeft, width: el.offsetWidth }); else setUl(null); };
    place(); refs.current[active]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    window.addEventListener('resize', place); return () => window.removeEventListener('resize', place);
  }, [active]);

  const warm = (t: (typeof TABS)[number]) => { router.prefetch(t.href); if (t.api) preload(`/api/stats/${t.api}?range=${range}`, fetcher); };
  function search(e: React.FormEvent) {
    e.preventDefault(); const v = q.trim(); if (!v) return;
    const isRef = /^[A-Z]{4}\s?\d{6}\s?\d$/i.test(v) || /^\d{3}-\d{8}$/.test(v);
    router.push(isRef ? `/tracking?q=${encodeURIComponent(v)}` : `/shipments?q=${encodeURIComponent(v)}`);
  }
  const signOut = () => { document.cookie = 'links_demo=; path=/; max-age=0'; location.href = '/login'; };

  return (
    <SWRConfig value={{ fetcher, keepPreviousData: true, revalidateOnFocus: false, dedupingInterval: 60000 }}>
      <RangeCtx.Provider value={{ range, setRange }}>
        <div className="min-h-dvh flex flex-col">
          <header className="bg-white border-b border-line sticky top-0 z-30">
            <div className="h-16 flex items-center gap-3 sm:gap-4 px-4 sm:px-6 border-b border-line">
              <Link href="/overview" className="shrink-0"><Image src="/linkslogo.png" alt="Links" width={78} height={32} priority className="h-8 w-auto" /></Link>
              <span className="hidden md:block w-px h-7 bg-line" />
              <span className="hidden md:block text-[14px] text-mute whitespace-nowrap">Global workspace</span>
              <form onSubmit={search} className="flex-1 flex justify-center min-w-0">
                <label className="flex items-center gap-2.5 h-[38px] w-full max-w-[460px] rounded-full bg-ice px-4 focus-within:ring-2 focus-within:ring-pale">
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#7A84A8" strokeWidth="2"><circle cx="8" cy="8" r="6.5" /><path d="M13 13l4.5 4.5" strokeLinecap="round" /></svg>
                  <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search shipments, containers, ports" className="bg-transparent outline-none text-[15px] w-full min-w-0 placeholder:text-mute font-[family-name:var(--font-mono)] placeholder:font-[family-name:var(--font-sans)]" />
                </label>
              </form>
              <div className="relative shrink-0">
                <button onClick={() => setMenu(menu === 'range' ? '' : 'range')} className="h-[26px] px-[11px] rounded-full bg-mist text-navy text-[12px] sm:text-[13px] font-bold whitespace-nowrap">{RANGE_LABEL[range]}</button>
                {menu === 'range' && (
                  <div className="absolute right-0 mt-2 w-44 bg-white rounded-xl shadow-[0_8px_24px_rgba(15,21,66,.2)] p-1.5 z-40">
                    {(Object.keys(RANGE_LABEL) as Range[]).map(r => <button key={r} onClick={() => setRange(r)} className={`w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-mist ${r === range ? 'font-bold text-navy' : ''}`}>{RANGE_LABEL[r]}</button>)}
                  </div>
                )}
              </div>
              <div className="relative shrink-0">
                <button aria-label="Account" onClick={() => setMenu(menu === 'user' ? '' : 'user')} className="w-[34px] h-[34px] rounded-full bg-navy grid place-items-center">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="#fff"><circle cx="10" cy="7" r="3.6" /><path d="M3.5 18a6.5 6.5 0 0113 0z" /></svg>
                </button>
                {menu === 'user' && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-[0_8px_24px_rgba(15,21,66,.2)] p-1.5 z-40 text-sm">
                    <div className="px-3 py-2 text-mute">Demo user</div>
                    <button onClick={signOut} className="w-full text-left px-3 py-2 rounded-lg hover:bg-mist">Sign out</button>
                  </div>
                )}
              </div>
            </div>
            <nav ref={row} className="relative h-12 flex items-end gap-[34px] px-4 sm:px-6 overflow-x-auto [scrollbar-width:none]">
              {TABS.map((t, i) => (
                <Link key={t.href} href={t.href} ref={el => { refs.current[i] = el; }} onMouseEnter={() => warm(t)} onFocus={() => warm(t)}
                  onMouseDown={e => { if (e.button === 0 && !e.metaKey && !e.ctrlKey) router.push(t.href); }}
                  className={`pb-3.5 text-[15px] whitespace-nowrap transition-colors ${i === active ? 'font-bold text-ink' : 'text-mute hover:text-ink'}`}>{t.label}</Link>
              ))}
              {ul && <span className="absolute bottom-0 h-[3px] rounded-full bg-red transition-[left,width] duration-300 ease-[cubic-bezier(.2,.8,.2,1)]" style={{ left: ul.left, width: ul.width }} />}
            </nav>
          </header>
          {menu && <div className="fixed inset-0 z-20" onClick={() => setMenu('')} />}
          {path.startsWith('/live') ? <main className="flex-1 w-full">{children}</main> : <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-6">{children}</main>}
          <footer className="text-center text-[12px] text-mute py-5 border-t border-line bg-white">Demo environment — sample data · Links</footer>
        </div>
      </RangeCtx.Provider>
    </SWRConfig>
  );
}
