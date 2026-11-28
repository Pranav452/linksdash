import { densify, unwrap, type Pt } from '@/lib/geo';
const ROUTES = new Map<string, Pt[]>();
/** dense [lng, lat] lane polyline for MapLibre */
export const laneLine = (wp: [number, number][], code: string) => { let r = ROUTES.get(code); if (!r) { r = densify(unwrap(wp.map(([la, lo]) => [lo, la] as Pt))); ROUTES.set(code, r); } return r; };
