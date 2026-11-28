'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import type { ModelAsset } from '@/lib/bajaj/modelAssets';
import { easeInOut, easeOut, seg } from './hooks';

export type Callout = { k: string; v: string; est?: boolean };

/**
 * Product-film treatment for families with a licensed photo but no free 3D model: layered parallax (pointer tilt),
 * scroll/scrub-driven push-in, a crate outline that draws itself around the vehicle with its packed dimensions, and callouts.
 */
export default function PhotoStage({ asset, label, crate, callouts, p, compact = false }: { asset: ModelAsset; label: string; crate: [number, number, number] | null; callouts: Callout[]; p: number; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const onMove = (e: React.PointerEvent) => { const r = ref.current?.getBoundingClientRect(); if (!r) return; setTilt({ x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 }); };
  const zoom = 1 + 0.06 * easeInOut(seg(p, 0, 0.5));
  const draw = easeInOut(seg(p, 0.15, 0.6));
  const [cl, cw, ch] = crate ? crate.map(v => v / 1000) : [0, 0, 0];
  return <div ref={ref} onPointerMove={onMove} onPointerLeave={() => setTilt({ x: 0, y: 0 })} className="absolute inset-0 overflow-hidden [perspective:1200px]">
    {/* backdrop layers */}
    <div className="absolute inset-0 bg-[radial-gradient(110%_80%_at_50%_10%,#FFFFFF_0%,#EEF1F6_55%,#DFE4EE_100%)]" />
    <div className="absolute inset-x-0 bottom-0 h-[38%] opacity-60 [background-image:linear-gradient(#cfd6e4_1px,transparent_1px),linear-gradient(90deg,#cfd6e4_1px,transparent_1px)] [background-size:44px_44px] [mask-image:linear-gradient(to_top,black,transparent)] [transform:rotateX(62deg)] origin-bottom"
      style={{ translate: `${-tilt.x * 6}px 0` }} />
    {/* photo plate */}
    <div className={`absolute ${compact ? 'inset-[8%_10%]' : 'left-1/2 md:left-[calc(50%-104px)] top-[9%] w-[min(86%,720px)] md:w-[min(64%,720px)]'} transition-transform duration-300 ease-out`}
      style={{ transform: `${compact ? '' : 'translateX(-50%) '}rotateY(${tilt.x * 4}deg) rotateX(${-tilt.y * 3}deg) scale(${zoom})` }}>
      <div className="relative rounded-[18px] overflow-hidden shadow-[0_30px_60px_-20px_rgba(15,21,66,.45),0_8px_20px_-8px_rgba(15,21,66,.25)] ring-1 ring-white/70 bg-mist" style={{ aspectRatio: '3 / 2' }}>
        <img src={asset.photo ?? asset.thumb} srcSet={asset.photo ? `${asset.thumb} 480w, ${asset.photo} 1600w` : undefined} sizes="(max-width: 640px) 90vw, 720px" alt={label} width={1600} height={1067} className="absolute inset-0 w-full h-full object-cover" style={{ transform: `translate(${-tilt.x * 8}px, ${-tilt.y * 6}px) scale(1.06)` }} />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,rgba(15,21,66,.35))]" />
        {crate && !compact && <svg viewBox="0 0 300 200" className="absolute inset-0 w-full h-full" aria-hidden>
          <g fill="none" stroke="#fff" strokeWidth="1.4" strokeDasharray="6 4" style={{ opacity: draw }}>
            <rect x="18" y="26" width="264" height="150" rx="3" pathLength={1} strokeDasharray={`${draw} 1`} />
          </g>
          <g style={{ opacity: easeOut(seg(p, 0.45, 0.7)) }} fill="#fff" fontSize="9" fontWeight="700" fontFamily="Segoe UI, sans-serif">
            <line x1="18" x2="282" y1="186" y2="186" stroke="#fff" strokeWidth="1" /><line x1="18" x2="18" y1="182" y2="190" stroke="#fff" /><line x1="282" x2="282" y1="182" y2="190" stroke="#fff" />
            <text x="150" y="197" textAnchor="middle">{cl.toFixed(2)} m crate length · est.</text>
            <line x1="290" x2="290" y1="26" y2="176" stroke="#fff" strokeWidth="1" />
            <text x="294" y="104" textAnchor="middle" transform="rotate(90 294 104)">{ch.toFixed(2)} m</text>
          </g>
        </svg>}
      </div>
    </div>
    {/* callouts */}
    {!compact && <div className="absolute right-3 top-3 bottom-14 hidden md:flex flex-col justify-center gap-2 w-[190px]">
      {callouts.map((c, i) => { const k = easeOut(seg(p, 0.35 + i * 0.1, 0.55 + i * 0.1)); return <div key={c.k} className="rounded-[10px] bg-white/92 backdrop-blur px-3 py-2 shadow-sm ring-1 ring-line" style={{ transform: `translateX(${(1 - k) * -6}px)`, boxShadow: k > 0.5 ? '0 6px 18px -8px rgba(45,54,136,.45)' : undefined }}>
        <div className="lbl !text-[10px]">{c.k}</div><div className="font-bold text-[14px] text-ink tabular-nums">{c.v}{c.est && <span className="ml-1 text-[10px] font-bold text-[#8A6A00]">est.</span>}</div></div>; })}
    </div>}
    {!compact && <div className="absolute left-3 bottom-3 max-w-[60%] text-[11px] text-mute bg-white/85 backdrop-blur rounded-md px-2 py-1 ring-1 ring-line truncate" title={`${asset.depicts} — ${asset.credit.author}, ${asset.credit.license}`}>
      Photo: {asset.exact ? label : asset.depicts} · {asset.credit.author} · <Link href="/bajaj/credits" className="text-navy hover:underline">{asset.credit.license}</Link>
    </div>}
    {!compact && cw > 0 && <span className="sr-only">Crate {cl.toFixed(2)} by {cw.toFixed(2)} by {ch.toFixed(2)} metres</span>}
  </div>;
}
