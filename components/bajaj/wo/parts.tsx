'use client';
import { useState } from 'react';
import { IN, LK, BD, MM, GB, AO, NG, KH, BR, MZ, ZW, ZM, MG, SG, JP, US, DJ, ET, TW, AR, ID, VN, CO, MA, TH, LA, CA, KR, AU, AF, MX, HU, NZ, CL, TZ, IQ, SO, AE, MY, PA, ZA } from 'country-flag-icons/react/3x2';
import { Card } from '@/components/ui';
import { fmt } from '@/lib/client';
import { dLong, dShort } from '@/lib/bajaj/client';

/* ---------- flags (SVG, not emoji: Windows renders emoji flags as letters) ---------- */
const FLAGS = { IN, LK, BD, MM, GB, AO, NG, KH, BR, MZ, ZW, ZM, MG, SG, JP, US, DJ, ET, TW, AR, ID, VN, CO, MA, TH, LA, CA, KR, AU, AF, MX, HU, NZ, CL, TZ, IQ, SO, AE, MY, PA, ZA };
const ISO: Record<string, keyof typeof FLAGS> = { India: 'IN', 'Sri Lanka': 'LK', Bangladesh: 'BD', Myanmar: 'MM', 'United Kingdom': 'GB', UK: 'GB', Angola: 'AO', Nigeria: 'NG', Cambodia: 'KH', Brazil: 'BR', Mozambique: 'MZ', Zimbabwe: 'ZW', Zambia: 'ZM', Madagascar: 'MG',
  Singapore: 'SG', Japan: 'JP', USA: 'US', Djibouti: 'DJ', Ethiopia: 'ET', Taiwan: 'TW', Argentina: 'AR', Indonesia: 'ID', Vietnam: 'VN', Colombia: 'CO', Morocco: 'MA', Thailand: 'TH', Laos: 'LA', Canada: 'CA', 'South Korea': 'KR', Australia: 'AU',
  Afghanistan: 'AF', Mexico: 'MX', Hungary: 'HU', 'New Zealand': 'NZ', Chile: 'CL', Tanzania: 'TZ', Iraq: 'IQ', Somaliland: 'SO', 'United Arab Emirates': 'AE', Malaysia: 'MY', Panama: 'PA', 'South Africa': 'ZA' };
export function FlagIcon({ country, className = '' }: { country: string | null | undefined; className?: string }) {
  const F = country ? FLAGS[ISO[country] ?? (country.toUpperCase() as keyof typeof FLAGS)] : undefined;
  if (!F) return <span aria-hidden className={`inline-block w-[18px] h-3 rounded-[2px] bg-mist align-[-1px] ${className}`} />;
  return <F title={country ?? ''} className={`inline-block w-[18px] h-3 rounded-[2px] shadow-[0_0_0_1px_rgba(22,28,70,.12)] align-[-1px] ${className}`} />;
}

/* ---------- provenance badges ---------- */
export type SrcKind = 'sheet' | 'estimated' | 'carrier-live' | 'reference' | 'derived' | 'erp';
const SRC: Record<SrcKind, [string, string, string]> = {
  sheet: ['sheet', 'bg-ice text-mute', 'From the Bajaj work-order workbook'],
  estimated: ['est.', 'bg-[#FFF4D6] text-[#8A6A00]', 'Estimated'],
  'carrier-live': ['live', 'bg-okbg text-ok', 'Carrier public tracking'],
  reference: ['ref.', 'bg-mist text-navy', 'Published lane reference'],
  derived: ['derived', 'bg-ice text-navy', 'Derived from sheet values'],
  erp: ['ERP', 'bg-[#ECE8FA] text-[#4B3A9E]', 'From the Links job file'],
};
export function SrcBadge({ s, method, className = '' }: { s: SrcKind | null | undefined; method?: string | null; className?: string }) {
  if (!s) return null; const [t, c, d] = SRC[s] ?? SRC.sheet;
  return <span title={method ? `${d}: ${method}` : d} className={`inline-flex items-center h-[18px] px-1.5 rounded text-[10.5px] font-bold cursor-help align-middle whitespace-nowrap ${c} ${className}`}>{t}</span>;
}
export const Est = ({ tip, className = 'ml-1' }: { tip?: string | null; className?: string }) => <SrcBadge s="estimated" method={tip ?? 'Estimate'} className={className} />;

/* ---------- chips ---------- */
export type Tone = 'late' | 'early' | 'on' | 'warn' | 'bad' | 'ok' | 'mute' | 'navy' | null;
const TONE: Record<string, string> = { late: 'bg-badbg text-red', bad: 'bg-badbg text-red', early: 'bg-okbg text-ok', on: 'bg-okbg text-ok', ok: 'bg-okbg text-ok', warn: 'bg-[#FFF4D6] text-[#8A6A00]', mute: 'bg-ice text-mute', navy: 'bg-mist text-navy' };
export const Chip = ({ tone, children, title }: { tone: Tone; children: React.ReactNode; title?: string }) =>
  <span title={title} className={`inline-flex items-center h-[20px] px-2 rounded-full text-[11px] font-bold whitespace-nowrap ${TONE[tone ?? 'mute'] ?? TONE.mute}`}>{children}</span>;

/* ---------- key/value rows: fixed 36px rows so paired cards line up ---------- */
export const NP = ({ label = 'Not on sheet' }: { label?: string }) => <span className="text-mute italic font-normal">{label}</span>;
export function KV({ k, v, mono, copy, hint }: { k: string; v: React.ReactNode; mono?: boolean; copy?: string | null; hint?: string }) {
  const empty = v == null || v === '';
  return <div className="flex items-center justify-between gap-3 h-9 border-b border-line last:border-0 text-[13px]">
    <span className="text-mute shrink-0" title={hint}>{k}</span>
    <span className={`font-semibold text-right min-w-0 truncate flex items-center justify-end gap-1.5 ${mono && !empty ? 'font-[family-name:var(--font-mono)] text-[12.5px]' : ''}`} title={typeof v === 'string' ? v : undefined}>
      {empty ? <NP /> : <span className="truncate">{v}</span>}{copy && !empty && <CopyBtn text={copy} />}</span>
  </div>;
}
export function CopyBtn({ text, label }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" aria-label={`Copy ${label ?? text}`} title={ok ? 'Copied' : 'Copy'} onClick={async e => { e.stopPropagation(); try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1400); } catch { /* clipboard blocked */ } }}
    className={`shrink-0 w-6 h-6 rounded-md grid place-items-center ${ok ? 'text-ok bg-okbg' : 'text-mute hover:text-navy hover:bg-mist'}`}>
    {ok ? <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
      : <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="5" y="5" width="9" height="9" rx="1.6" /><path d="M11 5V3.6A1.6 1.6 0 0 0 9.4 2H3.6A1.6 1.6 0 0 0 2 3.6v5.8A1.6 1.6 0 0 0 3.6 11H5" /></svg>}
  </button>;
}

/* ---------- KPI tile (Links Tile anatomy, text values allowed) ---------- */
export function WTile({ label, value, unit, est, badge, sub, tone, first, hint, delay = 0 }: { label: string; value: React.ReactNode; unit?: string; est?: string | null; badge?: React.ReactNode; sub?: React.ReactNode; tone?: 'ok' | 'bad' | 'warn'; first?: boolean; hint?: string; delay?: number }) {
  return <Card delay={delay} className="relative !p-4 sm:!p-[18px] h-full flex flex-col">
    <div className="flex items-start justify-between gap-2 min-h-[22px]"><span className="lbl truncate" title={hint ?? label}>{label}</span>{badge}</div>
    <div className={`num text-[26px] sm:text-[28px] leading-none mt-3 whitespace-nowrap truncate ${tone === 'bad' ? 'text-red' : tone === 'ok' ? 'text-ok' : tone === 'warn' ? 'text-[#8A6A00]' : 'text-ink'}`}>{value}{unit && <span className="text-[15px] text-mute ml-1">{unit}</span>}{est !== undefined && <Est tip={est} className="ml-1.5 align-[6px]" />}</div>
    <div className="flex items-center justify-between mt-auto pt-3 gap-2">
      <div className={`h-[3px] w-8 shrink-0 ${first ? 'bg-red' : 'bg-navy'} bar-x`} style={{ animationDelay: `${delay + 200}ms` }} />
      <span className="text-[11.5px] text-mute truncate text-right" title={typeof sub === 'string' ? sub : undefined}>{sub}</span>
    </div>
  </Card>;
}

/* ---------- empty + awaiting states ---------- */
export function Empty({ icon = 'ok', title, body, className = '' }: { icon?: 'ok' | 'info'; title: string; body?: React.ReactNode; className?: string }) {
  return <div className={`rounded-[12px] border border-dashed border-line bg-ice/60 px-5 py-7 text-center ${className}`}>
    <span className={`mx-auto w-10 h-10 rounded-full grid place-items-center ${icon === 'ok' ? 'bg-okbg text-ok' : 'bg-mist text-navy'}`}>
      {icon === 'ok' ? <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M3 8.5l3.2 3L13 4.5" /></svg> : <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="8" cy="8" r="6" /><path d="M8 7v4M8 4.8v.2" /></svg>}</span>
    <div className="font-bold text-[14px] mt-3">{title}</div>{body && <div className="text-[12.5px] text-mute mt-1 max-w-[460px] mx-auto">{body}</div>}
  </div>;
}
export const Awaiting = () => <span className="inline-flex items-center gap-1.5 h-[22px] px-2.5 rounded-full bg-mist text-navy text-[11.5px] font-bold whitespace-nowrap" title="Bajaj Auto has not yet shared this field; it will appear here once received">
  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="8" cy="8" r="6.2" /><path d="M8 4.5V8l2.4 1.6" /></svg>Awaiting from Bajaj</span>;

/** "To order" marker: the BL is consigned to the order of a bank; the buyer is the real customer */
export const ToOrder = ({ className = '' }: { className?: string }) => <span title="Bill of lading consigned to order (bank); the buyer is the customer" className={`inline-flex items-center h-[20px] px-2 rounded-full text-[11px] font-bold whitespace-nowrap bg-[#ECE8FA] text-[#4B3A9E] ${className}`}>To order</span>;
/** one-line "name · city, country" of a party */
export const placeOf = (p: { city: string | null; country: string | null } | null | undefined) => (p ? [p.city, p.country].filter(Boolean).join(', ') : '');

/* ---------- formatting ---------- */
export const sd = (v: number | null | undefined, suf = ' d') => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt(Math.abs(v), Number.isInteger(v) ? 0 : 1)}${suf}`);
export const dd = (v: number | null | undefined) => (v == null ? '—' : `${fmt(v, Number.isInteger(v) ? 0 : 1)} d`);
export { dLong, dShort, fmt };
export const inr = (v: number | null | undefined) => (v == null ? '—' : `₹${Math.round(v).toLocaleString('en-IN')}`);
export const unitKind = (category: string | null, family?: string | null): 'bike' | '3w' | 'parts' => (family === 'SPARE_PARTS' || category === 'parts' ? 'parts' : category === '3-wheeler' ? '3w' : 'bike');
export const pretty = (s: string | null | undefined) => (s ? (s === s.toUpperCase() && /[A-Z]{4,}/.test(s) ? s.charAt(0) + s.slice(1).toLowerCase() : s) : s);
