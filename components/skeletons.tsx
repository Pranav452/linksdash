// Server-renderable skeletons for loading.tsx files
const S = ({ className = '' }: { className?: string }) => <div className={`skel ${className}`} />;
const CardS = ({ h, className = '' }: { h: number; className?: string }) => <div className={`bg-white rounded-[14px] border border-line p-5 ${className}`}><S className="h-4 w-40 mb-5" /><S className="w-full" /><div className="skel w-full" style={{ height: h }} /></div>;
export function TitleS() { return <div className="mb-5"><S className="h-3 w-32" /><S className="h-8 w-72 mt-3" /></div>; }
export function TilesS() { return <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[0, 1, 2, 3].map(i => <div key={i} className="bg-white rounded-[14px] border border-line p-5 h-[140px]"><S className="h-3 w-24" /><S className="h-9 w-32 mt-6" /></div>)}</div>; }
export function DashS({ tiles = true }: { tiles?: boolean }) {
  return <div><TitleS />{tiles && <TilesS />}<div className="grid lg:grid-cols-[1.6fr_1fr] gap-4 mt-4"><CardS h={320} /><CardS h={320} /></div></div>;
}
export function TableS() { return <div><TitleS /><div className="bg-white rounded-[14px] border border-line p-5"><S className="h-11 w-full max-w-sm" />{Array.from({ length: 10 }, (_, i) => <S key={i} className="h-10 w-full mt-3" />)}</div></div>; }
export function TrackS() { return <div><TitleS /><div className="grid lg:grid-cols-[1.9fr_1fr] gap-4"><CardS h={340} /><CardS h={340} /></div><CardS h={110} className="mt-4" /></div>; }
