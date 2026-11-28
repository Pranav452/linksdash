'use client';
import { useEffect, useRef, useState } from 'react';

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => { const m = matchMedia('(prefers-reduced-motion: reduce)'); setR(m.matches); const f = () => setR(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return r;
}

/** true while the element is (nearly) on screen and the tab is visible */
export function useActive(ref: React.RefObject<HTMLElement | null>, margin = '120px') {
  const [inView, setInView] = useState(false); const [vis, setVis] = useState(true);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: margin }); io.observe(el);
    const f = () => setVis(!document.hidden); f(); document.addEventListener('visibilitychange', f);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', f); };
  }, [ref, margin]);
  return inView && vis;
}

/** 0 while the element's top sits at its resting place, rising to 1 as it scrolls `travel` × its height up the viewport */
export function useScrollProgress(ref: React.RefObject<HTMLElement | null>, enabled: boolean, travel = 0.9) {
  const [p, setP] = useState(0); const raf = useRef(0);
  useEffect(() => {
    if (!enabled) return;
    const el = ref.current; if (!el) return;
    const start = el.getBoundingClientRect().top + window.scrollY;
    const f = () => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect(); const anchor = Math.min(start, window.innerHeight * 0.18);
      setP(Math.max(0, Math.min(1, (anchor - r.top) / (r.height * travel))));
    }); };
    f(); window.addEventListener('scroll', f, { passive: true }); window.addEventListener('resize', f);
    return () => { cancelAnimationFrame(raf.current); window.removeEventListener('scroll', f); window.removeEventListener('resize', f); };
  }, [ref, enabled, travel]);
  return p;
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** local 0..1 progress of a sub-range [a, b] of a master 0..1 timeline */
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / Math.max(1e-6, b - a));

export function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}
