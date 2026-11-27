'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { useState } from 'react';
import { fetcher, fmt, dShort, dLong, eur, pctf, signed, useGF, withGF } from '@/lib/client';
import { Card, StatusPill, Pill, ErrorNote } from './ui';
import { Stat } from './Page';
import { ExportButton } from './Export';
import { RouteMap } from './lazy';
/* eslint-disable @typescript-eslint/no-explicit-any */
const TABS = ['Overview', 'Routing', 'Containers', 'Milestones', 'Documents', 'Charges', 'CO2', 'Notes & audit'];
export default function ShipmentFile({ job }: { job: string }) {
  const { qs } = useGF(); const [tab, setTab] = useState(0);
  const { data: s, error } = useSWR<any>(`/api/shipment/${job}`, fetcher);
  if (error) return <><Link href={withGF('/shipments', qs)} className="text-[13px] text-navy">← Shipments</Link><div className="mt-4"><ErrorNote msg={`${error.message}. It may belong to another client account.`} /></div></>;
  const NOW = Date.parse('2024-12-09T08:47:00Z');
  const prog = !s ? 0 : s.ata || s.status === 'Delivered' ? 1 : s.atd ? Math.min(0.97, (NOW - Date.parse(s.atd)) / (Date.parse(s.eta) - Date.parse(s.atd))) : 0;
  const tot = s?.charges.reduce((a: any, c: any) => ({ sell: a.sell + c.sell, buy: a.buy + c.buy }), { sell: 0, buy: 0 });
  return (
    <>
      <Link href={withGF('/shipments', qs)} className="text-[13px] text-navy hover:underline">← Shipments</Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mt-2 mb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5"><h1 className="font-[family-name:var(--font-mono)] text-[26px] sm:text-[30px]">{job}</h1>{s && <><StatusPill s={s.status} /><Pill>{s.mode} · {s.load}</Pill>{s.rolled && <Pill tone="bad">Rolled booking</Pill>}{s.ataMissing && <Pill tone="bad">ATA missing</Pill>}{s.partial && <Pill tone="ice">Partial delivery</Pill>}</>}</div>
          {s ? <p className="text-[14px] mt-1"><Link href={withGF(`/clients/${s.clientCode}`, qs)} className="font-bold text-navy hover:underline">{s.client}</Link> <span className="text-mute">({s.clientGroup}) · {s.office} office · {s.originName} → {s.destName}{s.hubName ? ` via ${s.hubName}` : ''}</span></p> : <div className="skel h-5 w-80 mt-2" />}
        </div>
        <div className="flex gap-2">{s?.status === 'In transit' && <Link href={`/live?job=${job}`} className="h-9 px-3.5 rounded-[10px] border border-navy text-navy text-[13px] font-bold grid place-items-center">Live map</Link>}
          <ExportButton title={`Job pack ${job}`} scope="job" job={job} label="Job pack" sections={['Shipments', 'Containers', 'Milestones', 'Financials', 'CO2']} preset="All fields" /></div>
      </div>
      {!s ? <div className="space-y-4"><div className="skel h-28" /><div className="skel h-72" /></div> : <>
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2.5">
          <Stat label="MBL / MAWB" value={<span className="font-[family-name:var(--font-mono)] text-[13px]">{s.mbl}</span>} /><Stat label="HBL / HAWB" value={<span className="font-[family-name:var(--font-mono)] text-[13px]">{s.hbl}</span>} />
          <Stat label="ETD / ATD" value={`${dShort(s.etd)} / ${dShort(s.atd)}`} /><Stat label="ETA / ATA" value={`${dShort(s.eta)} / ${dShort(s.ata)}`} />
          <Stat label="Transit" value={s.transit == null ? '—' : `${fmt(s.transit, 1)} d`} /><Stat label="Delay vs ETA" value={s.delay == null ? '—' : signed(s.delay, 1, ' d')} tone={s.delay > 1 ? 'bad' : s.delay != null ? 'ok' : undefined} />
          <Stat label="Revenue / margin" value={`${eur(s.revenue)} · ${pctf((100 * (s.revenue - s.cost)) / s.revenue, 0)}`} /><Stat label="CO2e" value={`${fmt(s.co2eKg)} kg`} />
        </div>
        <div className="mt-3 h-2 rounded-full bg-mist"><div className="h-full rounded-full bg-navy" style={{ width: `${prog * 100}%` }} /></div>
        <div className="flex gap-1 mt-5 border-b border-line overflow-x-auto" role="tablist">{TABS.map((t, i) => <button key={t} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={`px-3.5 pb-2.5 pt-1 -mb-px border-b-[3px] whitespace-nowrap text-[13.5px] ${tab === i ? 'border-red font-bold text-ink' : 'border-transparent text-mute hover:text-ink'}`}>{t}</button>)}</div>
        <div className="mt-4">
          {tab === 0 && <div className="grid xl:grid-cols-3 gap-4">
            <Card title="Parties"><dl className="space-y-3 text-[13px]">{[['Shipper', `${s.shipper}, ${s.shipperCity}`], ['Consignee (client)', s.consignee], ['Client code / group', `${s.clientCode} · ${s.clientGroup}`], ['Notify', s.consignee], ['Account manager', s.clientInfo?.manager], ['Handling office', `${s.office} (${s.pol})`]].map(([k, v]) => <div key={k}><dt className="lbl !text-[10.5px]">{k}</dt><dd className="font-semibold mt-0.5">{v}</dd></div>)}</dl></Card>
            <Card title="Cargo"><dl className="grid grid-cols-2 gap-3 text-[13px]">{[['Incoterm', s.incoterm], ['Order no', s.orderNo], ['Containers', s.containers.length || '—'], ['TEU', s.teu || '—'], ['Gross weight', `${fmt(s.weightKg)} kg`], ['Chargeable', `${fmt(s.chargeableKg)} kg`], ['Volume', `${fmt(s.volumeCbm, 1)} cbm`], ['Pieces / packages', `${fmt(s.pieces)} / ${fmt(s.packages)}`]].map(([k, v]) => <div key={k as string}><dt className="lbl !text-[10.5px]">{k}</dt><dd className="font-semibold mt-0.5">{v}</dd></div>)}</dl></Card>
            <Card title="Status history"><ol className="space-y-2 text-[13px]">{s.statusHistory.slice(-7).reverse().map((h: any, i: number) => <li key={i} className="flex justify-between gap-3"><span className={i === 0 ? 'font-bold' : ''}>{h.status}</span><span className="text-mute">{dLong(h.at)}</span></li>)}</ol></Card>
            <Card title="Route" className="xl:col-span-3"><RouteMap route={s.route} progress={prog} labels={[{ code: s.origin, at: s.route[0] }, ...(s.hubAt ? [{ code: s.hub, at: s.hubAt, hub: true }] : []), { code: s.dest, at: s.route[s.route.length - 1] }]} /></Card>
          </div>}
          {tab === 1 && <Card title="Routing legs"><table className="w-full text-[13px]"><thead><tr className="text-left border-b border-line">{['Leg', 'From', 'To', 'Carrier', 'Vessel / flight', 'ETD', 'ATD'].map(h => <th key={h} className="lbl !text-[11px] font-normal py-2">{h}</th>)}</tr></thead>
            <tbody>{s.legs.map((l: any, i: number) => <tr key={i} className="border-b border-line"><td className="py-2.5">{i + 1}{i ? ' · T/S' : ' · main'}</td><td className="font-[family-name:var(--font-mono)]">{l.from}</td><td className="font-[family-name:var(--font-mono)]">{l.to}</td><td>{l.carrier}</td><td>{l.vessel}</td><td>{dShort(l.etd)}</td><td>{dShort(l.atd)}</td></tr>)}</tbody></table>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mt-4"><Stat label="Pickup" value={dLong(s.pickup)} /><Stat label="Original ETD" value={dLong(s.etdOriginal)} tone={s.rolled ? 'bad' : undefined} /><Stat label="Original ETA" value={dLong(s.etaOriginal)} /><Stat label="Last delivery" value={dLong(s.lastDelivery)} /></div>
            {s.carrierUrl && <a href={s.carrierUrl} target="_blank" rel="noopener noreferrer" className="inline-block mt-4 text-[13px] text-navy font-bold hover:underline">Open carrier tracking ↗</a>}</Card>}
          {tab === 2 && <Card title={`Containers (${s.containers.length})`}>{s.containers.length ? <table className="w-full text-[13px]"><thead><tr className="text-left border-b border-line">{['Container no', 'Size', 'Gross wt', 'Seal', 'Status', 'Delivered'].map(h => <th key={h} className="lbl !text-[11px] font-normal py-2">{h}</th>)}</tr></thead>
            <tbody>{s.containers.map((c: any, i: number) => <tr key={c.no} className="border-b border-line"><td className="py-2.5 font-[family-name:var(--font-mono)]">{c.no}</td><td>{c.type}</td><td>{fmt(c.weightKg)} kg</td><td className="font-[family-name:var(--font-mono)]">SL{(Number(c.no.replace(/\D/g, '')) % 9000000 + 1000000)}</td><td><StatusPill s={s.status} /></td><td>{s.lastDelivery ? dShort(new Date(Date.parse(s.lastDelivery) - (s.partial ? (s.containers.length - 1 - i) * 2 : 0) * 864e5).toISOString()) : '—'}</td></tr>)}</tbody></table> : <p className="text-mute text-[13px]">{s.mode} shipment — reference {s.ref}, {fmt(s.pieces)} pieces.</p>}</Card>}
          {tab === 3 && <Card title="Milestones"><ol>{s.events.map((e: any, i: number) => <li key={i} className="flex gap-4 pb-4 relative"><span className={`w-3.5 h-3.5 mt-1 rounded-full border-[3px] shrink-0 z-10 ${e.done ? (e.label.startsWith('ETA') || e.label.includes('rolled') ? 'bg-red border-red' : 'bg-navy border-navy') : 'bg-white border-pale'}`} />{i < s.events.length - 1 && <span className="absolute left-[6px] top-4 bottom-0 w-0.5 bg-mist" />}<div className="flex-1 flex justify-between gap-3 text-[13.5px]"><span className={e.done ? 'font-bold' : 'text-mute'}>{e.label}</span><span className="text-mute">{dLong(e.date)} · {e.done ? 'actual' : 'planned'}</span></div></li>)}</ol></Card>}
          {tab === 4 && <Card title={`Documents (${s.documents.length})`}><ul>{s.documents.map((d: any) => <li key={d.name} className="flex items-center gap-3 py-2.5 border-b border-line last:border-0 text-[13px]"><span className={`w-9 h-9 rounded-lg grid place-items-center text-[10px] font-bold text-white ${d.name.endsWith('xlsx') ? 'bg-ok' : 'bg-red'}`}>{d.name.split('.').pop()?.toUpperCase()}</span><span className="min-w-0 flex-1"><span className="block font-semibold truncate">{d.name}</span><span className="text-[12px] text-mute">{d.type} · {dLong(d.date)} · {d.size} KB</span></span><span className="text-[12px] text-mute">Archived</span></li>)}</ul></Card>}
          {tab === 5 && <Card title="Charges & invoice"><table className="w-full text-[13px]"><thead><tr className="text-left border-b border-line">{['Charge', 'Sell (EUR)', 'Buy (EUR)', 'Margin'].map((h, i) => <th key={h} className={`lbl !text-[11px] font-normal py-2 ${i ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
            <tbody>{s.charges.map((c: any) => <tr key={c.name} className="border-b border-line"><td className="py-2">{c.name}</td><td className="text-right tabular-nums">{eur(c.sell, 2)}</td><td className="text-right tabular-nums">{eur(c.buy, 2)}</td><td className="text-right tabular-nums">{eur(c.margin, 2)}</td></tr>)}
              <tr className="font-bold bg-ice"><td className="py-2 px-1">Total</td><td className="text-right">{eur(tot.sell, 2)}</td><td className="text-right">{eur(tot.buy, 2)}</td><td className="text-right">{eur(tot.sell - tot.buy, 2)} · {pctf((100 * (tot.sell - tot.buy)) / tot.sell)}</td></tr></tbody></table>
            {s.invoice && <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mt-4"><Stat label="Invoice" value={<span className="font-[family-name:var(--font-mono)] text-[13px]">{s.invoice.no}</span>} /><Stat label="Issued / due" value={`${dShort(s.invoice.date)} / ${dShort(s.invoice.due)}`} /><Stat label="Amount" value={eur(s.invoice.amount, 2)} /><Stat label="Payment" value={s.invoice.paid ? 'Paid' : s.invoice.overdueDays ? `Overdue ${s.invoice.overdueDays} d` : 'Open'} tone={s.invoice.paid ? 'ok' : s.invoice.overdueDays ? 'bad' : undefined} /></div>}</Card>}
          {tab === 6 && <Card title="Carbon footprint"><div className="grid grid-cols-2 md:grid-cols-4 gap-2.5"><Stat label="CO2e" value={`${fmt(s.co2eKg)} kg`} /><Stat label="Distance" value={`${fmt(s.distanceKm)} km`} /><Stat label="Tonne-km" value={fmt((s.weightKg / 1000) * s.distanceKm)} /><Stat label="Factor" value={`${s.mode === 'Sea' ? '8.4' : s.mode === 'Air' ? '560' : '62'} g/t-km`} /></div><p className="text-[12.5px] text-mute mt-3">Well-to-wheel estimate per leg using GLEC-style default factors.{s.mode === 'Air' ? ` The same cargo by sea would emit roughly ${fmt((s.weightKg / 1000) * s.distanceKm * 1.25 * 8.4 / 1000)} kg.` : ''}</p></Card>}
          {tab === 7 && <div className="grid xl:grid-cols-2 gap-4"><Card title={`Notes (${s.notes.length})`}>{s.notes.length ? s.notes.map((n: any, i: number) => <div key={i} className="py-2.5 border-b border-line last:border-0 text-[13px]"><div>{n.text}</div><div className="text-[11.5px] text-mute mt-0.5">{n.user} · {dLong(n.at)}</div></div>) : <p className="text-mute text-[13px]">No notes on this job.</p>}</Card>
            <Card title="Audit log"><ol className="text-[13px]">{s.audit.map((a: any, i: number) => <li key={i} className="py-2 border-b border-line last:border-0 flex gap-3"><span className="text-mute w-24 shrink-0">{dShort(a.at)}</span><span className="min-w-0"><b>{a.action}</b> <span className="text-mute">· {a.user}</span><span className="block text-[12px] text-mute">{a.detail}</span></span></li>)}</ol></Card></div>}
        </div>
      </>}
    </>
  );
}
