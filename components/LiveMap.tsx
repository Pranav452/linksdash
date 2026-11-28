'use client';
// MapLibre globe — adapted from the live-map prototype (route casing/dots, fleet circle layers,
// ship glyph marker, fitBounds camera) and restyled to Links. Loaded only via next/dynamic (ssr:false).
import { useEffect, useRef, useState } from 'react';
import { Map as MlMap, Marker, LngLatBounds, type GeoJSONSource, type MapMouseEvent, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type * as GeoJSON from 'geojson';
import { pointAt, headingAt, type Pt } from '@/lib/geo';

export type FleetDot = { job: string; mode: string; lng: number; lat: number; nx: number; ny: number; span: number; p: number; rate: number; late: boolean };
export type Focus = { job: string; route: Pt[]; progress: number; rate: number; hub: { lng: number; lat: number; code: string } | null; origin: string; dest: string } | null;

/** fleet clock: 1 real second = 20 fleet minutes */
export const SPEED = 1200;
const RED = '#D33A35', NAVY = '#2D3688', PALE = '#B9C2EA';

const STYLE: StyleSpecification = {
  version: 8,
  sources: {
    land: { type: 'geojson', data: '/geo/land-50m.json', attribution: 'Natural Earth' },
    borders: { type: 'geojson', data: '/geo/borders-50m.json' },
  },
  layers: [
    { id: 'sea', type: 'background', paint: { 'background-color': '#E8ECF6' } },
    { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#FFFFFF' } },
    { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': '#B9C2EA', 'line-width': 0.9 } },
    { id: 'borders', type: 'line', source: 'borders', paint: { 'line-color': '#D3D8EA', 'line-width': 0.7, 'line-dasharray': [2, 2] } },
  ],
};

function shipEl() {
  const d = document.createElement('div');
  d.innerHTML = `<div style="position:relative;display:flex;align-items:center;justify-content:center;pointer-events:none">
    <div data-pulse style="position:absolute;width:70px;height:70px;border-radius:50%;background:radial-gradient(circle,rgba(211,58,53,.28),rgba(211,58,53,0) 65%);border:1px solid rgba(255,255,255,.35);animation:lg-pulse 2.4s ease-out infinite"></div>
    <div data-ship style="filter:drop-shadow(0 3px 5px rgba(0,0,0,.55))"><svg width="34" height="13" viewBox="0 0 34 13"><path d="M1 6.5L5 2h24l4 4.5L29 11H5L1 6.5z" fill="${NAVY}" stroke="#fff" stroke-width="1"/><rect x="7" y="4" width="4" height="5" fill="${RED}"/><rect x="12" y="4" width="4" height="5" fill="#fff"/><rect x="17" y="4" width="4" height="5" fill="${PALE}"/><rect x="22" y="4" width="4" height="5" fill="#fff"/></svg></div></div>`;
  return d.firstChild as HTMLElement;
}
function pin(color: string, label: string) {
  const d = document.createElement('div');
  d.innerHTML = `<div style="display:flex;align-items:center;gap:6px;pointer-events:none"><span style="width:13px;height:13px;border-radius:50%;background:#fff;border:3px solid ${color};box-shadow:0 2px 6px rgba(0,0,0,.5)"></span><span data-l style="font:12px Consolas,monospace;color:#fff;background:#161C46;border-radius:6px;padding:3px 7px">${label}</span></div>`;
  return d.firstChild as HTMLElement;
}

export default function LiveMap({ fleet, focus, onSelect, compact = false, interactive = true, start = '2024-12-09T08:47:00Z', modes = ['Sea', 'Air', 'Road'] }: { fleet: FleetDot[]; focus: Focus; onSelect?: (job: string) => void; compact?: boolean; interactive?: boolean; start?: string; modes?: string[] }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<MlMap | null>(null), ready = useRef(false);
  const fleetRef = useRef(fleet), focusRef = useRef(focus), selRef = useRef(onSelect);
  const ship = useRef<Marker | null>(null), pins = useRef<Marker[]>([]);
  const t0 = useRef(performance.now()), fleetMs = useRef(0);
  const [clock, setClock] = useState(0);
  const [failed, setFailed] = useState(false);
  fleetRef.current = fleet; focusRef.current = focus; selRef.current = onSelect;

  const fleetGeo = (): GeoJSON.FeatureCollection<GeoJSON.Point> => {
    const sel = focusRef.current?.job, dt = fleetMs.current;
    return { type: 'FeatureCollection', features: fleetRef.current.filter(d => d.job !== sel).map(d => {
      // each vessel steams from its current fix toward a look-ahead point on its own lane (server-computed)
      const k = Math.min(1, (d.rate * dt) / d.span);
      return { type: 'Feature', properties: { job: d.job, mode: d.mode }, geometry: { type: 'Point', coordinates: [d.lng + (d.nx - d.lng) * k, d.lat + (d.ny - d.lat) * k] } };
    }) };
  };

  const placeShip = () => {
    const f = focusRef.current, m = map.current; if (!f || !m || !ship.current) return;
    const p = Math.min(0.985, f.progress + f.rate * fleetMs.current);
    ship.current.setLngLat(pointAt(f.route, p));
    const inner = ship.current.getElement().querySelector<HTMLElement>('[data-ship]');
    if (inner) inner.style.transform = `rotate(${headingAt(f.route, p) - m.getBearing()}deg)`;
    const src = m.getSource('done') as GeoJSONSource | undefined;
    if (src) { const n = Math.max(2, Math.round(p * f.route.length)); src.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [...f.route.slice(0, n - 1), pointAt(f.route, p)] } }); }
  };

  // fitBounds throws ("reading 'center'") when the container is 0px or padding exceeds it.
  const safeFit = (m: any, b: LngLatBounds, opts: any) => {
    m.resize();
    const c = m.getContainer();
    const pad = typeof opts.padding === 'number' ? opts.padding * 2 : 140;
    if (c.clientWidth <= pad || c.clientHeight <= pad) { m.jumpTo({ center: b.getCenter(), zoom: 1.6 }); return; }
    try { if (m.cameraForBounds(b, opts)) m.fitBounds(b, opts); else m.jumpTo({ center: b.getCenter(), zoom: 1.6 }); }
    catch { m.jumpTo({ center: b.getCenter(), zoom: 1.6 }); }
  };
  const fitFleet = (duration = 1800) => {
    const m = map.current, pts = fleetRef.current; if (!m || !pts.length) return;
    const b = pts.reduce((a, p) => a.extend([p.lng, p.lat]), new LngLatBounds([pts[0].lng, pts[0].lat], [pts[0].lng, pts[0].lat]));
    safeFit(m, b, { padding: compact ? 20 : 70, maxZoom: 3.2, pitch: compact ? 0 : 25, bearing: 0, duration });
  };
  const flyFocus = () => {
    const m = map.current, f = focusRef.current; if (!m || !f || f.route.length < 2) return;
    const b = f.route.reduce((a, c) => a.extend(c), new LngLatBounds(f.route[0], f.route[0]));
    safeFit(m, b, { padding: { top: 60, bottom: 60, left: 50, right: (m.getContainer().clientWidth > 900 ? 420 : 50) }, maxZoom: 6, pitch: 20, bearing: 0, duration: 2000 });
  };

  const applyFocus = (fly: boolean) => {
    const m = map.current; if (!m || !ready.current) return;
    const f = focusRef.current;
    (m.getSource('route') as GeoJSONSource).setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: f?.route ?? [] } });
    (m.getSource('fleet') as GeoJSONSource).setData(fleetGeo());
    pins.current.forEach(p => p.remove()); pins.current = [];
    if (f && f.route.length > 1) {
      pins.current.push(new Marker({ element: pin(NAVY, f.origin), anchor: 'left', offset: [-6, 0] }).setLngLat(f.route[0]).addTo(m));
      if (f.hub) pins.current.push(new Marker({ element: pin(RED, f.hub.code), anchor: 'left', offset: [-6, 0] }).setLngLat([f.hub.lng, f.hub.lat]).addTo(m));
      pins.current.push(new Marker({ element: pin(NAVY, f.dest), anchor: 'left', offset: [-6, 0] }).setLngLat(f.route[f.route.length - 1]).addTo(m));
      if (!ship.current) ship.current = new Marker({ element: shipEl() });
      ship.current.setLngLat(f.route[0]).addTo(m); placeShip();
      if (fly) flyFocus();
    } else { ship.current?.remove(); (m.getSource('done') as GeoJSONSource).setData({ type: 'FeatureCollection', features: [] }); if (fly) fitFleet(); }
  };

  useEffect(() => {
    if (map.current || !box.current) return;
    let m: MlMap;
    try {
      m = new MlMap({ container: box.current, style: STYLE, center: [60, 20], zoom: compact ? 0.9 : 1.4, pitch: 0, attributionControl: { compact: true }, interactive, renderWorldCopies: false });
    } catch { setFailed(true); return; }
    map.current = m;
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __lm: MlMap }).__lm = m;
    m.on('error', e => { console.warn('[map]', e?.error?.message); if (String(e?.error?.message || '').includes('WebGL')) setFailed(true); });
    m.on('load', () => {
      ready.current = true;
      try { m.setProjection({ type: 'globe' }); } catch { /* flat fallback */ }
      try { m.setSky({ 'sky-color': '#F3F5FA', 'horizon-color': '#E8ECF6', 'fog-color': '#F3F5FA', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'atmosphere-blend': 0.8 }); } catch { /* optional */ }
      m.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addSource('done', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 9 } });
      m.addLayer({ id: 'route-dots', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NAVY, 'line-width': 3.5, 'line-dasharray': [1.6, 1.4], 'line-opacity': 0.8 } });
      m.addLayer({ id: 'route-done', type: 'line', source: 'done', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': NAVY, 'line-width': 5 } });
      m.addSource('fleet', { type: 'geojson', data: fleetGeo() });
      m.addLayer({ id: 'fleet-glow', type: 'circle', source: 'fleet', filter: ['==', ['get', 'mode'], 'Sea'], paint: { 'circle-color': RED, 'circle-opacity': 0.22, 'circle-blur': 0.9, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 8, 4, 13, 8, 20] } });
      m.addLayer({ id: 'fleet', type: 'circle', source: 'fleet', paint: {
        'circle-color': ['match', ['get', 'mode'], 'Sea', RED, 'Air', NAVY, '#6C7BD0'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2, 'circle-opacity': 0.95,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 5, 4, 6.5, 8, 8] } });
      if (interactive) {
        m.on('mousemove', 'fleet', () => { m.getCanvas().style.cursor = 'pointer'; });
        m.on('mouseleave', 'fleet', () => { m.getCanvas().style.cursor = ''; });
        m.on('click', 'fleet', (e: MapMouseEvent & { features?: GeoJSON.Feature[] }) => { const j = e.features?.[0]?.properties?.job; if (j) selRef.current?.(j); });
      }
      applyFocus(false);
      if (focusRef.current) flyFocus(); else fitFleet(2600);
    });

    // single rAF loop for the fleet clock; stopped when hidden or reduced-motion
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, last = 0, lastUi = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 33) return; // ~30 fps is plenty for a slow-moving fleet
      fleetMs.current += (t - (last || t)) * SPEED; last = t;
      if (ready.current) { placeShip(); (map.current?.getSource('fleet') as GeoJSONSource | undefined)?.setData(fleetGeo()); }
      if (t - lastUi > 1000) { lastUi = t; setClock(fleetMs.current); }
    };
    const start = () => { if (!reduce && !raf && document.visibilityState === 'visible') { last = 0; raf = requestAnimationFrame(tick); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const vis = () => (document.visibilityState === 'visible' ? start() : stop());
    document.addEventListener('visibilitychange', vis); start();
    const ro = new ResizeObserver(() => m.resize()); ro.observe(box.current);
    return () => { stop(); document.removeEventListener('visibilitychange', vis); ro.disconnect(); m.remove(); map.current = null; ready.current = false; ship.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { applyFocus(true); }, [focus?.job]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const m = map.current; if (m && ready.current) (m.getSource('fleet') as GeoJSONSource)?.setData(fleetGeo()); }, [fleet]); // eslint-disable-line react-hooks/exhaustive-deps
  void t0;

  const fleetNow = new Date(Date.parse(start) + clock);
  const btn = 'w-[34px] h-[34px] rounded-[10px] bg-white/95 border border-line text-navy grid place-items-center hover:bg-mist shadow-[0_2px_8px_rgba(15,21,66,.25)]';
  return (
    <div className="absolute inset-0 bg-[#E8ECF6] overflow-hidden">
      <div ref={box} className="absolute inset-0 h-full w-full" style={{ position: "absolute" }} />
      {failed && <div className="absolute inset-0 grid place-items-center text-pale text-sm p-6 text-center">The 3D map needs WebGL, which this browser has disabled. The shipment list still works.</div>}
      {!compact && <>
        <div className="absolute top-3 left-3 z-[5] bg-white/95 rounded-[10px] border border-line px-3 py-2 text-[12px] shadow-[0_2px_8px_rgba(15,21,66,.25)]">
          <div className="flex items-center gap-2 font-bold text-ink"><span className="w-2 h-2 rounded-full bg-red live" />Live · fleet clock</div>
          <div className="font-[family-name:var(--font-mono)] text-mute mt-0.5">{fleetNow.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC</div>
        </div>
        <div className="absolute bottom-6 left-3 z-[5] bg-white/95 rounded-[10px] border border-line px-3 py-2 text-[12px] space-y-1 shadow-[0_2px_8px_rgba(15,21,66,.25)]">
          {[['At sea', RED, 'Sea'], ['In the air', NAVY, 'Air'], ['On the road', '#6C7BD0', 'Road']].filter(([, , k]) => modes.includes(k)).map(([l, c, k]) => (
            <div key={k} className="flex items-center gap-2 min-w-[130px]"><span className="w-2.5 h-2.5 rounded-full border border-white" style={{ background: c }} /><span className="lbl !text-[11px]">{l}</span><span className="ml-auto font-bold text-ink">{fleet.filter(d => d.mode === k).length}</span></div>))}
        </div>
        <div className="absolute bottom-6 right-3 z-[5] flex flex-col gap-2">
          <button className={btn} title="Zoom in" onClick={() => map.current?.zoomIn()}>+</button>
          <button className={btn} title="Zoom out" onClick={() => map.current?.zoomOut()}>−</button>
          <button className={btn} title="Recenter on shipment" onClick={flyFocus}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg></button>
          <button className={btn} title="Fleet view — frame every vessel" onClick={() => fitFleet()}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18a14 14 0 010-18z" /></svg></button>
        </div>
      </>}
    </div>
  );
}
