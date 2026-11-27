// Polyline helpers adapted from the live-map prototype (densify / unwrap / pointAt / heading).
// All coordinates here are [lng, lat] (MapLibre order).
export type Pt = [number, number];

/** Keeps longitudes continuous so long lanes don't wrap the globe. */
export function unwrap(pts: Pt[]): Pt[] {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) { let lng = pts[i][0]; const prev = out[i - 1][0]; while (lng - prev > 180) lng -= 360; while (prev - lng > 180) lng += 360; out.push([lng, pts[i][1]]); }
  return out;
}
/** Linear interpolation between corridor waypoints, ~2° spacing (min 24 points). */
export function densify(wp: Pt[]): Pt[] {
  if (wp.length < 2) return wp.slice();
  const out: Pt[] = [];
  for (let i = 1; i < wp.length; i++) {
    const [a, b] = [wp[i - 1], wp[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let k = 0; k < n; k++) out.push([+(a[0] + ((b[0] - a[0]) * k) / n).toFixed(3), +(a[1] + ((b[1] - a[1]) * k) / n).toFixed(3)]);
  }
  out.push(wp[wp.length - 1]);
  return out;
}
function segs(route: Pt[]) { const s: number[] = []; let t = 0; for (let i = 1; i < route.length; i++) { const d = Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]); s.push(d); t += d; } return { s, t }; }
/** Point at `progress` (0..1) along a polyline, by cumulative segment length. */
export function pointAt(route: Pt[], progress: number): Pt {
  if (!route.length) return [0, 0]; if (route.length === 1) return route[0];
  const { s, t } = segs(route); if (!t) return route[0];
  let d = t * Math.max(0, Math.min(1, progress));
  for (let i = 0; i < s.length; i++) { if (d <= s[i] || i === s.length - 1) { const k = s[i] ? d / s[i] : 0, a = route[i], b = route[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; } d -= s[i]; }
  return route[route.length - 1];
}
/** Heading in degrees for a glyph pointing east at rest. */
export function headingAt(route: Pt[], progress: number): number {
  if (route.length < 2) return 0;
  const { s, t } = segs(route); let d = t * Math.max(0, Math.min(1, progress)), idx = s.length - 1;
  for (let i = 0; i < s.length; i++) { if (d <= s[i]) { idx = i; break; } d -= s[i]; }
  const [x0, y0] = route[idx], [x1, y1] = route[idx + 1];
  return (Math.atan2(x1 - x0, y1 - y0) * 180) / Math.PI - 90;
}
