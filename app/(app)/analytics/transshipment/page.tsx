'use client';
import { useStats, fmt } from '@/lib/client';
import { Card, PageTitle, ErrorNote, Count } from '@/components/ui';
import Sub from '../Sub';

type D = { direct: number; trans: number; hubs: { code: string; name: string; n: number }[]; avgDirect: number; avgHub: number; added: number };

export default function Trans() {
  const { data, error } = useStats<D>('transshipment');
  const tot = data ? data.direct + data.trans || 1 : 1, dp = data ? Math.round((100 * data.direct) / tot) : 0;
  const hmax = data?.hubs[0]?.n || 1, dmax = data ? Math.max(data.avgDirect, data.avgHub) * 1.02 : 1;
  return (
    <>
      <PageTitle eyebrow="06  TRANSSHIPMENT" title="Direct, or via a hub?" sub="See where cargo waits and what it costs in days." />
      <Sub />
      {error && <ErrorNote msg={error.message} />}
      <Card title="Direct vs transshipped · sea shipments">
        {data ? <>
          <div className="flex h-14 rounded-[10px] overflow-hidden text-white font-bold text-[16px] sm:text-[20px]">
            <div className="bg-navy flex items-center px-4 sm:px-5 bar-x whitespace-nowrap" style={{ width: `${dp}%` }}>Direct&nbsp;&nbsp;<Count v={dp} />%</div>
            <div className="bg-red flex items-center justify-end px-4 sm:px-5 flex-1 whitespace-nowrap"><Count v={100 - dp} />%&nbsp;&nbsp;<span className="hidden sm:inline">Transshipped</span></div>
          </div>
          <div className="flex justify-between text-[14px] text-mute mt-3"><span>{fmt(data.direct)} shipments</span><span>{fmt(data.trans)} shipments</span></div>
        </> : <div className="skel h-20" />}
      </Card>
      <div className="grid lg:grid-cols-[1.7fr_1fr] gap-4 mt-4">
        <Card title="Top transshipment hubs" delay={150}>
          {data ? data.hubs.map((h, i) => (
            <div key={h.code} className="grid grid-cols-[110px_1fr_56px] sm:grid-cols-[170px_1fr_64px] items-center gap-3 py-3">
              <div><div className="font-bold text-[16px] truncate">{h.name}</div><div className="font-[family-name:var(--font-mono)] text-[12px] text-mute">{h.code}</div></div>
              <span className="h-6"><span className="block h-full rounded-md bar-x" style={{ width: `${(h.n / hmax) * 100}%`, background: i ? '#B9C2EA' : '#D33A35', animationDelay: `${i * 90}ms` }} /></span>
              <span className="num text-right text-[16px]"><Count v={h.n} /></span>
            </div>)) : <div className="skel h-[300px]" />}
        </Card>
        <Card title="Cost of the stop" delay={250}>
          {data ? <>
            <div className="num text-red text-[64px] sm:text-[72px] leading-none mt-2"><Count v={data.added} dec={1} pre={data.added >= 0 ? '+' : ''} /></div>
            <div className="text-mute text-[15px] mt-2">days added on average</div>
            {[['Direct', data.avgDirect, '#2D3688'], ['Via hub', data.avgHub, '#D33A35']].map(([n, v, c], i) => (
              <div key={n as string} className="mt-7">
                <div className="flex justify-between"><span className="font-bold text-[15px]">{n}</span><span className="font-bold text-[15px]">{(v as number).toFixed(1)} d</span></div>
                <span className="block h-3.5 rounded-full mt-2 bar-x" style={{ width: `${((v as number) / dmax) * 100}%`, background: c as string, animationDelay: `${300 + i * 150}ms` }} />
              </div>))}
          </> : <div className="skel h-[300px]" />}
        </Card>
      </div>
    </>
  );
}
