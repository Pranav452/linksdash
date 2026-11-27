'use client';
import { useStats, fmt, pctf, useGF, withGF } from '@/lib/client';
import { Card, Tile, ErrorNote, Count } from '@/components/ui';
import { PageHeader, SectionTitle, BarList, Legend } from '@/components/Page';
import { Table } from '@/components/Table';
import { Ring, VBars } from '@/components/lazy';
/* eslint-disable @typescript-eslint/no-explicit-any */
const TYPES = ["20' GP", "40' GP", "40' HC", 'Reefer'], TC = ['#B9C2EA', '#6C7BD0', '#2D3688', '#D33A35'];
export default function Fleet() {
  const { qs } = useGF(); const { data: d, error } = useStats<any>('fleet');
  return (
    <>
      <PageHeader title="Fleet & equipment" sub="Ocean carriers, vessels and container equipment" exportOpts={{ title: 'Fleet and equipment', sections: ['Shipments', 'Containers', 'Liner performance'] }} />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Tile first label="Containers" v={d?.boxes} loading={!d} /><Tile label="Carriers used" v={d?.carriers.length} loading={!d} delay={60} /><Tile label="Vessels" v={d?.vessels.length} loading={!d} delay={120} />
        <Tile label="Avg volume fill" v={d?.util} dec={1} suf="%" loading={!d} delay={180} /><Tile label="Avg payload / box" v={d && d.avgKg / 1000} dec={1} suf=" t" loading={!d} delay={240} /><Tile label="Light boxes (< 8 t)" v={d?.light} dec={1} suf="%" loading={!d} delay={300} />
      </div>
      <div className="grid xl:grid-cols-[1.3fr_1fr] gap-4 mt-4">
        <Card title="Carrier share · TEU"><BarList rows={d?.carriers.map((c: any) => ({ label: c.name, sub: `${fmt(c.teu)} TEU · ${c.n} jobs`, v: c.pct }))} fmtv={v => pctf(v)} href={i => withGF(`/shipments?carrier=${encodeURIComponent(d.carriers[i].name)}`, qs)} /></Card>
        <div className="grid gap-4 content-start">
          <div className="grid grid-cols-2 gap-3">{(d?.types ?? TYPES.map(n => ({ name: n }))).map((t: any, i: number) => <Card key={t.name} className="!p-4"><div className="flex items-center gap-2"><span className="w-10 h-5 rounded" style={{ background: TC[i] }} /><b className="text-[14px]">{t.name}</b></div><div className="num text-[28px] mt-2">{d ? <Count v={t.n} /> : '…'}</div><div className="text-[11.5px] text-mute">{d ? `${pctf(t.util, 0)} vol · ${pctf(t.weightUtil, 0)} wt · ${fmt(t.avgKg)} kg` : ''}</div></Card>)}</div>
          <Card title="Equipment utilisation">{d ? <div className="flex flex-wrap items-center gap-6"><Ring pct={d.util} /><div className="space-y-3 text-[13px]"><div><div className="text-mute">Avg fill per box</div><div className="font-bold text-[18px]">{fmt(d.avgKg / 1000, 1)} t / {fmt(d.avgCbm)} cbm</div></div><div><div className="text-mute">Light-loaded boxes</div><div className="font-bold text-[18px]">{pctf(d.light)}</div></div></div></div> : <div className="skel h-44" />}</Card>
        </div>
      </div>
      <Card title="Containers by size per month" className="mt-4" right={<Legend items={TYPES.map((t, i) => [t, TC[i]])} />}>{d ? <VBars data={d.monthly} series={TYPES.map((t, i) => ({ key: t, label: t, color: TC[i] }))} stacked /> : <div className="skel h-[280px]" />}</Card>
      <SectionTitle>Equipment mix</SectionTitle>
      <div className="grid xl:grid-cols-2 gap-4">
        <Card title="Carrier × container size"><Table rows={d?.matrix} cols={[{ key: 'carrier', label: 'Carrier' }, ...TYPES.map(t => ({ key: t, label: t, align: 'right' as const }))]} /></Card>
        <Card title="Equipment by office"><Table rows={d?.offices} cols={[{ key: 'office', label: 'Office' }, { key: 'n', label: 'Jobs', align: 'right' }, { key: 'boxes', label: 'Containers', align: 'right' }, { key: 'teu', label: 'TEU', align: 'right' }]} /></Card>
      </div>
      <Card title="Vessels used" className="mt-4"><Table rows={d?.vessels} pageSize={12} cols={[{ key: 'vessel', label: 'Vessel' }, { key: 'carrier', label: 'Carrier' }, { key: 'voyages', label: 'Voyages', align: 'right' }, { key: 'n', label: 'Jobs', align: 'right' }, { key: 'teu', label: 'TEU', align: 'right' }, { key: 'lanes', label: 'Main lanes', mono: true }]} /></Card>
    </>
  );
}
