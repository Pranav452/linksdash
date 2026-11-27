'use client';
import { useStats, fmt, pctf, useGF, withGF, signed } from '@/lib/client';
import { Card, ErrorNote } from '@/components/ui';
import { PageHeader, SectionTitle, BarList, Legend } from '@/components/Page';
import { Table } from '@/components/Table';
import { Lines, VBars } from '@/components/lazy';
/* eslint-disable @typescript-eslint/no-explicit-any */
const COLS = ['#2D3688', '#D33A35', '#6C7BD0', '#2E8B6E', '#B9C2EA'];
const cols = (qs: string) => [{ key: 'carrier', label: 'Carrier' }, { key: 'n', label: 'Shipments', align: 'right' as const }, { key: 'teu', label: 'TEU', align: 'right' as const }, { key: 'tons', label: 'Tons', align: 'right' as const, render: (r: any) => fmt(r.tons, 1) }, { key: 'transit', label: 'Avg transit', align: 'right' as const, render: (r: any) => `${fmt(r.transit, 1)} d` }, { key: 'onTime', label: 'On-time', align: 'right' as const, render: (r: any) => <span className={r.onTime < 80 ? 'text-red font-bold' : 'text-ok font-bold'}>{pctf(r.onTime)}</span> }, { key: 'late', label: 'Late', align: 'right' as const }, { key: 'avgDelay', label: 'Avg delay', align: 'right' as const, render: (r: any) => signed(r.avgDelay, 1, ' d') }, { key: 'ts', label: 'T/S', align: 'right' as const }, { key: 'rolled', label: 'Rolled', align: 'right' as const }, { key: 'etaChanged', label: 'ETA revised', align: 'right' as const }].map(c => ({ ...c, _qs: qs }));
export default function Liners() {
  const { qs } = useGF(); const { data: l, error } = useStats<any>('liners');
  const href = (r: any) => withGF(`/shipments?carrier=${encodeURIComponent(r.carrier)}`, qs);
  return (
    <>
      <PageHeader title="Liner performance" sub="Reliability, transit and volume per ocean liner, airline and road haulier" exportOpts={{ title: 'Liner performance', sections: ['Shipments', 'Liner performance'] }} />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid xl:grid-cols-2 gap-4">
        <Card title="Liner on-time performance"><BarList rows={l?.sea.map((c: any) => ({ label: c.carrier, sub: `${c.n} shipments · ${c.teu} TEU`, v: c.onTime ?? 0 }))} max={100} fmtv={v => pctf(v)} first="#2E8B6E" href={i => href(l.sea[i])} /></Card>
        <Card title="Average transit by liner · days"><>{l ? <VBars data={l.sea.map((c: any) => ({ label: c.carrier.split(' ')[0], transit: c.transit }))} series={[{ key: 'transit', label: 'Avg transit', color: '#2D3688' }]} unit=" d" dec={1} height={300} /> : <div className="skel h-[280px]" />}</></Card>
      </div>
      <Card title="Monthly on-time % · top 5 liners" className="mt-4" right={l && <Legend items={l.top5.map((c: string, i: number) => [c, COLS[i]])} />}>{l ? <Lines data={l.monthlyByCarrier} series={l.top5.map((c: string, i: number) => ({ key: c, label: c, color: COLS[i] }))} unit="%" yMin={40} /> : <div className="skel h-[280px]" />}</Card>
      <SectionTitle sub="sortable · click a carrier for its shipments">Carrier scorecard · ocean</SectionTitle>
      <Card><Table rows={l?.sea} cols={cols(qs)} href={href} pageSize={10} /></Card>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Airline performance"><Table rows={l?.air} cols={cols(qs).slice(0, 8)} href={href} /></Card>
        <Card title="Most frequent flight paths"><BarList rows={l?.flights.map((f: any) => ({ label: <span className="font-[family-name:var(--font-mono)]">{f.lane}</span>, sub: `${f.carrier} · ${fmt(f.tons, 1)} t`, v: f.n }))} /></Card>
      </div>
      <Card title="Road hauliers" className="mt-4"><Table rows={l?.road} cols={cols(qs).slice(0, 8)} href={href} empty="No road shipments in this scope." /></Card>
      <Card title="Carrier reliability matrix" className="mt-4"><>{l ? <VBars data={l.sea.map((c: any) => ({ label: c.carrier.split(' ')[0], late: c.late, rolled: c.rolled, eta: c.etaChanged }))} series={[{ key: 'late', label: 'Late arrivals', color: '#D33A35' }, { key: 'rolled', label: 'Rolled bookings', color: '#2D3688' }, { key: 'eta', label: 'ETA revisions', color: '#B9C2EA' }]} height={280} /> : <div className="skel h-[260px]" />}</></Card>
    </>
  );
}
