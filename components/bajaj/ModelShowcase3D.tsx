'use client';
import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { UnitKind } from './loadTypes';
import { PARTS, useActive, useReducedMotion } from './Container3D';

const SIZE: Record<UnitKind, [number, number, number]> = { bike: [2, 1.1, 0.75], '3w': [2.6, 1.7, 1.4], crate: [1.4, 1, 1], parts: [1.2, 0.8, 0.9] };

function Model({ kind, spin }: { kind: UnitKind; spin: boolean }) {
  const g = useRef<THREE.Group>(null);
  const geos = useMemo(() => ({ box: new THREE.BoxGeometry(1, 1, 1), torus: new THREE.TorusGeometry(0.42, 0.09, 8, 20), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12) }), []);
  const [sx, sy, sz] = SIZE[kind]; const k = 1.6 / Math.max(sx, sy, sz);
  useFrame((s, dt) => { if (!g.current || !spin) return; g.current.rotation.y += dt * 0.6; s.invalidate(); });
  return <group ref={g} rotation={[0, -0.6, 0]}><group scale={[sx * k, sy * k, sz * k]}>
    {PARTS[kind].map((p, i) => <mesh key={i} geometry={geos[p.g]} position={p.p} scale={p.s} rotation={p.r ?? [0, 0, 0]}><meshStandardMaterial color={p.body ? '#D33A35' : p.c === '#1E2233' ? '#2D3688' : p.c} roughness={0.6} /></mesh>)}
  </group></group>;
}

export default function ModelShowcase3D({ kind }: { kind: UnitKind }) {
  const wrap = useRef<HTMLDivElement>(null);
  const active = useActive(wrap); const reduced = useReducedMotion();
  return <div ref={wrap} className="w-full h-full min-h-[160px]">
    <Canvas dpr={[1, 1.5]} frameloop={active ? 'demand' : 'never'} camera={{ position: [0, 0.6, 2.6], fov: 40 }}>
      <ambientLight intensity={0.8} /><directionalLight position={[3, 5, 4]} intensity={1.3} />
      <Model kind={kind} spin={!reduced} />
    </Canvas>
  </div>;
}
