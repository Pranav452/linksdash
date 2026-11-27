'use client';
import useSWR, { preload } from 'swr';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { fetcher, fmt, dShort, useRange } from '@/lib/client';
import { Card, PageTitle, StatusPill, Pill, Count, ErrorNote } from './ui';

type Row = { job: string; client: string; lane: string; mode: string; status: string; carrier: string; etd: string; eta: string; teu: number; ref: string };
type List = { total: number; page: number; pages: number; rows: Row[] };

const FILTERS = [
  { key: 'mode', label: 'Mode', opts: ['Sea', 'Air', 'Road'] },
  { key: 'status', label: 'Status', opts: ['Booked', 'In transit', 'Customs', 'Delivered'] },
] as const;

export function useListParams() {
  const sp = useSearchParams(); const { range } = useRange();
  const p = { q: sp.get('q') ?? '', mode: sp.get('mode') ?? '', status: sp.get('status') ?? '', client: sp.get('client') ?? '', eta30: sp.get('eta30') ?? '', page: Number(sp.get('page')) || 1 };
  const qs = (over: Partial<typeof p> = {}) => { const o = { ...p, ...over }, u = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => { if (v && !(k === 'page' && v === 1)) u.set(k, String(v)); }); return u.toString(); };
  const api = (page = p.page) => `/api/shipments?${qs({ page })}&range=${range}`;
  return { p, qs, api, range };
}

export default function ShipmentsView({ job }: { job?: string }) {
  const router = useRouter();
  const { p, qs, api } = useListParams();
  const [text, setText] = useState(p.q);
  useEffect(() => setText(p.q), [p.q]);
  // debounce search -> URL
  useEffect(() => { if (text === p.q) return; const t = setTimeout(() => router.replace(`/shipments${job ? '/' + job : ''}?${qs({ q: text, page: 1 })}`, { scroll: false }), 250); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, error, isValidating } = useSWR<List>(api(), fetcher, { keepPreviousData: true });
  const { data: meta } = useSWR<{ clients: string[] }>('/api/meta', fetcher);
  useEffect(() => { if (data && p.page < data.pages) preload(api(p.page + 1), fetcher); }, [data, p.page]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (over: Record<string, string | number>) => router.replace(`/shipments${job ? '/' + job : ''}?${qs({ ...over, page: (over.page as number) ?? 1 })}`, { scroll: false });
  const chips = useMemo(() => [
    p.mode && { k: 'mode', label: `Mode: ${p.mode}` }, p.status && { k: 'status', label: `Status: ${p.status}` },
    p.client && { k: 'client', label: `Client: ${p.client}` }, p.eta30 && { k: 'eta30', label: 'ETA: next 30 days' },
  ].filter(Boolean) as { k: string; label: string }[], [p.mode, p.status, p.client, p.eta30]);

  return (
    <>
      <PageTitle eyebrow="03  SEARCH & FILTER" title="Find it in seconds." sub="Type a port, a client or a container. Stack filters as you go." />
      <Card className="!p-0 overflow-hidden">
        <div className="p-4 sm:p-[22px] flex flex-wrap items-center gap-3">
          <label className={`flex items-center gap-2.5 h-11 w-full sm:w-[380px] rounded-[10px] bg-ice px-3.5 border-[1.5px] ${text ? 'border-navy' : 'border-line'}`}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#7A84A8" strokeWidth="2"><circle cx="8" cy="8" r="6.5" /><path d="M13 13l4.5 4.5" strokeLinecap="round" /></svg>
            <input value={text} onChange={e => setText(e.target.value)} placeholder="Port, client, container…" className={`bg-transparent outline-none w-full text-[16px] ${text ? 'font-bold' : ''}`} />
          </label>
          {chips.map(c => (
            <button key={c.k} onClick={() => go({ [c.k]: '' })} className="pop h-8 pl-3.5 pr-3 rounded-full bg-navy text-white text-[14px] font-bold flex items-center gap-3">{c.label}<span className="text-pale font-normal text-[16px]">×</span></button>
          ))}
          <div className="flex flex-wrap gap-2">
            {FILTERS.map(f => !p[f.key] && (
              <select key={f.key} value="" onChange={e => go({ [f.key]: e.target.value })} className="h-8 rounded-full bg-mist text-navy text-[13px] font-bold px-3 outline-none cursor-pointer">
                <option value="">+ {f.label}</option>{f.opts.map(o => <option key={o}>{o}</option>)}
              </select>))}
            {!p.client && <select value="" onChange={e => go({ client: e.target.value })} className="h-8 rounded-full bg-mist text-navy text-[13px] font-bold px-3 outline-none cursor-pointer"><option value="">+ Client</option>{meta?.clients.map(c => <option key={c}>{c}</option>)}</select>}
            {!p.eta30 && <button onClick={() => go({ eta30: '1' })} className="h-8 rounded-full bg-mist text-navy text-[13px] font-bold px-3">+ ETA next 30 days</button>}
          </div>
          <div className="ml-auto text-right">
            <div className="num text-[26px] leading-none">{data ? <Count v={data.total} /> : '—'}</div>
            <div className="text-[12px] text-mute">shipments</div>
          </div>
        </div>
        {error && <div className="px-5 pb-4"><ErrorNote msg={error.message} /></div>}
        <div className={`overflow-x-auto transition-opacity ${isValidating && data ? 'opacity-60' : ''}`}>
          <table className="w-full min-w-[760px] text-[15px]">
            <thead><tr className="text-left border-y border-line">{['Job', 'Client', 'Lane', 'Mode', 'Carrier', 'ETA', 'Status'].map(h => <th key={h} className="lbl font-normal py-2.5 px-3 first:pl-[22px]">{h}</th>)}</tr></thead>
            <tbody>
              {!data && Array.from({ length: 10 }, (_, i) => <tr key={i}><td colSpan={7} className="px-[22px] py-2"><div className="skel h-8" /></td></tr>)}
              {data?.rows.map(r => (
                <tr key={r.job} onMouseEnter={() => preload(`/api/shipments/${r.job}`, fetcher)} onClick={() => router.push(`/shipments/${r.job}?${qs()}`, { scroll: false })}
                  className={`border-b border-line cursor-pointer hover:bg-ice ${r.job === job ? 'bg-mist' : ''}`}>
                  <td className="py-3 px-3 pl-[22px] font-[family-name:var(--font-mono)] whitespace-nowrap">{r.job}</td>
                  <td className="px-3 whitespace-nowrap">{r.client}</td>
                  <td className="px-3 font-[family-name:var(--font-mono)] whitespace-nowrap">{r.lane}</td>
                  <td className="px-3 text-mute">{r.mode}</td>
                  <td className="px-3 whitespace-nowrap">{r.carrier}</td>
                  <td className="px-3 whitespace-nowrap">{dShort(r.eta)}</td>
                  <td className="px-3"><StatusPill s={r.status} /></td>
                </tr>))}
            </tbody>
          </table>
          {data && !data.rows.length && <p className="text-center text-mute py-10">No shipments match. Try removing a filter.</p>}
        </div>
        {data && data.pages > 1 && (
          <div className="flex items-center justify-between gap-3 px-[22px] py-3.5 text-[14px]">
            <span className="text-mute">{fmt((data.page - 1) * 20 + 1)}–{fmt(Math.min(data.total, data.page * 20))} of {fmt(data.total)}</span>
            <div className="flex gap-2">
              <button disabled={p.page <= 1} onClick={() => go({ page: p.page - 1 })} className="h-9 px-4 rounded-full border border-line disabled:opacity-40 hover:bg-ice">Previous</button>
              <span className="h-9 px-3 grid place-items-center text-mute">{data.page} / {data.pages}</span>
              <button disabled={p.page >= data.pages} onMouseEnter={() => preload(api(p.page + 1), fetcher)} onClick={() => go({ page: p.page + 1 })} className="h-9 px-4 rounded-full bg-navy text-white disabled:opacity-40">Next</button>
            </div>
          </div>)}
      </Card>
      {job && <ShipmentPanel job={job} onClose={() => router.push(`/shipments?${qs()}`, { scroll: false })} />}
    </>
  );
}

type Full = {
  job: string; client: string; shipper: string; consignee: string; mode: string; load: string; origin: string; dest: string; hub: string | null; carrier: string; vessel: string; voyage: string;
  containers: { no: string; type: string; weightKg: number }[]; teu: number; weightKg: number; volumeCbm: number; incoterm: string; etd: string; atd: string | null; eta: string; ata: string | null;
  status: string; revenue: number; cost: number; co2eKg: number; distanceKm: number; ref: string; events: { label: string; date: string; done: boolean }[]; originName: string; destName: string;
};

function ShipmentPanel({ job, onClose }: { job: string; onClose: () => void }) {
  const { data, error } = useSWR<Full>(`/api/shipments/${job}`, fetcher, { keepPreviousData: false });
  const [tab, setTab] = useState(0);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const NOW = Date.parse('2024-12-09T08:47:00Z');
  const s = data;
  const start = s ? Date.parse(s.atd ?? s.etd) : 0, end = s ? Date.parse(s.ata ?? s.eta) : 1;
  const totalD = Math.max(1, Math.round((end - start) / 864e5)), dayN = s ? Math.max(0, Math.min(totalD, Math.ceil((NOW - start) / 864e5))) : 0;
  const prog = s ? (s.ata ? 1 : s.atd ? Math.min(0.98, (NOW - start) / (end - start)) : 0) : 0;
  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal aria-label={`Shipment ${job}`}>
      <div className="absolute inset-0 bg-[rgba(15,21,66,.28)] card-in" style={{ animationDuration: '.3s' }} onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-full sm:w-[540px] bg-white shadow-[0_0_40px_rgba(15,21,66,.3)] border-l-4 border-red overflow-y-auto" style={{ animation: 'slide-in .45s cubic-bezier(.2,.9,.2,1) both' }}>
        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-[family-name:var(--font-mono)] text-[24px] sm:text-[28px]">{job}</h2>
            <div className="flex items-center gap-2">{s && <Pill>{s.mode} · {s.load}</Pill>}<button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full hover:bg-ice text-mute text-xl">×</button></div>
          </div>
          {error && <ErrorNote msg={error.message} />}
          {!s && !error && <div className="space-y-4 mt-4"><div className="skel h-5 w-72" /><div className="skel h-40" /><div className="skel h-24" /></div>}
          {s && <>
            <p className="text-mute text-[15px] mt-1">{s.client} · {s.originName} to {s.destName}</p>
            <div className="flex gap-7 mt-6 border-b border-line text-[14px]">
              {['Overview', 'Containers', 'Events'].map((t, i) => <button key={t} onClick={() => setTab(i)} className={`pb-2.5 -mb-px border-b-[3px] transition-colors ${tab === i ? 'border-red font-bold text-ink' : 'border-transparent text-mute'}`}>{t}</button>)}
            </div>
            {tab === 0 && <>
              <div className="grid grid-cols-2 gap-x-6 gap-y-7 mt-7">
                {[['Shipper', s.shipper], ['Consignee', s.consignee], ['Incoterm', s.incoterm], ['Containers', s.containers.length ? summarize(s.containers) : s.load], ['Gross weight', `${fmt(s.weightKg)} kg`], ['Volume', `${s.volumeCbm.toFixed(1)} cbm`]].map(([a, b], i) => (
                  <div key={a} className="pop" style={{ animationDelay: `${i * 90}ms` }}><div className="lbl">{a}</div><div className="font-bold text-[17px] sm:text-[19px] mt-1.5 leading-snug">{b}</div></div>))}
              </div>
              {s.containers.length > 0 && <><div className="lbl mt-9">Containers</div>
                <div className="grid sm:grid-cols-2 gap-3 mt-3">{s.containers.slice(0, 4).map(c => (
                  <Link key={c.no} href={`/tracking?q=${encodeURIComponent(c.no)}`} className="flex items-center gap-3 rounded-[10px] bg-ice p-3.5 hover:bg-mist">
                    <span className="w-[34px] h-[34px] rounded-md bg-navy flex gap-1 justify-center items-center">{[0, 1, 2, 3].map(j => <span key={j} className="w-[3px] h-6 bg-white" />)}</span>
                    <span><span className="block font-[family-name:var(--font-mono)] text-[14px]">{c.no}</span><span className="text-[13px] text-mute">{fmt(c.weightKg)} kg · {c.type}</span></span>
                  </Link>))}</div>
                {s.containers.length > 4 && <p className="text-[13px] text-mute mt-2">+{s.containers.length - 4} more</p>}</>}
              <div className="lbl mt-9">Transit</div>
              <div className="h-2 rounded-full bg-mist mt-3"><div className="h-full rounded-full bg-navy bar-x" style={{ width: `${prog * 100}%`, animationDelay: '300ms' }} /></div>
              <div className="flex justify-between mt-3 text-[14px]"><span className="font-bold">{s.ata ? `Arrived in ${totalD} days` : s.atd ? `Day ${dayN} of ${totalD}` : `Departs ${dShort(s.etd)}`}</span><span className="text-mute">{s.ata ? `ATA ${dShort(s.ata)}` : `ETA ${dShort(s.eta)}`}</span></div>
              <div className="grid grid-cols-3 gap-3 mt-8 text-[13px]">
                <div className="rounded-[10px] bg-ice p-3"><div className="lbl">Revenue</div><div className="font-bold text-[16px] mt-1">€{fmt(s.revenue)}</div></div>
                <div className="rounded-[10px] bg-ice p-3"><div className="lbl">Margin</div><div className="font-bold text-[16px] mt-1 text-ok">{((100 * (s.revenue - s.cost)) / s.revenue).toFixed(1)}%</div></div>
                <div className="rounded-[10px] bg-ice p-3"><div className="lbl">CO2e</div><div className="font-bold text-[16px] mt-1">{fmt(s.co2eKg)} kg</div></div>
              </div>
            </>}
            {tab === 1 && <table className="w-full text-[14px] mt-5"><thead><tr className="text-left">{['Container', 'Type', 'Weight'].map(h => <th key={h} className="lbl font-normal pb-2">{h}</th>)}</tr></thead>
              <tbody>{s.containers.map(c => <tr key={c.no} className="border-t border-line"><td className="py-2.5 font-[family-name:var(--font-mono)]">{c.no}</td><td>{c.type}</td><td>{fmt(c.weightKg)} kg</td></tr>)}</tbody>
              {!s.containers.length && <tbody><tr><td className="py-3 text-mute">Reference {s.ref} — no ISO containers ({s.mode.toLowerCase()} shipment).</td></tr></tbody>}</table>}
            {tab === 2 && <ol className="mt-5">{s.events.map((e, i) => <li key={i} className="flex gap-4 pb-5 relative">
              <span className={`w-3.5 h-3.5 mt-1 rounded-full border-[3px] shrink-0 z-10 ${e.done ? 'bg-navy border-navy' : 'bg-white border-pale'}`} />
              {i < s.events.length - 1 && <span className="absolute left-[6px] top-4 bottom-0 w-0.5 bg-mist" />}
              <div><div className={`font-bold text-[15px] ${e.done ? '' : 'text-mute'}`}>{e.label}</div><div className="text-[13px] text-mute">{dShort(e.date)}{e.done ? '' : ' · planned'}</div></div></li>)}</ol>}
            <div className="mt-8 flex gap-3">
              <Link href={`/tracking?q=${encodeURIComponent(s.ref)}`} className="h-10 px-5 rounded-full bg-navy text-white text-[14px] font-bold grid place-items-center">Track on map</Link>
              <span className="h-10 px-4 grid place-items-center text-[13px] text-mute">{s.carrier} · {s.vessel} {s.voyage}</span>
            </div>
          </>}
        </div>
      </aside>
    </div>
  );
}
function summarize(c: { type: string }[]) { const m: Record<string, number> = {}; c.forEach(x => { m[x.type] = (m[x.type] ?? 0) + 1; }); return Object.entries(m).map(([t, n]) => `${n} × ${t}`).join(', '); }
