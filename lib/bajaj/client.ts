'use client';
import useSWR from 'swr';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import { fetcher, dShort as dS, dLong as dL } from '@/lib/client';
/** date labels with the 3-letter month used across the workspace (ICU renders September as "Sept") */
export const dShort = (iso: string | null | undefined) => dS(iso).replace('Sept', 'Sep');
export const dLong = (iso: string | null | undefined) => dL(iso).replace('Sept', 'Sep');

export const BF_KEYS = ['tab', 'country', 'pod', 'line', 'plant', 'cargo', 'status', 'model', 'gate', 'from', 'to'] as const;
export type BMeta = { hasData: boolean; session: { user: string; workspace: string }; generatedAt?: string; today?: string; total?: number;
  options?: { tab: string[]; country: string[]; pod: { code: string; name: string }[]; line: string[]; plant: string[]; cargo: string[]; status: string[]; model: { key: string; label: string }[]; gate: string[] }; quality?: Record<string, unknown> };
export const useBMeta = () => useSWR<BMeta>('/api/bajaj/meta', fetcher, { revalidateOnFocus: false, dedupingInterval: 300000 });
/** Bajaj global filters live in the URL */
export function useBF() {
  const sp = useSearchParams();
  return useMemo(() => {
    const f = Object.fromEntries(BF_KEYS.map(k => [k, sp.get(k) ?? ''])) as Record<(typeof BF_KEYS)[number], string>;
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
    return { f, qs };
  }, [sp]);
}
export const withQS = (href: string, qs: string) => (qs ? `${href}${href.includes('?') ? '&' : '?'}${qs}` : href);
export const inr = (v: number | null | undefined) => (v == null ? '—' : `₹${Math.round(v).toLocaleString('en-IN')}`);
export const inrL = (v: number | null | undefined) => (v == null ? '—' : v >= 1e7 ? `₹${(v / 1e7).toFixed(2)} Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(2)} L` : inr(v));
export const SRC_LABEL: Record<string, string> = { sheet: 'Sheet', 'carrier-live': 'Carrier live', estimated: 'est.' };
const FLAG_ISO: Record<string, string> = { 'Sri Lanka': 'LK', Bangladesh: 'BD', Myanmar: 'MM', 'United Kingdom': 'GB', Angola: 'AO', Nigeria: 'NG', Cambodia: 'KH', Brazil: 'BR', Mozambique: 'MZ', Zimbabwe: 'ZW', Zambia: 'ZM', Madagascar: 'MG', Singapore: 'SG', Japan: 'JP', USA: 'US', Djibouti: 'DJ', Ethiopia: 'ET', Taiwan: 'TW', Argentina: 'AR', Indonesia: 'ID', Vietnam: 'VN', Colombia: 'CO', Morocco: 'MA', Thailand: 'TH', Laos: 'LA', Canada: 'CA', 'South Korea': 'KR', Australia: 'AU', Afghanistan: 'AF', Mexico: 'MX', Hungary: 'HU', 'New Zealand': 'NZ', Chile: 'CL', Tanzania: 'TZ', Iraq: 'IQ', Somaliland: 'SO', 'United Arab Emirates': 'AE', Malaysia: 'MY' };
export const flag = (country: string | null | undefined) => { const c = country && FLAG_ISO[country]; return c ? String.fromCodePoint(...[...c].map(ch => 0x1f1e6 + ch.charCodeAt(0) - 65)) : '🏳'; };
