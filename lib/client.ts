'use client';
import useSWR, { SWRConfiguration } from 'swr';
import { createContext, useContext } from 'react';

export const fetcher = async (u: string) => { const r = await fetch(u); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Request failed'); return j; };
export type Range = '30d' | '90d' | '12m' | 'all';
export const RANGE_LABEL: Record<Range, string> = { '30d': 'Last 30 days', '90d': 'Last 90 days', '12m': 'Last 12 months', all: 'All time' };
export const RangeCtx = createContext<{ range: Range; setRange: (r: Range) => void }>({ range: '90d', setRange: () => {} });
export const useRange = () => useContext(RangeCtx);
export const PERIOD_WORD: Record<Range, string> = { '30d': 'prior 30 days', '90d': 'prior 90 days', '12m': 'prior 12 months', all: 'prior period' };

export function useStats<T = any>(kind: string, opts?: SWRConfiguration) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { range } = useRange();
  return useSWR<T>(`/api/stats/${kind}?range=${range}`, fetcher, { keepPreviousData: true, revalidateOnFocus: false, ...opts });
}
export const fmt = (v: number, dec = 0) => v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const dShort = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }) : '—');
export const signed = (v: number, dec = 1, suf = '') => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt(Math.abs(v), dec)}${suf}`;
