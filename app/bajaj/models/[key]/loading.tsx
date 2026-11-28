/** model page skeleton: title, showcase + spec panel, charts, table — same grid as the page */
export default function Loading() {
  return <div>
    <div className="skel h-3 w-28" /><div className="skel h-8 w-64 mt-4" /><div className="skel h-4 w-96 mt-3" /><div className="skel h-4 w-72 mt-3 mb-5" />
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-4">
      <div className="skel h-[360px] sm:h-[440px] lg:h-[470px] !rounded-[14px]" />
      <div className="bg-white rounded-[14px] border border-line p-5 grid grid-cols-2 gap-2 content-start">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel h-[58px]" />)}</div>
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-4 mt-10"><div className="skel h-[330px] !rounded-[14px]" /><div className="skel h-[330px] !rounded-[14px]" /></div>
  </div>;
}
