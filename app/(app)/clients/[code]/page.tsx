'use client';
import useSWR from 'swr';
import { use } from 'react';
import Link from 'next/link';
import { fetcher, fmt, pctf, eurK, signed, useGF, withGF } from '@/lib/client';
import { Card, Tile, ErrorNote, StatusPill } from '@/components/ui';
import { PageHeader, SectionTitle, BarList, Legend } from '@/components/Page';
import { Table } from '@/components/Table';
import { VBars } from '@/components/lazy';
/* eslint-disable @typescript-eslint/no-explicit-any */
export default function ClientPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params); const { qs } = useGF();
  const { data, error } = useSWR<any>(`/api/clients/${code}?${qs}`, fetcher, { keepPreviousData: true });
  const c = data?.client, o = data?.overview, l = data?.liners, co = data?.co2, f = data?.fin, k = o?.kpis;
  const scopeQs = (qs ? qs + '&' : '') + `client=${encodeURIComponent(c?.name ?? '')}`;
  return (
    <>
      <PageHeader title={c?.name ?? 'Client'} sub={c ? `${c.code} · ${c.group} · ${c.industry} · ${c.city}, ${c.country} · Account manager ${c.manager}` : ''} count={o?.n}
        exportOpts={c ? { title: `${c.code} account pack`, extra: `client=${encodeURIComponent(c.name)}`, sections: ['Shipments', 'Containers', 'Financials', 'CO2', 'Liner performance'] } : false}
        actions={c && <Link href={`/shipments?${scopeQs}`} className="h-9 px-3.5 rounded-[10px] border border-navy text-navy text-[13px] font-bold grid place-items-center">Shipments →</Link>} />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Tile first label="Shipments" v={k?.shipments.v} delta={k && signed(k.shipments.vsPrev, 1, '%')} good={(k?.shipments.vsPrev ?? 0) >= 0} loading={!k} />
        <Tile label="TEU" v={k?.teu.v} loading={!k} delay={60} /><Tile label="On-time" v={k?.onTime.v} dec={1} suf="%" loading={!k} delay={120} />
        <Tile label="Avg transit" v={k?.transit.v} dec={1} suf=" d" loading={!k} delay={180} />
        <Tile label="Revenue" v={f && f.kpis.revenue.v / 1000} dec={1} pre="€" suf=" k" loading={!f} delay={240} /><Tile label="CO2e" v={co?.kpis.total.v} dec={1} suf=" t" loading={!co} delay={300} />
      </div>
      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-4 mt-4">
        <Card title="Shipments by month and mode" right={<Legend items={[['Sea', '#2D3688'], ['Air', '#D33A35'], ['Road', '#B9C2EA']]} />}>{o ? <VBars data={o.monthly} series={[{ key: 'Sea', label: 'Sea', color: '#2D3688' }, { key: 'Air', label: 'Air', color: '#D33A35' }, { key: 'Road', label: 'Road', color: '#B9C2EA' }]} stacked /> : <div className="skel h-[280px]" />}</Card>
        <Card title="Contacts">{c?.contacts.map((p: any) => <div key={p.email} className="py-2.5 border-b border-line last:border-0"><div className="font-bold text-[14px]">{p.name}</div><div className="text-[12.5px] text-mute">{p.role} · <a className="text-navy hover:underline" href={`mailto:${p.email}`}>{p.email}</a></div></div>)}
          {c && <div className="mt-3 text-[13px] space-y-1"><div><span className="text-mute">Origins served:</span> <span className="font-[family-name:var(--font-mono)]">{c.origins.join(', ')}</span></div><div><span className="text-mute">Group:</span> {c.group}</div></div>}</Card>
      </div>
      <SectionTitle>Lanes & carriers</SectionTitle>
      <div className="grid xl:grid-cols-2 gap-4">
        <Card title="Top lanes"><Table rows={o?.lanes} cols={[{ key: 'lane', label: 'Lane', mono: true }, { key: 'mode', label: 'Mode' }, { key: 'n', label: 'Jobs', align: 'right' }, { key: 'teu', label: 'TEU', align: 'right' }, { key: 'transit', label: 'Transit', align: 'right', render: r => `${fmt(r.transit as number, 1)} d` }, { key: 'onTime', label: 'On-time', align: 'right', render: r => pctf(r.onTime as number) }]} /></Card>
        <Card title="Liners used"><Table rows={l?.carriers} cols={[{ key: 'carrier', label: 'Carrier' }, { key: 'n', label: 'Jobs', align: 'right' }, { key: 'transit', label: 'Transit', align: 'right', render: r => `${fmt(r.transit as number, 1)} d` }, { key: 'onTime', label: 'On-time', align: 'right', render: r => pctf(r.onTime as number) }, { key: 'late', label: 'Late', align: 'right' }]} /></Card>
      </div>
      <div className="grid xl:grid-cols-3 gap-4 mt-4">
        <Card title="Status"><BarList rows={o?.status.map((s: any) => ({ label: <StatusPill s={s.name} />, v: s.n }))} /></Card>
        <Card title="CO2e by lane"><BarList rows={co?.routes.slice(0, 6).map((r: any) => ({ label: <span className="font-[family-name:var(--font-mono)]">{r.lane}</span>, v: r.t }))} fmtv={v => `${fmt(v, 1)} t`} /></Card>
        <Card title="Margin by mode"><BarList rows={f?.modes.map((m: any) => ({ label: m.mode, v: m.margin ?? 0, sub: eurK(m.revenue) }))} fmtv={v => pctf(v)} /></Card>
      </div>
      <Card title="Exceptions" className="mt-4"><Table rows={o?.exceptions} href={r => withGF(`/shipments/${r.job}`, qs)} cols={[{ key: 'job', label: 'Job', mono: true }, { key: 'lane', label: 'Lane', mono: true }, { key: 'delay', label: 'Delay', align: 'right', render: r => <span className="text-red font-bold">+{fmt(r.delay as number, 1)} d</span> }, { key: 'status', label: 'Status', render: r => <StatusPill s={r.status as string} /> }]} empty="No late shipments for this client." /></Card>
    </>
  );
}
