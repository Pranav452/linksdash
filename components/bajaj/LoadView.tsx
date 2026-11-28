'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import ContainerSVG from './ContainerSVG';
import { EST_TIP, type LoadPlan } from './loadTypes';

const Container3D = dynamic(() => import('./Container3D'), { ssr: false, loading: () => <div className="skel" style={{ height: 420 }} /> });

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}

export default function LoadView({ plan }: { plan: LoadPlan | null }) {
  const [gl, setGl] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'3D' | '2D'>('3D');
  useEffect(() => { const ok = hasWebGL(); setGl(ok); if (!ok) setTab('2D'); }, []);
  if (!plan) return <div className="rounded-[12px] border border-dashed border-line bg-ice p-8 text-center text-[13px] text-mute">No container layout available</div>;
  return <div className="min-w-0">
    <div className="flex items-center justify-between gap-3 mb-3">
      <span className="lbl" title={EST_TIP}>Estimated layout</span>
      <div className="inline-flex bg-mist rounded-full p-0.5 text-[12px] font-bold" role="tablist">
        {(['3D', '2D'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} disabled={t === '3D' && gl === false} title={t === '3D' && gl === false ? '3D view needs WebGL' : undefined}
          onClick={() => setTab(t)} className={`px-3 h-[26px] rounded-full disabled:opacity-40 ${tab === t ? 'bg-navy text-white' : 'text-navy'}`}>{t}</button>)}
      </div>
    </div>
    {tab === '3D' && gl ? <Container3D plan={plan} /> : tab === '3D' && gl === null ? <div className="skel" style={{ height: 420 }} /> : <ContainerSVG plan={plan} />}
  </div>;
}
