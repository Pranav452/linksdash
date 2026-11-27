'use client';
import { useStats, fmt, signed, pctf, useGF, withGF } from '@/lib/client';
import { Card, Tile, ErrorNote, Pill } from '@/components/ui';
import { PageHeader, SectionTitle, BarList, Legend, Stat } from '@/components/Page';
import { Table } from '@/components/Table';
import { Gauge, VBars } from '@/components/lazy';
import { CLIENT_BY_NAME } from '@/lib/clients';
/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Env() {
  const { qs } = useGF(); const { data: d, error } = useStats<any>('sustainability'); const k = d?.kpis;
  return (
    <>
      <PageHeader title="Sustainability" sub="CO2e per leg = tonnes × km × mode factor (sea 8.4 · air 560 · road 62 g/t-km)" exportOpts={{ title: 'Carbon statement', preset: 'Sustainability', sections: ['Shipments', 'CO2'] }} />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Tile first label="Total CO2e" v={k?.total.v} dec={1} suf=" t" delta={k && signed(k.total.vsPrev, 1, '%')} good={(k?.total.vsPrev ?? 0) <= 0} py={k?.total.vsPY == null ? null : signed(k.total.vsPY, 0, '%')} loading={!k} />
        <Tile label="Avg per shipment" v={k?.perShipment} suf=" kg" loading={!k} delay={60} />
        <Tile label="Intensity" v={k?.intensity} dec={1} suf=" g/t-km" loading={!k} delay={120} />
        <Tile label="Air share of CO2e" v={k?.airShare} dec={1} suf="%" loading={!k} delay={180} />
        <Tile label="Tonne-km moved" v={k && k.tkm / 1e6} dec={2} suf=" M" loading={!k} delay={240} />
        <Tile label="Target (prev. +5%)" v={k?.target} suf=" t" loading={!k} delay={300} />
      </div>
      <div className="grid xl:grid-cols-[1fr_1.5fr] gap-4 mt-4">
        <Card title="Emissions vs target">{d ? <><Gauge value={k.total.v} target={k.target} label={fmt(k.total.v, 0)} /><div className="text-center mt-2"><Pill tone={(k.total.vsPrev ?? 0) <= 0 ? 'ok' : 'bad'}>{signed(k.total.vsPrev, 1, '%')} vs previous period</Pill></div>
          <div className="grid grid-cols-3 gap-2 mt-4">{d.summary.map((m: any) => <Stat key={m.mode} label={m.mode} value={`${fmt(m.t, 1)} t`} />)}</div></> : <div className="skel h-[360px]" />}</Card>
        <Card title="CO2 tonnes per month by mode" right={<Legend items={[['Sea', '#2D3688'], ['Air', '#D33A35'], ['Road', '#B9C2EA']]} />}>{d ? <VBars data={d.monthly} series={[{ key: 'Sea', label: 'Sea', color: '#2D3688' }, { key: 'Air', label: 'Air', color: '#D33A35' }, { key: 'Road', label: 'Road', color: '#B9C2EA' }]} stacked unit=" t" dec={1} height={340} /> : <div className="skel h-[320px]" />}</Card>
      </div>
      <Card title="CO2 summary by mode" className="mt-4"><Table rows={d?.summary} cols={[{ key: 'mode', label: 'Mode' }, { key: 'n', label: 'Shipments', align: 'right' }, { key: 't', label: 'Tonnes CO2e', align: 'right', render: r => fmt(r.t as number, 1) }, { key: 'perShipment', label: 'Avg kg / shipment', align: 'right', render: r => fmt(r.perShipment as number) }, { key: 'tkm', label: 'Tonne-km', align: 'right', render: r => fmt(r.tkm as number) }]} /></Card>
      <SectionTitle>Where emissions come from</SectionTitle>
      <div className="grid xl:grid-cols-3 gap-4">
        <Card title="Top trade lanes by carbon footprint"><BarList rows={d?.routes.map((r: any) => ({ label: <span className="font-[family-name:var(--font-mono)]">{r.lane}</span>, sub: `${r.n} shipments`, v: r.t }))} fmtv={v => `${fmt(v, 1)} t`} /></Card>
        <Card title="Emissions by origin"><BarList rows={d?.origins.slice(0, 8).map((r: any) => ({ label: r.name, sub: r.code, v: r.t }))} fmtv={v => `${fmt(v, 1)} t`} color="#6C7BD0" /></Card>
        <Card title="Emissions by status"><BarList rows={d?.status.map((r: any) => ({ label: r.name, v: r.t ?? 0 }))} fmtv={v => `${fmt(v, 1)} t`} />
          {d && <div className="mt-5 rounded-[10px] bg-okbg p-3 text-[13px]"><div className="font-bold text-ok">Mode-shift opportunity</div><p className="mt-1">Air freight in scope: <b>{fmt(d.shift.airT, 1)} t</b>. The same cargo by sea ≈ <b>{fmt(d.shift.seaAltT, 1)} t</b> — a saving of {pctf(d.shift.airT ? (100 * (d.shift.airT - d.shift.seaAltT)) / d.shift.airT : 0, 0)}.</p></div>}</Card>
      </div>
      <Card title="Total emissions per client (tonnes)" className="mt-4"><Table rows={d?.clients} href={r => withGF(`/clients/${CLIENT_BY_NAME[r.client as string]?.code}`, qs)} cols={[{ key: 'client', label: 'Client' }, { key: 'n', label: 'Shipments', align: 'right' }, { key: 't', label: 'Tonnes CO2e', align: 'right', render: r => fmt(r.t as number, 1) }, { key: 'air', label: 'of which air', align: 'right', render: r => fmt(r.air as number, 1) }, { key: 'per', label: 'kg / shipment', align: 'right', sort: r => (r.t as number) / (r.n as number), render: r => fmt((1000 * (r.t as number)) / (r.n as number)) }]} /></Card>
      <Card title="Top 10 high-emission shipments" className="mt-4"><Table rows={d?.top} href={r => withGF(`/shipments/${r.job}`, qs)} cols={[{ key: 'job', label: 'Job no', mono: true }, { key: 'orderNo', label: 'Order no', mono: true }, { key: 'client', label: 'Client' }, { key: 'lane', label: 'Route', mono: true }, { key: 'mode', label: 'Mode' }, { key: 'weight', label: 'Weight (kg)', align: 'right', render: r => fmt(r.weight as number) }, { key: 'co2', label: 'CO2 (kg)', align: 'right', render: r => <b>{fmt(r.co2 as number)}</b> }]} /></Card>
    </>
  );
}
