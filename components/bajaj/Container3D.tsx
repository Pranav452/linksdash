'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { EST_TIP, modelColors, weightColor, type LoadPlan, type LoadUnit, type UnitKind } from './loadTypes';
import { UtilBar, CheckBadge, HazDiamond } from './ContainerSVG';

/* ---------- shared helpers ---------- */
export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => { const m = matchMedia('(prefers-reduced-motion: reduce)'); setR(m.matches); const f = () => setR(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return r;
}
/** true while element is on screen and tab visible */
export function useActive(ref: React.RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(true); const [vis, setVis] = useState(true);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '100px' }); io.observe(el);
    const f = () => setVis(!document.hidden); f(); document.addEventListener('visibilitychange', f);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', f); };
  }, [ref]);
  return inView && vis;
}

type GeoKey = 'box' | 'torus' | 'cyl';
type Part = { g: GeoKey; p: [number, number, number]; s: [number, number, number]; r?: [number, number, number]; body?: boolean; c?: string };
const DARK = '#1E2233', STEEL = '#8E96B5', WOOD = '#B98A55', CARD = '#C9A878';
/** parts in unit-normalised space (-0.5..0.5); x = length, y = up, z = width */
export const PARTS: Record<UnitKind, Part[]> = {
  bike: [
    { g: 'torus', p: [-0.31, -0.2, 0], s: [0.36, 0.58, 0.22], c: DARK },
    { g: 'torus', p: [0.31, -0.2, 0], s: [0.36, 0.58, 0.22], c: DARK },
    { g: 'box', p: [0, -0.06, 0], s: [0.6, 0.07, 0.1], c: STEEL },
    { g: 'box', p: [-0.04, -0.18, 0], s: [0.2, 0.2, 0.22], c: DARK },
    { g: 'box', p: [0.08, 0.1, 0], s: [0.24, 0.16, 0.34], body: true },
    { g: 'box', p: [-0.17, 0.06, 0], s: [0.26, 0.06, 0.26], c: DARK },
    { g: 'box', p: [0.27, 0.06, 0], s: [0.05, 0.52, 0.08], r: [0, 0, -0.35], c: STEEL },
    { g: 'box', p: [0.22, 0.31, 0], s: [0.05, 0.05, 0.8], c: DARK },
  ],
  '3w': [
    { g: 'box', p: [0.18, 0.06, 0], s: [0.62, 0.78, 0.96], body: true },
    { g: 'box', p: [-0.26, -0.06, 0], s: [0.46, 0.56, 0.96], body: true },
    { g: 'box', p: [0.0, 0.46, 0], s: [1.0, 0.06, 1.0], c: DARK },
    { g: 'box', p: [0.42, 0.18, 0], s: [0.06, 0.4, 0.8], c: '#BFD4EA' },
    { g: 'torus', p: [0.4, -0.38, 0], s: [0.18, 0.24, 0.1], c: DARK },
    { g: 'torus', p: [-0.3, -0.38, 0.42], s: [0.18, 0.24, 0.1], c: DARK },
    { g: 'torus', p: [-0.3, -0.38, -0.42], s: [0.18, 0.24, 0.1], c: DARK },
  ],
  crate: [
    { g: 'box', p: [0, 0, 0], s: [0.99, 0.99, 0.99], c: WOOD },
    { g: 'box', p: [0, 0.3, 0], s: [1.01, 0.1, 1.01], body: true },
    { g: 'box', p: [0, -0.3, 0], s: [1.01, 0.1, 1.01], body: true },
  ],
  parts: [
    { g: 'box', p: [0, 0, 0], s: [0.98, 0.98, 0.98], c: CARD },
    { g: 'box', p: [0, 0, 0], s: [0.12, 1.0, 1.0], body: true },
  ],
};
function makeGeos(): Record<GeoKey, THREE.BufferGeometry> {
  return { box: new THREE.BoxGeometry(1, 1, 1), torus: new THREE.TorusGeometry(0.42, 0.09, 6, 16), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10) };
}

/* ---------- animation timing ---------- */
const DOOR_OPEN = 1.95, DOOR_T = 0.8;
function schedule(n: number) {
  const fly = Math.min(0.6, 0.35 + 3 / Math.max(1, n));
  const stagger = n > 1 ? Math.min(0.14, (6 - fly) / n) : 0;
  return { fly, stagger, load: fly + stagger * Math.max(0, n - 1) };
}
const ease = (t: number) => 1 - (1 - t) ** 3;
type Anim = { mode: 'opening' | 'load' | 'closing' | 'still'; t0: number; door: number };

/* ---------- scene ---------- */
function Shell({ L, W, H, doorRefs }: { L: number; W: number; H: number; doorRefs: React.RefObject<(THREE.Group | null)[]> }) {
  const ribRef = useRef<THREE.InstancedMesh>(null);
  const ribs = useMemo(() => {
    const out: THREE.Matrix4[] = []; const step = 0.28; const n = Math.floor(L / step);
    for (let i = 0; i < n; i++) out.push(new THREE.Matrix4().compose(new THREE.Vector3(-L / 2 + step * (i + 0.5), H / 2, -W / 2 - 0.03), new THREE.Quaternion(), new THREE.Vector3(0.12, H, 0.05)));
    const nf = Math.floor(W / step);
    for (let i = 0; i < nf; i++) out.push(new THREE.Matrix4().compose(new THREE.Vector3(-L / 2 - 0.03, H / 2, -W / 2 + step * (i + 0.5)), new THREE.Quaternion(), new THREE.Vector3(0.05, H, 0.12)));
    return out;
  }, [L, W, H]);
  useEffect(() => { const m = ribRef.current; if (!m) return; ribs.forEach((x, i) => m.setMatrixAt(i, x)); m.instanceMatrix.needsUpdate = true; }, [ribs]);
  const wall = '#3A44A0';
  return <group>
    <mesh position={[0, -0.04, 0]} receiveShadow><boxGeometry args={[L + 0.1, 0.08, W + 0.1]} /><meshStandardMaterial color="#6B5A45" /></mesh>
    <mesh position={[0, H / 2, -W / 2 - 0.01]}><boxGeometry args={[L, H, 0.02]} /><meshStandardMaterial color={wall} /></mesh>
    <mesh position={[-L / 2 - 0.01, H / 2, 0]}><boxGeometry args={[0.02, H, W]} /><meshStandardMaterial color={wall} /></mesh>
    <instancedMesh ref={ribRef} args={[undefined, undefined, ribs.length]} key={ribs.length}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#2D3688" /></instancedMesh>
    {/* cut-away near wall + roof */}
    <mesh position={[0, H / 2, W / 2 + 0.01]}><boxGeometry args={[L, H, 0.02]} /><meshStandardMaterial color={wall} transparent opacity={0.1} depthWrite={false} /></mesh>
    <mesh position={[0, H + 0.01, 0]}><boxGeometry args={[L, 0.02, W]} /><meshStandardMaterial color={wall} transparent opacity={0.06} depthWrite={false} /></mesh>
    {[[0, H, W / 2], [0, H, -W / 2], [0, 0, W / 2]].map((p, i) => <mesh key={i} position={p as [number, number, number]}><boxGeometry args={[L + 0.1, 0.08, 0.08]} /><meshStandardMaterial color="#D33A35" /></mesh>)}
    {[[-L / 2, W / 2], [L / 2, W / 2], [L / 2, -W / 2], [-L / 2, -W / 2]].map(([x, z], i) => <mesh key={'p' + i} position={[x, H / 2, z]}><boxGeometry args={[0.1, H + 0.08, 0.1]} /><meshStandardMaterial color="#D33A35" /></mesh>)}
    {/* doors, hinged at the two door-end corners */}
    {[-1, 1].map((side, i) => <group key={side} ref={g => { doorRefs.current[i] = g; }} position={[L / 2 + 0.05, H / 2, side * W / 2]}>
      <mesh position={[0.02, 0, -side * W / 4]}><boxGeometry args={[0.04, H, W / 2]} /><meshStandardMaterial color="#2D3688" /></mesh>
      {[-0.32, -0.1, 0.1, 0.32].map(f => <mesh key={f} position={[0.05, f * H, -side * W / 4]}><boxGeometry args={[0.03, 0.06, W / 2 - 0.08]} /><meshStandardMaterial color="#3A44A0" /></mesh>)}
      <mesh position={[0.07, 0, -side * (W / 2 - 0.12)]}><boxGeometry args={[0.03, H * 0.92, 0.03]} /><meshStandardMaterial color="#C0C6DA" /></mesh>
    </group>)}
  </group>;
}

function Units({ plan, colorMode, anim, onDone, onHover, reduced }: { plan: LoadPlan; colorMode: 'model' | 'weight'; anim: React.RefObject<Anim>; onDone: () => void; onHover: (u: LoadUnit | null, e?: ThreeEvent<PointerEvent>) => void; reduced: boolean }) {
  const geos = useMemo(makeGeos, []);
  useEffect(() => () => Object.values(geos).forEach(g => g.dispose()), [geos]);
  const L = plan.inner.l / 1000, W = plan.inner.w / 1000;
  const byKind = useMemo(() => { const m = new Map<UnitKind, LoadUnit[]>(); for (const u of plan.units) { const a = m.get(u.kind) ?? []; a.push(u); m.set(u.kind, a); } return m; }, [plan.units]);
  const order = useMemo(() => { const s = [...plan.units].sort((a, b) => a.x - b.x || a.z - b.z || a.y - b.y); const m = new Map<number, number>(); s.forEach((u, i) => m.set(u.id, i)); return m; }, [plan.units]);
  const sched = useMemo(() => schedule(plan.units.length), [plan.units.length]);
  const refs = useRef<Map<string, THREE.InstancedMesh>>(new Map());
  const colors = useMemo(() => {
    const mc = modelColors(plan.units); const kgs = plan.units.map(u => u.kg); const lo = Math.min(...kgs), hi = Math.max(...kgs);
    return (u: LoadUnit) => new THREE.Color(colorMode === 'model' ? mc.get(u.model)! : weightColor(u.kg, lo, hi));
  }, [plan.units, colorMode]);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), pm: new THREE.Matrix4(), v: new THREE.Vector3(), s: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler() }), []);
  const partMats = useMemo(() => {
    const o: Record<string, THREE.Matrix4> = {};
    (Object.keys(PARTS) as UnitKind[]).forEach(k => PARTS[k].forEach((p, i) => { o[k + i] = new THREE.Matrix4().compose(new THREE.Vector3(...p.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.r ?? [0, 0, 0]))), new THREE.Vector3(...p.s)); }));
    return o;
  }, []);

  const write = (time: number | null) => {
    for (const [kind, list] of byKind) {
      list.forEach((u, idx) => {
        let k = 1; // 0..1 flight progress
        if (time != null) { const st = order.get(u.id)! * sched.stagger; k = Math.max(0, Math.min(1, (time - st) / sched.fly)); }
        const cx = (u.x + u.l / 2) / 1000 - L / 2, cy = (u.z + u.h / 2) / 1000, cz = (u.y + u.w / 2) / 1000 - W / 2;
        const e = ease(k); const sx = L / 2 + 1.2 + u.l / 2000;
        tmp.v.set(sx + (cx - sx) * e, cy + (1 - e) * 0.5, cz);
        const sc = k <= 0 ? 0 : 1;
        tmp.s.set((u.l / 1000) * sc, (u.h / 1000) * sc, (u.w / 1000) * sc);
        tmp.m.compose(tmp.v, tmp.q.identity(), tmp.s);
        PARTS[kind].forEach((_, pi) => { const mesh = refs.current.get(kind + pi); if (!mesh) return; tmp.pm.multiplyMatrices(tmp.m, partMats[kind + pi]); mesh.setMatrixAt(idx, tmp.pm); });
      });
      PARTS[kind].forEach((_, pi) => { const mesh = refs.current.get(kind + pi); if (mesh) { mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); } });
    }
  };
  // colours
  useEffect(() => {
    for (const [kind, list] of byKind) PARTS[kind].forEach((p, pi) => {
      const mesh = refs.current.get(kind + pi); if (!mesh || !p.body) return;
      list.forEach((u, i) => mesh.setColorAt(i, colors(u))); if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
  }, [byKind, colors]);
  useEffect(() => { write(null); }, [byKind]); // eslint-disable-line react-hooks/exhaustive-deps

  const invalidate = useThree(s => s.invalidate);
  useEffect(() => { invalidate(); }, [colorMode, invalidate]);
  useFrame(({ clock }) => {
    const a = anim.current; if (a.mode !== 'load') return;
    const t = clock.getElapsedTime() - a.t0;
    write(reduced ? 1e9 : t);
    if (reduced || t >= sched.load) { write(null); onDone(); }
    invalidate();
  });

  return <>{[...byKind].map(([kind, list]) => PARTS[kind].map((p, pi) => <instancedMesh key={kind + pi + ':' + list.length} ref={m => { if (m) refs.current.set(kind + pi, m); else refs.current.delete(kind + pi); }} args={[geos[p.g], undefined, list.length]} frustumCulled={false}
    onPointerMove={e => { e.stopPropagation(); if (e.instanceId != null) onHover(list[e.instanceId], e); }} onPointerOut={() => onHover(null)}>
    <meshStandardMaterial color={p.body ? '#ffffff' : p.c} roughness={0.7} />
  </instancedMesh>))}</>;
}

function Doors({ anim, doorRefs, reduced, onClosed }: { anim: React.RefObject<Anim>; doorRefs: React.RefObject<(THREE.Group | null)[]>; reduced: boolean; onClosed: () => void }) {
  const invalidate = useThree(s => s.invalidate);
  const apply = (ang: number) => { const [a, b] = doorRefs.current; if (a) a.rotation.y = -ang; if (b) b.rotation.y = ang; };
  useFrame(({ clock }) => {
    const a = anim.current; const t = clock.getElapsedTime() - a.t0;
    if (a.mode === 'opening' || a.mode === 'closing') {
      const p = reduced ? 1 : Math.min(1, t / DOOR_T); const e = ease(p);
      a.door = a.mode === 'opening' ? DOOR_OPEN * e : DOOR_OPEN * (1 - e);
      apply(a.door);
      if (p >= 1) { const wasClosing = a.mode === 'closing'; a.mode = 'still'; if (wasClosing) onClosed(); } else invalidate();
    } else apply(a.door);
  });
  return null;
}

export default function Container3D({ plan }: { plan: LoadPlan }) {
  const wrap = useRef<HTMLDivElement>(null);
  const active = useActive(wrap);
  const reduced = useReducedMotion();
  const [colorMode, setColorMode] = useState<'model' | 'weight'>('model');
  const [tip, setTip] = useState<{ u: LoadUnit; x: number; y: number } | null>(null);
  const [sealed, setSealed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const anim = useRef<Anim>({ mode: 'opening', t0: 0, door: 0 });
  const doorRefs = useRef<(THREE.Group | null)[]>([null, null]);
  const clockRef = useRef<{ now: () => number; inv: () => void } | null>(null);
  const L = plan.inner.l / 1000, W = plan.inner.w / 1000, H = plan.inner.h / 1000;
  const mc = useMemo(() => modelColors(plan.units), [plan.units]);
  useEffect(() => { if (reduced) { anim.current = { mode: 'still', t0: 0, door: DOOR_OPEN }; clockRef.current?.inv(); } }, [reduced]);

  const play = () => {
    const c = clockRef.current; if (!c || playing) return;
    setSealed(false); setPlaying(true);
    anim.current = { mode: 'load', t0: c.now(), door: DOOR_OPEN }; c.inv();
  };
  const loaded = () => { const c = clockRef.current; anim.current = { mode: 'closing', t0: c ? c.now() : 0, door: DOOR_OPEN }; c?.inv(); };
  const closed = () => { setSealed(true); setPlaying(false); };
  const hover = (u: LoadUnit | null, e?: ThreeEvent<PointerEvent>) => {
    if (!u || !e || !wrap.current) return setTip(null);
    const r = wrap.current.getBoundingClientRect(); setTip({ u, x: e.nativeEvent.clientX - r.left, y: e.nativeEvent.clientY - r.top });
  };
  const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
  const camD = Math.max(L, 6);

  return <div ref={wrap} className="relative rounded-[12px] overflow-hidden bg-[linear-gradient(180deg,#F3F5FA,#E3E7F1)]" style={{ height: 420 }}>
    <Canvas dpr={[1, 1.5]} frameloop={active ? 'demand' : 'never'} camera={{ position: [camD * 0.5, H * 2.2, camD * 0.85], fov: 38, near: 0.1, far: 200 }} gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ clock, invalidate }) => { clockRef.current = { now: () => clock.getElapsedTime(), inv: invalidate }; anim.current.t0 = clock.getElapsedTime(); }}
      onPointerMissed={() => setTip(null)}>
      <ambientLight intensity={0.7} /><directionalLight position={[5, 10, 8]} intensity={1.4} /><directionalLight position={[-6, 4, -4]} intensity={0.4} />
      <group position={[0, -H / 2, 0]}>
        <Shell L={L} W={W} H={H} doorRefs={doorRefs} />
        <Units plan={plan} colorMode={colorMode} anim={anim} onDone={loaded} onHover={hover} reduced={reduced} />
        <Doors anim={anim} doorRefs={doorRefs} reduced={reduced} onClosed={closed} />
      </group>
      <OrbitControls makeDefault enablePan={false} minDistance={3} maxDistance={camD * 2.5} maxPolarAngle={Math.PI / 2.05} />
    </Canvas>

    <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
      <span className="lbl bg-white/85 rounded-full px-2.5 py-1" title={EST_TIP}>Estimated layout</span>
      <div className="inline-flex bg-white/90 rounded-full p-0.5 text-[12px] font-bold">
        {(['model', 'weight'] as const).map(m => <button key={m} onClick={() => setColorMode(m)} className={`px-3 h-[26px] rounded-full ${colorMode === m ? 'bg-navy text-white' : 'text-navy'}`}>By {m}</button>)}
      </div>
      <button onClick={play} disabled={playing} className="h-[30px] px-3 rounded-full bg-red text-white text-[12px] font-bold disabled:opacity-60">{playing ? 'Loading…' : '▶ Load sequence'}</button>
    </div>
    <div className="absolute right-3 top-3 w-[210px] max-w-[45%] bg-white/90 rounded-[10px] p-2.5 space-y-2">
      <UtilBar label="Volume" v={plan.volUtil} /><UtilBar label="Payload" v={plan.wtUtil} />
      {plan.haz && <div className="flex items-center gap-1.5 text-[11px] font-bold text-ink"><HazDiamond size={22} />Class 9</div>}
    </div>
    <div className="absolute left-3 bottom-3 flex flex-wrap gap-x-3 gap-y-1 max-w-[70%] text-[11px] text-ink bg-white/80 rounded-[8px] px-2 py-1">
      {colorMode === 'model' ? [...mc].map(([m, c]) => <span key={m} className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-[2px] inline-block" style={{ background: c }} />{m}</span>)
        : <span className="inline-flex items-center gap-1.5">light <i className="inline-block w-16 h-2 rounded" style={{ background: 'linear-gradient(90deg,#9BA6D8,#D33A35)' }} /> heavy <span className="text-mute">(est. kg)</span></span>}
    </div>
    {sealed && <div className="absolute right-3 bottom-3 bg-deep text-white rounded-[10px] px-3 py-2 text-[12px] shadow-lg">
      <div className="flex items-center gap-2 font-mono font-bold text-[14px]">{plan.containerNo || '—'}{plan.containerNo && <CheckBadge ok={plan.checkOk} />}</div>
      <div className="opacity-80">Seal: not provided</div>
    </div>}
    {tip && <div className="pointer-events-none absolute z-10 bg-deep text-white rounded-lg px-3 py-2 text-[12px] shadow-lg" style={{ left: tip.x + 12, top: tip.y + 12 }}>
      <div className="font-bold">{tip.u.model}</div>
      <div>{fmt(tip.u.l)}×{fmt(tip.u.w)}×{fmt(tip.u.h)} mm <span className="opacity-60">est.</span></div><div>{fmt(tip.u.kg)} kg <span className="opacity-60">est.</span></div>
    </div>}
  </div>;
}
