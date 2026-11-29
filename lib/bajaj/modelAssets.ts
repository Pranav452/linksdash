// Licensed imagery + 3D models for every vehicle family. Every asset here is CC0 / CC BY / CC BY-SA — attribution is shown on the viewer.
// Files live under public/bajaj/ (served behind the Bajaj session). Photos: Wikimedia Commons (licence verified per file via the Commons API). 3D: Sketchfab (CC BY 4.0) and Poly Pizza / Quaternius (CC0).
import type { UnitKind } from '@/components/bajaj/loadTypes';

export type Credit = { what: string; title: string; author: string; license: string; licenseUrl: string; source: string; changes: string };
export type Model3D = { id: 'pulsar' | 'duke' | 'rickshaw'; glb: string; lod: string; name: string; parts: boolean; credit: Credit };
export type ModelAsset = { key: string | null; thumb: string; photo?: string; glb?: string; model3d?: Model3D; credit: Credit; depicts: string; exact: boolean };

const PHOTO_CHANGES = 'Cropped to 3:2, resized and converted to WebP';
const CC = {
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/', CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
} as const;
type Lic = keyof typeof CC;
const commons = (file: string, author: string, license: Lic): Credit => ({
  what: 'Photo', title: file.replace(/_/g, ' '), author, license, licenseUrl: CC[license], source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file).replace(/%2C/g, ',').replace(/%28/g, '(').replace(/%29/g, ')')}`, changes: PHOTO_CHANGES,
});

/* ---------- 3D models ---------- */
export const MODELS_3D: Record<Model3D['id'], Model3D> = {
  pulsar: { id: 'pulsar', glb: '/bajaj/models/pulsar.glb', lod: '/bajaj/models/pulsar-lod.glb', name: 'Bajaj Pulsar 135 LS', parts: true,
    credit: { what: '3D model', title: 'pulsar 135 ls', author: 'e-restrepo1114 (Emanuel Restrepo Velez)', license: 'CC BY 4.0', licenseUrl: CC['CC BY 4.0'], source: 'https://sketchfab.com/3d-models/pulsar-135-ls-36d04d99171e4d59b540c25d8650dbd5',
      changes: 'Re-scaled to real size, split into assemblies by mesh island, textures resized to WebP, Meshopt-compressed; low-poly copy for container views' } },
  duke: { id: 'duke', glb: '/bajaj/models/ktm-duke.glb', lod: '/bajaj/models/ktm-duke-lod.glb', name: 'KTM 390 Duke (photogrammetry scan)', parts: false,
    credit: { what: '3D model', title: 'KTM Duke 390', author: 'NiceMeatloaf', license: 'CC BY 4.0', licenseUrl: CC['CC BY 4.0'], source: 'https://sketchfab.com/3d-models/ktm-duke-390-095bf06d568f4d98ba4730c7c7824817',
      changes: 'Scanned ground removed, re-scaled to real size, textures converted to WebP, Meshopt-compressed; low-poly copy for container views' } },
  rickshaw: { id: 'rickshaw', glb: '/bajaj/models/auto-rickshaw.glb', lod: '/bajaj/models/auto-rickshaw-lod.glb', name: 'Auto-rickshaw (RE-class three-wheeler)', parts: true,
    credit: { what: '3D model', title: 'Auto Rickshaw', author: 'rSquare', license: 'CC BY 4.0', licenseUrl: CC['CC BY 4.0'], source: 'https://sketchfab.com/3d-models/auto-rickshaw-44776bcb34e04c1a8b9c18a70376304e',
      changes: 'Re-scaled to real size, split into assemblies by mesh island, textures resized to WebP, Meshopt-compressed; low-poly copy for container views' } },
};
export const PROPS_3D: Credit[] = [
  { what: '3D model', title: 'Pallet', author: 'Quaternius', license: 'CC0', licenseUrl: CC.CC0, source: 'https://poly.pizza/m/MwOFAOgOhg', changes: 'Re-scaled to a 1200 mm pallet, Meshopt-compressed' },
  { what: '3D model', title: 'Crate', author: 'Quaternius', license: 'CC0', licenseUrl: CC.CC0, source: 'https://poly.pizza/m/3OEFd1AWfa', changes: 'Normalised to a unit cube and scaled per shipment to the packed case size' },
];

/* ---------- per-family photos ---------- */
type P = { file: string; author: string; license: Lic; img: string; exact: boolean; depicts: string; m3?: Model3D['id'] };
const F: Record<string, P> = {
  PULSAR_NS400: { file: 'Bajaj-NS400Z.jpg', author: 'HiveMynd', license: 'CC BY-SA 4.0', img: 'pulsar-ns400', exact: true, depicts: 'Bajaj Pulsar NS400Z', m3: 'pulsar' },
  PULSAR_N250: { file: 'Bj_Pulsar_NS_200.jpg', author: 'EEIM', license: 'CC BY-SA 4.0', img: 'pulsar-n250', exact: false, depicts: 'Bajaj Pulsar NS200 (closest look-alike to the N250)', m3: 'pulsar' },
  PULSAR_NS200: { file: 'Bajaj_Pulsar_200_NS.jpg', author: '25 Cents FC', license: 'CC BY-SA 3.0', img: 'pulsar-ns200', exact: true, depicts: 'Bajaj Pulsar NS200 (first generation)', m3: 'pulsar' },
  PULSAR_RS200: { file: 'Bajaj_Pulsar_200_NS.jpg', author: '25 Cents FC', license: 'CC BY-SA 3.0', img: 'pulsar-ns200', exact: false, depicts: 'Bajaj Pulsar NS200 (shares the RS200 engine and frame)', m3: 'pulsar' },
  PULSAR_NS160: { file: 'BAJAJ_Pulsar_NS160.jpg', author: 'Sijawd', license: 'CC BY-SA 4.0', img: 'pulsar-ns160', exact: true, depicts: 'Bajaj Pulsar NS160', m3: 'pulsar' },
  PULSAR_NS125: { file: 'Bajaj_pulsar_NS_125.jpg', author: 'Kolomoiskii', license: 'CC0', img: 'pulsar-ns125', exact: true, depicts: 'Bajaj Pulsar NS125', m3: 'pulsar' },
  PULSAR_N160: { file: 'BAJAJ_Pulsar_NS160.jpg', author: 'Sijawd', license: 'CC BY-SA 4.0', img: 'pulsar-n160', exact: false, depicts: 'Bajaj Pulsar NS160 (closest look-alike to the N160)', m3: 'pulsar' },
  PULSAR_N125: { file: 'Bajaj_pulsar_NS_125.jpg', author: 'Kolomoiskii', license: 'CC0', img: 'pulsar-n125', exact: false, depicts: 'Bajaj Pulsar NS125 (closest look-alike to the N125)', m3: 'pulsar' },
  PULSAR_150: { file: 'Bajaj_Pulsar_180_2010_model.jpg', author: 'Ritinkar Malakar', license: 'CC BY-SA 4.0', img: 'pulsar-150', exact: false, depicts: 'Bajaj Pulsar 180 (same DTS-i family as the Pulsar 150)', m3: 'pulsar' },
  DOMINAR_250: { file: 'Dominar_400_Naked_cruiser.jpg', author: 'Cppfront', license: 'CC0', img: 'dominar-250', exact: false, depicts: 'Bajaj Dominar 400 (same family and styling as the Dominar 250)' },
  BOXER_150: { file: 'Bajaj_Boxer_S.JPG', author: 'Cherubino', license: 'CC BY-SA 3.0', img: 'boxer-150', exact: false, depicts: 'Bajaj Boxer S (Boxer range)' },
  BOXER_125: { file: 'Bajaj_Boxer_S.JPG', author: 'Cherubino', license: 'CC BY-SA 3.0', img: 'boxer-125', exact: false, depicts: 'Bajaj Boxer S (Boxer range)' },
  BOXER_100: { file: 'Bajaj_Boxer_S.JPG', author: 'Cherubino', license: 'CC BY-SA 3.0', img: 'boxer-100', exact: false, depicts: 'Bajaj Boxer S (Boxer range)' },
  CT_100: { file: 'Bajaj_CT100.JPG', author: 'Cherubino', license: 'CC BY-SA 3.0', img: 'ct-100', exact: true, depicts: 'Bajaj CT100' },
  PLATINA_100: { file: 'Bajaj_Platina_110_cc.jpg', author: 'Rameshpayan27', license: 'CC BY-SA 4.0', img: 'platina-100', exact: false, depicts: 'Bajaj Platina 110 (sibling of the Platina 100)' },
  DISCOVER_125: { file: 'Discover_125_STR.jpg', author: 'EEIM', license: 'CC BY-SA 4.0', img: 'discover-125', exact: true, depicts: 'Bajaj Discover 125 ST-R' },
  DISCOVER_110: { file: 'Discover_125_STR.jpg', author: 'EEIM', license: 'CC BY-SA 4.0', img: 'discover-110', exact: false, depicts: 'Bajaj Discover 125 ST-R (sibling of the Discover 110)' },
  KTM_390ADV: { file: 'KTM_390_Adventure_R.jpg', author: '802xr', license: 'CC BY 4.0', img: 'ktm-390adv', exact: false, depicts: 'KTM 390 Adventure R (the R variant of the 390 Adventure)' },
  KTM_390DUKE: { file: 'KTM_390_Duke.jpg', author: 'LoiR', license: 'CC BY-SA 4.0', img: 'ktm-390duke', exact: true, depicts: 'KTM 390 Duke', m3: 'duke' },
  KTM_250DUKE: { file: '2020_KTM_DUKE_USA_WITH_RACK_AND_CASE.jpg', author: 'Agdcougar', license: 'CC BY-SA 4.0', img: 'ktm-250duke', exact: false, depicts: 'KTM 200 Duke (same bodywork as the 250 Duke)', m3: 'duke' },
  KTM_160DUKE: { file: 'KTM_DUKE_200.jpg', author: 'Harikrishnank8089', license: 'CC BY-SA 4.0', img: 'ktm-160duke', exact: false, depicts: 'KTM 200 Duke (sibling of the 160 Duke)', m3: 'duke' },
  TRIUMPH_SPEED400: { file: 'Triumph_Speed_400.jpg', author: 'Corvettec6r', license: 'CC BY 4.0', img: 'triumph-speed400', exact: true, depicts: 'Triumph Speed 400' },
  TRIUMPH_SCRAMBLER400: { file: 'Triumph_Scrambler_400_X,_M-M25.jpg', author: 'Cjp24', license: 'CC BY-SA 4.0', img: 'triumph-scrambler400', exact: true, depicts: 'Triumph Scrambler 400 X' },
  TRIUMPH_THRUXTON400: { file: 'Triumph_Speed_400.jpg', author: 'Corvettec6r', license: 'CC BY 4.0', img: 'triumph-thruxton400', exact: false, depicts: 'Triumph Speed 400 (same 400 platform as the Thruxton 400)' },
  TRIUMPH_TRACKER400: { file: 'Triumph-Scrambler-400X.jpg', author: 'Rouv1505', license: 'CC BY-SA 4.0', img: 'triumph-tracker400', exact: false, depicts: 'Triumph Scrambler 400 X (same 400 platform as the Tracker 400)' },
  CHETAK: { file: 'Bajaj_Chetak_electric_scooters_(2026)_01.jpg', author: 'Gpkp', license: 'CC BY-SA 4.0', img: 'chetak', exact: true, depicts: 'Bajaj Chetak electric scooters' },
  MAXIMA_CARGO: { file: 'Bajaj_Maxima_C.jpg', author: 'Oleg Yunakov', license: 'CC BY-SA 4.0', img: 'maxima-cargo', exact: false, depicts: 'Bajaj Maxima C three-wheeler with a custom body' },
  MAXIMA_Z: { file: 'Bajaj_Maxima_C.jpg', author: 'Oleg Yunakov', license: 'CC BY-SA 4.0', img: 'maxima-z', exact: false, depicts: 'Bajaj Maxima C (Maxima family sibling)', m3: 'rickshaw' },
  RE_EV: { file: 'Bajaj_RE.jpg', author: 'Calreyn88', license: 'CC BY 4.0', img: 're-ev', exact: false, depicts: 'Bajaj RE auto-rickshaw (combustion sibling of the E-TEC)', m3: 'rickshaw' },
  RE_RE4S: { file: 'Bajaj_RE_4S_CNG_-_Three-wheeler_-_New_Delhi_2014-05-06_0889.JPG', author: 'Biswarup Ganguly', license: 'CC BY 3.0', img: 're-re4s', exact: true, depicts: 'Bajaj RE 4S CNG auto-rickshaw', m3: 'rickshaw' },
};
/** studio render of a pallet of export cases (rendered in-house from the CC0 pallet + crate models) */
const PARTS_ASSET: ModelAsset = { key: 'SPARE_PARTS', thumb: '/bajaj/bikes/spare-parts-480.webp', photo: '/bajaj/bikes/spare-parts-1600.webp', credit: { ...PROPS_3D[0], what: 'Studio render (pallet model)', changes: 'Rendered in-house as a still image' }, depicts: 'Export cases on a pallet (illustration)', exact: false };

/** family label -> key (labels are the model names carried on every work order) */
export const FAMILY_LABELS: Record<string, string> = {
  'Pulsar NS400Z': 'PULSAR_NS400', 'Pulsar N250': 'PULSAR_N250', 'Pulsar NS200': 'PULSAR_NS200', 'Pulsar RS200': 'PULSAR_RS200', 'Pulsar NS160': 'PULSAR_NS160', 'Pulsar NS125': 'PULSAR_NS125',
  'Pulsar N125': 'PULSAR_N125', 'Pulsar N160': 'PULSAR_N160', 'Pulsar 150': 'PULSAR_150', 'Dominar 250': 'DOMINAR_250', 'Boxer 150': 'BOXER_150', 'Boxer 125': 'BOXER_125', 'Boxer 100': 'BOXER_100',
  'CT 100': 'CT_100', 'Platina 100': 'PLATINA_100', 'Discover 125': 'DISCOVER_125', 'Discover 110': 'DISCOVER_110', 'KTM 390 Adventure': 'KTM_390ADV', 'KTM 390 Duke': 'KTM_390DUKE',
  'KTM 250 Duke': 'KTM_250DUKE', 'KTM 160 Duke': 'KTM_160DUKE', 'Triumph Speed 400': 'TRIUMPH_SPEED400', 'Triumph Scrambler 400': 'TRIUMPH_SCRAMBLER400', 'Triumph Thruxton 400': 'TRIUMPH_THRUXTON400',
  'Triumph Tracker 400': 'TRIUMPH_TRACKER400', 'Chetak electric scooter': 'CHETAK', 'Maxima Cargo': 'MAXIMA_CARGO', 'Maxima Z': 'MAXIMA_Z', 'RE E-TEC / Riki 3-wheeler': 'RE_EV', 'RE (RE4S)': 'RE_RE4S', 'Spare parts': 'SPARE_PARTS',
};
export const FAMILY_KEYS = [...Object.keys(F), 'SPARE_PARTS'];

/** best-effort family key from a key, a label or a free-text vehicle description */
export function familyOf(keyOrLabel: string | null | undefined): string | null {
  if (!keyOrLabel) return null;
  if (F[keyOrLabel] || keyOrLabel === 'SPARE_PARTS') return keyOrLabel;
  if (FAMILY_LABELS[keyOrLabel]) return FAMILY_LABELS[keyOrLabel];
  const s = keyOrLabel.toLowerCase();
  if (/spare|parts/.test(s)) return 'SPARE_PARTS';
  const hit = Object.entries(FAMILY_LABELS).find(([l]) => s.includes(l.toLowerCase()));
  return hit ? hit[1] : null;
}

/** licensed thumbnail / hero photo / 3D model for a vehicle family */
export function modelAsset(familyKey: string | null | undefined): ModelAsset {
  const key = familyOf(familyKey);
  if (key === 'SPARE_PARTS' || !key) return key ? PARTS_ASSET : { ...PARTS_ASSET, key: null };
  const p = F[key]; const m3 = p.m3 ? MODELS_3D[p.m3] : undefined;
  return { key, thumb: `/bajaj/bikes/${p.img}-480.webp`, photo: `/bajaj/bikes/${p.img}-1600.webp`, glb: m3?.glb, model3d: m3, credit: commons(p.file, p.author, p.license), depicts: p.depicts, exact: p.exact };
}
/** representative asset when only the unit kind is known (list-page hero) */
export function kindAsset(kind: UnitKind): ModelAsset {
  return modelAsset(kind === '3w' ? 'RE_RE4S' : kind === 'bike' ? 'PULSAR_NS200' : 'SPARE_PARTS');
}
/** 3D model used in container views for a unit of this model */
export function lodFor(model: string | null | undefined, kind: UnitKind): string | null {
  if (kind === '3w') return MODELS_3D.rickshaw.lod;
  if (kind !== 'bike') return null;
  const a = modelAsset(model); return a.model3d?.id === 'duke' ? MODELS_3D.duke.lod : MODELS_3D.pulsar.lod;
}

/** every credit, de-duplicated by source, for the credits page */
export function allCredits(): { credit: Credit; usedFor: string[] }[] {
  const by = new Map<string, { credit: Credit; usedFor: string[] }>();
  const add = (c: Credit, use: string) => { const e = by.get(c.source); if (e) { if (!e.usedFor.includes(use)) e.usedFor.push(use); } else by.set(c.source, { credit: c, usedFor: [use] }); };
  const label = Object.fromEntries(Object.entries(FAMILY_LABELS).map(([l, k]) => [k, l]));
  Object.keys(F).forEach(k => add(commons(F[k].file, F[k].author, F[k].license), label[k] ?? k));
  Object.values(MODELS_3D).forEach(m => Object.entries(F).filter(([, p]) => p.m3 === m.id).forEach(([k]) => add(m.credit, `${label[k]} (3D)`)));
  add(MODELS_3D.pulsar.credit, 'Container load views (motorcycles)'); add(MODELS_3D.rickshaw.credit, 'Container load views (3-wheelers)');
  PROPS_3D.forEach(c => add(c, 'Container load views, spare-parts render'));
  return [...by.values()];
}
