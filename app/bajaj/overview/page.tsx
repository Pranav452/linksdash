'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { Card, Tile } from '@/components/ui';
import { BarList, Stat } from '@/components/Page';
import { VBars, Donut } from '@/components/lazy';
import { fetcher, fmt, pctf } from '@/lib/client';
import { useBF, withQS } from '@/lib/bajaj/client';
import { BTitle, ExportB, Est, Flag } from '@/components/bajaj/bits';

type R = { label: string; v: number }[];
type O = { tiles: Record<string, number>; byCountry: R; byPod: R; byLine: R; byPlant: R; byCargo: R; byGate: R; byTab: R; byModel: R; byStatus: R; trend: { label: string; wos: number; containers: number; etd: number }[];
  cutoff: { parts: R; onTimePct: number | null; avgLateDays: number | null }; docs: { vgm: number; si: number; bl: number; blDate: number; courier: number; sb: number; edoc: R }; pay: R; tat: { label: string; v: number | null; med: number | null }[];
  provenance: { etaLive: number; etaSheet: number; etaEst: number; statusLive: number } };
const COLORS = ['#2D3688', '#D33A35', '#6C7BD0', '#2E8B6E', '#C99A1A', '#B9C2EA', '#161C46', '#F0625C'];
const mon = (m: string) => new Date(m + '-01').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });

export default function Overview() {
  const { qs } = useBF();
  const { data: d } = useSWR<O>(`/api/bajaj/overview?${qs}`, fetcher, { keepPreviousData: true });
  const t = d?.tiles;
  const dn = (r: R | undefined) => (r ?? []).slice(0, 7).map((x, i) => ({ name: x.label, v: x.v, color: COLORS[i % COLORS.length] }));
  const to = (k: string) => (i: number, r?: R) => r ? withQS(`/bajaj/work-orders?${k}=${encodeURIComponent(r[i].label)}`, qs) : undefined;
  return <div>
    <BTitle title="Export overview" sub="Work orders shipped ex Nhava Sheva — destinations, lines, plants, cut-off and documentation performance" actions={<ExportB />} />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Tile label="Work orders" v={t?.wos} loading={!d} first sub={t ? `${fmt(t.countries)} countries · ${fmt(t.ports)} ports` : ''} />
      <Tile label="Containers" v={t?.containers} loading={!d} delay={60} sub={t ? `${fmt(t.teu)} TEU` : ''} />
      <Tile label="Units shipped" v={t?.units} loading={!d} delay={120} sub="vehicles & kits (excl. spare-part lots)" />
      <Tile label="Cargo weight (est.)" v={t?.estT} suf=" t" loading={!d} delay={180} sub={t ? `CO2e est. ${fmt(t.estCo2T, 0)} t` : ''} hint="Estimated from per-model packed weights × quantity, capped at container payload" />
    </div>
    <div className="grid lg:grid-cols-[1.6fr_1fr] gap-4 mt-4">
      <Card title="Monthly stuffing & sailings" right={<span className="text-[12px] text-mute">containers</span>}>
        {d && <VBars data={d.trend.map(x => ({ label: mon(x.label), Stuffed: x.containers, Sailed: x.etd }))} series={[{ key: 'Stuffed', label: 'Stuffed (by stuffing date)', color: '#2D3688' }, { key: 'Sailed', label: 'Sailed (by ETD)', color: '#D33A35' }]} height={290} />}
      </Card>
      <Card title="Status today" right={<span className="text-[12px] text-mute" title="ETA provenance: carrier live / sheet / estimated">ETA: {d ? `${fmt(d.provenance.etaLive)} live · ${fmt(d.provenance.etaSheet)} sheet · ${fmt(d.provenance.etaEst)} est.` : '…'}</span>}>
        {d && <Donut parts={dn(d.byStatus)} center={fmt(t?.wos)} sub="work orders" />}
        <p className="text-[11.5px] text-mute mt-2">Arrival status derived from SOB + lane transit where no carrier event exists <Est tip="ETA = ETD (SOB, else current/DO ETD) + typical transit for the lane; status compares that date to today (28 Nov 2026)." /></p>
      </Card>
    </div>
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4 mt-4">
      <Card title="By destination country"><BarList rows={d?.byCountry.map(r => ({ label: <><Flag c={r.label} />{r.label}</>, v: r.v, key: r.label }))} href={i => to('country')(i, d?.byCountry)} /></Card>
      <Card title="By port of discharge"><BarList rows={d?.byPod} /></Card>
      <Card title="By shipping line"><BarList rows={d?.byLine.slice(0, 10)} href={i => to('line')(i, d?.byLine)} /></Card>
      <Card title="By business line (sheet tab)"><BarList rows={d?.byTab} href={i => to('tab')(i, d?.byTab)} /></Card>
      <Card title="By plant"><BarList rows={d?.byPlant.slice(0, 8)} href={i => to('plant')(i, d?.byPlant)} /></Card>
      <Card title="By cargo type"><BarList rows={d?.byCargo.map(r => ({ ...r, sub: { CKD: 'completely knocked down', SKD: 'semi knocked down', PLP: 'parts / kits', SP: 'spare parts' }[r.label] }))} href={i => to('cargo')(i, d?.byCargo)} /></Card>
      <Card title="By POL terminal (Nhava Sheva)"><BarList rows={d?.byGate} href={i => to('gate')(i, d?.byGate)} /></Card>
      <Card title="Top models by units" right={<Link href="/bajaj/models" className="text-[12px] text-navy hover:underline">All models →</Link>}><BarList rows={d?.byModel} /></Card>
      <Card title="Shipping-line payment status"><BarList rows={d?.pay} /></Card>
    </div>
    <div className="grid lg:grid-cols-3 gap-4 mt-4">
      <Card title="Gate cut-off compliance" right={<span className="text-[12px] text-mute">gated-in vs gate cut-off</span>}>
        <div className="grid grid-cols-2 gap-2 mb-4"><Stat label="On time" value={pctf(d?.cutoff.onTimePct)} tone="ok" /><Stat label="Avg. late by" value={d?.cutoff.avgLateDays == null ? '—' : `${fmt(d.cutoff.avgLateDays, 1)} d`} tone="bad" /></div>
        <BarList rows={d?.cutoff.parts} />
      </Card>
      <Card title="Documentation status">
        <div className="grid grid-cols-3 gap-2">{d && ([['VGM submitted', d.docs.vgm], ['SI submitted', d.docs.si], ['BL issued', d.docs.bl], ['BL dated', d.docs.blDate], ['Shipping bill', d.docs.sb], ['Courier sent', d.docs.courier]] as [string, number][]).map(([l, v]) => <Stat key={l} label={l} value={pctf(v, 0)} />)}</div>
        <div className="lbl !text-[10.5px] mt-4 mb-2">E-doc status</div><BarList rows={d?.docs.edoc} />
      </Card>
      <Card title="Pre-carriage turnaround" right={<span className="text-[12px] text-mute">avg · median days</span>}>
        <div className="space-y-3">{d?.tat.map(x => <div key={x.label} className="flex items-center justify-between text-[13.5px] border-b border-line pb-2 last:border-0"><span>{x.label}</span><span className="font-bold tabular-nums">{x.v == null ? '—' : fmt(x.v, 1)} <span className="text-mute font-normal">· {x.med == null ? '—' : fmt(x.med, 0)}</span></span></div>)}</div>
      </Card>
    </div>
  </div>;
}
