'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { fetcher } from '@/lib/client';
import { useBF, withQS } from '@/lib/bajaj/client';
import { ErrorNote } from '@/components/ui';
import { useToast } from '@/components/Export';
import { BStatus } from '@/components/bajaj/bits';
import { ModelArt } from '@/components/bajaj/ModelArt';
import type { WOFileData } from '@/lib/bajaj/woFile';
import { FlagIcon, CopyBtn, ToOrder, dShort, fmt, unitKind } from './parts';
import { OverviewTab } from './OverviewTab';
import { MilestonesTab } from './MilestonesTab';
import { RoutingTab } from './RoutingTab';
import { ContainersTab } from './ContainersTab';
import { BufferTab } from './BufferTab';
import { DocumentsTab } from './DocumentsTab';
import { Co2Tab } from './Co2Tab';

export type F = WOFileData;
const TABS = [['overview', 'Overview'], ['milestones', 'Milestones'], ['routing', 'Routing'], ['containers', 'Containers'], ['buffer', 'Charges'], ['documents', 'Documents'], ['co2', 'CO2'] ] as const;
type TabKey = (typeof TABS)[number][0];

/** keeps the file header pinned directly under the (variable-height) workspace header */
function useStickyTop() {
  const [top, setTop] = useState(0);
  useEffect(() => {
    const h = document.querySelector('header.sticky') as HTMLElement | null; if (!h) return;
    const set = () => setTop(h.getBoundingClientRect().height); set();
    const ro = new ResizeObserver(set); ro.observe(h); return () => ro.disconnect();
  }, []);
  return top;
}
function useStuck(ref: React.RefObject<HTMLElement | null>, top: number) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const el = ref.current; if (el) setStuck(el.getBoundingClientRect().top < top - 1); }); };
    on(); window.addEventListener('scroll', on, { passive: true }); return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, [ref, top]);
  return stuck;
}

function Actions({ f, compact }: { f: F; compact: boolean }) {
  const { push, update } = useToast();
  const [busy, setBusy] = useState(false);
  const enc = encodeURIComponent(f.wo);
  async function exportWO() {
    setBusy(true); const id = push({ title: `Preparing WO ${f.wo}…`, body: 'Building the work-order pack', progress: true });
    try {
      const r = await fetch(`/api/bajaj/wo/${enc}/export`); if (!r.ok) throw new Error();
      const blob = await r.blob(), name = r.headers.get('X-File-Name') || `Bajaj_Auto_WO_${f.wo}.xlsx`;
      const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000);
      update(id, { title: `Downloaded ${name}`, body: `Summary, milestones, legs, containers${f.erp?.billed?.invoices.length ? ', freight invoices' : ''}${f.buffer.length ? ', buffer' : ''}${f.charges.length ? ', detention' : ''} sheets`, tone: 'ok', progress: false });
    } catch { update(id, { title: 'Export failed', body: 'Please try again', tone: 'bad', progress: false }); }
    setBusy(false);
  }
  const ghost = `h-9 rounded-[10px] border border-line bg-white text-navy text-[13px] font-bold inline-flex items-center gap-2 hover:border-pale ${compact ? 'px-2.5' : 'px-3.5'}`;
  return <div className="flex items-center gap-2 shrink-0">
    <CopyLink compact={compact} cls={ghost} />
    {f.status === 'In transit' && f.lane && <Link href={`/bajaj/live?wo=${enc}`} className={ghost} title="Open this work order on the live map">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="8" cy="8" r="6.2" /><path d="M1.8 8h12.4M8 1.8c2 2.2 2 10.2 0 12.4M8 1.8c-2 2.2-2 10.2 0 12.4" /></svg>{!compact && 'Live map'}</Link>}
    <button onClick={exportWO} disabled={busy} className={`h-9 rounded-[10px] bg-navy hover:bg-ink text-white text-[13px] font-bold inline-flex items-center gap-2 disabled:opacity-60 ${compact ? 'px-2.5' : 'px-3.5'}`} title="Download this work order as an Excel pack">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 13.5h11" /></svg>{!compact && 'Export WO'}</button>
  </div>;
}
function CopyLink({ compact, cls }: { compact: boolean; cls: string }) {
  const [ok, setOk] = useState(false);
  return <button className={cls} title="Copy a link to this work order" onClick={async () => { try { await navigator.clipboard.writeText(location.href); setOk(true); setTimeout(() => setOk(false), 1600); } catch { /* blocked */ } }}>
    {ok ? <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
      : <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6.6 9.4a3 3 0 0 0 4.2 0l2.3-2.3a3 3 0 0 0-4.2-4.2l-.9.9M9.4 6.6a3 3 0 0 0-4.2 0L2.9 8.9a3 3 0 0 0 4.2 4.2l.9-.9" /></svg>}
    {!compact && (ok ? 'Copied' : 'Copy link')}</button>;
}

function Progress({ f, stuck }: { f: F; stuck: boolean }) {
  const n = f.stages.length;
  return <div className={stuck ? 'mt-2' : 'mt-4'}>
    <div className="relative h-2 rounded-full bg-mist" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(f.progress * 100)} aria-label="Work-order progress">
      <div className="absolute inset-y-0 left-0 rounded-full bg-navy transition-[width] duration-700" style={{ width: `${f.progress * 100}%` }} />
      {f.stages.map((s, i) => <span key={s.label} className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full border-2 border-white ${s.done ? (s.est ? 'bg-[#E0A030]' : 'bg-navy') : 'bg-pale'}`} style={{ left: `${(i / (n - 1)) * 100}%` }} />)}
    </div>
    {!stuck && <div className="grid mt-2 text-[11.5px]" style={{ gridTemplateColumns: `repeat(${n}, minmax(0,1fr))` }}>
      {f.stages.map((s, i) => <div key={s.label} className={`min-w-0 ${i === 0 ? 'text-left' : i === n - 1 ? 'text-right' : 'text-center'}`}>
        <div className={`truncate ${s.done ? 'font-bold text-ink' : 'text-mute'}`}>{s.label}</div>
        <div className="text-mute tabular-nums truncate">{s.date ? `${!s.done ? (s.label === 'Arrived' ? 'ETA ' : s.label === 'Departed' ? 'ETD ' : 'plan ') : ''}${dShort(s.date)}` : '—'}{s.est && s.date ? ' est.' : ''}</div></div>)}
    </div>}
  </div>;
}

export default function WOFile({ wo }: { wo: string }) {
  const no = decodeURIComponent(wo);
  const { data: f, error } = useSWR<F>(`/api/bajaj/wo/${encodeURIComponent(no)}`, fetcher, { revalidateOnFocus: false });
  const { qs } = useBF(); const sp = useSearchParams(); const router = useRouter(); const path = usePathname();
  const tab = (TABS.find(t => t[0] === sp.get('t'))?.[0] ?? 'overview') as TabKey;
  const setTab = (t: TabKey) => { const p = new URLSearchParams(sp.toString()); if (t === 'overview') p.delete('t'); else p.set('t', t); const s = p.toString(); router.replace(s ? `${path}?${s}` : path, { scroll: false }); };
  const top = useStickyTop(); const sentinel = useRef<HTMLDivElement>(null); const stuck = useStuck(sentinel, top);
  const back = <Link href={withQS('/bajaj/work-orders', qs)} className="text-[13px] text-navy hover:underline">← Work orders</Link>;
  if (error) return <>{back}<div className="mt-4"><ErrorNote msg={String(error.message)} /></div></>;
  if (!f) return <WOFileSkeleton back={back} />;
  const ln = f.lane;
  const count = (k: TabKey) => k === 'containers' ? f.nContainers : k === 'buffer' ? f.buffer.length + f.charges.length + (f.erp?.billed?.invoices.length ?? 0) : null;
  return <div>
    {back}
    <div ref={sentinel} className="h-0" />
    <div className={`sticky z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 transition-[padding,background-color,box-shadow] ${stuck ? 'bg-white/95 backdrop-blur pt-2.5 shadow-[0_6px_18px_rgba(22,28,70,.08)]' : 'bg-ice pt-2'}`} style={{ top }}>
      <div className={`flex justify-between gap-x-4 gap-y-3 ${stuck ? 'flex-nowrap items-center' : 'flex-wrap items-start'}`}>
        <div className={`flex items-center gap-4 min-w-0 grow ${stuck ? 'basis-0' : 'basis-[560px]'}`}>
          {!stuck && <div className="hidden sm:grid w-[104px] h-[68px] rounded-xl bg-white border border-line place-items-center shrink-0"><ModelArt model={f.model ?? f.veh ?? ''} kind={unitKind(f.category, f.familyKey)} className="w-[88px] h-auto" /></div>}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className={`font-[family-name:var(--font-mono)] font-bold leading-tight ${stuck ? 'text-[20px]' : 'text-[26px] sm:text-[30px]'}`}>{f.wo}</h1>
              <CopyBtn text={f.wo} label="work-order number" />
              <BStatus s={f.status} est={f.statusEst} />
              {f.haz && <span title="Hazardous cargo (HAZ = YES on the sheet)" className="inline-flex items-center h-[23px] px-2.5 rounded-full bg-badbg text-red text-[12px] font-bold">HAZ</span>}
              {!stuck && <span className="inline-flex items-center h-[23px] px-2.5 rounded-full bg-mist text-navy text-[12px] font-bold">{f.tab}</span>}
            </div>
            <div className={`flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px] ${stuck ? 'hidden sm:flex mt-0.5' : 'flex mt-1'}`}>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><FlagIcon country="India" /><b>Nhava Sheva</b>{f.polGate && <span className="text-mute">{f.polGate}</span>}</span>
              <span className="text-mute" aria-hidden>→</span>
              {ln ? <span className="inline-flex items-center gap-1.5 whitespace-nowrap min-w-0"><FlagIcon country={ln.country} /><b className="truncate">{ln.name}</b><span className="text-mute">{ln.country}</span></span>
                : <b className="truncate" title="Discharge port as written on the sheet">{f.portRaw ?? 'Port not on sheet'}</b>}
              {f.country && (!ln || ln.country !== f.country) && <span className="text-mute whitespace-nowrap inline-flex items-center gap-1.5">{ln ? 'for ' : 'destination '}<FlagIcon country={f.country} />{f.country}</span>}
              {ln?.hubName && <span className="text-mute whitespace-nowrap">via {ln.hubName}</span>}
              {f.party && <span className="inline-flex items-center gap-1.5 min-w-0 max-w-full"><span className="text-mute" aria-hidden>·</span><FlagIcon country={f.party.country} />
                <b className="truncate max-w-[300px]" title={[f.party.name, f.party.city, f.party.country].filter(Boolean).join(', ')}>{f.party.name}</b>{f.party.toOrder && !stuck && <ToOrder />}</span>}
            </div>
            {!stuck && <div className="text-[12.5px] text-mute mt-0.5 truncate">{(() => { const vv = [f.vessel, f.voyage].filter(Boolean).join(' '), mm = f.model ?? f.veh; const miss = [!f.line && 'line', !vv && 'vessel', !mm && 'model'].filter(Boolean) as string[];
                const have = [f.line, vv, mm, f.qty != null ? `${fmt(f.qty)} ${f.category === 'parts' ? 'pcs' : 'units'}` : null].filter(Boolean);
                return [...have, miss.length ? `${miss.join(miss.length > 2 ? ', ' : ' and ').replace(/, (?=[^,]*$)/, ' and ').replace(/^./, c => c.toUpperCase())} not on the sheet yet` : null].filter(Boolean).join(' · '); })()}</div>}
          </div>
        </div>
        <Actions f={f} compact={stuck} />
      </div>
      <Progress f={f} stuck={stuck} />
      <div className="flex gap-1 mt-3 border-b border-line overflow-x-auto [scrollbar-width:none] -mx-1 px-1" role="tablist" aria-label="Work-order sections">
        {TABS.map(([k, label]) => { const c = count(k); return <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
          className={`px-3 pb-2.5 pt-1 -mb-px border-b-[3px] whitespace-nowrap text-[13.5px] inline-flex items-center gap-1.5 ${tab === k ? 'border-red font-bold text-ink' : 'border-transparent text-mute hover:text-ink'}`}>{label}
          {c ? <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10.5px] font-bold grid place-items-center ${tab === k ? 'bg-navy text-white' : 'bg-mist text-navy'}`}>{c}</span> : null}</button>; })}
      </div>
    </div>
    <div className="mt-5" role="tabpanel">
      {tab === 'overview' && <OverviewTab f={f} go={setTab} />}
      {tab === 'milestones' && <MilestonesTab f={f} />}
      {tab === 'routing' && <RoutingTab f={f} />}
      {tab === 'containers' && <ContainersTab f={f} />}
      {tab === 'buffer' && <BufferTab f={f} />}
      {tab === 'documents' && <DocumentsTab f={f} />}
      {tab === 'co2' && <Co2Tab f={f} />}
    </div>
  </div>;
}

export function WOFileSkeleton({ back }: { back?: React.ReactNode }) {
  return <div>{back ?? <div className="skel h-4 w-24" />}
    <div className="flex items-center gap-4 mt-3"><div className="skel w-[104px] h-[68px] rounded-xl hidden sm:block" /><div><div className="skel h-8 w-56" /><div className="skel h-4 w-80 mt-2" /></div></div>
    <div className="skel h-2 w-full mt-5" /><div className="skel h-8 w-full mt-6" />
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mt-5">{Array.from({ length: 6 }, (_, i) => <div key={i} className="bg-white rounded-[14px] border border-line p-4 h-[118px]"><div className="skel h-3 w-20" /><div className="skel h-7 w-24 mt-4" /></div>)}</div>
    <div className="grid xl:grid-cols-3 gap-4 mt-4"><div className="bg-white rounded-[14px] border border-line p-5 xl:col-span-2"><div className="skel h-4 w-40" /><div className="skel h-[340px] w-full mt-4" /></div><div className="bg-white rounded-[14px] border border-line p-5"><div className="skel h-4 w-32" /><div className="skel h-[340px] w-full mt-4" /></div></div>
  </div>;
}
