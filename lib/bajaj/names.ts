// Display normalisation for party names / addresses that arrive in UPPERCASE from the job file.
const UP = new Set(['LLC', 'PLC', 'FZCO', 'FZE', 'FZC', 'FZ', 'JSC', 'LLP', 'SA', 'SAS', 'SARL', 'SRL', 'SPA', 'BV', 'NV', 'AG', 'PT', 'CV', 'DMCC', 'USA', 'UK', 'UAE', 'PO', 'NIF', 'TIN', 'VAT', 'II', 'III', 'IV', 'JAFZA', 'SEZ']);
const MAP: Record<string, string> = { LTD: 'Ltd', PVT: 'Pvt', CO: 'Co', INC: 'Inc', LDA: 'Lda', GMBH: 'GmbH', LIMITED: 'Limited', PRIVATE: 'Private', NO: 'No' };
const LOWER = new Set(['OF', 'AND', 'THE', 'DE', 'DA', 'DO', 'DOS', 'E', 'LA', 'DU', 'ET']);

/** "ACME MOTOR TRADING CO LTD" -> "Acme Motor Trading Co Ltd"; mixed-case input is kept as written */
export function nameCase(s: string | null | undefined): string | null {
  if (s == null) return null;
  const t = s.replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const lo = (t.match(/[a-z]/g) ?? []).length, up = (t.match(/[A-Z]/g) ?? []).length;
  if (lo > 0.25 * (lo + up)) return t; // already written in mixed case
  let first = true;
  return t.replace(/[A-Za-z]+/g, (w0, i: number) => {
    const w = w0.toUpperCase();
    const out = i > 0 && /\d/.test(t[i - 1]) ? w.toLowerCase() /* 74TH -> 74th */ : UP.has(w) ? w : MAP[w] ? MAP[w] : LOWER.has(w) && !first ? w.toLowerCase()
      : w.length <= 2 && i + w.length < t.length && t[i + w.length] === '.' ? w // initials like "S.A."
      : w.length <= 3 && !/[AEIOU]/.test(w) ? w // acronyms such as RK, TS, CLMV-style codes
      : w.charAt(0) + w.slice(1).toLowerCase();
    first = false; return out;
  });
}
/** "TO THE ORDER", "TO ORDER OF STANDARD CHARTERED" … */
export const isOrderParty = (s: string | null | undefined) => !!s && /^\s*to\s+(the\s+)?order\b/i.test(s);
const COUNTRY: Record<string, string> = { 'U. S. A.': 'USA', 'U.S.A.': 'USA', 'U. K.': 'United Kingdom', 'U.K.': 'United Kingdom', 'Viet Nam': 'Vietnam', Korea: 'South Korea', UAE: 'United Arab Emirates' };
export const countryName = (c: string | null | undefined) => { if (!c) return null; const t = c.trim(); return t ? COUNTRY[t] ?? nameCase(t) : null; };
/** legal-form-free core of a company name, used to group spelling variants ("X Co (Pvt) Ltd" ~ "X Co (Pvt) Limited") */
export function coreName(s: string) {
  let t = s.replace(/\((pvt|private|pte)\.?\)/gi, ' ').replace(/[.,]+/g, ' ').replace(/\s+/g, ' ').trim();
  const SUF = /\s+(limited|ltd|pvt|private|pte|inc|llc|plc|fze|fzco|fzc|fz|sa|lda|llp|gmbh|co|corp)$/i;
  for (let i = 0; i < 4 && SUF.test(t); i++) t = t.replace(SUF, '');
  return t.trim() || s.trim();
}
