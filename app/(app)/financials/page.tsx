'use client';
import Link from 'next/link';
import useSWR from 'swr';
import { useState } from 'react';
import { useStats, signed, fmt, pctf, eur, eurK, dShort, useGF, withGF, fetcher } from '@/lib/client';
import { Card, Tile, ErrorNote, Pill } from '@/components/ui';
import { PageHeader, SectionTitle, BarList, Legend } from '@/components/Page';
import { Table } from '@/components/Table';
import { Lines, VBars } from '@/components/lazy';
import { CLIENT_BY_NAME } from '@/lib/clients';
/* eslint-disable @typescript-eslint/no-explicit-any */
type K = { v: number; vsPrev: number | null; vsPY?: number | null };
const dl = (k?: K) => (k?.vsPrev == null ? null : signed(k.vsPrev, 1, '%'));
const py = (k?: K) => (k?.vsPY == null ? null : signed(k.vsPY, 0, '%'));
export default function Fin() {
  const { qs } = useGF(); const { data: f, error } = useStats<any>('financials'); const k = f?.kpis;
  const [inv, setInv] = useState(1);
  const { data: invs } = useSWR<any>(`/api/grid?${qs}&sort=revenue&dir=desc&page=${inv}`, fetcher, { keepPreviousData: true });
  const big = (k?.revenue.v ?? 0) >= 1e6, div = big ? 1e6 : 1e3, u = big ? ' M' : ' k';
  return (
    <>
      <PageHeader title="Financials" sub="Revenue, cost and gross profit from job costing (EUR)" exportOpts={{ title: 'Financials', preset: 'Finance', sections: ['Shipments', 'Financials'] }} />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Tile first label="Revenue" v={k && k.revenue.v / div} dec={2} pre="€" suf={u} delta={dl(k?.revenue)} good={(k?.revenue.vsPrev ?? 0) >= 0} py={py(k?.revenue)} loading={!k} />
        <Tile label="Cost" v={k && k.cost.v / div} dec={2} pre="€" suf={u} delta={dl(k?.cost)} good={(k?.cost.vsPrev ?? 0) <= (k?.revenue.vsPrev ?? 0)} loading={!k} delay={60} />
        <Tile label="Gross profit" v={k && k.profit.v / div} dec={2} pre="€" suf={u} delta={dl(k?.profit)} good={(k?.profit.vsPrev ?? 0) >= 0} py={py(k?.profit)} loading={!k} delay={120} />
        <Tile label="Gross margin" v={k?.margin.v} dec={1} suf="%" delta={k && signed(k.margin.vsPrev, 1, ' pt')} good={(k?.margin.vsPrev ?? 0) >= 0} loading={!k} delay={180} />
        <Tile label="Profit per shipment" v={k?.perShipment.v} pre="€" delta={dl(k?.perShipment)} good={(k?.perShipment.vsPrev ?? 0) >= 0} loading={!k} delay={240} />
        <Tile label="Open receivables" v={k && k.openAR.v / 1000} dec={1} pre="€" suf=" k" sub={k ? `${k.openAR.n} invoices` : ''} loading={!k} delay={300} />
      </div>
      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-4 mt-4">
        <Card title="Revenue vs cost · € k per month" right={<Legend items={[['Revenue', '#2D3688'], ['Cost', '#6C7BD0']]} />}>{f ? <VBars data={f.monthly} series={[{ key: 'rev', label: 'Revenue €k', color: '#2D3688' }, { key: 'cost', label: 'Cost €k', color: '#B9C2EA' }]} /> : <div className="skel h-[280px]" />}</Card>
        <Card title="Gross margin % trend">{f ? <Lines data={f.monthly} series={[{ key: 'margin', label: 'Margin', color: '#2E8B6E' }]} unit="%" area /> : <div className="skel h-[280px]" />}</Card>
      </div>
      <div className="grid xl:grid-cols-3 gap-4 mt-4">
        <Card title="Margin by client"><BarList rows={f?.clients.slice(0, 8).map((c: any) => ({ label: c.client, v: c.margin ?? 0, sub: eurK(c.revenue) }))} fmtv={v => pctf(v)} href={i => withGF(`/clients/${CLIENT_BY_NAME[f.clients[i].client]?.code}`, qs)} /></Card>
        <Card title="Revenue by mode"><BarList rows={f?.modes.map((m: any) => ({ label: m.mode, v: m.revenue, sub: `${pctf(m.margin)} margin · ${m.n} jobs` }))} fmtv={eurK} /></Card>
        <Card title="Revenue by office"><BarList rows={f?.offices.map((m: any) => ({ label: m.office, v: m.revenue, sub: `${pctf(m.margin)} margin` }))} fmtv={eurK} /></Card>
      </div>
      <SectionTitle sub="all clients in scope · click for profile">Client P&L</SectionTitle>
      <Card><Table rows={f?.clients} href={r => withGF(`/clients/${CLIENT_BY_NAME[r.client as string]?.code}`, qs)} cols={[{ key: 'client', label: 'Client' }, { key: 'group', label: 'Group' }, { key: 'n', label: 'Jobs', align: 'right' }, { key: 'revenue', label: 'Revenue', align: 'right', render: r => eur(r.revenue as number) }, { key: 'cost', label: 'Cost', align: 'right', render: r => eur(r.cost as number) }, { key: 'profit', label: 'Profit', align: 'right', render: r => eur(r.profit as number) }, { key: 'margin', label: 'Margin', align: 'right', render: r => pctf(r.margin as number) }, { key: 'perShipment', label: '€/job', align: 'right', render: r => eur(r.perShipment as number) }]} /></Card>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Charge breakdown · sell vs buy"><Table rows={f?.charges} cols={[{ key: 'name', label: 'Charge' }, { key: 'sell', label: 'Sell', align: 'right', render: r => eur(r.sell as number) }, { key: 'buy', label: 'Buy', align: 'right', render: r => eur(r.buy as number) }, { key: 'margin', label: 'Margin', align: 'right', render: r => eur(r.margin as number) }, { key: 'pct', label: 'Margin %', align: 'right', sort: r => (r.margin as number) / (r.sell as number), render: r => pctf((100 * (r.margin as number)) / (r.sell as number)) }]} /></Card>
        <Card title="Receivables aging"><BarList rows={f?.aging.map((a: any) => ({ label: a.name, v: a.amount, sub: `${a.n} invoices` }))} fmtv={eurK} first="#2E8B6E" />
          <div className="lbl mt-5 mb-2">Low-margin jobs (&lt; 8%)</div>
          <Table rows={f?.lowMargin} pageSize={5} href={r => withGF(`/shipments/${r.job}`, qs)} cols={[{ key: 'job', label: 'Job', mono: true }, { key: 'client', label: 'Client' }, { key: 'revenue', label: 'Revenue', align: 'right', render: r => eur(r.revenue as number) }, { key: 'margin', label: 'Margin', align: 'right', render: r => <span className="text-red font-bold">{pctf(r.margin as number)}</span> }]} /></Card>
      </div>
      <Card title="Revenue by lane (top 12)" className="mt-4"><Table rows={f?.lanes} pageSize={12} cols={[{ key: 'lane', label: 'Lane', mono: true }, { key: 'n', label: 'Jobs', align: 'right' }, { key: 'revenue', label: 'Revenue', align: 'right', render: r => eur(r.revenue as number) }, { key: 'profit', label: 'Profit', align: 'right', render: r => eur(r.profit as number) }, { key: 'margin', label: 'Margin', align: 'right', render: r => pctf(r.margin as number) }, { key: 'perTeu', label: '€ / TEU', align: 'right', render: r => eur(r.perTeu as number) }]} /></Card>
      <SectionTitle sub="server-paginated · highest value first">Jobs & invoices</SectionTitle>
      <Card>
        <div className="overflow-x-auto"><table className="w-full text-[13px] min-w-[720px]"><thead><tr className="border-b border-line text-left">{['Job', 'Client', 'Office', 'Mode', 'ETD', 'Revenue', 'Profit', 'Margin', 'Status'].map(h => <th key={h} className="lbl !text-[11px] font-normal py-2 px-2 first:pl-0">{h}</th>)}</tr></thead>
          <tbody>{invs?.rows.map((r: any) => <tr key={r.job} className="border-b border-line hover:bg-ice"><td className="py-2 font-[family-name:var(--font-mono)]"><Link className="text-navy hover:underline" href={withGF(`/shipments/${r.job}`, qs)}>{r.job}</Link></td><td className="px-2">{r.client}</td><td className="px-2">{r.office}</td><td className="px-2">{r.mode}</td><td className="px-2">{dShort(r.etd)}</td><td className="px-2 text-right tabular-nums">{eur(r.revenue)}</td><td className="px-2 text-right tabular-nums">{eur(r.margin)}</td><td className="px-2 text-right">{pctf((100 * r.margin) / r.revenue)}</td><td className="px-2"><Pill tone={r.status === 'Delivered' ? 'ok' : 'mist'}>{r.status}</Pill></td></tr>)}</tbody></table></div>
        {invs && <div className="flex justify-between items-center pt-3 text-[12px] text-mute"><span>{fmt(invs.total)} jobs</span><div className="flex gap-1.5 items-center"><button disabled={inv <= 1} onClick={() => setInv(inv - 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40">‹</button>{inv} / {invs.pages}<button disabled={inv >= invs.pages} onClick={() => setInv(inv + 1)} className="h-7 px-2.5 rounded-md border border-line disabled:opacity-40">›</button></div></div>}
      </Card>
    </>
  );
}
