'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, Html, Line, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { LoadPlan, LoadUnit } from '../loadTypes';
import { lodFor } from '@/lib/bajaj/modelAssets';
import { Studio } from './Studio';
import { ContainerModel, EXT, FLOOR_Y, type ContainerAnim } from './ContainerModel';
import { cartonTexture } from './textures';
import { clamp01, easeInOut, easeOut, seg } from './hooks';

export type Prog = { target: number; cur: number; playing: boolean; speed: number };
/** master timeline: 0.02–0.17 doors swing, 0.19–0.30 near wall + roof cut away (camera eases to the side), 0.30–0.94 units slide in row by row */
export const STAGES = { closed: 0, open: 0.18, loaded: 1 } as const;
export const LOAD_A = 0.3, LOAD_B = 0.94;

/* ---------- camera: door-end 3/4 while the doors swing, easing to a side view for the loading ---------- */
function fitDist(box: THREE.Box3, c: THREE.Vector3, dir: THREE.Vector3, cam: THREE.PerspectiveCamera) {
  const pts: THREE.Vector3[] = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z));
  const ok = (d: number) => { cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(); return pts.every(p => { const v = p.clone().project(cam); return Math.abs(v.x) < 0.96 && v.y < 0.74 && v.y > -0.9 && v.z < 1; }); };
  let lo = 1, hi = 200; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } return hi;
}
function CameraRig({ box, prog }: { box: THREE.Box3; prog: React.RefObject<Prog> }) {
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera; const vw = useThree(s => s.size.width), vh = useThree(s => s.size.height);
  const ctl = useThree(s => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null; const invalidate = useThree(s => s.invalidate);
  const poses = useMemo(() => {
    const cam = camera.clone(); cam.aspect = vw / Math.max(1, vh); cam.updateProjectionMatrix();
    const c = box.getCenter(new THREE.Vector3()); c.y *= 0.8;
    const doorDir = new THREE.Vector3(0.9, 0.42, 0.62).normalize(), sideDir = new THREE.Vector3(0.4, 0.5, 0.8).normalize();
    const doorT = c.clone().setX(c.x + (box.max.x - c.x) * 0.35);
    const doorBox = box;
    return { door: { t: doorT, p: doorT.clone().addScaledVector(doorDir, fitDist(doorBox, doorT, doorDir, cam)) }, side: { t: c, p: c.clone().addScaledVector(sideDir, fitDist(box, c, sideDir, cam)) } };
  }, [box, camera, vw, vh]);
  const follow = useRef(true); const lastP = useRef(-1); const pt = useMemo(() => ({ t: new THREE.Vector3(), p: new THREE.Vector3() }), []);
  useEffect(() => { follow.current = true; invalidate(); }, [poses, invalidate]);
  useFrame((_, dt) => {
    if (!ctl) return; const P = prog.current?.cur ?? 0;
    if (Math.abs(P - lastP.current) > 1e-5) { follow.current = true; lastP.current = P; }
    if (!follow.current) return;
    const k = easeInOut(seg(P, 0.19, 0.36)); pt.t.lerpVectors(poses.door.t, poses.side.t, k); pt.p.lerpVectors(poses.door.p, poses.side.p, k);
    const first = camera.position.lengthSq() > 1e4 || lastP.current < 0;
    const a = first ? 1 : 1 - Math.exp(-dt * 4); camera.position.lerp(pt.p, a); ctl.target.lerp(pt.t, a); ctl.update();
    if (camera.position.distanceTo(pt.p) < 2e-3 && ctl.target.distanceTo(pt.t) < 2e-3) follow.current = false; else invalidate();
  });
  return null;
}

/* ---------- loaded units: instanced, row-by-row slide-in from the doors ---------- */
type UnitsProps = { plan: LoadPlan; prog: React.RefObject<Prog>; onHover: (u: LoadUnit | null, x?: number, y?: number) => void };
const tmp = { m: new THREE.Matrix4(), b: new THREE.Matrix4(), v: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), zero: new THREE.Matrix4().makeScale(0, 0, 0) };

function useUnitLayout(plan: LoadPlan) {
  return useMemo(() => {
    const [Li, Wi] = [plan.inner.l / 1000, plan.inner.w / 1000];
    const sorted = [...plan.units].sort((a, b) => a.x - b.x || a.z - b.z || a.y - b.y);
    const rows = [...new Set(sorted.map(u => u.x))]; const nr = Math.max(1, rows.length);
    const span = LOAD_B - LOAD_A, slot = span / nr;
    const items = sorted.map(u => {
      const r = rows.indexOf(u.x), within = sorted.filter(v => v.x === u.x); const j = within.indexOf(u);
      const start = LOAD_A + r * slot * 0.92 + (j / Math.max(1, within.length)) * slot * 0.5;
      const t = new THREE.Vector3((u.x + u.l / 2) / 1000 - Li / 2, FLOOR_Y + u.z / 1000, (u.y + u.w / 2) / 1000 - Wi / 2);
      return { u, start, dur: Math.min(0.2, Math.max(slot * 1.25, 0.03)), t };
    });
    return { items, Li, Wi };
  }, [plan]);
}

/** writes base matrices (bottom-centre of each unit, sliding in from outside the doors) */
function useBaseMatrices(items: ReturnType<typeof useUnitLayout>['items'], doorX: number) {
  return (P: number, out: THREE.Matrix4[]) => {
    items.forEach((it, i) => {
      const k = seg(P, it.start, it.start + it.dur);
      if (k <= 0) { out[i].copy(tmp.zero); return; }
      const e = easeInOut(k); const x0 = doorX + 0.9 + it.u.l / 2000;
      const lift = 0.07 * (1 - easeOut(seg(k, 0.78, 1)));
      out[i].makeTranslation(x0 + (it.t.x - x0) * e, it.t.y + lift, it.t.z);
    });
  };
}

function Units({ plan, prog, onHover }: UnitsProps) {
  const { items } = useUnitLayout(plan);
  const kind = plan.units[0]?.kind ?? 'crate';
  const doorX = (EXT[plan.box] ?? EXT['40HC'])[0] / 2;
  const base = useMemo(() => items.map(() => new THREE.Matrix4()), [items]);
  const write = useBaseMatrices(items, doorX);
  const invalidate = useThree(s => s.invalidate);
  const u0 = plan.units[0]; const l = (u0?.l ?? 1000) / 1000, w = (u0?.w ?? 1000) / 1000, h = (u0?.h ?? 1000) / 1000;
  const n = items.length;

  // per-kind part list: [geometry, material, local matrices]
  const lodUrl = lodFor(u0?.model, kind);
  const lod = useGLTF(lodUrl ?? '/bajaj/models/pulsar-lod.glb', false, true);
  const crate = useGLTF('/bajaj/models/crate.glb', false, true);
  const pallet = useGLTF('/bajaj/models/pallet.glb', false, true);
  const parts = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const M = (p: [number, number, number], s: [number, number, number], r = 0) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r, 0)), new THREE.Vector3(...s));
    // meshopt/quantised meshes carry a dequantisation transform on their node: fold the mesh's world matrix into every local
    const meshesOf = (g: { scene: THREE.Object3D }) => { const o: THREE.Mesh[] = []; g.scene.updateMatrixWorld(true); g.scene.traverse(x => { if ((x as THREE.Mesh).isMesh) o.push(x as THREE.Mesh); }); return o; };
    const bboxOf = (m: THREE.Mesh) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld); };
    const out: { geo: THREE.BufferGeometry; mat: THREE.Material; locals: THREE.Matrix4[]; shadow?: boolean }[] = [];
    if (kind === 'bike' || kind === '3w') {
      const steel = new THREE.MeshStandardMaterial({ color: '#A9B1BE', metalness: 0.85, roughness: 0.38 });
      const wood = new THREE.MeshStandardMaterial({ color: '#A77B4F', roughness: 0.85 });
      const t = 0.03, sk = 0.07; const hl = l / 2, hw = w / 2;
      const e: THREE.Matrix4[] = [];
      for (const y of [sk, h - t]) for (const z of [-hw + t / 2, hw - t / 2]) e.push(M([0, y, z], [l, t, t]));
      for (const y of [sk, h - t]) for (const x of [-hl + t / 2, hl - t / 2]) e.push(M([x, y, 0], [t, t, w]));
      for (const x of [-hl + t / 2, hl - t / 2]) for (const z of [-hw + t / 2, hw - t / 2]) e.push(M([x, sk, z], [t, h - sk, t]));
      e.push(M([0, h - t, 0], [t, t, w]), M([-hl * 0.33, sk, -hw + t / 2], [t, (h - sk) * 0.6, t], 0), M([hl * 0.33, sk, hw - t / 2], [t, (h - sk) * 0.6, t]));
      out.push({ geo: box, mat: steel, locals: e });
      out.push({ geo: box, mat: wood, locals: [M([0, 0, -hw * 0.62], [l, sk, 0.09]), M([0, 0, hw * 0.62], [l, sk, 0.09]), ...[-0.4, 0, 0.4].map(f => M([f * l, sk - 0.02, 0], [0.09, 0.02, w]))] });
      const vm = meshesOf(lod)[0];
      if (vm) {
        const g = vm.geometry; const bb = bboxOf(vm); const vs = bb.getSize(new THREE.Vector3());
        const along = l >= w; const fitL = (along ? l : w) - 0.08, fitW = (along ? w : l) - 0.08;
        const s = Math.min(fitL / vs.x, (h - sk - 0.06) / vs.y, fitW / Math.max(0.3, vs.z));
        const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 });
        const c = bb.getCenter(new THREE.Vector3());
        out.push({ geo: g, mat, locals: [new THREE.Matrix4().compose(new THREE.Vector3(0, sk + 0.005, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, along ? 0 : Math.PI / 2, 0)), new THREE.Vector3(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -bb.min.y, -c.z)).multiply(vm.matrixWorld)] });
      }
    } else if (kind === 'crate') {
      const cm = meshesOf(crate); const cb = cm.reduce((b, m) => b.union(bboxOf(m)), new THREE.Box3()); const cs = cb.getSize(new THREE.Vector3()), cc = cb.getCenter(new THREE.Vector3());
      const norm = new THREE.Matrix4().makeScale(l / cs.x, h / cs.y, w / cs.z).multiply(new THREE.Matrix4().makeTranslation(-cc.x, -cb.min.y, -cc.z));
      cm.forEach(m => out.push({ geo: m.geometry, mat: m.material as THREE.Material, locals: [norm.clone().multiply(m.matrixWorld)] }));
    } else {
      const pm = meshesOf(pallet)[0]; const ph = 0.144;
      if (pm) { const pb = bboxOf(pm); const s = pb.getSize(new THREE.Vector3()), c = pb.getCenter(new THREE.Vector3());
        out.push({ geo: pm.geometry, mat: pm.material as THREE.Material, locals: [new THREE.Matrix4().makeScale(l / s.x, ph / s.y, w / s.z).multiply(new THREE.Matrix4().makeTranslation(-c.x, -pb.min.y, -c.z)).multiply(pm.matrixWorld)] }); }
      const ct = cartonTexture(); const carton = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.9 });
      out.push({ geo: box, mat: carton, locals: [M([0, ph, 0], [l * 0.97, h - ph, w * 0.97])] });
    }
    return out;
  }, [kind, l, w, h, lod, crate, pallet]);

  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const hit = useRef<THREE.InstancedMesh>(null);
  const hitGeo = useMemo(() => { const g = new THREE.BoxGeometry(l, h, w); g.translate(0, h / 2, 0); return g; }, [l, w, h]);
  const lastP = useRef(-1);
  const apply = (P: number) => {
    write(P, base);
    parts.forEach((p, pi) => { const mesh = refs.current[pi]; if (!mesh) return; let k = 0;
      for (let i = 0; i < n; i++) for (const loc of p.locals) { mesh.setMatrixAt(k++, base[i].elements[0] === 0 && base[i].elements[5] === 0 ? tmp.zero : tmp.m.multiplyMatrices(base[i], loc)); }
      mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); });
    if (hit.current) { for (let i = 0; i < n; i++) hit.current.setMatrixAt(i, base[i]); hit.current.instanceMatrix.needsUpdate = true; hit.current.computeBoundingSphere(); }
  };
  useEffect(() => { lastP.current = -1; invalidate(); }, [parts, invalidate]);
  useFrame(() => { const P = prog.current?.cur ?? 1; if (Math.abs(P - lastP.current) < 1e-5) return; lastP.current = P; apply(P); });
  useEffect(() => () => { hitGeo.dispose(); }, [hitGeo]);

  return <group>
    {parts.map((p, i) => <instancedMesh key={i + ':' + n} ref={m => { refs.current[i] = m; }} args={[p.geo, p.mat, n * p.locals.length]} castShadow receiveShadow frustumCulled={false} />)}
    <instancedMesh ref={hit} args={[hitGeo, undefined, n]} frustumCulled={false}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (e.instanceId != null) onHover(items[e.instanceId].u, e.nativeEvent.clientX, e.nativeEvent.clientY); }}
      onPointerOut={() => onHover(null)}>
      <meshBasicMaterial visible={false} />
    </instancedMesh>
  </group>;
}

/* ---------- timeline driver ---------- */
function Driver({ prog, anim, onTick, onSettle }: { prog: React.RefObject<Prog>; anim: React.RefObject<ContainerAnim>; onTick: (p: number) => void; onSettle: () => void }) {
  const invalidate = useThree(s => s.invalidate); const lastTick = useRef(0); const moving = useRef(false);
  useFrame((_, dt) => {
    const p = prog.current; if (!p) return;
    if (p.playing) { p.target = Math.min(1, p.target + dt * p.speed); if (p.target >= 1) p.playing = false; }
    const d = p.target - p.cur;
    if (Math.abs(d) > 1e-4) { p.cur += d * (1 - Math.exp(-dt * (p.playing ? 30 : 7))); moving.current = true; } else if (p.cur !== p.target) p.cur = p.target;
    const a = anim.current; a.door = easeInOut(seg(p.cur, 0.02, 0.17)); a.cut = easeInOut(seg(p.cur, 0.19, 0.3));
    const now = performance.now(); if (now - lastTick.current > 90) { lastTick.current = now; onTick(p.cur); }
    if (p.playing || Math.abs(p.target - p.cur) > 1e-4) invalidate();
    else if (moving.current) { moving.current = false; onTick(p.cur); onSettle(); }
  });
  return null;
}

/* ---------- inner-dimension callouts ---------- */
function Dims({ plan }: { plan: LoadPlan }) {
  const [L, W, H] = EXT[plan.box] ?? EXT['40HC']; const il = plan.inner.l / 1000, iw = plan.inner.w / 1000, ih = plan.inner.h / 1000;
  const c = '#2D3688'; const tick = 0.14;
  const lab = (t: string, sub: string) => <div className="pointer-events-none whitespace-nowrap rounded-md bg-white/95 px-1.5 py-0.5 text-[11px] font-bold text-navy shadow-sm ring-1 ring-line">{t}<span className="ml-1 font-normal text-mute">{sub}</span></div>;
  const zL = W / 2 + 0.55, xW = -L / 2 - 0.55, xH = L / 2 + 0.45;
  return <group>
    <Line points={[[-il / 2, 0.01, zL], [il / 2, 0.01, zL]]} color={c} lineWidth={1.4} />
    {[-il / 2, il / 2].map(x => <Line key={x} points={[[x, 0.01, zL - tick], [x, 0.01, zL + tick]]} color={c} lineWidth={1.4} />)}
    <Html position={[0, 0.02, zL + 0.05]} center zIndexRange={[5, 0]}>{lab(`${il.toFixed(2)} m`, 'inner length')}</Html>
    <Line points={[[xW, 0.01, -iw / 2], [xW, 0.01, iw / 2]]} color={c} lineWidth={1.4} />
    {[-iw / 2, iw / 2].map(z => <Line key={z} points={[[xW - tick, 0.01, z], [xW + tick, 0.01, z]]} color={c} lineWidth={1.4} />)}
    <Html position={[xW - 0.05, 0.02, 0]} center zIndexRange={[5, 0]}>{lab(`${iw.toFixed(2)} m`, 'width')}</Html>
    <Line points={[[xH, FLOOR_Y, zL], [xH, FLOOR_Y + ih, zL]]} color={c} lineWidth={1.4} />
    {[FLOOR_Y, FLOOR_Y + ih].map(y => <Line key={y} points={[[xH - tick, y, zL], [xH + tick, y, zL]]} color={c} lineWidth={1.4} />)}
    <Html position={[xH, FLOOR_Y + ih / 2, zL]} center zIndexRange={[5, 0]}>{lab(`${ih.toFixed(2)} m`, 'height')}</Html>
  </group>;
}

function Kick({ kick }: { kick: React.RefObject<() => void> }) { const inv = useThree(s => s.invalidate); useEffect(() => { kick.current = () => inv(); }, [inv, kick]); return null; }
function Ready({ onReady }: { onReady: () => void }) { const inv = useThree(s => s.invalidate); useEffect(() => { inv(); const t = requestAnimationFrame(() => onReady()); return () => cancelAnimationFrame(t); }, [onReady, inv]); return null; }

export default function ContainerScene({ plan, prog, onTick, onReady, onHover, kick, dims = true }:
  { plan: LoadPlan; prog: React.RefObject<Prog>; onTick: (p: number) => void; onReady: () => void; onHover: (u: LoadUnit | null, x?: number, y?: number) => void; kick: React.RefObject<() => void>; dims?: boolean }) {
  const [L, W, H] = EXT[plan.box] ?? EXT['40HC'];
  const anim = useRef<ContainerAnim>({ door: 0, cut: 0 });
  const [shadowKey, setShadowKey] = useState(0);
  const box = useMemo(() => new THREE.Box3(new THREE.Vector3(-L / 2 - 0.75, 0, -W / 2 - 0.3), new THREE.Vector3(L / 2 + 1.1, H + 0.05, W / 2 + 0.75)), [L, W, H]);
  return <Canvas frameloop="demand" dpr={[1, 1.75]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
    camera={{ fov: 30, near: 0.1, far: 300, position: [14, 8, 12] }} onPointerMissed={() => onHover(null)}>
    <Studio />
    <Kick kick={kick} />
    <OrbitControls makeDefault enablePan={false} enableDamping dampingFactor={0.08} minDistance={4} maxDistance={80} maxPolarAngle={Math.PI / 2.08} />
    <CameraRig box={box} prog={prog} />
    <Driver prog={prog} anim={anim} onTick={onTick} onSettle={() => setShadowKey(k => k + 1)} />
    <Suspense fallback={null}>
      <ContainerModel box={plan.box} no={plan.containerNo} payload={plan.payloadKg} tare={plan.tareKg} inner={[plan.inner.l, plan.inner.w, plan.inner.h]} anim={anim} />
      <Units plan={plan} prog={prog} onHover={onHover} />
      {dims && <Dims plan={plan} />}
      <ContactShadows key={shadowKey} position={[0, 0.002, 0]} scale={[L + 6, W + 7]} resolution={1024} far={H + 0.4} blur={2.6} opacity={0.5} frames={1} color="#1c2340" />
      <Ready onReady={onReady} />
    </Suspense>
  </Canvas>;
}

export const clampP = clamp01;
