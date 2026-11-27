'use client';
import { useStats, signed, fmt, pctf, dShort, useGF, withGF } from '@/lib/client';
import { Card, Tile, ErrorNote, Pill } from '@/components/ui';
import { PageHeader, SectionTitle, Legend, Stat } from '@/components/Page';
import { Table } from '@/components/Table';
import { Histogram, Lines, VBars } from '@/components/lazy';
/* eslint-disable @typescript-eslint/no-explicit-any */
const NAVY = '#2D3688', RED = '#D33A35', PERI = '#6C7BD0', OK = '#2E8B6E';
const LEGS: [string, string][] = [['pickupToDeparture', 'Pickup → Departure'], ['departureToArrival', 'Departure → Arrival'], ['arrivalToDelivery', 'Arrival → Delivery'], ['pickupToArrival', 'Pickup → Arrival'], ['departureToDelivery', 'Departure → Delivery'], ['pickupToDelivery', 'Pickup → Delivery']];

export default function Transit() {
  const { qs } = useGF(); const { data: t, error } = useStats<any>('transit'); const k = t?.kpis;
  return (
    <>
      <PageHeader title="Transit performance" sub="Door-to-door days, ATD vs ETD and ATA vs ETA, lane by lane" exportOpts={{ title: 'Transit performance', preset: 'Operations', sections: ['Shipments', 'Milestones', 'Liner performance'] }} />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Tile first label="Median sea transit" v={k?.median} suf=" d" loading={!k} sub="ATD → ATA" />
        <Tile label="Avg transit (all)" v={k?.avg} dec={1} suf=" d" loading={!k} delay={60} />
        <Tile label="On-time arrival" v={k?.onTime} dec={1} suf="%" delta={k && signed((k.onTime ?? 0) - (k.onTimePrev ?? 0), 1, ' pt')} good={(k?.onTime ?? 0) >= (k?.onTimePrev ?? 0)} loading={!k} delay={120} />
        <Tile label="Late departures" v={k?.lateDep} dec={1} suf="%" loading={!k} delay={180} sub="ATD > ETD" />
        <Tile label="Dwell arrival → delivery" v={k?.dwell} dec={1} suf=" d" loading={!k} delay={240} />
        <Tile label="Bookings rolled" v={t?.rolled} loading={!t} delay={300} sub="missed vessel cut-off" />
      </div>
      <SectionTitle sub="current vs previous period">Transit by leg</SectionTitle>
      <Card><div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">{LEGS.map(([key, lab]) => <Stat key={key} label={lab} value={t ? <>{fmt(t.legs[key], 1)} d <span className={`text-[11.5px] font-normal ${t.legs[key] > t.legsPrev[key] ? 'text-red' : 'text-ok'}`}>{t.legsPrev[key] != null ? signed(t.legs[key] - t.legsPrev[key], 1) : ''}</span></> : '…'} />)}</div></Card>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Transit days · distribution (sea)" right={t && <span className="text-[12px] text-mute">{fmt(k.n)} arrivals</span>}>{t ? <Histogram bins={t.bins} median={t.median ?? 0} p90={t.p90} /> : <div className="skel h-[300px]" />}</Card>
        <Card title="Delay distribution · ATA vs ETA">{t ? <VBars data={t.delay.map((b: any) => ({ label: b.name, n: b.n }))} series={[{ key: 'n', label: 'Shipments', color: NAVY }]} /> : <div className="skel h-[280px]" />}</Card>
      </div>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Monthly transit by leg" right={<Legend items={[['Dep → Arr', NAVY], ['Dep → Del', RED], ['Pick → Del', PERI]]} />}>{t ? <Lines data={t.monthlyLegs} series={[{ key: 'dep2arr', label: 'Departure → Arrival', color: NAVY }, { key: 'dep2del', label: 'Departure → Delivery', color: RED }, { key: 'pick2del', label: 'Pickup → Delivery', color: PERI }]} unit=" d" /> : <div className="skel h-[280px]" />}</Card>
        <Card title="Monthly on-time % and late shipments" right={<Legend items={[['On-time %', OK], ['Late', RED]]} />}>{t ? <Lines data={t.monthlyOnTime} series={[{ key: 'onTime', label: 'On-time %', color: OK }, { key: 'late', label: 'Late shipments', color: RED }]} dec={1} /> : <div className="skel h-[280px]" />}</Card>
      </div>
      <SectionTitle sub="sortable · click a lane for its shipments">Route performance</SectionTitle>
      <Card><Table rows={t?.routes} pageSize={12} href={r => withGF(`/shipments?lane=${encodeURIComponent(r.lane as string)}`, qs)} cols={[{ key: 'lane', label: 'Lane', mono: true }, { key: 'mode', label: 'Mode' }, { key: 'n', label: 'Arrivals', align: 'right' }, { key: 'teu', label: 'TEU', align: 'right' }, { key: 'avg', label: 'Avg', align: 'right', render: r => `${fmt(r.avg as number, 1)} d` }, { key: 'median', label: 'Median', align: 'right', render: r => `${fmt(r.median as number, 1)} d` }, { key: 'min', label: 'Min', align: 'right', render: r => fmt(r.min as number, 1) }, { key: 'max', label: 'Max', align: 'right', render: r => fmt(r.max as number, 1) }, { key: 'onTime', label: 'On-time', align: 'right', render: r => <span className={(r.onTime as number) < 80 ? 'text-red font-bold' : 'text-ok font-bold'}>{pctf(r.onTime as number)}</span> }, { key: 'delay', label: 'Avg delay', align: 'right', render: r => signed(r.delay as number, 1, ' d') }]} /></Card>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Slowest shipments"><Table rows={t?.slow} href={r => withGF(`/shipments/${r.job}`, qs)} cols={[{ key: 'job', label: 'Job', mono: true }, { key: 'client', label: 'Client' }, { key: 'lane', label: 'Lane', mono: true }, { key: 'transit', label: 'Transit', align: 'right', render: r => `${fmt(r.transit as number, 1)} d` }, { key: 'planned', label: 'Plan', align: 'right', render: r => `${r.planned} d` }, { key: 'hub', label: 'Via', render: r => (r.hub as string) || 'direct' }]} /></Card>
        <Card title="Late departures · ATD > ETD" right={<Pill tone="bad">most recent</Pill>}><Table rows={t?.lateDep} href={r => withGF(`/shipments/${r.job}`, qs)} cols={[{ key: 'job', label: 'Job', mono: true }, { key: 'lane', label: 'Lane', mono: true }, { key: 'carrier', label: 'Carrier' }, { key: 'etd', label: 'ETD', render: r => dShort(r.etd as string) }, { key: 'atd', label: 'ATD', render: r => dShort(r.atd as string) }, { key: 'slip', label: 'Slip', align: 'right', render: r => <span className="text-red font-bold">+{fmt(r.slip as number, 0)} d</span> }, { key: 'rolled', label: 'Rolled', render: r => (r.rolled ? <Pill tone="bad">rolled</Pill> : '') }]} /></Card>
      </div>
    </>
  );
}
