'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import type { UnitKind } from './loadTypes';
import { modelAsset, kindAsset, MODELS_3D, type Model3D } from '@/lib/bajaj/modelAssets';
import { hasWebGL, useActive, useReducedMotion, useScrollProgress } from './three/hooks';
import PhotoStage, { type Callout } from './three/PhotoStage';
import type { StageMode, StageProg } from './three/VehicleStage';

const VehicleStage = dynamic(() => import('./three/VehicleStage'), { ssr: false });

/**
 * Vehicle showcase. Without `family` it is a compact turntable for the list-page hero (representative model for the kind).
 * With `family` it is the model-page hero: real GLB with studio lighting, hotspots, an exploded view (part-split models) or a
 * packing sequence (single-mesh scans), scroll-scrubbed until the viewer takes over; photo-only families get a parallax photo film.
 */
export default function ModelShowcase3D({ kind, family, label, crate, callouts = [], packLabel }:
  { kind: UnitKind; family?: string | null; label?: string; crate?: [number, number, number] | null; callouts?: Callout[]; packLabel?: string | null }) {
  const hero = !!family;
  const asset = family ? modelAsset(family) : kindAsset(kind);
  const m3: Model3D | null = hero ? asset.model3d ?? null : kind === 'bike' ? MODELS_3D.pulsar : kind === '3w' ? MODELS_3D.rickshaw : null;
  const wrap = useRef<HTMLDivElement>(null);
  const active = useActive(wrap);
  const reduced = useReducedMotion();
  const [gl, setGl] = useState<boolean | null>(null);
  useEffect(() => { setGl(hasWebGL()); }, []);
  const props3d = !m3 && (kind === 'parts' || kind === 'crate');
  const defaultMode: StageMode | 'photo' = !hero || props3d ? 'turntable' : !m3 ? 'photo' : m3.parts ? 'explode' : 'pack';
  const [mode, setMode] = useState<StageMode | 'photo'>(defaultMode);
  useEffect(() => { setMode(defaultMode); }, [defaultMode]);
  const [linked, setLinked] = useState(true); // scroll drives the timeline until the viewer uses a control
  const prog = useRef<StageProg>({ target: 0, cur: 0, playing: false });
  const kick = useRef<() => void>(() => {});
  const [pUI, setPUI] = useState(0);
  const [ready, setReady] = useState(false);
  const scrollP = useScrollProgress(wrap, hero && linked && mode !== 'turntable', 0.85);
  useEffect(() => { if (!linked || !hero || mode === 'turntable') return; prog.current.target = scrollP; prog.current.playing = false; if (reduced) prog.current.cur = scrollP; setPUI(scrollP); kick.current(); }, [scrollP, linked, hero, mode, reduced]);

  const set = (t: number) => { setLinked(false); prog.current.playing = false; prog.current.target = t; if (reduced) prog.current.cur = t; setPUI(t); kick.current(); };
  const pick = (m: StageMode | 'photo') => { setLinked(false); setMode(m); prog.current = { target: 0, cur: 0, playing: false }; setPUI(0);
    if (m !== 'turntable' && m !== 'photo' && !reduced) { prog.current.playing = true; setPUI(1); } else if (m !== 'turntable' && m !== 'photo') { prog.current = { target: 1, cur: 1, playing: false }; setPUI(1); } kick.current(); };
  const play = () => { setLinked(false); if (prog.current.cur > 0.98) { prog.current.cur = 0; prog.current.target = 0; } prog.current.playing = !reduced; if (reduced) { prog.current.target = prog.current.cur = 1; } setPUI(1); kick.current(); };
  const onReady = useCallback(() => setReady(true), []);
  const spin = active && !reduced && (mode === 'turntable' || pUI < 0.02);

  // photo-only family, or no WebGL
  if (hero && (mode === 'photo' || gl === false)) return <div ref={wrap} className="relative w-full h-full min-h-[300px]">
    <PhotoStage asset={asset} label={label ?? ''} crate={crate ?? null} callouts={callouts} p={linked ? scrollP : pUI} />
    <Controls modes={m3 && gl ? modeList(m3) : []} mode={mode} pick={pick} p={linked ? scrollP : pUI} set={set} play={play} linked={linked} hint="Scroll to reveal the crate" showScrub />
  </div>;

  return <div ref={wrap} className={`relative w-full h-full ${hero ? 'min-h-[300px] bg-[radial-gradient(110%_80%_at_50%_10%,#FFFFFF_0%,#EEF1F6_55%,#DFE4EE_100%)]' : 'min-h-[160px]'}`}>
    {/* poster while the model streams in */}
    {!ready && (hero ? <img src={asset.photo ?? asset.thumb} alt="" className="absolute inset-0 w-full h-full object-cover opacity-30 blur-[2px]" /> : null)}
    {!ready && <div className="absolute inset-0 grid place-items-center"><div className={`h-8 w-8 rounded-full border-2 ${hero ? 'border-mist border-t-navy' : 'border-white/20 border-t-white'} animate-spin`} /></div>}
    {gl && <div className={`absolute inset-0 transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}>
      <VehicleStage m3={m3} kind={kind} mode={mode === 'photo' ? 'turntable' : mode} prog={prog} crate={crate} autoRotate={spin} compact={!hero} packLabel={packLabel ?? null} kick={kick} onReady={onReady} />
    </div>}
    {hero && props3d && <div className="absolute left-3 bottom-3 text-[11px] text-mute bg-white/85 backdrop-blur rounded-md px-2 py-1 ring-1 ring-line">Illustration: export cases on a pallet · <Link href="/bajaj/credits" className="text-navy hover:underline">CC0 models</Link></div>}
    {hero && m3 && <>
      <Controls modes={modeList(m3)} mode={mode} pick={pick} p={pUI} set={set} play={play} linked={linked} hint={mode === 'explode' ? 'Scroll to take it apart' : 'Scroll to pack it'} showScrub={mode !== 'turntable'} />
      <div className="absolute right-3 top-3 max-w-[46%] text-right text-[11px] leading-tight text-mute bg-white/85 backdrop-blur rounded-md px-2 py-1 ring-1 ring-line hidden sm:block">
        <div className="font-bold text-ink truncate">{asset.model3d?.id === 'duke' && asset.key === 'KTM_390DUKE' ? '3D scan of this model' : 'Representative 3D model'}</div>
        <div className="truncate">{m3.name} · {m3.credit.author.split(' (')[0]} · <Link href="/bajaj/credits" className="text-navy hover:underline">{m3.credit.license}</Link></div>
      </div>
    </>}
  </div>;
}

function modeList(m3: Model3D): [StageMode | 'photo', string][] {
  return [['turntable', '360°'], ...(m3.parts ? [['explode', 'Exploded'] as [StageMode, string]] : []), ['pack', 'Packing'], ['photo', 'Photo']];
}

function Controls({ modes, mode, pick, p, set, play, linked, hint, showScrub }: { modes: [StageMode | 'photo', string][]; mode: StageMode | 'photo'; pick: (m: StageMode | 'photo') => void; p: number; set: (t: number) => void; play: () => void; linked: boolean; hint: string; showScrub: boolean }) {
  return <>
    {modes.length > 0 && <div className="absolute left-3 top-3 inline-flex bg-white/90 backdrop-blur rounded-full p-0.5 text-[12px] font-bold shadow-sm ring-1 ring-line" role="group" aria-label="Showcase view">
      {modes.map(([m, l]) => <button key={m} onClick={() => pick(m)} aria-pressed={mode === m} className={`px-3 h-[28px] rounded-full ${mode === m ? 'bg-navy text-white' : 'text-navy hover:bg-mist'}`}>{l}</button>)}
    </div>}
    {showScrub && <div className="absolute left-3 bottom-3 right-3 sm:right-auto flex items-center gap-2">
      <button onClick={play} aria-label="Play sequence" className="h-[32px] w-[32px] grid place-items-center rounded-full bg-red text-white shadow-sm hover:brightness-110 shrink-0"><svg width="11" height="11" viewBox="0 0 10 10" fill="currentColor" aria-hidden><path d="M2 1l7 4-7 4z" /></svg></button>
      <div className="flex items-center gap-2 bg-white/90 backdrop-blur rounded-full px-3 h-[32px] shadow-sm ring-1 ring-line w-full sm:w-[300px]">
        <input type="range" min={0} max={1000} value={Math.round(p * 1000)} onChange={e => set(Number(e.target.value) / 1000)} aria-label="Sequence progress" className="w-full accent-[#2D3688] h-1" />
      </div>
      {linked && <span className="hidden lg:inline text-[11px] font-bold text-mute bg-white/80 rounded-full px-2.5 py-1 ring-1 ring-line whitespace-nowrap">{hint}</span>}
    </div>}
  </>;
}
