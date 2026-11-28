import type { UnitKind } from './loadTypes';

type Shape = 'sport' | 'commuter' | 'auto' | 'cargo3w' | 'ckd' | 'parts';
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

const N = '#2D3688', R = '#D33A35';
function Art({ s }: { s: Shape }) {
  const st = { fill: 'none', stroke: N, strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (s) {
    case 'sport': return <g {...st}>
      <circle cx="26" cy="62" r="15" /><circle cx="94" cy="62" r="15" /><circle cx="26" cy="62" r="4" fill={N} /><circle cx="94" cy="62" r="4" fill={N} />
      <path d="M26 62 L48 44 L74 44 L94 62" /><path d="M48 44 L58 62 L74 44" /><path d="M94 62 L82 30 L76 26" />
      <path d="M50 40 Q60 26 78 34 L74 44 Z" fill={R} stroke={R} /><path d="M30 40 L50 38" strokeWidth={4} /><path d="M80 28 L88 24" />
    </g>;
    case 'commuter': return <g {...st}>
      <circle cx="26" cy="62" r="15" /><circle cx="94" cy="62" r="15" /><circle cx="26" cy="62" r="3" fill={N} /><circle cx="94" cy="62" r="3" fill={N} />
      <path d="M26 62 L44 46 L72 46 L94 62" /><path d="M94 62 L84 28 L76 24 M84 28 L92 26" />
      <path d="M56 46 Q62 36 74 40 L72 46" fill={R} stroke={R} /><path d="M28 42 L54 42" strokeWidth={5} /><path d="M18 44 L30 44" /><rect x="48" y="50" width="14" height="10" rx="2" />
    </g>;
    case 'auto': return <g {...st}>
      <path d="M14 60 L14 30 Q20 14 50 14 L98 14 L104 30 L104 60 Z" /><path d="M14 30 L44 30 L44 14" /><path d="M58 22 L92 22 L92 44 L58 44 Z" />
      <path d="M14 14 Q60 4 104 14" stroke={R} strokeWidth={5} /><circle cx="28" cy="64" r="9" fill="#fff" /><circle cx="88" cy="64" r="9" fill="#fff" /><path d="M8 58 L14 58" stroke={R} />
    </g>;
    case 'cargo3w': return <g {...st}>
      <path d="M10 60 L10 32 Q14 20 32 20 L40 20 L40 60 Z" /><path d="M12 34 L32 34 L32 22" /><rect x="44" y="22" width="64" height="36" fill={R} fillOpacity={0.15} />
      <path d="M44 34 L108 34 M44 46 L108 46" /><path d="M10 20 Q22 12 40 18" stroke={R} strokeWidth={5} /><circle cx="24" cy="64" r="9" fill="#fff" /><circle cx="90" cy="64" r="9" fill="#fff" />
    </g>;
    case 'ckd': return <g {...st}>
      <path d="M14 30 L60 14 L106 30 L106 66 L60 76 L14 66 Z" /><path d="M14 30 L60 44 L106 30 M60 44 L60 76" />
      <path d="M20 44 L54 54 M20 56 L54 66 M66 54 L100 44 M66 66 L100 56" strokeWidth={2} /><path d="M70 22 L84 26" stroke={R} strokeWidth={5} /><text x="30" y="40" fontSize="9" fill={R} stroke="none" fontWeight={700}>CKD</text>
    </g>;
    default: return <g {...st}>
      <rect x="10" y="40" width="40" height="30" rx="2" /><rect x="56" y="28" width="52" height="42" rx="2" /><rect x="22" y="16" width="30" height="24" rx="2" />
      <path d="M56 40 L108 40 M10 52 L50 52" strokeWidth={2} /><path d="M70 50 Q82 40 94 50 L90 62 L74 62 Z" stroke={R} /><circle cx="37" cy="28" r="5" stroke={R} />
    </g>;
  }
}

export function ModelArt({ model, kind, className }: { model: string; kind: UnitKind; className?: string }) {
  const s = shapeFor(model, kind);
  return <svg viewBox="0 0 120 84" className={className} role="img" aria-label={`${model} outline`}><title>{model}</title><Art s={s} /></svg>;
}

export function ModelBadge({ model, kind }: { model: string; kind?: UnitKind }) {
  return <span className="inline-flex items-center gap-1.5 h-[25px] pl-1.5 pr-[11px] rounded-full bg-mist text-navy text-[12px] font-bold whitespace-nowrap">
    <ModelArt model={model} kind={kind ?? 'bike'} className="w-[22px] h-[16px]" />{model}
  </span>;
}
