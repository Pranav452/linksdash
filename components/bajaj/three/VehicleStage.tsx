'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, Line, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { Model3D } from '@/lib/bajaj/modelAssets';
import { Studio } from './Studio';
import { ContainerModel, EXT, type ContainerAnim } from './ContainerModel';
import { cartonTexture } from './textures';
import { easeInOut, easeOut, seg } from './hooks';

export type StageMode = 'turntable' | 'explode' | 'pack';
export type StageProg = { target: number; cur: number; playing: boolean };

/* ---------- per-model explode vectors (m; +x = front, +z = viewer side) and callouts ---------- */
type PartDef = { d: [number, number, number]; order: number; label: string; note?: string; lo?: [number, number, number]; key?: boolean };
const PARTS: Record<string, Record<string, PartDef>> = {
  pulsar: {
    wheelFront: { d: [0.62, 0, 0], order: 0, key: true, label: 'Front wheel & disc brake', note: 'Strapped to the crate base in CBU; boxed separately in SKD/CKD kits' },
    wheelRear: { d: [-0.66, 0, 0], order: 0, label: 'Rear wheel & chain drive' },
    exhaust: { d: [-0.12, -0.08, 0.72], order: 1, key: true, label: 'Exhaust', note: 'Fitted in CBU, packed loose in kits' },
    engine: { d: [0.02, -0.06, 0.4], order: 1, key: true, label: 'Engine & gearbox', note: 'Heaviest assembly — sits low and central in the crate' },
    tank: { d: [0.06, 0.5, 0], order: 2, key: true, label: 'Fuel tank & shrouds', note: 'Drained before stuffing: vehicles sail as Class 9 dangerous goods' },
    front: { d: [0.4, 0.36, 0], order: 2, label: 'Headlamp, cockpit & bars', note: 'Handlebar turned and tied down to keep the crate narrow' },
    seat: { d: [-0.22, 0.46, 0], order: 3, label: 'Seat' },
    tail: { d: [-0.5, 0.3, 0], order: 3, label: 'Tail section & lamp' },
    frame: { d: [0, 0, 0], order: 9, label: 'Frame & swing-arm', note: 'Crate tie-downs anchor to the frame, never to bodywork' },
  },
  rickshaw: {
    roof: { d: [0, 0.8, 0], order: 0, key: true, label: 'Canopy & roof frame', note: 'Lowered or removed in SKD packs to cut crate height' },
    cabin: { d: [0.62, 0.12, 0], order: 1, key: true, label: 'Driver cabin & windscreen' },
    wheelFront: { d: [1.05, 0, 0], order: 1, key: true, label: 'Front wheel & fork' },
    seat: { d: [-0.28, 0.5, 0], order: 2, key: true, label: 'Passenger bench' },
    wheelRearL: { d: [-0.15, 0, -0.62], order: 2, label: '' },
    wheelRearR: { d: [-0.15, 0, 0.62], order: 2, label: 'Rear wheels', lo: [-0.1, -0.05, 0.1] },
    chassis: { d: [0, 0, 0], order: 9, label: 'Chassis & rear-mounted engine', note: 'Engine and gearbox sit under the passenger bench', lo: [-0.35, -0.3, 0.3] },
  },
};
/** single-mesh scan: callouts at fractions of the bounding box (x 0 = rear → 1 = front, y 0 = ground → 1 = top) */
const SPOTS: Record<string, { f: [number, number, number]; label: string; note?: string }[]> = {
  duke: [
    { f: [0.46, 0.3, 0.5], label: 'Engine', note: 'Heaviest assembly — sits low and central in the crate' },
    { f: [0.58, 0.62, 0.5], label: 'Trellis frame', note: 'Crate tie-downs anchor to the frame, never to bodywork' },
    { f: [0.6, 0.78, 0.5], label: 'Fuel tank', note: 'Drained before stuffing: vehicles sail as Class 9 dangerous goods' },
    { f: [0.86, 0.3, 0.5], label: 'Front wheel & brake' },
    { f: [0.3, 0.2, 0.62], label: 'Exhaust' },
    { f: [0.14, 0.3, 0.5], label: 'Rear wheel & swing-arm' },
  ],
};

type Part = { obj: THREE.Object3D; def: PartDef; center: THREE.Vector3; base: THREE.Vector3 };
const tv = new THREE.Vector3();

type Spot = { p: THREE.Vector3; label: string; note?: string };
function Vehicle({ m3, mode, prog, groupRef, showLabels, onBox, onSpots }: { m3: Model3D; mode: StageMode; prog: React.RefObject<StageProg>; groupRef: React.RefObject<THREE.Group | null>; showLabels: boolean; onBox: (b: THREE.Box3) => void; onSpots: (s: Spot[]) => void }) {
  const gltf = useGLTF(m3.glb, false, true);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  const box = useMemo(() => new THREE.Box3().setFromObject(scene), [scene]);
  useEffect(() => { onBox(box); }, [box, onBox]);
  useEffect(() => { scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; const mat = m.material as THREE.MeshStandardMaterial; if (mat && 'envMapIntensity' in mat) mat.envMapIntensity = 1.1; } }); }, [scene]);
  const parts = useMemo<Part[]>(() => {
    const defs = PARTS[m3.id]; if (!defs) return [];
    const root = scene.children[0]; if (!root) return [];
    // node translation/scale carry the mesh dequantisation (KHR_mesh_quantization): explode offsets are added to the base position
    return root.children.filter(c => defs[c.name]).map(c => ({ obj: c, def: defs[c.name], center: new THREE.Box3().setFromObject(c).getCenter(new THREE.Vector3()), base: c.position.clone() }));
  }, [scene, m3.id]);
  useEffect(() => { onSpots(parts.filter(p => p.def.note).map(p => ({ p: p.center.clone().add(new THREE.Vector3(0, 0, p.def.d[2] > 0 ? 0.12 : 0)), label: p.def.label, note: p.def.note }))); }, [parts, onSpots]);
  const maxOrder = Math.max(1, ...parts.filter(p => p.def.order < 9).map(p => p.def.order));
  const labelRefs = useRef<(THREE.Group | null)[]>([]);
  const labelEls = useRef<(HTMLDivElement | null)[]>([]);
  const narrow = useThree(st => st.size.width) < 560;
  const lift = useRef<THREE.Group>(null);
  useFrame(() => {
    const P = prog.current?.cur ?? 0; const ex = mode === 'explode' ? P : 0;
    parts.forEach((p, i) => {
      const k = easeInOut(seg(ex, (p.def.order / (maxOrder + 1)) * 0.45, 0.55 + (p.def.order / (maxOrder + 1)) * 0.45));
      p.obj.position.set(p.base.x + p.def.d[0] * k, p.base.y + p.def.d[1] * k, p.base.z + p.def.d[2] * k);
      const g = labelRefs.current[i]; const on = ex > 0.72 && (!narrow || !!p.def.key);
      if (g) { g.position.copy(p.center).add(p.obj.position).sub(p.base); g.visible = on; }
      const el = labelEls.current[i]; if (el) { el.style.opacity = on ? '1' : '0'; el.style.visibility = on ? 'visible' : 'hidden'; }
    });
    if (lift.current) lift.current.position.y = 0.16 * easeInOut(seg(ex, 0, 0.3));
  });
  return <group ref={groupRef}>
    <group ref={lift}>
      <primitive object={scene} />
      {showLabels && parts.map((p, i) => p.def.label && <group key={p.obj.name} ref={g => { labelRefs.current[i] = g; }} visible={false}>
        <Leader to={leaderEnd(p, box)} />
        <Html position={leaderEnd(p, box)} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={el => { labelEls.current[i] = el; }} style={{ opacity: 0, visibility: 'hidden' }} className="whitespace-nowrap rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-bold text-ink shadow-md ring-1 ring-line transition-opacity duration-300">{p.def.label}</div>
        </Html>
      </group>)}
    </group>
  </group>;
}
/** leader end point in the part's local label frame: pushed outward and up so labels clear the geometry */
function leaderEnd(p: Part, box: THREE.Box3): [number, number, number] {
  if (p.def.lo) return p.def.lo;
  const c = box.getCenter(new THREE.Vector3()); const dx = p.center.x - c.x, dy = p.center.y - c.y;
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len * 0.12, 0.14 + Math.max(0, dy / len) * 0.08, p.def.d[2] > 0 ? 0.18 : 0.04];
}
function Leader({ to }: { to: [number, number, number] }) {
  return <Line points={[[0, 0, 0], to]} color="#2D3688" lineWidth={1.2} transparent opacity={0.85} />;
}

/** numbered hotspots (turntable view) */
function Hotspots({ m3, box, mode, prog, partSpots }: { m3: Model3D; box: THREE.Box3 | null; mode: StageMode; prog: React.RefObject<StageProg>; partSpots: Spot[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const spots = useMemo(() => {
    if (partSpots.length) return partSpots;
    if (!box) return [];
    const s = box.getSize(new THREE.Vector3()), mn = box.min;
    if (SPOTS[m3.id]) return SPOTS[m3.id].map(x => ({ p: new THREE.Vector3(mn.x + x.f[0] * s.x, mn.y + x.f[1] * s.y, mn.z + x.f[2] * s.z + (x.f[2] > 0.5 ? s.z * 0.2 : 0)), label: x.label, note: x.note }));
    return [];
  }, [box, m3.id, partSpots]);
  const els = useRef<(HTMLDivElement | null)[]>([]);
  useFrame(() => { const on = mode === 'turntable' || (prog.current?.cur ?? 0) < 0.03; els.current.forEach(el => { if (el) el.style.display = on ? '' : 'none'; }); });
  return <group>{spots.map((s, i) => <Html key={i} position={s.p} center zIndexRange={[9, 0]}>
    <div ref={el => { els.current[i] = el; }} className="relative" onMouseEnter={() => setOpen(i)} onMouseLeave={() => setOpen(null)}>
      <button aria-label={s.label} onFocus={() => setOpen(i)} onBlur={() => setOpen(null)} className="grid place-items-center w-[22px] h-[22px] rounded-full bg-white text-navy text-[11px] font-bold shadow-md ring-2 ring-navy/80 hover:scale-110 transition-transform">{i + 1}</button>
      {open === i && <div className="absolute left-7 top-1/2 -translate-y-1/2 w-[210px] rounded-lg bg-deep text-white px-3 py-2 text-[12px] shadow-xl"><div className="font-bold">{s.label}</div>{s.note && <div className="opacity-80 mt-0.5 leading-snug">{s.note}</div>}</div>}
    </div>
  </Html>)}</group>;
}

/* ---------- packing: steel-frame crate assembles, film wraps, crate slides into a 40HC ---------- */
function Pack({ crate, prog, vehicle, label }: { crate: [number, number, number]; prog: React.RefObject<StageProg>; vehicle: React.RefObject<THREE.Group | null>; label: string | null }) {
  const [l, w, h] = crate.map(v => v / 1000);
  const members = useMemo(() => {
    const t = 0.032, sk = 0.07, hl = l / 2, hw = w / 2; const out: { p: [number, number, number]; s: [number, number, number]; from: [number, number, number]; wood?: boolean }[] = [];
    const far = (p: [number, number, number], i: number): [number, number, number] => [p[0] + (i % 2 ? 1 : -1) * 1.6, p[1] + 1.4 + (i % 3) * 0.3, p[2] + (i % 2 ? 1.2 : -1.2)];
    const add = (p: [number, number, number], s: [number, number, number], wood = false) => { out.push({ p, s, from: far(p, out.length), wood }); };
    add([0, sk / 2, -hw * 0.6], [l, sk, 0.09], true); add([0, sk / 2, hw * 0.6], [l, sk, 0.09], true);
    for (const x of [-hl + t / 2, hl - t / 2]) for (const z of [-hw + t / 2, hw - t / 2]) add([x, sk + (h - sk) / 2, z], [t, h - sk, t]);
    for (const y of [sk + t / 2, h - t / 2]) for (const z of [-hw + t / 2, hw - t / 2]) add([0, y, z], [l, t, t]);
    for (const y of [sk + t / 2, h - t / 2]) for (const x of [-hl + t / 2, hl - t / 2]) add([x, y, 0], [t, t, w]);
    add([-hl * 0.3, sk + (h - sk) * 0.35, hw - t / 2], [t, (h - sk) * 0.7, t]); add([hl * 0.3, sk + (h - sk) * 0.35, -hw + t / 2], [t, (h - sk) * 0.7, t]);
    return out;
  }, [l, w, h]);
  const mats = useMemo(() => ({ steel: new THREE.MeshStandardMaterial({ color: '#A9B1BE', metalness: 0.85, roughness: 0.35 }), wood: new THREE.MeshStandardMaterial({ color: '#A77B4F', roughness: 0.85 }),
    film: new THREE.MeshPhysicalMaterial({ color: '#dfe8f3', roughness: 0.15, metalness: 0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 }) }), []);
  useEffect(() => () => Object.values(mats).forEach(m => m.dispose()), [mats]);
  const box1 = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const labEls = useRef<(HTMLDivElement | null)[]>([]);
  const refs = useRef<(THREE.Mesh | null)[]>([]); const film = useRef<THREE.Mesh>(null); const crateG = useRef<THREE.Group>(null); const ctr = useRef<THREE.Group>(null); const lab = useRef<THREE.Group>(null);
  const cAnim = useRef<ContainerAnim>({ door: 1, cut: 1 });
  const [CL] = EXT['40HC']; const doorX = -(l / 2 + 0.9); const ctrX = doorX - CL / 2;
  useFrame(() => {
    const P = prog.current?.cur ?? 0;
    members.forEach((m, i) => { const r = refs.current[i]; if (!r) return; const k = easeOut(seg(P, 0.04 + (i / members.length) * 0.28, 0.16 + (i / members.length) * 0.28)); r.visible = k > 0;
      r.position.set(m.from[0] + (m.p[0] - m.from[0]) * k, m.from[1] + (m.p[1] - m.from[1]) * k, m.from[2] + (m.p[2] - m.from[2]) * k); r.rotation.set((1 - k) * 1.2, (1 - k) * 0.8, 0); });
    const f = easeInOut(seg(P, 0.44, 0.56)); if (film.current) { film.current.visible = f > 0; mats.film.opacity = 0.42 * f; film.current.scale.set(l + 0.01, (h - 0.07) * Math.max(0.001, f), w + 0.01); film.current.position.y = 0.07 + (h - 0.07) * f / 2; }
    const c = easeInOut(seg(P, 0.5, 0.68)); if (ctr.current) { ctr.current.visible = c > 0; ctr.current.position.x = ctrX - (1 - c) * 9; }
    const s = easeInOut(seg(P, 0.68, 0.98)); const dx = -s * (l + 1.0 + 2.4);
    if (crateG.current) crateG.current.position.x = dx; if (vehicle.current) vehicle.current.position.x = dx;
    const on = P > 0.36 && P < 0.7; if (lab.current) lab.current.visible = on;
    labEls.current.forEach(el => { if (el) { el.style.opacity = on ? '1' : '0'; el.style.visibility = on ? 'visible' : 'hidden'; } });
  });
  return <group>
    <group ref={ctr} visible={false}><group position={[0, 0, 0]}><ContainerModel box="40HC" payload={26460} tare={4020} inner={[12032, 2352, 2698]} anim={cAnim} /></group></group>
    <group ref={crateG}>
      {members.map((m, i) => <mesh key={i} ref={r => { refs.current[i] = r; }} geometry={box1} material={m.wood ? mats.wood : mats.steel} scale={m.s} castShadow visible={false} />)}
      <mesh ref={film} geometry={box1} material={mats.film} visible={false} />
      <group ref={lab} visible={false}>
        <Line points={[[-l / 2, h + 0.08, w / 2], [l / 2, h + 0.08, w / 2]]} color="#2D3688" lineWidth={1.3} />
        <Line points={[[l / 2 + 0.08, 0, w / 2], [l / 2 + 0.08, h, w / 2]]} color="#2D3688" lineWidth={1.3} />
        <Html position={[0, h + 0.2, w / 2]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}><div ref={e => { labEls.current[0] = e; }} style={{ visibility: 'hidden' }} className="whitespace-nowrap rounded-md bg-white/95 px-2 py-1 text-[11.5px] font-bold text-navy shadow-md ring-1 ring-line">{(l).toFixed(2)} m <span className="text-mute font-normal">crate length · est.</span></div></Html>
        <Html position={[l / 2 + 0.2, h / 2, w / 2]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}><div ref={e => { labEls.current[1] = e; }} style={{ visibility: 'hidden' }} className="whitespace-nowrap rounded-md bg-white/95 px-2 py-1 text-[11.5px] font-bold text-navy shadow-md ring-1 ring-line">{h.toFixed(2)} m</div></Html>
        {label && <Html position={[0, -0.12, w / 2 + 0.3]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}><div ref={e => { labEls.current[2] = e; }} style={{ visibility: 'hidden' }} className="whitespace-nowrap rounded-md bg-navy px-2 py-1 text-[11.5px] font-bold text-white shadow-md">{label}</div></Html>}
      </group>
    </group>
  </group>;
}

/** eases the camera between framed poses: home (turntable), pulled back (exploded), wide over the container door (packing).
 *  Follows the timeline only while it moves, so the viewer can still orbit a paused frame. */
/** smallest camera distance at which `box` fits the viewport (with margins for overlays) along `dir` */
function fitDistance(box: THREE.Box3, target: THREE.Vector3, dir: THREE.Vector3, cam: THREE.PerspectiveCamera, aspect: number, mx: number, my: number) {
  const c = cam.clone(); c.aspect = aspect; c.updateProjectionMatrix();
  const pts: THREE.Vector3[] = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z));
  const ok = (d: number) => { c.position.copy(target).addScaledVector(dir, d); c.lookAt(target); c.updateMatrixWorld(); return pts.every(p => { const v = p.clone().project(c); return Math.abs(v.x) < mx && Math.abs(v.y) < my && v.z < 1; }); };
  let lo = 0.3, hi = 60; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } return hi;
}
function Director({ prog, mode, size, compact, box }: { prog: React.RefObject<StageProg>; mode: StageMode; size: number; compact: boolean; box: THREE.Box3 | null }) {
  const ctl = useThree(s => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null; const camera = useThree(s => s.camera); const invalidate = useThree(s => s.invalidate);
  const vw = useThree(s => s.size.width), vh = useThree(s => s.size.height);
  const home = useMemo(() => {
    const b = box ?? new THREE.Box3(new THREE.Vector3(-size / 2, 0, -size / 4), new THREE.Vector3(size / 2, size * 0.6, size / 4));
    const t = b.getCenter(new THREE.Vector3()); t.y *= 0.92; const dir = new THREE.Vector3(0.55, 0.3, 0.92).normalize();
    const d = fitDistance(b, t, dir, camera as THREE.PerspectiveCamera, vw / Math.max(1, vh), compact ? 0.86 : 0.8, compact ? 0.8 : 0.66);
    return { t, dir, d };
  }, [box, size, compact, vw, vh, camera]);
  useEffect(() => { follow.current = true; invalidate(); }, [home, invalidate]);
  const pack = useMemo(() => ({ t: new THREE.Vector3(-6.6, 1.0, 0), dir: new THREE.Vector3(0.38, 0.45, 1.0).normalize(), d: 14.5 * Math.max(1, 1.9 / (vw / Math.max(1, vh))) }), [vw, vh]);
  const follow = useRef(true); const lastP = useRef(-1); const lastMode = useRef(mode);
  const pt = useMemo(() => ({ t: new THREE.Vector3(), p: new THREE.Vector3() }), []);
  useFrame((_, dt) => {
    if (!ctl) return; const P = prog.current?.cur ?? 0;
    if (Math.abs(P - lastP.current) > 1e-5 || lastMode.current !== mode) { follow.current = mode !== 'turntable' || lastMode.current !== mode; lastP.current = P; lastMode.current = mode; }
    if (!follow.current) return;
    if (mode === 'pack') { const k = easeInOut(seg(P, 0.4, 0.86)); pt.t.lerpVectors(home.t, pack.t, k); const d = home.d + (pack.d - home.d) * k; tv.copy(home.dir).lerp(pack.dir, k).normalize(); pt.p.copy(pt.t).addScaledVector(tv, d); }
    else { const k = mode === 'explode' ? easeInOut(seg(P, 0, 0.7)) : 0; pt.t.copy(home.t); pt.t.y += 0.22 * k; pt.p.copy(pt.t).addScaledVector(home.dir, home.d * (1 + 0.32 * k)); }
    const a = 1 - Math.exp(-dt * 5); camera.position.lerp(pt.p, a); ctl.target.lerp(pt.t, a); ctl.update();
    if (camera.position.distanceTo(pt.p) < 2e-3 && ctl.target.distanceTo(pt.t) < 2e-3) follow.current = false; else invalidate();
  });
  return null;
}

/* ---------- props scene for kits / parts (no vehicle model) ---------- */
function KitProps({ kind, onBox }: { kind: 'crate' | 'parts'; onBox: (b: THREE.Box3) => void }) {
  const grp = useRef<THREE.Group>(null);
  useEffect(() => { if (grp.current) { grp.current.updateMatrixWorld(true); onBox(new THREE.Box3().setFromObject(grp.current)); } }, [onBox, kind]);
  const crate = useGLTF('/bajaj/models/crate.glb', false, true); const pallet = useGLTF('/bajaj/models/pallet.glb', false, true);
  const carton = useMemo(() => new THREE.MeshStandardMaterial({ map: cartonTexture(), roughness: 0.9 }), []);
  useEffect(() => () => { carton.map?.dispose(); carton.dispose(); }, [carton]);
  const cs = useMemo(() => crate.scene.clone(true), [crate.scene]); const ps = useMemo(() => pallet.scene.clone(true), [pallet.scene]); const ps2 = useMemo(() => pallet.scene.clone(true), [pallet.scene]);
  useEffect(() => { [cs, ps, ps2].forEach(s => s.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; })); }, [cs, ps, ps2]);
  return <group ref={grp}>{kind === 'crate' ? <group position={[0, 0, 0]}>
    <primitive object={ps} position={[0, 0, 0]} />
    <primitive object={cs} position={[0, 0.144, 0]} scale={[1.15, 0.9, 0.85]} />
  </group> : <group>
    <primitive object={ps2} />
    {[[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]].map(([x, z], i) => <mesh key={i} material={carton} position={[x, 0.144 + 0.22, z]} castShadow><boxGeometry args={[0.58, 0.44, 0.4]} /></mesh>)}
    {[[-0.3, 0], [0.3, 0]].map(([x, z], i) => <mesh key={'t' + i} material={carton} position={[x, 0.144 + 0.44 + 0.18, z]} castShadow><boxGeometry args={[0.56, 0.36, 0.78]} /></mesh>)}
  </group>}</group>;
}

function Driver({ prog, mode }: { prog: React.RefObject<StageProg>; mode: StageMode }) {
  const invalidate = useThree(s => s.invalidate);
  useFrame((_, dt) => {
    const p = prog.current; if (!p) return;
    if (p.playing) { p.target = Math.min(1, p.target + dt * (mode === 'pack' ? 0.14 : 0.3)); if (p.target >= 1) p.playing = false; }
    const d = p.target - p.cur; if (Math.abs(d) > 1e-4) { p.cur += d * (1 - Math.exp(-dt * (p.playing ? 30 : 6))); invalidate(); } else if (p.cur !== p.target) { p.cur = p.target; invalidate(); }
  });
  return null;
}
/** keeps the demand loop ticking while the turntable spins */
function Spin({ on }: { on: boolean }) { const invalidate = useThree(s => s.invalidate); useFrame(() => { if (on) invalidate(); }); useEffect(() => { if (on) invalidate(); }, [on, invalidate]); return null; }
function Kick({ kick }: { kick: React.RefObject<() => void> }) { const inv = useThree(s => s.invalidate); useEffect(() => { kick.current = () => inv(); }, [inv, kick]); return null; }
function Ready({ onReady }: { onReady: () => void }) { const inv = useThree(s => s.invalidate); useEffect(() => { inv(); const t = requestAnimationFrame(() => onReady()); return () => cancelAnimationFrame(t); }, [onReady, inv]); return null; }

export default function VehicleStage({ m3, kind = 'bike', mode, prog, crate, autoRotate, compact = false, labels = true, packLabel = null, kick, onReady }:
  { m3: Model3D | null; kind?: 'bike' | '3w' | 'crate' | 'parts'; mode: StageMode; prog: React.RefObject<StageProg>; crate?: [number, number, number] | null; autoRotate: boolean; compact?: boolean; labels?: boolean; packLabel?: string | null; kick: React.RefObject<() => void>; onReady: () => void }) {
  const vehicle = useRef<THREE.Group | null>(null);
  const [box, setBox] = useState<THREE.Box3 | null>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const size = m3?.id === 'rickshaw' ? 2.7 : m3 ? 2.0 : 1.3;
  const cam: [number, number, number] = [size * 1.0, size * 0.85, size * 1.75];
  const crateDims = crate ?? (m3?.id === 'rickshaw' ? [2700, 1350, 1750] : [2000, 800, 1120]) as [number, number, number];
  return <Canvas frameloop="demand" dpr={[1, 1.75]} shadows={false} gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
    camera={{ fov: compact ? 32 : 30, near: 0.05, far: 120, position: cam }}>
    <Studio intensity={compact ? 1.15 : 1} />
    <Kick kick={kick} />
    <Driver prog={prog} mode={mode} />
    <Spin on={autoRotate} />
    <OrbitControls makeDefault enablePan={false} enableZoom={!compact} enableDamping dampingFactor={0.08} autoRotate={autoRotate} autoRotateSpeed={0.7}
      minDistance={size * 0.9} maxDistance={mode === 'pack' ? 24 : size * 5} minPolarAngle={0.25} maxPolarAngle={Math.PI / 2.05} target={[0, size * 0.27, 0]} />
    <Director prog={prog} mode={mode} size={size} compact={compact} box={box} />
    <Suspense fallback={null}>
      {m3 ? <Vehicle m3={m3} mode={mode} prog={prog} groupRef={vehicle} showLabels={labels && !compact} onBox={setBox} onSpots={setSpots} /> : <KitProps kind={kind === 'crate' ? 'crate' : 'parts'} onBox={setBox} />}
      {m3 && labels && !compact && <Hotspots m3={m3} box={box} mode={mode} prog={prog} partSpots={spots} />}
      {m3 && mode === 'pack' && <Pack crate={crateDims} prog={prog} vehicle={vehicle} label={packLabel} />}
      <ContactShadows position={[0, 0.001, 0]} scale={mode === 'pack' ? 30 : size * 3} resolution={1024} far={size} blur={2.4} opacity={compact ? 0.45 : 0.55} frames={mode === 'pack' || mode === 'explode' ? Infinity : 1} color="#1b2240" />
      <Ready onReady={onReady} />
    </Suspense>
  </Canvas>;
}
