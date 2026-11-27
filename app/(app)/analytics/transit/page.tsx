'use client';
import { useStats, signed, dShort } from '@/lib/client';
import { Card, Tile, PageTitle, ErrorNote, Pill } from '@/components/ui';
import { Histogram } from '@/components/lazy';
import Sub from '../Sub';
import Link from 'next/link';

type D = { tiles: { median: { v: number }; onTime: { v: number; d: number }; late: { v: number; d: number }; dwell: { v: number; d: number } }; bins: { from: number; n: number }[]; median: number; p90: number; lanes: { lane: string; mode: string; days: number; delta: number; n: number }[]; late: { job: string; lane: string; carrier: string; etd: string; atd: string; slip: number }[]; n: number };

export default function Transit() {
  const { data, error } = useStats<D>('transit'); const t = data?.tiles;
  const maxD = data ? Math.max(...data.lanes.map(l => l.days)) * 1.08 : 1;
  return (
    <>
      <PageTitle eyebrow="05  TRANSIT TIME" title="See which lanes slip." sub="Door-to-door days and ATD vs ETD, lane by lane." />
      <Sub />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile first label="Median transit" v={t?.median.v} suf=" d" />
        <Tile label="On-time arrival" v={t?.onTime.v} dec={1} suf="%" delta={t && signed(t.onTime.d, 1, ' pt')} good={!!t && t.onTime.d >= 0} delay={120} />
        <Tile label="Late departures" v={t?.late.v} dec={1} suf="%" delta={t && signed(t.late.d, 1, ' pt')} good={!!t && t.late.d <= 0} delay={240} />
        <Tile label="Dwell at POD" v={t?.dwell.v} dec={1} suf=" d" delta={t && signed(t.dwell.d, 1, ' d')} good={!!t && t.dwell.d <= 0} delay={360} />
      </div>
      <div className="grid lg:grid-cols-2 gap-4 mt-4">
        <Card title="Transit days · distribution" right={data && <span className="text-[13px] text-mute">{data.n} sea arrivals</span>} delay={150}>
          {data ? <Histogram bins={data.bins} median={data.median} p90={data.p90} /> : <div className="skel h-[300px]" />}
        </Card>
        <Card title="Average transit by lane" delay={250}>
          {data ? data.lanes.map((l, i) => (
            <div key={l.lane} className="grid grid-cols-[minmax(0,130px)_1fr_auto_auto] sm:grid-cols-[150px_1fr_64px_44px] items-center gap-3 py-3.5 border-b border-line last:border-0">
              <span className="font-[family-name:var(--font-mono)] text-[14px] truncate">{l.lane}{l.mode === 'Air' ? ' (air)' : ''}</span>
              <span className="h-3 rounded-full bg-mist overflow-hidden"><span className="block h-full rounded-full bar-x" style={{ width: `${(l.days / maxD) * 100}%`, background: l.delta > 2 ? '#D33A35' : '#2D3688', animationDelay: `${i * 80}ms` }} /></span>
              <span className="text-right font-bold text-[15px]">{l.days.toFixed(1)} d</span>
              <span className={`text-right font-bold text-[13px] ${l.delta > 0 ? 'text-red' : 'text-ok'}`}>{signed(l.delta, 1)}</span>
            </div>)) : <div className="skel h-[300px]" />}
        </Card>
      </div>
      <Card title="Late departures · ATD > ETD" className="mt-4" delay={300} right={<Pill tone="bad">most recent</Pill>}>
        <div className="overflow-x-auto"><table className="w-full text-[14px] min-w-[560px]">
          <thead><tr className="text-left">{['Job', 'Lane', 'Carrier', 'ETD', 'ATD', 'Slip'].map(h => <th key={h} className="lbl font-normal pb-2 border-b border-line">{h}</th>)}</tr></thead>
          <tbody>{data?.late.map(l => <tr key={l.job} className="border-b border-line last:border-0 hover:bg-ice">
            <td className="py-2.5 font-[family-name:var(--font-mono)]"><Link href={`/shipments/${l.job}`} className="hover:text-navy underline-offset-2 hover:underline">{l.job}</Link></td>
            <td className="font-[family-name:var(--font-mono)]">{l.lane}</td><td>{l.carrier}</td><td>{dShort(l.etd)}</td><td>{dShort(l.atd)}</td><td className="font-bold text-red">+{l.slip.toFixed(0)} d</td></tr>)}</tbody>
        </table></div>
        {data && !data.late.length && <p className="text-mute text-sm py-4">No late departures in this period.</p>}
      </Card>
    </>
  );
}
