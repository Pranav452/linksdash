export type UnitKind = 'bike' | '3w' | 'crate' | 'parts';
export interface LoadUnit { id: number; model: string; kind: UnitKind; x: number; y: number; z: number; l: number; w: number; h: number; kg: number } // mm; x along length from the front wall (door end = inner.l), y across width from left wall, z up from floor; l along x, w along y, h along z
export interface LoadPlan { box: '20GP' | '40GP' | '40HC'; inner: { l: number; w: number; h: number }; payloadKg: number; tareKg: number; units: LoadUnit[]; volUtil: number /*0..1*/; wtUtil: number /*0..1*/; cargoKg: number; grossKg: number; haz: boolean; containerNo: string; checkOk: boolean; note: string }

const PALETTE = ['#2D3688', '#D33A35', '#2E8B6E', '#E0A030', '#6B4FBB', '#1F8FB8', '#C2577F', '#7A84A8', '#8C6D3F', '#0F1542'];
/** stable colour per model name */
export function modelColors(units: LoadUnit[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const u of units) if (!m.has(u.model)) m.set(u.model, PALETTE[m.size % PALETTE.length]);
  return m;
}
/** navy (light) -> red (heavy) by kg */
export function weightColor(kg: number, min: number, max: number): string {
  const t = max > min ? (kg - min) / (max - min) : 0.5;
  const a = [0x9b, 0xa6, 0xd8], b = [0xd3, 0x3a, 0x35];
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0'));
  return '#' + c.join('');
}
export const EST_TIP = 'Estimate computed from per-model packed dimensions and weights, not measured.';
