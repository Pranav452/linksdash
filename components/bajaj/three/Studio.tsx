'use client';
import { Environment, Lightformer } from '@react-three/drei';

/** Product-studio lighting built from light-formers (no HDRI download): soft top box, two strip lights, warm rim. */
export function Studio({ intensity = 1, sun = [4, 7, 5] as [number, number, number] }: { intensity?: number; sun?: [number, number, number] }) {
  return <>
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#dfe4ee']} />
      <Lightformer form="rect" intensity={3 * intensity} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 8, 1]} />
      <Lightformer form="rect" intensity={1.6 * intensity} position={[-7, 2, 2]} rotation-y={Math.PI / 2} scale={[14, 2.2, 1]} />
      <Lightformer form="rect" intensity={1.2 * intensity} position={[7, 2, -2]} rotation-y={-Math.PI / 2} scale={[14, 2.2, 1]} />
      <Lightformer form="rect" intensity={1.4 * intensity} color="#fff1e0" position={[0, 2.5, 8]} scale={[10, 3, 1]} />
      <Lightformer form="ring" intensity={2 * intensity} position={[-4, 4, -6]} scale={3} />
    </Environment>
    <hemisphereLight args={['#ffffff', '#c9d0de', 0.35 * intensity]} />
    <directionalLight position={sun} intensity={1.1 * intensity} />
  </>;
}
