import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';

const PAGE = 20;
const grp = <T,>(l: T[], k: (x: T) => string | null | undefined, v: (x: T) => number = () => 1) => { const m = new Map<string, number>(); l.forEach(x => { const key = k(x) || 'Not provided'; m.set(key, (m.get(key) ?? 0) + v(x)); }); return [...m.entries()].map(([label, v]) => ({ label, v })).sort((a, b) => b.v - a.v); };
const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, line = sp.get('line') ?? '', agent = sp.get('agent') ?? '', reason = sp.get('reason') ?? '', q = (sp.get('q') ?? '').toLowerCase(), view = sp.get('view') === 'charges' ? 'charges' : 'buffer';
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const ok = (x: { line: string | null; agent: string | null; reasonGroup: string; wo: string; reason: string | null; booking: string | null; country: string | null }) => (!line || x.line === line) && (!agent || x.agent === agent) && (!reason || x.reasonGroup === reason) && (!q || [x.wo, x.reason, x.booking, x.country].join('|').toLowerCase().includes(q));
  const B = g.ds.buffer.filter(ok), C = g.ds.charges.filter(ok);
  // Pareto of reasons (buffer stays)
  const reasons = grp(B, b => b.reasonGroup); let cum = 0; const tot = B.length || 1;
  const pareto = reasons.map(r => ({ ...r, cum: ((cum += r.v) / tot) * 100 }));
  const payable = C.reduce((s, c) => s + (c.payable ?? 0), 0);
  const list = view === 'charges' ? C : B;
  return NextResponse.json({
    tiles: { stays: B.length, containers: B.reduce((s, b) => s + (b.cont ?? 0), 0), avgTatBuffer: avg(B.map(b => b.tatBuffer)), avgTatGate: avg(B.map(b => b.tatGateOpen)), charges: C.length, payable, detentionDays: C.reduce((s, c) => s + (c.detentionDays ?? 0), 0), avgFree: avg(C.map(c => c.freeDays)) },
    pareto, byLine: grp(B, b => b.line), byAgent: grp(B, b => b.agent), byMonth: grp(B, b => (b.stuffed ?? b.finalStuffing ?? '').slice(0, 7) || null).sort((a, b) => a.label.localeCompare(b.label)),
    tatHist: [0, 2, 4, 6, 8, 10, 15, 20].map((from, i, a) => ({ from, to: a[i + 1] ?? null, n: B.filter(b => b.tatBuffer != null && b.tatBuffer >= from && (a[i + 1] == null || b.tatBuffer < a[i + 1])).length })),
    chargesByLine: grp(C, c => c.line, c => c.payable ?? 0), chargesByReason: grp(C, c => c.reasonGroup, c => c.payable ?? 0), chargesByAgent: grp(C, c => c.agent, c => c.payable ?? 0),
    options: { line: [...new Set([...g.ds.buffer, ...g.ds.charges].map(b => b.line).filter(Boolean))].sort(), agent: [...new Set([...g.ds.buffer, ...g.ds.charges].map(b => b.agent).filter(Boolean))].sort(), reason: [...new Set(g.ds.buffer.map(b => b.reasonGroup))].sort() },
    total: list.length, page, pages: Math.max(1, Math.ceil(list.length / PAGE)), rows: list.slice((page - 1) * PAGE, page * PAGE), currency: 'INR',
  });
}
