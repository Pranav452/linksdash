'use client';
import { useStats, fmt, pctf, signed, useGF, withGF } from '@/lib/client';
import { Card, Tile, ErrorNote } from '@/components/ui';
import { PageHeader, SectionTitle, BarList, Legend } from '@/components/Page';
import { Table } from '@/components/Table';
import { VBars } from '@/components/lazy';
/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Trans() {
  const { qs } = useGF(); const { data: d, error } = useStats<any>('transshipment');
  const tot = d ? d.direct + d.trans || 1 : 1, dp = d ? Math.round((100 * d.direct) / tot) : 0;
  return (
    <>
      <PageHeader title="Transshipment" sub="Direct calls vs hub transshipment, and what the stop costs in days" exportOpts={{ title: 'Transshipment', sections: ['Shipments', 'Milestones'] }} />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Tile first label="Direct sailings" v={d?.direct} loading={!d} /><Tile label="Transshipped" v={d?.trans} loading={!d} delay={60} />
        <Tile label="Avg transit direct" v={d?.avgDirect} dec={1} suf=" d" loading={!d} delay={120} /><Tile label="Avg transit via hub" v={d?.avgHub} dec={1} suf=" d" loading={!d} delay={180} />
        <Tile label="Days added by stop" v={d?.added} dec={1} suf=" d" loading={!d} delay={240} /><Tile label="On-time direct / T/S" v={d?.onTimeDirect} dec={1} suf="%" sub={d ? `T/S ${pctf(d.onTimeTs)}` : ''} loading={!d} delay={300} />
      </div>
      <Card title="Direct vs transshipped · sea shipments" className="mt-4">{d ? <>
        <div className="flex h-14 rounded-[10px] overflow-hidden text-white font-bold text-[16px] sm:text-[19px]"><div className="bg-navy flex items-center px-4 bar-x whitespace-nowrap" style={{ width: `${dp}%` }}>Direct {dp}%</div><div className="bg-red flex items-center justify-end px-4 flex-1 whitespace-nowrap">{100 - dp}% Transshipped</div></div>
        <div className="flex justify-between text-[13px] text-mute mt-2"><span>{fmt(d.direct)} shipments</span><span>{fmt(d.trans)} shipments</span></div></> : <div className="skel h-20" />}</Card>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Top transshipment hubs"><BarList rows={d?.hubs.map((h: any) => ({ label: h.name, sub: `${h.code} · ${pctf(h.onTime)} on-time · ${fmt(h.transit, 1)} d`, v: h.n }))} color="#B9C2EA" /></Card>
        <Card title="Monthly direct vs transshipped" right={<Legend items={[['Direct', '#2D3688'], ['T/S', '#D33A35']]} />}>{d ? <VBars data={d.monthly} series={[{ key: 'direct', label: 'Direct', color: '#2D3688' }, { key: 'ts', label: 'Transshipped', color: '#D33A35' }]} stacked height={280} /> : <div className="skel h-[260px]" />}</Card>
      </div>
      <SectionTitle>Transshipped by carrier & lane</SectionTitle>
      <div className="grid xl:grid-cols-2 gap-4">
        <Card title="Transshipped by carrier"><Table rows={d?.byCarrier} href={r => withGF(`/shipments?carrier=${encodeURIComponent(r.carrier as string)}&flag=ts`, qs)} cols={[{ key: 'carrier', label: 'Carrier' }, { key: 'direct', label: 'Direct', align: 'right' }, { key: 'ts', label: 'T/S', align: 'right' }, { key: 'share', label: 'T/S share', align: 'right', render: r => pctf(r.share as number) }]} /></Card>
        <Card title="Top transshipped lanes"><Table rows={d?.lanes} href={r => withGF(`/shipments?lane=${encodeURIComponent(r.lane as string)}&flag=ts`, qs)} cols={[{ key: 'lane', label: 'Lane', mono: true }, { key: 'hubs', label: 'Hubs', mono: true }, { key: 'ts', label: 'T/S', align: 'right' }, { key: 'direct', label: 'Direct', align: 'right' }, { key: 'avgDirect', label: 'Direct d', align: 'right', render: r => fmt(r.avgDirect as number, 1) }, { key: 'avgTs', label: 'T/S d', align: 'right', render: r => fmt(r.avgTs as number, 1) }, { key: 'gap', label: 'Penalty', align: 'right', sort: r => (r.avgTs as number) - (r.avgDirect as number), render: r => (r.avgDirect != null && r.avgTs != null ? <span className="text-red font-bold">{signed((r.avgTs as number) - (r.avgDirect as number), 1, ' d')}</span> : '—') }]} /></Card>
      </div>
    </>
  );
}
