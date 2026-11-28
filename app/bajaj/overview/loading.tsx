// Server-rendered skeleton shaped like the overview: header, snapshot strip, KPI tiles, first chart row.
const S = ({ className = '' }: { className?: string }) => <div className={`skel ${className}`} />;
const C = ({ h, className = '' }: { h: number; className?: string }) => <div className={`bg-white rounded-[14px] border border-line p-5 ${className}`}><S className="h-4 w-40 mb-5" /><div className="skel w-full" style={{ height: h }} /></div>;
export default function Loading() {
  return <div>
    <div className="mb-5"><S className="h-8 w-72" /><S className="h-3 w-96 max-w-full mt-3" /><S className="h-4 w-[420px] max-w-full mt-3" /></div>
    <C h={64} />
    <S className="h-5 w-64 mt-8 mb-4" />
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="bg-white rounded-[14px] border border-line p-4 h-[124px]"><S className="h-3 w-24" /><S className="h-8 w-28 mt-5" /></div>)}</div>
    <div className="grid xl:grid-cols-[1.6fr_1fr] gap-4 mt-8"><C h={340} /><C h={340} /></div>
  </div>;
}
