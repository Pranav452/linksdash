'use client';
import { useStats, fmt } from '@/lib/client';
import { Card, PageTitle, ErrorNote, Count } from '@/components/ui';
import { Ring } from '@/components/lazy';

type D = { carriers: { name: string; pct: number; teu: number }[]; types: { name: string; n: number }[]; util: number; avgKg: number; avgCbm: number; light: number };

function Box({ i }: { i: number }) {
  const w = i === 0 ? 40 : 64;
  return <svg width={w} height={30} viewBox={`0 0 ${w} 30`}><rect width={w} height={30} rx={4} fill={i === 3 ? '#D33A35' : '#2D3688'} />{Array.from({ length: Math.floor((w - 9) / 7) }, (_, j) => <rect key={j} x={6 + j * 7} y={5} width={2} height={20} fill="rgba(255,255,255,.5)" />)}</svg>;
}

export default function Fleet() {
  const { data, error } = useStats<D>('fleet');
  const max = data ? Math.max(...data.carriers.map(c => c.pct)) * 1.08 : 1;
  return (
    <>
      <PageTitle eyebrow="09  FLEET & CARRIERS" title="Who moves your freight." sub="Carrier share, equipment mix and utilisation." />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid lg:grid-cols-[1.46fr_1fr] gap-4">
        <Card title="Carrier share · TEU">
          {data ? data.carriers.map((c, i) => (
            <div key={c.name} className="py-3">
              <div className="flex justify-between"><span className="font-bold text-[16px]">{c.name}</span><span className="num text-[16px]" title={`${fmt(c.teu)} TEU`}>{c.pct}%</span></div>
              <span className="block h-3.5 rounded-full bg-mist mt-2"><span className="block h-full rounded-full bar-x" style={{ width: `${(c.pct / max) * 100}%`, background: i === 0 ? '#D33A35' : c.name === 'Others' ? '#B9C2EA' : '#2D3688', animationDelay: `${i * 70}ms` }} /></span>
            </div>)) : <div className="skel h-[480px]" />}
        </Card>
        <div className="grid gap-4 content-start">
          <div className="grid grid-cols-2 gap-4">
            {(data?.types ?? [{ name: "20' GP", n: 0 }, { name: "40' GP", n: 0 }, { name: "40' HC", n: 0 }, { name: 'Reefer', n: 0 }]).map((t, i) => (
              <Card key={t.name} delay={100 + i * 100} className="!p-[22px]"><Box i={i} /><div className="font-bold text-[15px] mt-4">{t.name}</div><div className="num text-[30px] sm:text-[34px] leading-tight">{data ? <Count v={t.n} /> : <span className="skel inline-block w-20 h-8" />}</div></Card>))}
          </div>
          <Card title="Equipment utilisation" delay={500}>
            {data ? <div className="flex flex-wrap items-center gap-6">
              <Ring pct={data.util} />
              <div className="space-y-5">
                <div><div className="text-mute text-[14px]">Avg fill per box</div><div className="font-bold text-[20px]">{(data.avgKg / 1000).toFixed(1)} t / {Math.round(data.avgCbm)} cbm</div></div>
                <div><div className="text-mute text-[14px]">Light-loaded boxes (&lt; 8 t)</div><div className="font-bold text-[20px]">{data.light.toFixed(1)}% of moves</div></div>
              </div>
            </div> : <div className="skel h-[180px]" />}
          </Card>
        </div>
      </div>
    </>
  );
}
