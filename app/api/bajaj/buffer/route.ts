import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { parseFilters, scopeBuffer, pageOf } from '@/lib/bajaj/query';
import type { Buffer, Charge } from '@/lib/bajaj/store';

const grp = <T,>(l: T[], k: (x: T) => string | null | undefined, v: (x: T) => number = () => 1) => { const m = new Map<string, number>(); l.forEach(x => { const key = k(x) || 'Not provided'; m.set(key, (m.get(key) ?? 0) + v(x)); }); return [...m.entries()].map(([label, v]) => ({ label, v })).sort((a, b) => b.v - a.v); };
const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const med = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
const BINS = [0, 2, 4, 6, 8, 10, 15, 20, 30];
const BS: Record<string, (b: Buffer) => string | number | null> = { wo: b => b.wo, line: b => b.line, agent: b => b.agent, cont: b => b.cont, stuffed: b => b.stuffed, reported: b => b.reported, tat: b => b.tatBuffer, gate: b => b.tatGateOpen, reason: b => b.reasonGroup };
const CS: Record<string, (c: Charge) => string | number | null> = { wo: c => c.wo, line: c => c.line, agent: c => c.agent, free: c => c.freeDays, days: c => c.detentionDays, perDay: c => c.perDay, payable: c => c.payable, reason: c => c.reasonGroup };
function sortBy<T>(l: T[], k: ((x: T) => string | number | null) | undefined, dir: number) {
  if (!k) return l;
  return [...l].sort((a, b) => { const x = k(a), y = k(b); if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * dir; });
}
/** GET /api/bajaj/buffer?<global filters>&agent&reason&q&view=buffer|charges&sort&dir&page */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, f = parseFilters(sp), agent = sp.get('agent') ?? '', reason = sp.get('reason') ?? '', q = (sp.get('q') ?? '').toLowerCase().trim(), view = sp.get('view') === 'charges' ? 'charges' : 'buffer';
  const sc = scopeBuffer(g.ds, f);
  const ok = (x: { agent: string | null; reasonGroup: string; wo: string; reason: string | null; booking: string | null; country: string | null; line: string | null }) => (!agent || x.agent === agent) && (!reason || x.reasonGroup === reason) && (!q || [x.wo, x.reason, x.booking, x.country, x.line, x.agent].join('|').toLowerCase().includes(q));
  const B = sc.buffer.filter(ok), C = sc.charges.filter(ok);
  const reasons = grp(B, b => b.reasonGroup); let cum = 0; const tot = B.length || 1;
  const pareto = reasons.map(r => ({ ...r, cum: ((cum += r.v) / tot) * 100 }));
  const payable = C.reduce((s, c) => s + (c.payable ?? 0), 0);
  const dir = sp.get('dir') === 'asc' ? 1 : -1, sk = sp.get('sort') ?? '';
  const list: (Buffer | Charge)[] = view === 'charges' ? sortBy(C, CS[sk || 'payable'], sk ? dir : -1) : sortBy(B, BS[sk], dir);
  const tats = B.map(b => b.tatBuffer).filter((x): x is number => x != null);
  return NextResponse.json({
    tiles: { stays: B.length, containers: B.reduce((s, b) => s + (b.cont ?? 0), 0), avgTatBuffer: avg(B.map(b => b.tatBuffer)), medTatBuffer: med(B.map(b => b.tatBuffer)), avgTatGate: avg(B.map(b => b.tatGateOpen)), charges: C.length, payable, detentionDays: C.reduce((s, c) => s + (c.detentionDays ?? 0), 0), avgFree: avg(C.map(c => c.freeDays)) },
    pareto, byLine: grp(B, b => b.line), byAgent: grp(B, b => b.agent),
    tatHist: BINS.map((from, i) => ({ from, to: BINS[i + 1] ?? null, n: tats.filter(t => t >= from && (BINS[i + 1] == null || t < BINS[i + 1])).length })), tatMed: med(tats), tatOver30: tats.filter(t => t >= 30).length, tatMax: tats.length ? Math.max(...tats) : null, tatN: tats.length,
    chargesByLine: grp(C, c => c.line, c => c.payable ?? 0), chargesByReason: grp(C, c => c.reasonGroup, c => c.payable ?? 0), chargesByAgent: grp(C, c => c.agent, c => c.payable ?? 0),
    options: { agent: [...new Set([...sc.buffer, ...sc.charges].map(b => b.agent).filter(Boolean) as string[])].sort(), reason: [...new Set([...sc.buffer, ...sc.charges].map(b => b.reasonGroup))].sort() },
    scoped: sc.scoped, excluded: sc.scoped ? g.ds.buffer.filter(b => !b.linked).length : 0,
    ...pageOf(list, Number(sp.get('page')) || 1), currency: 'INR',
  });
}
