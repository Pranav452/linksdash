'use client';
import useSWR from 'swr';
import Link from 'next/link';
import { Card } from '@/components/ui';
import { fetcher, fmt } from '@/lib/client';
import { BTitle, Est, Flag } from '@/components/bajaj/bits';

type Lane = { code: string; name: string; country: string; transit: number; hub: string | null; km: number; note: string; wos: number; containers: number; lines: { line: string; containers: number }[] };
export default function Lanes() {
  const { data } = useSWR<{ lanes: Lane[]; co2: { main: number; feeder: number } }>('/api/bajaj/lanes', fetcher);
  return <div>
    <BTitle title="Lanes & services" sub={<>Nhava Sheva to every port of discharge in the data — typical transit, transshipment hub and sea distance used for ETA, position and CO2e estimates<Est tip={`Typical port-to-port transit from published carrier schedules incl. transshipment dwell. Distance along sea-lane waypoints. CO2e: ${data?.co2.main ?? 12} g/tkm mainline, ${data?.co2.feeder ?? 20} g/tkm feeder (GLEC Framework default container-ship intensities). Suez-routed lanes assume Suez; a Cape diversion adds ~10–14 days.`} /></>} />
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {!data && Array.from({ length: 6 }, (_, i) => <div key={i} className="skel h-[190px] rounded-[14px]" />)}
      {data?.lanes.map(l => <Card key={l.code}>
        <div className="flex items-start justify-between gap-2"><div><div className="font-bold text-[16px]"><Flag c={l.country} />{l.name}</div><div className="text-[12px] text-mute">{l.country} · {l.code}</div></div><Link href={`/bajaj/work-orders?pod=${l.code}`} className="text-[12px] text-navy hover:underline whitespace-nowrap">{fmt(l.wos)} WOs →</Link></div>
        <div className="flex items-center gap-2 mt-4 text-[12.5px]"><span className="px-2 h-6 rounded-full bg-navy text-white font-bold inline-flex items-center">INNSA</span><span className="flex-1 h-px bg-line relative">{l.hub && <span className="absolute left-1/2 -translate-x-1/2 -top-3 px-2 h-6 rounded-full bg-mist text-navy font-bold inline-flex items-center whitespace-nowrap">{l.hub}</span>}</span><span className="px-2 h-6 rounded-full bg-red text-white font-bold inline-flex items-center">{l.code}</span></div>
        <div className="grid grid-cols-3 gap-2 mt-4 text-center">{[['Transit', `${l.transit} d`], ['Distance', `${fmt(l.km)} km`], ['Containers', fmt(l.containers)]].map(([a, b]) => <div key={a} className="rounded-lg bg-ice py-1.5"><div className="lbl !text-[10px]">{a}</div><div className="font-bold tabular-nums text-[13px]">{b}</div></div>)}</div>
        <div className="text-[12px] text-mute mt-3">{l.note}</div>
        <div className="text-[12px] mt-1">{l.lines.map(x => <span key={x.line} className="mr-2">{x.line} <span className="text-mute">{x.containers}</span></span>)}</div>
      </Card>)}
    </div>
  </div>;
}
