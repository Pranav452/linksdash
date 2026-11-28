'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { doorMarkings, paintRoughness, plankTexture, sideMarkings } from './textures';

/** ISO external dimensions (m) */
export const EXT: Record<string, [number, number, number]> = { '40HC': [12.192, 2.438, 2.896], '40GP': [12.192, 2.438, 2.591], '20GP': [6.058, 2.438, 2.591] };
export const FLOOR_Y = 0.16; // top of the timber floor above ground
export const DOOR_MAX = 4.45; // ~255°: leaves fold back against the side walls

/** trapezoidal corrugated sheet in the x/y plane, corrugation depth towards -z; flat-shaded */
function corrugated(len: number, h: number, pitch: number, depth: number, startOuter = true) {
  const n = Math.max(1, Math.round(len / pitch)); const p = len / n;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) { const x = i * p; const a = startOuter ? 0 : -depth, b = startOuter ? -depth : 0;
    pts.push([x, a], [x + p * 0.28, a], [x + p * 0.42, b], [x + p * 0.86, b]); }
  pts.push([len, startOuter ? 0 : -depth]);
  const pos: number[] = [], uv: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    pos.push(x0, 0, z0, x1, 0, z1, x1, h, z1, x0, 0, z0, x1, h, z1, x0, h, z0);
    uv.push(x0 / len, 0, x1 / len, 0, x1 / len, 1, x0 / len, 0, x1 / len, 1, x0 / len, 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

export type ContainerAnim = { door: number; cut: number };

/**
 * ISO container at real scale: corrugated side/front walls and roof, rails, corner posts + castings, timber floor,
 * two door leaves with locking bars, cam keepers, handles and hinges, ISO 6346 markings. Door end faces +x, floor sits on y = 0.
 * `anim.current` drives the door swing (0..1) and the cut-away of the near wall + roof (0..1) without re-rendering.
 */
export function ContainerModel({ box = '40HC', no, payload, tare, inner, anim, color = '#2F3F7A' }:
  { box?: string; no?: string | null; payload: number; tare: number; inner: [number, number, number]; anim: React.RefObject<ContainerAnim>; color?: string }) {
  const [L, W, H] = EXT[box] ?? EXT['40HC'];
  const invalidate = useThree(s => s.invalidate);
  const post = 0.16, botRail = 0.16, topRail = 0.1;
  const geo = useMemo(() => ({
    side: corrugated(L - post * 2, H - botRail - topRail, 0.278, 0.036),
    front: corrugated(W - post * 2, H - botRail - topRail, 0.278, 0.036),
    roof: corrugated(L - post * 2, W - 0.14, 0.32, 0.016),
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  }), [L, W, H]);
  const tex = useMemo(() => ({ rough: paintRoughness(), plank: plankTexture() }), []);
  const cbm = (inner[0] * inner[1] * inner[2]) / 1e9;
  const marks = useMemo(() => ({ num: doorMarkings({ no: no ?? null, box, payload, tare, cbm }, 'number'), wt: doorMarkings({ no: no ?? null, box, payload, tare, cbm }, 'weights'), side: sideMarkings(no ?? null) }), [no, box, payload, tare, cbm]);
  useEffect(() => () => { Object.values(geo).forEach(g => g.dispose()); Object.values(tex).forEach(t => t.dispose()); }, [geo, tex]);
  useEffect(() => () => Object.values(marks).forEach(t => t.dispose()), [marks]);
  useEffect(() => { invalidate(); }, [marks, invalidate]);

  const mats = useMemo(() => {
    tex.rough.repeat.set(6, 1); tex.plank.repeat.set(L / 2.4, 1);
    const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, metalness: 0.35, roughnessMap: tex.rough, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide });
    return {
      paint, ghost: paint.clone(), ghostRoof: paint.clone(), ghostLeaf: paint.clone(),
      frame: new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).multiplyScalar(0.78), roughness: 0.55, metalness: 0.4, clearcoat: 0.2 }),
      ghostFrame: new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).multiplyScalar(0.78), roughness: 0.55, metalness: 0.4, clearcoat: 0.2 }),
      casting: new THREE.MeshStandardMaterial({ color: '#2A2F3D', roughness: 0.7, metalness: 0.5 }),
      steel: new THREE.MeshStandardMaterial({ color: '#B9C0CC', roughness: 0.32, metalness: 0.9 }),
      ghostSteel: new THREE.MeshStandardMaterial({ color: '#B9C0CC', roughness: 0.32, metalness: 0.9 }),
      floor: new THREE.MeshStandardMaterial({ map: tex.plank, roughness: 0.8 }),
      gasket: new THREE.MeshStandardMaterial({ color: '#15171C', roughness: 0.9 }),
      decal: (m: THREE.Texture) => new THREE.MeshStandardMaterial({ map: m, transparent: true, roughness: 0.6, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }),
    };
  }, [color, tex, L]);
  const decals = useMemo(() => ({ num: mats.decal(marks.num), wt: mats.decal(marks.wt), side: mats.decal(marks.side) }), [mats, marks]);
  useEffect(() => () => { Object.values(mats).forEach(m => (m as THREE.Material).dispose?.()); }, [mats]);
  useEffect(() => () => Object.values(decals).forEach(m => m.dispose()), [decals]);

  const doorL = useRef<THREE.Group>(null), doorR = useRef<THREE.Group>(null);
  const last = useRef({ door: -1, cut: -1 });
  useFrame(() => {
    const a = anim.current; if (!a) return;
    if (a.door !== last.current.door) {
      const ang = a.door * DOOR_MAX; if (doorL.current) doorL.current.rotation.y = -ang; if (doorR.current) doorR.current.rotation.y = ang;
    }
    if (a.cut !== last.current.cut) {
      const o = 1 - a.cut * 0.9;
      for (const m of [mats.ghost, mats.ghostRoof, mats.ghostLeaf, mats.ghostFrame, mats.ghostSteel, decals.side, decals.wt]) {
        const decal = m === decals.side || m === decals.wt; m.transparent = decal || o < 0.999; m.opacity = decal ? o * o : o; m.depthWrite = !decal && o > 0.6; m.needsUpdate = true; }
    }
    last.current = { ...a };
  });

  const B = (p: [number, number, number], s: [number, number, number], m: THREE.Material, key?: string, rot?: [number, number, number]) =>
    <mesh key={key} geometry={geo.box} material={m} position={p} scale={s} rotation={rot} castShadow receiveShadow />;
  const hw = W / 2, hl = L / 2;
  const wallH = H - botRail - topRail;
  const leafW = W / 2 - 0.05, leafH = H - 0.2 - botRail - 0.02, leafY = botRail + 0.01 + leafH / 2;

  const Leaf = ({ side }: { side: 1 | -1 }) => {
    // leaf extends from the hinge (z = side*hw) towards the centre; locking bars at 1/4 and 3/4
    const dz = -side; const cz = dz * leafW / 2;
    // the near (+z) leaf folds back along the near wall, so it fades with the cut-away
    const near = side === 1; const P = near ? mats.ghostLeaf : mats.paint, Fr = near ? mats.ghostFrame : mats.frame, St = near ? mats.ghostSteel : mats.steel;
    return <>
      {B([0.015, 0, cz], [0.03, leafH, leafW], P)}
      {[-0.36, -0.12, 0.12, 0.36].map(f => B([0.034, f * leafH, cz], [0.012, 0.05, leafW - 0.06], Fr, 'r' + f))}
      {B([0.03, 0, dz * (leafW - 0.01)], [0.012, leafH, 0.02], near ? Fr : mats.gasket)}
      {[0.27, 0.72].map(f => <group key={f} position={[0.06, 0, dz * leafW * f]}>
        <mesh geometry={geo.cyl} material={St} scale={[0.014, leafH + 0.18, 0.014]} castShadow />
        {[-0.42, -0.14, 0.14, 0.42].map(y => B([-0.014, y * leafH, 0], [0.028, 0.035, 0.06], St, 'g' + y))}
        {[-1, 1].map(s => B([-0.02, s * (leafH / 2 + 0.07), 0], [0.05, 0.07, 0.07], near ? Fr : mats.casting, 'k' + s))}
        {B([0.03, -0.05 * leafH, dz * 0.07], [0.02, 0.035, 0.16], St, 'h')}
      </group>)}
      {[-0.4, -0.13, 0.13, 0.4].map(f => <mesh key={'hg' + f} geometry={geo.cyl} material={St} position={[0.01, f * leafH, side * 0.0]} scale={[0.028, 0.11, 0.028]} />)}
      <mesh position={[0.0225, 0, cz]} rotation={[0, Math.PI / 2, 0]} material={side === 1 ? decals.wt : decals.num}><planeGeometry args={[leafW, leafH]} /></mesh>
    </>;
  };

  return <group>
    {/* floor + underframe */}
    <mesh geometry={geo.box} material={mats.floor} position={[0, FLOOR_Y - 0.015, 0]} scale={[L - 0.2, 0.03, W - 0.1]} receiveShadow />
    {B([0, 0.06, 0], [L - 0.3, 0.1, W - 0.3], mats.casting)}
    {/* rails */}
    {[-1, 1].map(s => B([0, botRail / 2, s * (hw - 0.03)], [L, botRail, 0.06], mats.frame, 'br' + s))}
    {B([0, H - topRail / 2, -(hw - 0.035)], [L, topRail, 0.07], mats.frame)}
    {B([0, H - topRail / 2, hw - 0.035], [L, topRail, 0.07], mats.ghostRoof)}
    {B([-hl + 0.05, botRail / 2, 0], [0.1, botRail, W], mats.frame)}
    {B([-hl + 0.05, H - topRail / 2, 0], [0.1, topRail, W], mats.frame)}
    {/* door frame: header + sill */}
    {B([hl - 0.06, H - 0.1, 0], [0.12, 0.2, W], mats.frame)}
    {B([hl - 0.06, botRail / 2, 0], [0.12, botRail, W], mats.frame)}
    {/* corner posts + castings */}
    {[-1, 1].flatMap(sx => [-1, 1].map(sz => B([sx * (hl - post / 2), H / 2, sz * (hw - post / 2)], [post, H, post], mats.frame, `p${sx}${sz}`)))}
    {[-1, 1].flatMap(sx => [-1, 1].flatMap(sz => [0.059, H - 0.059].map(y => B([sx * (hl - 0.089), y, sz * (hw - 0.081)], [0.18, 0.12, 0.165], mats.casting, `c${sx}${sz}${y}`))))}
    {/* walls: far side, near side (cut-away), blind front end, roof (cut-away) */}
    <mesh geometry={geo.side} material={mats.paint} position={[-hl + post, botRail, -hw + 0.004]} rotation={[0, Math.PI, 0]} scale={[-1, 1, 1]} castShadow receiveShadow />
    <mesh geometry={geo.side} material={mats.ghost} position={[-hl + post, botRail, hw - 0.004]} castShadow receiveShadow />
    <mesh geometry={geo.front} material={mats.paint} position={[-hl + 0.004, botRail, hw - post]} rotation={[0, Math.PI / 2, 0]} scale={[1, 1, -1]} castShadow receiveShadow />
    <mesh geometry={geo.roof} material={mats.ghostRoof} position={[-hl + post, H - 0.012, -hw + 0.07]} rotation={[Math.PI / 2, 0, 0]} castShadow />
    <mesh position={[hl - 2.6, H - 0.55, hw + 0.002]} material={decals.side}><planeGeometry args={[2.2, 0.55]} /></mesh>
    {/* doors, hinged at the outer edges of the door-end posts */}
    <group ref={doorL} position={[hl, leafY, hw - 0.03]}><Leaf side={1} /></group>
    <group ref={doorR} position={[hl, leafY, -hw + 0.03]}><Leaf side={-1} /></group>
  </group>;
}
