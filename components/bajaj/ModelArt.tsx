import type { UnitKind } from './loadTypes';
import { modelAsset, kindAsset, familyOf } from '@/lib/bajaj/modelAssets';

type Shape = 'sport' | 'commuter' | 'auto' | 'cargo3w' | 'ckd' | 'parts';
/** coarse silhouette class for a model name (kept for callers that group by shape) */
export function shapeFor(model: string, kind: UnitKind): Shape {
  const m = model.toLowerCase();
  if (/cargo|maxima c\b|maxima-c|\bc\s*$/.test(m) && (kind === '3w' || /maxima/.test(m))) return 'cargo3w';
  if (/\bre\b|re4s|re 4s|maxima|auto|rickshaw|compact/.test(m)) return 'auto';
  if (/ckd|kit/.test(m)) return 'ckd';
  if (/part|spare|frame|engine|skd/.test(m)) return 'parts';
  if (/pulsar|dominar|ktm|duke|rc\s?\d|triumph|speed|scrambler|avenger|ns\d|n\d{3}|husq|svartpilen|vitpilen/.test(m)) return 'sport';
  if (/boxer|\bct\b|ct\d|platina|discover|freedom|chetak/.test(m)) return 'commuter';
  return kind === 'bike' ? 'commuter' : kind === '3w' ? 'auto' : kind === 'crate' ? 'ckd' : 'parts';
}

const assetFor = (model: string, kind: UnitKind) => (familyOf(model) ? modelAsset(model) : kindAsset(kind));

/** Licensed photo of the model family (3:2). Size it with className (e.g. "w-[92px] h-[60px]"); the image always covers its box. */
export function ModelArt({ model, kind, className = '', family }: { model: string; kind: UnitKind; className?: string; family?: string | null }) {
  const a = family ? modelAsset(family) : assetFor(model, kind);
  return <img src={a.thumb} alt={model || 'Vehicle'} title={a.exact ? model : `${model} — photo shows ${a.depicts}`} width={480} height={320} loading="lazy" decoding="async" draggable={false}
    className={`block rounded-[8px] bg-mist ${className}`} style={{ objectFit: 'cover', aspectRatio: '3 / 2' }} />;
}

/** pill with a 24×16 photo chip + model name (tables, lists) */
export function ModelBadge({ model, kind }: { model: string; kind?: UnitKind }) {
  const a = assetFor(model, kind ?? 'bike');
  return <span className="inline-flex items-center gap-1.5 h-[25px] pl-[3px] pr-[11px] rounded-full bg-mist text-navy text-[12px] font-bold whitespace-nowrap max-w-full min-w-0">
    <img src={a.thumb} alt="" width={24} height={16} loading="lazy" decoding="async" draggable={false} className="w-[26px] h-[19px] rounded-full ring-1 ring-white shrink-0" style={{ objectFit: 'cover' }} /><span className="truncate min-w-0">{model}</span>
  </span>;
}
