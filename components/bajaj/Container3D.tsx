'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EST_TIP, type LoadPlan, type LoadUnit } from './loadTypes';
import { UtilBar, HazDiamond, CheckBadge } from './ContainerSVG';
import ContainerScene, { STAGES, LOAD_A, LOAD_B, type Prog } from './three/ContainerScene';
import { useActive, useReducedMotion } from './three/hooks';

export { useActive, useReducedMotion } from './three/hooks';

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const KIND_LABEL: Record<string, [string, string]> = { bike: ['CBU steel-frame crates', 'crates'], '3w': ['CBU steel-frame crates', 'crates'], crate: ['Kit cases', 'cases'], parts: ['Cartons on pallets', 'pallets'] };

/**
 * 3D load view: real-scale ISO container (doors swing open, near wall cuts away) and the estimated load plan sliding in
 * row by row. Plays once when first scrolled into view; scrub or jump to Closed / Open / Loaded. Reduced motion → loaded still.
 */
export default function Container3D({ plan }: { plan: LoadPlan }) {
  const wrap = useRef<HTMLDivElement>(null);
  const active = useActive(wrap, '0px');
  const reduced = useReducedMotion();
  const prog = useRef<Prog>({ target: 0, cur: 0, playing: false, speed: 0.16 });
  const [p, setP] = useState(0);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState<{ u: LoadUnit; x: number; y: number } | null>(null);
  const played = useRef(false);
  const kick = useRef<() => void>(() => {});

  // replay when the plan (selected container) changes
  useEffect(() => { played.current = false; if (reduced) { prog.current = { target: 1, cur: 1, playing: false, speed: 0.16 }; setP(1); } else { prog.current = { target: 0, cur: 0, playing: false, speed: 0.16 }; setP(0); } kick.current(); }, [plan, reduced]);
  useEffect(() => { if (!ready || !active || played.current || reduced) return; played.current = true; prog.current.playing = true; kick.current(); }, [ready, active, reduced]);

  const go = (t: number) => { prog.current.playing = false; prog.current.target = t; if (reduced) prog.current.cur = t; kick.current(); };
  const play = () => { if (prog.current.cur > 0.98) { prog.current.cur = 0; prog.current.target = 0; } prog.current.playing = true; kick.current(); };
  const onHover = useCallback((u: LoadUnit | null, x?: number, y?: number) => {
    if (!u || x == null || y == null || !wrap.current) return setTip(null);
    const r = wrap.current.getBoundingClientRect(); setTip({ u, x: x - r.left, y: y - r.top });
  }, []);
  const onReady = useCallback(() => setReady(true), []);
  const kind = plan.units[0]?.kind ?? 'crate'; const [kl, noun] = KIND_LABEL[kind] ?? KIND_LABEL.crate; const u0 = plan.units[0];
  const loadedN = useMemo(() => { if (p >= LOAD_B) return plan.units.length; if (p <= LOAD_A) return 0; return Math.round(plan.units.length * ((p - LOAD_A) / (LOAD_B - LOAD_A))); }, [p, plan.units.length]);
  const stage = p < 0.08 ? 'closed' : p < 0.9 ? 'open' : 'loaded';

  return <div ref={wrap} className="relative rounded-[12px] overflow-hidden bg-[radial-gradient(120%_90%_at_50%_0%,#FFFFFF_0%,#EEF1F6_55%,#E1E6EF_100%)] h-[380px] sm:h-[460px]">
    <div className={`absolute inset-0 transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}>
      <ContainerScene plan={plan} prog={prog} onTick={setP} onReady={onReady} onHover={onHover} kick={kick} />
    </div>
    {!ready && <div className="absolute inset-0 grid place-items-center">
      {/* still poster while the 3D scene streams in */}
      <svg viewBox="0 0 800 400" className="absolute inset-0 w-full h-full opacity-60" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <ellipse cx="410" cy="318" rx="300" ry="26" fill="#1b2240" opacity=".12" />
        <polygon points="140,150 580,80 680,115 240,185" fill="#3A4C8C" />
        <polygon points="240,185 680,115 680,235 240,305" fill="#2F3F7A" />
        <polygon points="140,150 240,185 240,305 140,270" fill="#26346A" />
        {Array.from({ length: 31 }, (_, i) => { const t = (i + 0.5) / 31; return <line key={i} x1={240 + 440 * t} y1={185 - 70 * t} x2={240 + 440 * t} y2={305 - 70 * t} stroke="#26346A" strokeWidth="3" />; })}
        {[0.33, 0.66].map(f => <line key={f} x1={140 + 100 * f} y1={150 + 35 * f} x2={140 + 100 * f} y2={270 + 35 * f} stroke="#B9C0CC" strokeWidth="2.5" />)}
      </svg>
      <div className="relative text-center"><div className="mx-auto h-9 w-9 rounded-full border-2 border-mist border-t-navy animate-spin" /><div className="mt-3 text-[12px] font-bold text-ink bg-white/80 rounded-full px-3 py-1">Preparing 3D container…</div></div>
    </div>}

    {/* stage + replay */}
    <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
      <div className="inline-flex bg-white/90 backdrop-blur rounded-full p-0.5 text-[12px] font-bold shadow-sm ring-1 ring-line" role="group" aria-label="Load stage">
        {([['closed', 'Closed'], ['open', 'Doors open'], ['loaded', 'Loaded']] as const).map(([s, l]) => <button key={s} onClick={() => go(STAGES[s])} aria-pressed={stage === s}
          className={`px-3 h-[28px] rounded-full ${stage === s ? 'bg-navy text-white' : 'text-navy hover:bg-mist'}`}>{l}</button>)}
      </div>
      <button onClick={play} className="h-[30px] px-3 rounded-full bg-red text-white text-[12px] font-bold shadow-sm hover:brightness-110 inline-flex items-center gap-1.5">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden><path d="M2 1l7 4-7 4z" /></svg>{p > 0.98 ? 'Replay loading' : 'Play loading'}</button>
    </div>
    {/* fill */}
    <div className="absolute right-3 top-3 w-[220px] max-w-[46%] bg-white/92 backdrop-blur rounded-[10px] p-3 space-y-2 shadow-sm ring-1 ring-line hidden sm:block">
      <div className="flex items-baseline justify-between text-[12px]"><span className="font-bold text-ink">{fmt(loadedN)} / {fmt(plan.units.length)} {noun}</span><span className="text-mute font-bold text-[10.5px]" title={EST_TIP}>est.</span></div>
      <UtilBar label="Volume" v={plan.volUtil * Math.min(1, loadedN / Math.max(1, plan.units.length))} />
      <UtilBar label="Payload" v={plan.wtUtil * Math.min(1, loadedN / Math.max(1, plan.units.length))} />
      {plan.haz && <div className="flex items-center gap-1.5 text-[11px] font-bold text-ink"><HazDiamond size={22} />Class 9 dangerous goods</div>}
    </div>
    {/* scrubber + legend */}
    <div className="absolute left-3 right-3 bottom-3 flex flex-wrap items-center gap-x-3 gap-y-2">
      <div className="flex items-center gap-2 bg-white/90 backdrop-blur rounded-full pl-3 pr-3 h-[32px] shadow-sm ring-1 ring-line flex-1 min-w-[180px] max-w-[420px]">
        <span className="text-[11px] font-bold text-mute shrink-0">Scrub</span>
        <input type="range" min={0} max={1000} value={Math.round(p * 1000)} aria-label="Loading progress" onChange={e => go(Number(e.target.value) / 1000)} className="w-full accent-[#2D3688] h-1" />
      </div>
      <div className="text-[11.5px] text-ink bg-white/90 backdrop-blur rounded-[8px] px-2.5 py-1.5 shadow-sm ring-1 ring-line">
        <b>{kl}</b> · {u0 ? <>{(u0.l / 1000).toFixed(2)} × {(u0.w / 1000).toFixed(2)} × {(u0.h / 1000).toFixed(2)} m</> : '—'} <span className="text-mute">est.</span>
        <span className="hidden md:inline"> · <span className="font-mono">{plan.containerNo}</span>{/^[A-Z]{4}\d{7}$/.test(plan.containerNo) && <span className="ml-1 align-middle inline-block scale-75"><CheckBadge ok={plan.checkOk} /></span>}</span>
      </div>
    </div>
    {tip && <div className="pointer-events-none absolute z-10 bg-deep text-white rounded-lg px-3 py-2 text-[12px] shadow-lg" style={{ left: Math.min(tip.x + 14, (wrap.current?.clientWidth ?? 9999) - 190), top: tip.y + 14 }}>
      <div className="font-bold">{tip.u.model}</div>
      <div>{fmt(tip.u.l)} × {fmt(tip.u.w)} × {fmt(tip.u.h)} mm <span className="opacity-60">est.</span></div><div>{fmt(tip.u.kg)} kg <span className="opacity-60">est.</span></div>
    </div>}
  </div>;
}
