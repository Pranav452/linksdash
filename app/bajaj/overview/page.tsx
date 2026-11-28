'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { Card, Tile, ErrorNote } from '@/components/ui';
import { BarList, Stat, Legend, SectionTitle } from '@/components/Page';
import { Table } from '@/components/Table';
import { VBars, Donut } from '@/components/lazy';
import { fetcher, fmt, pctf, signed } from '@/lib/client';
import { dLong } from '@/lib/bajaj/client';
import { useBF, withQS, inrL } from '@/lib/bajaj/client';
import { BTitle, ExportB, Est, Flag } from '@/components/bajaj/bits';
import { ColumnBars, StackBar, ViewAll } from '@/components/bajaj/frame/Viz';
import { BreakdownDrawer } from '@/components/bajaj/frame/Breakdown';
import type { OverviewV2 } from '@/lib/bajaj/overview';

type Row = { key: string; label: string; v: number; wos: number; share: number; sub?: string; filter?: string };
const NAVY = '#2D3688', RED = '#D33A35', PERI = '#6C7BD0', PALE = '#B9C2EA', OK = '#2E8B6E', GOLD = '#C99A1A';
const STATUS_C: Record<string, string> = { Arrived: NAVY, 'In transit': PERI, 'Gated in': OK, 'Pre-carriage': GOLD, Planned: PALE };
const EST_TIP = {
  status: 'Status is derived from milestones: SOB/ATD plus the lane’s typical transit where no carrier event exists. Carrier-live status is used for the work orders tracked online.',
  weight: 'Per-model packed weight and volume (kerb weight + packing for CBU / SKD / CKD) × quantity, capped at the container payload.',
  co2: 'Estimated cargo weight × lane distance × GLEC Framework default sea intensities (12 g/t-km mainline, 20 g/t-km feeder).',
  eta: 'ETA = ETD (SOB, else current / DO ETD) + typical transit for the lane, unless the sheet or the carrier provides one.',
  transit: 'Median transit days per destination: actual where ATD and ATA exist, otherwise the lane’s typical transit.',
};

export default function Overview() {
  const { qs } = useBF();
  const { data: d, error } = useSWR<OverviewV2>(`/api/bajaj/overview${qs ? `?${qs}` : ''}`, fetcher, { keepPreviousData: true });
  const [dim, setDim] = useState<string | null>(null); const close = useCallback(() => setDim(null), []);
  const t = d?.tiles, x = d?.exec;
  const wo = (filter?: string) => (filter ? withQS(`/bajaj/work-orders?${filter}`, qs) : undefined);
  const hrefOf = (rows?: Row[]) => (i: number) => wo(rows?.[i]?.filter);
  const flagRows = (rows?: Row[]) => rows?.map(r => ({ ...r, label: <><Flag c={r.key} />{r.label}</> }));
  const days = (v: number | null | undefined, dec = 1) => (v == null ? '—' : `${fmt(v, dec)} d`);
  const snap: [string, number | undefined, string | null, boolean?, string?][] = [
    ['Planned', d?.snapshot.planned, 'status=Planned'], ['Pre-carriage', d?.snapshot.preCarriage, 'status=Pre-carriage'], ['Gated in', d?.snapshot.gatedIn, 'status=Gated%20in'], ['In transit', d?.snapshot.inTransit, 'status=In%20transit'],
    ['Due in 14 d', d?.snapshot.arriving14, null, false, EST_TIP.eta], ['Late at cut-off', d?.snapshot.lateCutoff, 'flag=late&sort=cutoff&dir=desc', true], ['ETD slipped', d?.snapshot.slipped, 'flag=slip&sort=slip&dir=desc', true], ['With detention', d?.snapshot.detentionWos, 'flag=detention&sort=detention&dir=desc', true]];

  return <div>
    <BTitle title="Export overview" sub="Work orders shipped ex Nhava Sheva: volumes, destinations, carriers and execution" count={d?.n} actions={<ExportB title="Bajaj_overview" />} />
    {error && <ErrorNote msg={error.message} />}
    {d && d.n === 0 ? <Card className="text-center !py-14">
      <div className="w-12 h-12 rounded-full bg-mist text-navy grid place-items-center mx-auto"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg></div>
      <h2 className="font-serif font-bold text-[22px] mt-4">No work orders match these filters</h2>
      <p className="text-mute text-[14px] mt-1.5">Widen the ETD range or remove a filter to see the overview again.</p>
      <Link href="/bajaj/overview" className="inline-flex mt-5 h-9 px-4 items-center rounded-[10px] bg-navy text-white text-[13px] font-bold hover:bg-ink">Reset filters</Link>
    </Card> : <>

    <Card title="Quick snapshot" right={<span className="text-[12px] text-mute">as of {dLong(d?.today ?? '2026-11-28')}</span>}>
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
        {snap.map(([lab, v, f, warn, tip]) => { const inner = <><div className="flex items-center min-w-0"><span className="lbl !text-[10.5px] truncate" title={lab}>{lab}</span>{tip && <Est tip={tip} />}</div><div className={`num text-[22px] mt-0.5 ${warn && (v ?? 0) > 0 ? 'text-red' : ''}`}>{v == null ? '…' : fmt(v)}</div></>;
          return f ? <Link key={lab} href={wo(f)!} className="rounded-[10px] bg-ice hover:bg-mist px-3 py-2.5 transition-colors min-w-0">{inner}</Link> : <div key={lab} className="rounded-[10px] bg-ice px-3 py-2.5 min-w-0">{inner}</div>; })}
      </div>
    </Card>

    <SectionTitle sub="for the current filters">Key performance indicators</SectionTitle>
    <div className="lbl mb-2">Volume</div>
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
      <Tile first label="Work orders" v={t?.wos} loading={!d} sub={d ? `${pctf(d.n ? (100 * (d.status.find(s => s.label === 'Arrived')?.v ?? 0)) / d.n : null, 0)} arrived` : ''} />
      <Tile label="Containers" v={t?.containers} loading={!d} delay={60} sub={t ? `${fmt(t.teu)} TEU` : ''} />
      <Tile label="Units shipped" v={t?.units} loading={!d} delay={120} sub="vehicles & kits" hint="Excludes spare-part lots, which are counted in packages" />
      <Tile label="Destinations" v={t?.countries} loading={!d} delay={180} sub={t ? `${fmt(t.ports)} ports` : ''} />
      <Tile label="Cargo weight" tag={<Est tip={EST_TIP.weight} />} v={t?.estT} suf=" t" loading={!d} delay={240} sub={t ? `${fmt(t.estCbm)} m³ volume` : ''} />
      <Tile label="CO2e" tag={<Est tip={EST_TIP.co2} />} v={t?.estCo2T} suf=" t" loading={!d} delay={300} sub={t && t.containers ? `${fmt((t.estCo2T * 1000) / t.containers)} kg per container` : ''} />
    </div>
    <div className="lbl mt-4 mb-2">Execution</div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Tile first label="Gate cut-off on time" v={x?.cutoff.pct} dec={1} suf="%" loading={!d} sub={x ? `${fmt(x.cutoff.late)} late · ${fmt(x.cutoff.on + x.cutoff.late)} measured` : ''} />
      <Tile label="Median ETD slip" v={x?.slip.median} dec={0} pre={x?.slip.median ? '+' : ''} suf=" d" loading={!d} delay={60} sub={x ? `${pctf(x.slip.slippedPct, 0)} of ${fmt(x.slip.n)} WOs slipped` : ''} hint="Days between the ETD given with the DO and the current ETD" />
      <Tile label="Pick-up → on board" v={x?.legs[3].avg} dec={1} suf=" d" loading={!d} delay={120} sub={x ? `median ${days(x.legs[3].med, 0)} · ${fmt(x.legs[3].n)} WOs` : ''} />
      <Tile label="Detention cost" v={d ? d.detention.total / 1e5 : undefined} dec={1} pre="₹" suf=" L" loading={!d} delay={180} sub={d ? `${fmt(d.detention.cases)} cases · median ${days(d.detention.daysMed, 0)}` : ''} />
    </div>

    <SectionTitle sub="stuffing vs sailing, by container">Volume & flow</SectionTitle>
    <div className="grid xl:grid-cols-[1.6fr_1fr] gap-4">
      <Card title="Monthly stuffing & sailings" right={<Legend items={[['Stuffed', NAVY], ['Sailed (ETD)', RED]]} />}>
        {d ? <VBars data={d.trend.map(m => ({ label: m.label, Stuffed: m.stuffed, Sailed: m.sailed }))} series={[{ key: 'Stuffed', label: 'Stuffed (by stuffing date)', color: NAVY }, { key: 'Sailed', label: 'Sailed (by ETD)', color: RED }]} height={290} unit=" cntr" /> : <div className="skel h-[280px]" />}
        {d && (() => { const tr = d.trend.filter(m => m.stuffed || m.sailed), pk = [...tr].sort((a, b) => b.sailed - a.sailed)[0], tot = tr.reduce((s, m) => s + m.sailed, 0);
          return <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3"><Stat label="Peak month" value={pk ? <>{pk.label} <span className="text-[11px] text-mute font-normal">{fmt(pk.sailed)} sailed</span></> : '—'} /><Stat label="Avg sailed / month" value={fmt(tr.length ? tot / tr.length : null)} />
            <Stat label="Containers sailed" value={fmt(tot)} /><Stat label="Months covered" value={fmt(tr.length)} /></div>; })()}
      </Card>
      <Card title="Status today" right={<Est tip={EST_TIP.status} />}>
        {d ? <><div className="max-w-[236px] mx-auto"><Donut parts={d.status.filter(s => s.v).map(s => ({ name: s.label, v: s.v, color: STATUS_C[s.label] }))} center={fmt(d.n)} sub="work orders" /></div>
          <div className="mt-3 flex justify-center"><Legend items={d.status.filter(s => s.v).map(s => [s.label, STATUS_C[s.label]] as [string, string])} /></div>
          <div className="grid grid-cols-3 gap-2 mt-3">{(() => { const g = (k: string) => d.status.find(s => s.label === k)?.v ?? 0, pc = (v: number) => (d.n ? Math.round((100 * v) / d.n) : 0);
            return [['Arrived', g('Arrived')], ['On the water', g('In transit')], ['Not yet sailed', g('Planned') + g('Pre-carriage') + g('Gated in')]].map(([l, v]) => <Stat key={l} label={l as string} value={<>{pc(v as number)}% <span className="text-[11px] text-mute font-normal">{fmt(v as number)}</span></>} />); })()}</div></>
          : <div className="skel h-[360px]" />}
      </Card>
    </div>
    <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 mt-4">
      <Card title="By business line"><BarList rows={d?.dims.tab.rows} href={hrefOf(d?.dims.tab.rows)} /></Card>
      <Card title="By cargo type"><BarList rows={d?.dims.cargo.rows} href={hrefOf(d?.dims.cargo.rows)} /></Card>
      <Card title="By plant" right={<ViewAll n={d?.dims.plant.n} shown={6} onClick={() => setDim('plant')} />}><BarList rows={d?.dims.plant.rows} href={hrefOf(d?.dims.plant.rows)} /></Card>
      <Card title="Top models" right={<ViewAll n={d?.dims.model.n} shown={6} onClick={() => setDim('model')} />}><BarList rows={d?.dims.model.rows} href={hrefOf(d?.dims.model.rows)} /></Card>
    </div>

    <SectionTitle sub="containers by destination, ports of discharge and transit">Lanes & destinations</SectionTitle>
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      <Card title="By destination country" right={<ViewAll n={d?.dims.country.n} onClick={() => setDim('country')} />}><BarList rows={flagRows(d?.dims.country.rows)} href={hrefOf(d?.dims.country.rows)} /></Card>
      <Card title="By port of discharge" right={<ViewAll n={d?.dims.pod.n} onClick={() => setDim('pod')} />}><BarList rows={d?.dims.pod.rows} href={hrefOf(d?.dims.pod.rows)} /></Card>
      <Card title={<>Median transit by destination<Est tip={EST_TIP.transit} /></>} right={<Link href={withQS('/bajaj/lanes', qs)} className="text-[12px] font-bold text-navy hover:underline whitespace-nowrap">All lanes →</Link>}>
        <BarList rows={flagRows(d?.transit)} fmtv={v => `${fmt(v)} d`} href={hrefOf(d?.transit)} color={PERI} first={NAVY} /></Card>
    </div>

    <SectionTitle sub="shipping lines and forwarding agents handling Bajaj cargo">Carriers</SectionTitle>
    <div className="grid xl:grid-cols-[2fr_1fr] gap-4">
      <Card title="Shipping line scorecard" right={<ViewAll n={d?.dims.line.n} onClick={() => setDim('line')} />}>
        <Table rows={d?.carriers as unknown as Record<string, unknown>[] | undefined} pageSize={8} initialSort={{ key: 'containers', dir: -1 }} cols={[
          { key: 'line', label: 'Line', render: r => r.line === 'Not provided' ? <span className="text-mute italic">Not provided</span> : <Link href={wo(`line=${encodeURIComponent(r.line as string)}`)!} className="font-semibold text-navy hover:underline">{r.line as string}</Link> },
          { key: 'wos', label: 'WOs', align: 'right' }, { key: 'containers', label: 'Cntrs', align: 'right', render: r => fmt(r.containers as number) },
          { key: 'share', label: 'Share', align: 'right', render: r => pctf(r.share as number, 1) },
          { key: 'slipMed', label: 'Med. ETD slip', align: 'right', render: r => r.slipMed == null ? '—' : <span className={(r.slipMed as number) > 3 ? 'text-red font-bold' : ''}>{signed(r.slipMed as number, 0, ' d')}</span> },
          { key: 'slipped5', label: 'Slip > 5 d', align: 'right', render: r => pctf(r.slipped5 as number | null, 0) },
          { key: 'cutoffOn', label: 'Cut-off on time', align: 'right', render: r => r.cutoffOn == null ? '—' : <span className={(r.cutoffOn as number) < 75 ? 'text-red font-bold' : 'text-ok font-bold'}>{pctf(r.cutoffOn as number, 0)}</span> },
          { key: 'live', label: 'Live tracked', align: 'right', render: r => (r.live as number) ? fmt(r.live as number) : <span className="text-mute">—</span> },
          { key: 'detention', label: 'Detention', align: 'right', render: r => (r.detention as number) ? inrL(r.detention as number) : <span className="text-mute">—</span> },
        ]} />
      </Card>
      <Card title="Forwarding agents" right={<ViewAll n={d?.dims.agent.n} onClick={() => setDim('agent')} />}><BarList rows={d?.dims.agent.rows} />
        {d && d.dims.agent.rows.length > 2 && <p className="text-[12px] text-mute mt-4 pt-3 border-t border-line">Top 3 agents handle <b className="text-ink">{pctf(d.dims.agent.rows.slice(0, 3).reduce((a, r) => a + r.share, 0), 0)}</b> of containers.</p>}</Card>
    </div>

    <SectionTitle sub="pre-carriage, gate cut-off and sailing reliability">Execution</SectionTitle>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {(x?.legs ?? Array.from({ length: 4 }, () => null)).map((l, i) => <Card key={i} delay={i * 50} className="!p-4"><div className="lbl !text-[10.5px] truncate">{l?.label ?? '…'}</div><div className="num text-[26px] mt-2">{l ? days(l.avg) : '…'}</div>
        <div className="text-[11.5px] text-mute mt-1">{l ? `median ${days(l.med, 0)} · ${fmt(l.n)} WOs` : ''}</div></Card>)}
    </div>
    <div className="grid lg:grid-cols-3 gap-4 mt-4">
      <Card title="Gate cut-off compliance" right={<span className="text-[12px] text-mute">gated in vs gate cut-off</span>}>
        {x ? <><StackBar legend={false} parts={[{ label: 'On time', v: x.cutoff.on, color: OK }, { label: 'Late', v: x.cutoff.late, color: RED }, { label: 'No gate-in date', v: x.cutoff.unknown, color: PALE }]} />
          <div className="grid grid-cols-3 gap-2 mt-3"><Stat label="On time" value={pctf(x.cutoff.pct, 1)} tone="ok" /><Stat label="Late" value={fmt(x.cutoff.late)} tone="bad" /><Stat label="Avg late by" value={days(x.cutoff.avgLateDays)} /></div>
          <div className="lbl !text-[10.5px] mt-4 mb-2">On time by POL terminal</div>
          <BarList rows={x.cutoff.byGate} max={100} fmtv={v => pctf(v, 0)} first={OK} color={NAVY} href={hrefOf(x.cutoff.byGate)} /></> : <div className="skel h-[330px]" />}
      </Card>
      <Card title="ETD slip distribution" right={<span className="text-[12px] text-mute">DO ETD → current ETD</span>}>
        {x ? <><ColumnBars data={x.slip.bins} height={232} hi={i => (i === 0 ? OK : i === 1 ? PERI : i >= 4 ? RED : NAVY)} unit=" WOs" />
          <div className="grid grid-cols-3 gap-2 mt-4"><Stat label="Median slip" value={signed(x.slip.median, 0, ' d')} /><Stat label="Slipped" value={pctf(x.slip.slippedPct, 0)} tone="bad" /><Stat label="Worst" value={signed(x.slip.max, 0, ' d')} /></div>
          <p className="text-[12px] text-mute mt-3">{fmt(x.slip.n)} work orders with both a DO ETD and a current ETD.</p></> : <div className="skel h-[330px]" />}
      </Card>
      <Card title="Pre-carriage by transporter" right={<ViewAll n={x?.transporters.n} onClick={() => setDim('transporter')} />}>
        <div className="grid grid-cols-2 gap-2 mb-4"><Stat label="Avg pick-up → gated in" value={x ? <>{days(x.pickGate.avg)} <span className="text-[11px] text-mute font-normal">median {days(x.pickGate.med, 0)}</span></> : '…'} /><Stat label="Transporters" value={x ? <>{fmt(x.transporters.n)} <span className="text-[11px] text-mute font-normal">{fmt(x.pickGate.n)} WOs measured</span></> : '…'} /></div>
        <div className="lbl !text-[10.5px] mb-2">Average days, busiest first</div>
        <BarList rows={x?.transporters.rows} fmtv={v => days(v)} color={PERI} first={NAVY} />
      </Card>
    </div>
    <div className="grid lg:grid-cols-3 gap-4 mt-4">
      <Card title="Buffer yard" right={<Link href={withQS('/bajaj/buffer', qs)} className="text-[12px] font-bold text-navy hover:underline whitespace-nowrap">Buffer & detention →</Link>}>
        <div className="grid grid-cols-2 gap-2 mb-4"><Stat label="Buffer cases" value={d ? <>{fmt(d.buffer.cases)} <span className="text-[11px] text-mute font-normal">{fmt(d.buffer.wos)} WOs</span></> : '…'} /><Stat label="Median time in buffer" value={d ? <>{days(d.buffer.tatMed, 0)} <span className="text-[11px] text-mute font-normal">{fmt(d.buffer.over30)} over 30 d</span></> : '…'} /></div>
        <div className="lbl !text-[10.5px] mb-2">Reasons</div><BarList rows={d?.buffer.reasons.rows} />
      </Card>
      <Card title="Detention" right={<ViewAll n={d?.detention.byCountry.n} onClick={() => setDim('detention')} />}>
        <div className="grid grid-cols-2 gap-2 mb-4"><Stat label="Total charged" value={d ? inrL(d.detention.total) : '…'} tone="bad" /><Stat label="Median per day" value={d ? <>{inrL(d.detention.perDayMed)} <span className="text-[11px] text-mute font-normal">{days(d.detention.daysMed, 0)}</span></> : '…'} /></div>
        <div className="lbl !text-[10.5px] mb-2">By destination</div>
        {d && !d.detention.cases ? <p className="text-mute text-sm py-6 text-center">No detention charged for the current filters.</p> : <BarList rows={flagRows(d?.detention.byCountry.rows)} fmtv={v => inrL(v)} />}
      </Card>
      <Card title="Documentation & payment" right={<span className="text-[12px] text-mute">% of work orders</span>}>
        <BarList rows={d?.docs} max={100} fmtv={v => pctf(v, 0)} first={NAVY} color={NAVY} />
        <div className="lbl !text-[10.5px] mt-4 mb-2">Shipping-line payment status</div>
        <BarList rows={d?.pay} color={PERI} first={NAVY} />
      </Card>
    </div>

    <SectionTitle sub="where each number comes from">Data confidence</SectionTitle>
    <Card>
      {d ? (() => { const c = d.confidence, n = d.n || 1;
        const col = (title: string, lead: string, leadSub: string, parts: { label: string; v: number; color: string; tag?: React.ReactNode }[]) => <div className="min-w-0">
          <div className="lbl !text-[10.5px]">{title}</div><div className="flex items-baseline gap-2 mt-1 mb-3"><span className="num text-[26px]">{lead}</span><span className="text-[12px] text-mute">{leadSub}</span></div><StackBar parts={parts} /></div>;
        return <><div className="grid md:grid-cols-3 gap-6 md:gap-0 md:[&>*+*]:border-l md:[&>*+*]:border-line md:[&>*+*]:pl-8 md:[&>*:not(:last-child)]:pr-8">
          {col('Arrival estimate (ETA)', pctf(((c.eta.sheet + c.eta.live) / n) * 100, 0), 'from the sheet or the carrier', [{ label: 'Work-order sheet', v: c.eta.sheet, color: NAVY }, { label: 'Carrier live', v: c.eta.live, color: OK }, { label: 'Estimated', v: c.eta.est, color: GOLD, tag: <Est tip={EST_TIP.eta} /> }, { label: 'No ETA', v: c.eta.none, color: PALE }])}
          {col('Arrival date (ATA)', pctf((c.ata.sheet / n) * 100, 0), 'confirmed on the sheet', [{ label: 'Work-order sheet', v: c.ata.sheet, color: NAVY }, { label: 'Carrier live', v: c.ata.live, color: OK }, { label: 'Estimated', v: c.ata.est, color: GOLD, tag: <Est tip="Assumed arrival: ETA has passed and no later carrier event exists." /> }, { label: 'Not arrived / no date', v: c.ata.none, color: PALE }])}
          {col('Work-order status', pctf(((c.status.live + c.status.milestones) / n) * 100, 0), 'from actual milestones or the carrier', [{ label: 'Carrier live', v: c.status.live, color: OK }, { label: 'Actual milestones', v: c.status.milestones, color: NAVY }, { label: 'Estimated dates', v: c.status.est, color: GOLD, tag: <Est tip={EST_TIP.status} /> }])}</div>
          <p className="text-[12px] text-mute border-t border-line pt-3 mt-5">{fmt(c.liveQueried)} work orders are tracked on carrier websites. Cargo weight, volume and CO2e are estimated for {fmt(c.weightEst)} work orders<Est tip={EST_TIP.weight} />; consignee details, Incoterms and invoice values are awaiting from Bajaj.</p></>; })() : <div className="skel h-[180px]" />}
    </Card>

    </>}
    <BreakdownDrawer dim={dim} onClose={close} />
  </div>;
}
