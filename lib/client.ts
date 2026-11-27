'use client';
import useSWR, { SWRConfiguration } from 'swr';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';

export const fetcher = async (u: string) => { const r = await fetch(u); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Request failed'); return j; };

export const NOW_ISO = '2024-12-09T08:47:00Z';
export const DEFAULT_FROM = new Date(Date.parse(NOW_ISO) - 90 * 86400000).toISOString().slice(0, 10);
export const DEFAULT_TO = NOW_ISO.slice(0, 10);
export const GF_KEYS = ['mode', 'client', 'group', 'office', 'from', 'to'] as const;
export type GF = Record<(typeof GF_KEYS)[number], string>;

/** Global filters live in the URL so links, refreshes and exports carry them. */
export function useGF() {
  const sp = useSearchParams();
  return useMemo(() => {
    const gf = Object.fromEntries(GF_KEYS.map(k => [k, sp.get(k) ?? ''])) as GF;
    const qs = new URLSearchParams(Object.entries(gf).filter(([, v]) => v) as [string, string][]).toString();
    return { gf, qs, from: gf.from || DEFAULT_FROM, to: gf.to || DEFAULT_TO };
  }, [sp]);
}
/** append global filter qs to an href */
export const withGF = (href: string, qs: string) => (qs ? `${href}${href.includes('?') ? '&' : '?'}${qs}` : href);

export function useStats<T = any>(kind: string, opts?: SWRConfiguration) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { qs } = useGF();
  return useSWR<T>(`/api/stats/${kind}?${qs}`, fetcher, { keepPreviousData: true, revalidateOnFocus: false, ...opts });
}
export type Meta = { session: { user: string; role: 'admin' | 'client'; client: string | null; clientCode: string | null; impersonating: boolean }; clients: { code: string; name: string; group: string; n: number }[]; groups: string[]; offices: string[]; carriers: string[]; syncedAt: string; total: number; allClients: { code: string; name: string }[] };
export const useMeta = () => useSWR<Meta>('/api/meta?v=2', fetcher, { revalidateOnFocus: false, dedupingInterval: 300000 });

export const fmt = (v: number | null | undefined, dec = 0) => (v == null || Number.isNaN(v) ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
export const eur = (v: number | null | undefined, dec = 0) => (v == null ? '—' : `€${fmt(v, dec)}`);
export const eurK = (v: number | null | undefined) => (v == null ? '—' : Math.abs(v) >= 1e6 ? `€${fmt(v / 1e6, 2)} M` : `€${fmt(v / 1e3, 1)} k`);
export const pctf = (v: number | null | undefined, dec = 1) => (v == null ? '—' : `${fmt(v, dec)}%`);
export const dShort = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }) : '—');
export const dLong = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—');
export const signed = (v: number | null | undefined, dec = 1, suf = '') => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt(Math.abs(v), dec)}${suf}`);
