'use client';
import { useStats, signed, fmt } from '@/lib/client';
import { Card, Tile, PageTitle, ErrorNote } from '@/components/ui';
import { RevCost } from '@/components/lazy';

type D = { tiles: Record<'revenue' | 'cost' | 'margin' | 'per', { v: number; d: number }>; monthly: { label: string; rev: number; cost: number }[]; clients: { client: string; margin: number; revenue: number }[] };

export default function Fin() {
  const { data, error } = useStats<D>('financials'); const t = data?.tiles;
  const big = (t?.revenue.v ?? 0) >= 1e6, div = big ? 1e6 : 1e3, unit = big ? ' M' : ' k';
  const mmax = data ? Math.max(...data.clients.map(c => c.margin)) * 1.08 : 1;
  return (
    <>
      <PageTitle eyebrow="07  FINANCIALS" title="Margin, not guesswork." sub="Revenue, cost and margin by month and by client." />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile first label="Revenue" v={t && t.revenue.v / div} dec={2} pre="€" suf={unit} delta={t && signed(t.revenue.d, 1, '%')} good={!!t && t.revenue.d >= 0} />
        <Tile label="Cost" v={t && t.cost.v / div} dec={2} pre="€" suf={unit} delta={t && signed(t.cost.d, 1, '%')} good={!!t && t.cost.d <= t.revenue.d} delay={120} />
        <Tile label="Gross margin" v={t?.margin.v} dec={1} suf="%" delta={t && signed(t.margin.d, 1, ' pt')} good={!!t && t.margin.d >= 0} delay={240} />
        <Tile label="Per shipment" v={t?.per.v} pre="€" delta={t && (t.per.d >= 0 ? '+€ ' : '−€ ') + fmt(Math.abs(t.per.d))} good={!!t && t.per.d >= 0} delay={360} />
      </div>
      <div className="grid lg:grid-cols-[1.7fr_1fr] gap-4 mt-4">
        <Card title="Revenue vs cost · € k" delay={150} right={<span className="text-[13px] text-mute">last 12 months</span>}>{data ? <RevCost data={data.monthly} /> : <div className="skel h-[320px]" />}</Card>
        <Card title="Margin by client" delay={250}>
          {data ? data.clients.map((c, i) => (
            <div key={c.client} className="py-2.5">
              <div className="flex justify-between"><span className="font-bold text-[15px]">{c.client}</span><span className="num text-[15px]">{c.margin.toFixed(1)}%</span></div>
              <span className="block h-2.5 rounded-full bg-mist mt-2"><span className="block h-full rounded-full bar-x" style={{ width: `${(c.margin / mmax) * 100}%`, background: i ? '#2D3688' : '#D33A35', animationDelay: `${i * 80}ms` }} /></span>
            </div>)) : <div className="skel h-[320px]" />}
        </Card>
      </div>
    </>
  );
}
