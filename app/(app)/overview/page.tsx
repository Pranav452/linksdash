'use client';
import Link from 'next/link';
import { useStats, signed, fmt, pctf, useGF, withGF, eurK } from '@/lib/client';
import { Card, Tile, ErrorNote, Pill, StatusPill } from '@/components/ui';
import { PageHeader, SectionTitle, BarList, Legend, Stat } from '@/components/Page';
import { Table } from '@/components/Table';
import { VBars, Lines, Donut } from '@/components/lazy';
import { CLIENT_BY_NAME } from '@/lib/clients';

/* eslint-disable @typescript-eslint/no-explicit-any */
type K = { v: number; vsPrev: number | null; vsPY?: number | null };
const NAVY = '#2D3688', RED = '#D33A35', PALE = '#B9C2EA', PERI = '#6C7BD0', OK = '#2E8B6E';
const d = (k?: K | null, suf = '%', dec = 1) => (k?.vsPrev == null ? null : signed(k.vsPrev, dec, suf));
const py = (k?: K | null) => (k?.vsPY == null ? null : signed(k.vsPY, 0, '%'));
const LEGS: [string, string][] = [['pickupToDeparture', 'Pickup → Departure'], ['departureToArrival', 'Departure → Arrival'], ['arrivalToDelivery', 'Arrival → Delivery'], ['pickupToArrival', 'Pickup → Arrival'], ['departureToDelivery', 'Departure → Delivery'], ['pickupToDelivery', 'Pickup → Delivery']];

export default function Dashboard() {
  const { qs } = useGF();
  const { data: o, error } = useStats<any>('overview');
  const { data: t } = useStats<any>('transit');
  const { data: l } = useStats<any>('liners');
  const { data: ts } = useStats<any>('transshipment');
  const { data: co } = useStats<any>('sustainability');
  const k = o?.kpis;
  const cl = (name: string) => withGF(`/clients/${CLIENT_BY_NAME[name]?.code}`, qs);
  return (
    <>
      <PageHeader title="Dashboard" count={o?.n} exportOpts={{ title: 'Dashboard', sections: ['Shipments', 'Containers', 'Liner performance', 'CO2'] }} />
      {error && <ErrorNote msg={error.message} />}

      {/* Quick snapshot */}
      <Card title="Quick snapshot" right={<span className="text-[12px] text-mute">as of 09 Dec 2024, 08:47 UTC</span>}>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
          {[['In transit', o?.snapshot.inTransit, '/shipments?status=In%20transit'], ['Arriving ≤ 7 days', o?.snapshot.arrivingWeek, '/shipments?status=In%20transit&sort=eta&dir=asc'], ['Late / overdue', o?.snapshot.late, '/shipments?flag=late'], ['In customs', o?.snapshot.customs, '/shipments?status=Customs'],
            ['Bookings rolled', o?.snapshot.rolled, '/shipments?flag=rolled'], ['ETA revised', o?.snapshot.etaChanged, '/shipments'], ['ATA missing', o?.snapshot.ataMissing, '/shipments?flag=nodata']].map(([lab, v, h], i) => (
            <Link key={lab as string} href={withGF(h as string, qs)} className="rounded-[10px] bg-ice hover:bg-mist px-3 py-2.5 transition-colors">
              <div className="lbl !text-[10.5px]">{lab}</div><div className={`num text-[22px] mt-0.5 ${i === 2 && (v as number) > 0 ? 'text-red' : ''}`}>{v == null ? '…' : fmt(v as number)}</div></Link>))}
        </div>
      </Card>

      <SectionTitle sub="vs previous period and vs same period last year">Key performance indicators</SectionTitle>
      <div className="lbl mb-2">Volume metrics</div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Tile first label="Total shipments" v={k?.shipments.v} delta={d(k?.shipments)} good={(k?.shipments.vsPrev ?? 0) >= 0} py={py(k?.shipments)} loading={!k} />
        <Tile label="Total TEU" v={k?.teu.v} delta={d(k?.teu)} good={(k?.teu.vsPrev ?? 0) >= 0} py={py(k?.teu)} loading={!k} delay={60} />
        <Tile label="Weight (tons)" v={k?.tons.v} dec={1} delta={d(k?.tons)} good={(k?.tons.vsPrev ?? 0) >= 0} py={py(k?.tons)} loading={!k} delay={120} />
        <Tile label="Volume (cbm)" v={k?.cbm.v} delta={d(k?.cbm)} good={(k?.cbm.vsPrev ?? 0) >= 0} py={py(k?.cbm)} loading={!k} delay={180} />
        <Tile label="Containers" v={k?.containers.v} delta={d(k?.containers)} good={(k?.containers.vsPrev ?? 0) >= 0} py={py(k?.containers)} loading={!k} delay={240} />
        <Tile label="Total MAWBs" v={k?.mawbs.v} delta={d(k?.mawbs)} good={(k?.mawbs.vsPrev ?? 0) >= 0} py={py(k?.mawbs)} loading={!k} delay={300} />
      </div>
      <div className="lbl mt-4 mb-2">Transit performance</div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Tile first label="On-time (ATA ≤ ETA+1d)" v={k?.onTime.v} dec={1} suf="%" delta={k && signed(k.onTime.vsPrev, 1, ' pt')} good={(k?.onTime.vsPrev ?? 0) >= 0} loading={!k} />
        <Tile label="Avg transit ATD→ATA" v={k?.transit.v} dec={1} suf=" d" delta={k && signed(k.transit.vsPrev, 1, ' d')} good={(k?.transit.vsPrev ?? 0) <= 0} loading={!k} delay={60} />
        <Tile label="Fastest / slowest lane" v={t ? Math.min(...t.routes.filter((r: any) => r.n > 2).map((r: any) => r.avg)) : undefined} dec={1} suf=" d" sub={t ? `slowest ${fmt(Math.max(...t.routes.filter((r: any) => r.n > 2).map((r: any) => r.avg)), 1)} d` : ''} loading={!t} delay={120} />
        <Tile label="Avg delay vs ETA" v={t?.kpis.avgDelay} dec={1} suf=" d" sub={t ? `${fmt(t.kpis.n)} arrivals measured` : ''} loading={!t} delay={180} />
      </div>

      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-4 mt-4">
        <Card title="Deliveries · shipments by month and mode" right={<Legend items={[['Sea', NAVY], ['Air', RED], ['Road', PALE]]} />}>
          {o ? <VBars data={o.monthly} series={[{ key: 'Sea', label: 'Sea', color: NAVY }, { key: 'Air', label: 'Air', color: RED }, { key: 'Road', label: 'Road', color: PALE }]} stacked /> : <div className="skel h-[280px]" />}
        </Card>
        <Card title="Mode split">
          {o ? <><Donut parts={o.modes.map((m: any) => ({ name: m.name, v: m.n, color: m.name === 'Sea' ? NAVY : m.name === 'Air' ? RED : PALE }))} center={fmt(o.n)} sub="shipments" />
            <div className="grid grid-cols-3 gap-2 mt-3">{o.modes.map((m: any) => <Stat key={m.name} label={m.name} value={<>{o.n ? Math.round((100 * m.n) / o.n) : 0}% <span className="text-[11px] text-mute font-normal">{m.name === 'Sea' ? `${fmt(m.teu)} TEU` : `${fmt(m.tons, 1)} t`}</span></>} />)}</div></> : <div className="skel h-[300px]" />}
        </Card>
      </div>
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card title="Monthly TEU"><>{o ? <VBars data={o.monthly} series={[{ key: 'teu', label: 'TEU', color: NAVY }]} highlightLast height={240} /> : <div className="skel h-[220px]" />}</></Card>
        <Card title="Tonnage by origin"><BarList rows={o && [...o.origins].sort((a: any, b: any) => b.tons - a.tons).slice(0, 7).map((r: any) => ({ label: r.name, sub: r.code, v: r.tons }))} fmtv={v => `${fmt(v, 1)} t`} /></Card>
        <Card title="Top lanes"><BarList rows={o?.lanes.slice(0, 7).map((r: any) => ({ label: <span className="font-[family-name:var(--font-mono)]">{r.lane}</span>, sub: r.mode, v: r.n }))} href={i => withGF(`/shipments?lane=${encodeURIComponent(o.lanes[i].lane)}`, qs)} /></Card>
      </div>

      <SectionTitle sub="door-to-door, actual dates">Transit legs breakdown</SectionTitle>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {LEGS.map(([key, lab], i) => <Card key={key} delay={i * 50} className="!p-4"><div className="lbl !text-[10.5px]">{lab}</div><div className="num text-[26px] mt-2">{t ? `${fmt(t.legs[key], 1)} d` : '…'}</div>
          <div className={`text-[11.5px] mt-1 ${t && t.legs[key] != null && t.legsPrev[key] != null && t.legs[key] > t.legsPrev[key] ? 'text-red' : 'text-ok'}`}>{t && t.legsPrev[key] != null ? `${signed(t.legs[key] - t.legsPrev[key], 1, ' d')} vs prev.` : ''}</div></Card>)}
      </div>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Average transit days by journey leg · monthly" right={<Legend items={[['Dep → Arr', NAVY], ['Dep → Delivery', RED], ['Pickup → Delivery', PERI]]} />}>
          {t ? <Lines data={t.monthlyLegs} series={[{ key: 'dep2arr', label: 'Departure → Arrival', color: NAVY }, { key: 'dep2del', label: 'Departure → Delivery', color: RED }, { key: 'pick2del', label: 'Pickup → Delivery', color: PERI }]} unit=" d" /> : <div className="skel h-[280px]" />}
        </Card>
        <Card title="TEU by origin & mode" right={<Legend items={[['Sea TEU', NAVY]]} />}>
          {o ? <VBars data={o.origins.slice(0, 10).map((r: any) => ({ label: r.code, Sea: r.Sea }))} series={[{ key: 'Sea', label: 'TEU', color: NAVY }]} /> : <div className="skel h-[280px]" />}
        </Card>
      </div>

      <SectionTitle sub="carriers handling your freight">Liner & airline performance</SectionTitle>
      <div className="grid xl:grid-cols-3 gap-4">
        <Card title="Top liners by average transit time" className="xl:col-span-2">
          <Table rows={l?.sea} cols={[{ key: 'carrier', label: 'Liner' }, { key: 'n', label: 'Shipments', align: 'right' }, { key: 'teu', label: 'TEU', align: 'right' }, { key: 'transit', label: 'Avg transit', align: 'right', render: r => `${fmt(r.transit as number, 1)} d` }, { key: 'onTime', label: 'On-time', align: 'right', render: r => <span className={(r.onTime as number) < 80 ? 'text-red font-bold' : 'text-ok font-bold'}>{pctf(r.onTime as number)}</span> }, { key: 'late', label: 'Late', align: 'right' }, { key: 'ts', label: 'T/S', align: 'right' }, { key: 'rolled', label: 'Rolled', align: 'right' }]} pageSize={8} href={r => withGF(`/shipments?carrier=${encodeURIComponent(r.carrier as string)}`, qs)} />
        </Card>
        <Card title="Airline performance"><Table rows={l?.air} cols={[{ key: 'carrier', label: 'Airline' }, { key: 'n', label: 'MAWBs', align: 'right' }, { key: 'tons', label: 'Tons', align: 'right', render: r => fmt(r.tons as number, 1) }, { key: 'transit', label: 'Transit', align: 'right', render: r => `${fmt(r.transit as number, 1)} d` }, { key: 'onTime', label: 'On-time', align: 'right', render: r => pctf(r.onTime as number) }]} pageSize={6} />
          <div className="lbl mt-4 mb-2">Most frequent flight paths</div><BarList rows={l?.flights.slice(0, 4).map((f: any) => ({ label: <span className="font-[family-name:var(--font-mono)]">{f.lane}</span>, sub: f.carrier, v: f.n }))} /></Card>
      </div>

      <SectionTitle sub="arrival vs ETA">Delay analysis & carrier reliability</SectionTitle>
      <div className="grid xl:grid-cols-2 gap-4">
        <Card title="Delay distribution"><>{t ? <VBars data={t.delay.map((b: any) => ({ label: b.name, n: b.n }))} series={[{ key: 'n', label: 'Shipments', color: NAVY }]} height={260} /> : <div className="skel h-[240px]" />}</></Card>
        <Card title="Liner on-time performance"><BarList rows={l?.sea.slice(0, 8).map((c: any) => ({ label: c.carrier, sub: `${c.n} shipments`, v: c.onTime ?? 0 }))} max={100} fmtv={v => pctf(v)} first={OK} color={NAVY} /></Card>
      </div>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Container size impact"><Table rows={o?.sizes} cols={[{ key: 'size', label: 'Size' }, { key: 'containers', label: 'Boxes', align: 'right' }, { key: 'teu', label: 'TEU', align: 'right' }, { key: 'avgKg', label: 'Avg kg/box', align: 'right', render: r => fmt(r.avgKg as number) }, { key: 'transit', label: 'Avg transit', align: 'right', render: r => `${fmt(r.transit as number, 1)} d` }, { key: 'onTime', label: 'On-time', align: 'right', render: r => pctf(r.onTime as number) }]} /></Card>
        <Card title="Week-of-month pattern · departures"><>{o ? <VBars data={o.wom.map((w: any) => ({ label: w.week, n: w.n, onTime: w.onTime }))} series={[{ key: 'n', label: 'Departures', color: NAVY }]} height={220} /> : <div className="skel h-[200px]" />}
          <div className="grid grid-cols-5 gap-2 mt-2">{o?.wom.map((w: any) => <Stat key={w.week} label={`${w.week} on-time`} value={pctf(w.onTime, 0)} />)}</div></></Card>
      </div>

      <SectionTitle>Transshipment & status</SectionTitle>
      <div className="grid xl:grid-cols-3 gap-4">
        <Card title="Direct vs transshipped">{ts ? <>
          <div className="flex h-10 rounded-lg overflow-hidden text-white text-[13px] font-bold"><div className="bg-navy flex items-center px-3" style={{ width: `${(100 * ts.direct) / Math.max(1, ts.direct + ts.trans)}%` }}>Direct {Math.round((100 * ts.direct) / Math.max(1, ts.direct + ts.trans))}%</div><div className="bg-red flex-1 flex items-center justify-end px-3">T/S</div></div>
          <div className="grid grid-cols-2 gap-2 mt-3"><Stat label="Direct avg" value={`${fmt(ts.avgDirect, 1)} d`} /><Stat label="Via hub avg" value={`${fmt(ts.avgHub, 1)} d`} tone="bad" /><Stat label="Days added" value={signed(ts.added, 1, ' d')} tone="bad" /><Stat label="T/S on-time" value={pctf(ts.onTimeTs)} /></div>
          <Link href={withGF('/analytics/transshipment', qs)} className="block text-[12.5px] text-navy mt-3 hover:underline">Transshipment analysis →</Link></> : <div className="skel h-40" />}</Card>
        <Card title="Current status breakdown"><BarList rows={o?.status.map((s: any) => ({ label: <StatusPill s={s.name} />, v: s.n, sub: `${fmt(s.teu)} TEU` }))} href={i => withGF(`/shipments?status=${encodeURIComponent(o.status[i].name)}`, qs)} /></Card>
        <Card title="Carbon footprint">{co ? <><div className="num text-[34px]">{fmt(co.kpis.total.v, 1)} <span className="text-[15px] text-mute">t CO2e</span></div>
          <div className="text-[12.5px] text-mute">{signed(co.kpis.total.vsPrev, 1, '%')} vs prev. · {fmt(co.kpis.intensity, 1)} g/t-km</div>
          <div className="mt-3"><BarList rows={co.summary.map((m: any) => ({ label: m.mode, v: m.t ?? 0, sub: `${m.n} shipments` }))} fmtv={v => `${fmt(v, 1)} t`} /></div>
          <Link href={withGF('/sustainability', qs)} className="block text-[12.5px] text-navy mt-3 hover:underline">Sustainability report →</Link></> : <div className="skel h-40" />}</Card>
      </div>

      <SectionTitle sub="click a client for its profile">Client performance</SectionTitle>
      <Card>
        <Table rows={o?.clients} pageSize={10} href={r => cl(r.client as string)} cols={[{ key: 'client', label: 'Client' }, { key: 'group', label: 'Group' }, { key: 'n', label: 'Shipments', align: 'right' }, { key: 'teu', label: 'TEU', align: 'right' }, { key: 'tons', label: 'Tons', align: 'right', render: r => fmt(r.tons as number, 1) }, { key: 'transit', label: 'Avg transit', align: 'right', render: r => `${fmt(r.transit as number, 1)} d` }, { key: 'onTime', label: 'On-time', align: 'right', render: r => pctf(r.onTime as number) }, { key: 'revenue', label: 'Revenue', align: 'right', render: r => eurK(r.revenue as number) }, { key: 'margin', label: 'Margin', align: 'right', render: r => pctf(r.margin as number) }]} />
      </Card>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Exceptions · late or overdue" right={<Link href={withGF('/shipments?flag=late', qs)} className="text-[12.5px] text-navy hover:underline">All late shipments →</Link>}>
          <Table rows={o?.exceptions} href={r => withGF(`/shipments/${r.job}`, qs)} cols={[{ key: 'job', label: 'Job', mono: true }, { key: 'client', label: 'Client' }, { key: 'lane', label: 'Lane', mono: true }, { key: 'delay', label: 'Delay', align: 'right', render: r => <span className="text-red font-bold">+{fmt(r.delay as number, 1)} d</span> }, { key: 'status', label: 'Status', render: r => <StatusPill s={r.status as string} /> }]} />
        </Card>
        <Card title="On-time trend · monthly" right={<Pill tone="ice">ATA ≤ ETA + 1 day</Pill>}>{t ? <Lines data={t.monthlyOnTime} series={[{ key: 'onTime', label: 'On-time %', color: OK }]} unit="%" area height={260} /> : <div className="skel h-[240px]" />}</Card>
      </div>
    </>
  );
}
