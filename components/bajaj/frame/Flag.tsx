'use client';
// SVG country flags (country-flag-icons, 3:2). Only the destinations Bajaj ships to are imported, so the bundle stays small.
import { AE, AF, AO, AR, AU, BD, BR, CA, CL, CO, DJ, ET, GB, HU, ID, IQ, JP, KH, KR, LA, LK, MA, MG, MM, MX, MY, MZ, NG, NZ, SG, SO, TH, TW, TZ, US, VN, ZM, ZW, PA, ZA } from 'country-flag-icons/react/3x2';

type FC = (p: { className?: string; title?: string }) => React.JSX.Element;
const SVG: Record<string, FC> = { AE, AF, AO, AR, AU, BD, BR, CA, CL, CO, DJ, ET, GB, HU, ID, IQ, JP, KH, KR, LA, LK, MA, MG, MM, MX, MY, MZ, NG, NZ, SG, SO, TH, TW, TZ, US, VN, ZM, ZW, PA, ZA } as unknown as Record<string, FC>;
const ISO: Record<string, string> = { 'sri lanka': 'LK', bangladesh: 'BD', myanmar: 'MM', 'united kingdom': 'GB', uk: 'GB', angola: 'AO', luanda: 'AO', nigeria: 'NG', cambodia: 'KH', brazil: 'BR', mozambique: 'MZ', zimbabwe: 'ZW', zambia: 'ZM', madagascar: 'MG',
  singapore: 'SG', japan: 'JP', usa: 'US', 'united states': 'US', djibouti: 'DJ', ethiopia: 'ET', taiwan: 'TW', argentina: 'AR', indonesia: 'ID', vietnam: 'VN', colombia: 'CO', morocco: 'MA', thailand: 'TH', laos: 'LA', canada: 'CA',
  'south korea': 'KR', australia: 'AU', afghanistan: 'AF', mexico: 'MX', hungary: 'HU', 'new zealand': 'NZ', chile: 'CL', tanzania: 'TZ', iraq: 'IQ', somaliland: 'SO', 'united arab emirates': 'AE', malaysia: 'MY', panama: 'PA', 'south africa': 'ZA' };
/** ISO-3166 alpha-2 for a country name (or code); null when unknown */
export const isoOf = (c: string | null | undefined) => { if (!c) return null; const t = c.trim(); if (/^[A-Z]{2}$/.test(t)) return t; return ISO[t.toLowerCase()] ?? null; };

/** Inline SVG flag. `c` accepts a country name ("Sri Lanka") or an ISO code ("LK"). */
export function Flag({ c, className = '' }: { c: string | null | undefined; className?: string }) {
  const code = isoOf(c), F = code ? SVG[code] : undefined;
  const box = `inline-block w-[18px] h-[12px] rounded-[2px] shrink-0 align-[-1px] mr-1.5 ring-1 ring-black/10 overflow-hidden ${className}`;
  if (!F) return <span aria-hidden className={`${box} bg-mist`} />;
  return <span aria-hidden className={box}><F className="block w-full h-full" /></span>;
}
