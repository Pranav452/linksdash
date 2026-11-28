'use client';
import * as THREE from 'three';

/** deterministic PRNG so every render of a texture is identical */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

/** painted-steel roughness variation: fine speckle + faint vertical run marks */
export function paintRoughness() {
  const [c, g] = canvas(256, 256); const r = rng(7);
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 100 + r() * 70; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 26; i++) { const x = r() * 256; const v = 150 + r() * 40; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(x, r() * 120, 1 + r() * 2, 60 + r() * 160); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
}

/** container floor: hardwood planks */
export function plankTexture() {
  const [c, g] = canvas(512, 512); const r = rng(11);
  const n = 8; const ph = 512 / n;
  for (let i = 0; i < n; i++) {
    const base = 120 + r() * 30; g.fillStyle = `rgb(${base + 40},${base + 8},${base - 40})`; g.fillRect(0, i * ph, 512, ph);
    for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(70,40,15,${0.05 + r() * 0.08})`; g.lineWidth = 1; const y = i * ph + r() * ph; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + r() * 6 - 3, 340, y + r() * 6 - 3, 512, y); g.stroke(); }
    g.fillStyle = 'rgba(40,22,8,0.55)'; g.fillRect(0, i * ph, 512, 2);
    const cut = r() * 512; g.fillRect(cut, i * ph, 2, ph);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** kraft carton with a tape band */
export function cartonTexture() {
  const [c, g] = canvas(256, 256); const r = rng(5);
  g.fillStyle = '#C49A6C'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,60,30,${r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 2, 2); }
  g.fillStyle = 'rgba(230,214,180,0.9)'; g.fillRect(112, 0, 32, 256);
  g.fillStyle = '#2D3688'; g.font = 'bold 22px Segoe UI, Arial'; g.fillText('THIS SIDE UP', 20, 228); g.fillText('↑ ↑', 200, 228);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const SIZE_TYPE: Record<string, string> = { '40HC': '45G1', '40GP': '42G1', '20GP': '22G1' };
const fmtKg = (n: number) => Math.round(n).toLocaleString('en-US');
/** ISO 6346 door markings: owner code + serial + check digit, size-type code and the CSC weight panel */
export function doorMarkings(o: { no: string | null; box: string; payload: number; tare: number; cbm: number }, part: 'number' | 'weights') {
  // canvas maps onto one door leaf (aspect ~ 1 : 2.2); text sits in the upper third like real markings
  const [c, g] = canvas(512, 1120);
  g.fillStyle = '#F4F6FA'; g.textBaseline = 'top';
  if (part === 'number') {
    const valid = o.no && /^[A-Z]{4}\d{7}$/.test(o.no);
    if (valid) {
      g.font = 'bold 84px Bahnschrift, "DIN Alternate", "Arial Narrow", Arial';
      g.fillText(o.no!.slice(0, 4), 92, 96); g.fillText(o.no!.slice(4, 10), 92, 190);
      const w = g.measureText(o.no!.slice(4, 10)).width; g.strokeStyle = '#F4F6FA'; g.lineWidth = 6; g.strokeRect(92 + w + 14, 184, 62, 92); g.fillText(o.no!.slice(10), 92 + w + 26, 190);
    }
    g.font = 'bold 68px Bahnschrift, "DIN Alternate", Arial'; g.fillText(SIZE_TYPE[o.box] ?? o.box, 92, 300);
  } else {
    g.font = '600 27px Bahnschrift, "DIN Alternate", Arial'; const gross = o.payload + o.tare;
    const rows: [string, string][] = [['MAX. GROSS', `${fmtKg(gross)} KG`], ['', `${fmtKg(gross * 2.20462)} LB`], ['TARE', `${fmtKg(o.tare)} KG`], ['NET', `${fmtKg(o.payload)} KG`], ['CU. CAP.', `${o.cbm.toFixed(1)} CU.M`]];
    rows.forEach(([k, v], i) => { g.fillText(k, 70, 110 + i * 40); g.fillText(v, 250, 110 + i * 40); });
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** side-wall marking: container number top right */
export function sideMarkings(no: string | null) {
  const [c, g] = canvas(1024, 256);
  if (no && /^[A-Z]{4}\d{7}$/.test(no)) {
    g.fillStyle = '#F4F6FA'; g.textBaseline = 'top'; g.font = 'bold 110px Bahnschrift, "DIN Alternate", Arial';
    g.fillText(`${no.slice(0, 4)} ${no.slice(4, 10)}`, 40, 60); const w = g.measureText(`${no.slice(0, 4)} ${no.slice(4, 10)} `).width;
    g.strokeStyle = '#F4F6FA'; g.lineWidth = 8; g.strokeRect(40 + w - 6, 52, 80, 122); g.fillText(no.slice(10), 40 + w + 8, 60);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
