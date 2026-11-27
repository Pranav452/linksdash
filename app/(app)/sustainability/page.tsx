'use client';
import { useStats, fmt, signed, RANGE_LABEL, useRange } from '@/lib/client';
import { Card, PageTitle, ErrorNote, Pill } from '@/components/ui';
import { Gauge, Stacked } from '@/components/lazy';

type D = { total: number; prev: number; delta: number; target: number; intensity: number; byMode: { label: string; Sea: number; Air: number; Road: number }[]; lanes: { lane: string; t: number }[] };

export default function Env() {
  const { data, error } = useStats<D>('sustainability'); const { range } = useRange();
  const lmax = data?.lanes[0]?.t || 1;
  return (
    <>
      <PageTitle eyebrow="08  SUSTAINABILITY" title="Count the carbon." sub="CO2e by mode and lane, ready for your reporting." />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid lg:grid-cols-[1fr_1.42fr] gap-4">
        <Card title={`Emissions · ${RANGE_LABEL[range].toLowerCase()}`} className="lg:row-span-2">
          {data ? <>
            <Gauge value={data.total} target={data.target} label={fmt(data.total)} />
            <div className="text-center mt-3"><Pill tone={data.delta <= 0 ? 'ok' : 'bad'} className="!text-[14px] !h-[27px]">{signed(data.delta, 1, '%')} vs prior period</Pill></div>
            <div className="mt-10"><div className="lbl">Intensity</div><div className="font-bold text-[24px] mt-2">{data.intensity.toFixed(1)} g CO2e / t-km</div><div className="text-mute text-[14px] mt-1">Calculated per leg, by mode (sea 8.4 · air 560 · road 62 g/t-km)</div></div>
          </> : <div className="skel h-[460px]" />}
        </Card>
        <Card title="CO2e by mode · t" delay={150} right={<div className="flex gap-4 text-[13px]">{[['Sea', '#2D3688'], ['Air', '#D33A35'], ['Road', '#B9C2EA']].map(([n, c]) => <span key={n} className="flex items-center gap-2"><span className="w-3 h-3 rounded-[3px]" style={{ background: c }} />{n}</span>)}</div>}>
          {data ? <Stacked data={data.byMode} /> : <div className="skel h-[240px]" />}
        </Card>
        <Card title="Highest-emitting lanes" delay={250}>
          {data ? data.lanes.map((l, i) => (
            <div key={l.lane} className="grid grid-cols-[minmax(0,140px)_1fr_64px] sm:grid-cols-[200px_1fr_72px] items-center gap-3 py-2.5">
              <span className="font-[family-name:var(--font-mono)] text-[14px] truncate">{l.lane}</span>
              <span className="h-4"><span className="block h-full rounded-full bar-x" style={{ width: `${(l.t / lmax) * 100}%`, background: i ? '#6C7BD0' : '#D33A35', animationDelay: `${i * 80}ms` }} /></span>
              <span className="text-right font-bold text-[15px]">{fmt(l.t)} t</span>
            </div>)) : <div className="skel h-[160px]" />}
        </Card>
      </div>
    </>
  );
}
