'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import ContainerSVG from './ContainerSVG';
import { EST_TIP, type LoadPlan } from './loadTypes';
import { hasWebGL } from './three/hooks';

const Container3D = dynamic(() => import('./Container3D'), { ssr: false, loading: () => <div className="skel h-[380px] sm:h-[460px] rounded-[12px]" /> });

/** Estimated container layout: precise 2D plan (default) with a 3D load view one click away. */
export default function LoadView({ plan, initial = 'plan' }: { plan: LoadPlan | null; initial?: 'plan' | '3d' }) {
  const [gl, setGl] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'plan' | '3d'>(initial);
  useEffect(() => { setGl(hasWebGL()); }, []);
  if (!plan) return <div className="rounded-[12px] border border-dashed border-line bg-ice p-8 text-center text-[13px] text-mute">No container layout available for this work order.</div>;
  return <div className="min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
      <div className="flex items-center gap-2 min-w-0">
        <span className="lbl" title={EST_TIP}>Estimated layout</span>
        <span className="text-[12px] text-mute truncate">{plan.box} · {plan.units.length} {plan.units[0]?.kind === 'parts' ? 'pallets' : plan.units[0]?.kind === 'crate' ? 'cases' : 'crates'} · {(plan.volUtil * 100).toFixed(0)}% volume <span className="font-bold text-[10.5px]">est.</span></span>
      </div>
      <div className="inline-flex bg-mist rounded-full p-0.5 text-[12px] font-bold" role="tablist" aria-label="Layout view">
        {([['plan', 'Plan'], ['3d', '3D view']] as const).map(([t, l]) => <button key={t} role="tab" aria-selected={tab === t} disabled={t === '3d' && gl === false} title={t === '3d' && gl === false ? '3D view needs WebGL' : undefined}
          onClick={() => setTab(t)} className={`px-3.5 h-[28px] rounded-full disabled:opacity-40 ${tab === t ? 'bg-navy text-white' : 'text-navy hover:bg-white/60'}`}>{l}</button>)}
      </div>
    </div>
    {tab === '3d' && gl ? <Container3D plan={plan} /> : <ContainerSVG plan={plan} />}
  </div>;
}
