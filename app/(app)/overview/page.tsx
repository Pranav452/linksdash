'use client';
import { useStats, signed, fmt, useRange, PERIOD_WORD } from '@/lib/client';
import { Card, Tile, PageTitle, ErrorNote } from '@/components/ui';
import { MonthBars, Donut } from '@/components/lazy';

type D = { tiles: Record<'shipments' | 'teu' | 'onTime' | 'transit', { v: number; d: number }>; monthly: { label: string; teu: number }[]; modes: { name: string; n: number }[]; total: number };
const COL: Record<string, string> = { Sea: '#2D3688', Air: '#D33A35', Road: '#B9C2EA' };

export default function Overview() {
  const { data, error } = useStats<D>('performance'); const { range } = useRange();
  const t = data?.tiles;
  return (
    <>
      <PageTitle eyebrow="04  PERFORMANCE" title="Your network at a glance." sub={`Volumes, TEU, on-time and transit — deltas vs ${PERIOD_WORD[range]}.`} />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile first label="Shipments" v={t?.shipments.v} delta={t && signed(t.shipments.d, 1, '%')} good={!!t && t.shipments.d >= 0} />
        <Tile label="TEU moved" v={t?.teu.v} delta={t && signed(t.teu.d, 1, '%')} good={!!t && t.teu.d >= 0} delay={120} />
        <Tile label="On-time arrival" v={t?.onTime.v} dec={1} suf="%" delta={t && signed(t.onTime.d, 1, ' pt')} good={!!t && t.onTime.d >= 0} delay={240} />
        <Tile label="Avg transit" v={t?.transit.v} dec={1} suf=" d" delta={t && signed(t.transit.d, 1, ' d')} good={!!t && t.transit.d <= 0} delay={360} />
      </div>
      <div className="grid lg:grid-cols-[1.95fr_1fr] gap-4 mt-4">
        <Card title="Monthly volume · TEU" delay={200} right={<span className="text-[13px] text-mute">last 12 months</span>}>
          {data ? <MonthBars data={data.monthly.map(m => ({ label: m.label, v: m.teu }))} /> : <div className="skel h-[300px]" />}
        </Card>
        <Card title="Mode split" delay={300}>
          {data ? <>
            <Donut parts={data.modes.map(m => ({ name: m.name, v: m.n, color: COL[m.name] }))} center={fmt(data.total)} sub="shipments" />
            <div className="flex justify-around mt-4">{data.modes.map(m => <div key={m.name} className="flex gap-2"><span className="w-3 h-3 rounded-[3px] mt-1" style={{ background: COL[m.name] }} /><div><div className="text-[14px]">{m.name}</div><div className="text-[14px] font-bold">{data.total ? Math.round((100 * m.n) / data.total) : 0}%</div></div></div>)}</div>
          </> : <div className="skel h-[320px]" />}
        </Card>
      </div>
    </>
  );
}
