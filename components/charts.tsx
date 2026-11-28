'use client';
// SVG chart kit — loaded with next/dynamic so it stays out of the initial bundle.
import { useEffect, useMemo, useRef, useState } from 'react';

const C = { navy: '#2D3688', red: '#D33A35', pale: '#B9C2EA', peri: '#6C7BD0', mist: '#E9ECF7', line: '#E3E7F1', ink: '#161C46', mute: '#7A84A8', ok: '#2E8B6E' };
const nf = (v: number, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const Grid = ({ x, y, w, h, n }: { x: number; y: number; w: number; h: number; n: number }) => <g>{Array.from({ length: n + 1 }, (_, i) => <rect key={i} x={x} y={y + h - (h * i) / n} width={w} height={1} fill={C.line} />)}</g>;
const niceMax = (v: number) => { const p = 10 ** Math.floor(Math.log10(v || 1)); return Math.ceil((v * 1.08) / p) * p; };

function Tip({ x, y, text, dark = true }: { x: number; y: number; text: string; dark?: boolean }) {
  const w = text.length * 6.6 + 22;
  return <g className="pop" pointerEvents="none"><rect x={x - w / 2} y={y - 25} width={w} height={25} rx={12.5} fill={dark ? C.ink : '#FBE7E6'} /><text x={x} y={y - 8} textAnchor="middle" fontSize={12} fontWeight={700} fill={dark ? '#fff' : C.red}>{text}</text></g>;
}

/** Monthly bars — last month red, the two before navy, rest pale (as in the film) */
export function MonthBars({ data, unit = 'TEU' }: { data: { label: string; v: number }[]; unit?: string }) {
  const [hov, setHov] = useState<number | null>(null);
  const W = 760, H = 380, top = 40, ch = 290, max = niceMax(Math.max(...data.map(d => d.v))), bw = 34, step = (W - 40) / data.length;
  const sel = hov ?? data.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Monthly ${unit}`}>
      <Grid x={20} y={top} w={W - 30} h={ch} n={4} />
      {[0, 1, 2, 3, 4].map(i => <text key={i} x={W - 8} y={top + ch - (ch * i) / 4 - 4} textAnchor="end" fontSize={11} fill={C.mute}>{nf((max * i) / 4)}</text>)}
      {data.map((d, i) => {
        const h = (d.v / max) * ch, x = 30 + i * step + (step - bw) / 2, last = i === data.length - 1;
        return (
          <g key={d.label + i} onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)}>
            <rect x={x - 8} y={top} width={bw + 16} height={ch} fill="transparent" />
            <path className="bar-y" style={{ animationDelay: `${i * 60}ms` }} d={`M${x},${top + ch} v${-h + 6} q0,-6 6,-6 h${bw - 12} q6,0 6,6 v${h - 6} z`} fill={last ? C.red : i >= data.length - 3 ? C.navy : hov === i ? C.peri : C.pale} />
            <text x={x + bw / 2} y={top + ch + 26} textAnchor="middle" fontSize={13} fill={C.mute}>{d.label.slice(0, 3)}</text>
          </g>
        );
      })}
      {data[sel] && <Tip x={Math.min(W - 70, 30 + sel * step + step / 2)} y={top + ch - (data[sel].v / max) * ch - 8} text={`${nf(data[sel].v)} ${unit} · ${data[sel].label}`} />}
    </svg>
  );
}

export function Donut({ parts, center, sub }: { parts: { name: string; v: number; color: string }[]; center: string; sub: string }) {
  const tot = parts.reduce((a, p) => a + p.v, 0) || 1, r = 110, c = 2 * Math.PI * r; let acc = 0;
  return (
    <svg viewBox="0 0 300 300" className="w-full max-w-[300px] h-auto mx-auto" role="img" aria-label="Mode split">
      <g transform="rotate(-90 150 150)">
        {parts.map((p, i) => { const len = (p.v / tot) * c, gap = Math.min(6, len); const el = <circle key={p.name} cx={150} cy={150} r={r} fill="none" stroke={p.color} strokeWidth={34} strokeDasharray={`${Math.max(0, len - gap)} ${c}`} strokeDashoffset={-acc} className="pop" style={{ animationDelay: `${i * 140}ms` }} />; acc += len; return el; })}
      </g>
      <text x={150} y={156} textAnchor="middle" fontSize={34} className="num" fill={C.ink}>{center}</text>
      <text x={150} y={180} textAnchor="middle" fontSize={13} fill={C.mute}>{sub}</text>
    </svg>
  );
}

export function Histogram({ bins, median, p90 }: { bins: { from: number; n: number }[]; median: number; p90: number }) {
  const W = 580, H = 380, top = 46, ch = 290, max = Math.max(...bins.map(b => b.n), 1), step = (W - 30) / bins.length, bw = step - 8;
  const xOf = (d: number) => 15 + ((d - bins[0].from) / 3) * step;
  const tailFrom = Math.floor((p90 - bins[0].from) / 3);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Transit days distribution">
      <Grid x={10} y={top} w={W - 20} h={ch} n={4} />
      {bins.map((b, i) => { const h = (b.n / max) * (ch - 10), x = 15 + i * step + 4; return <g key={i}><title>{`${b.from}–${b.from + 3} d: ${b.n} shipments`}</title><path className="bar-y" style={{ animationDelay: `${i * 50}ms` }} d={`M${x},${top + ch} v${-Math.max(0, h - 4)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${Math.max(0, h - 4)} z`} fill={i >= tailFrom ? C.red : C.navy} /></g>; })}
      {[10, 20, 30, 40, 50].filter(d => d <= bins[bins.length - 1].from + 3).map(d => <text key={d} x={xOf(d)} y={top + ch + 24} textAnchor="middle" fontSize={13} fill={C.mute}>{d} d</text>)}
      <line x1={xOf(median)} x2={xOf(median)} y1={top} y2={top + ch} stroke={C.ink} strokeWidth={1.5} strokeDasharray="4 5" />
      <g className="pop" style={{ animationDelay: '900ms' }}><rect x={xOf(median) + 8} y={top - 12} width={92} height={25} rx={12.5} fill={C.ink} /><text x={xOf(median) + 54} y={top + 5} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">median {Math.round(median)} d</text></g>
      <g className="pop" style={{ animationDelay: '1100ms' }}><rect x={W - 130} y={H - 28} width={122} height={25} rx={12.5} fill="#FBE7E6" /><text x={W - 69} y={H - 11} textAnchor="middle" fontSize={12} fontWeight={700} fill={C.red}>long tail &gt; {Math.round(p90)} d</text></g>
    </svg>
  );
}

export function RevCost({ data }: { data: { label: string; rev: number; cost: number }[] }) {
  const [hov, setHov] = useState<number | null>(null);
  const W = 740, H = 400, top = 50, ch = 300, vals = data.flatMap(d => [d.rev, d.cost]);
  const lo = Math.floor(Math.min(...vals) * 0.8 / 50) * 50, hi = niceMax(Math.max(...vals));
  const X = (i: number) => 30 + i * ((W - 60) / (data.length - 1)), Y = (v: number) => top + ch - ((v - lo) / (hi - lo)) * ch;
  const line = (k: 'rev' | 'cost') => data.map((d, i) => `${i ? 'L' : 'M'}${X(i)},${Y(d[k])}`).join('');
  const s = hov ?? data.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Revenue vs cost">
      <defs><clipPath id="rc"><rect x={0} y={0} height={H} width={W} className="grow-clip" /></clipPath></defs>
      <Grid x={20} y={top} w={W - 40} h={ch} n={4} />
      {[0, 1, 2, 3, 4].map(i => <text key={i} x={W - 4} y={top + ch - (ch * i) / 4 - 4} textAnchor="end" fontSize={11} fill={C.mute}>{nf(lo + ((hi - lo) * i) / 4)}</text>)}
      <g clipPath="url(#rc)">
        <path d={`${line('cost')}L${X(data.length - 1)},${top + ch}L${X(0)},${top + ch}Z`} fill="rgba(108,123,208,0.18)" />
        <path d={line('cost')} fill="none" stroke={C.peri} strokeWidth={3} strokeLinejoin="round" />
        <path d={line('rev')} fill="none" stroke={C.navy} strokeWidth={4} strokeLinejoin="round" />
        {data.map((d, i) => <circle key={i} cx={X(i)} cy={Y(d.rev)} r={hov === i ? 7 : 5} fill="#fff" stroke={C.navy} strokeWidth={2.5} />)}
      </g>
      {data.map((d, i) => <rect key={i} x={X(i) - 25} y={top} width={50} height={ch} fill="transparent" onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)} />)}
      {data.map((d, i) => (i % 3 === 0 || i === data.length - 1) && <text key={i} x={X(i)} y={top + ch + 30} textAnchor="middle" fontSize={13} fill={C.mute}>{d.label}</text>)}
      <rect x={W - 220} y={16} width={18} height={4} fill={C.navy} /><text x={W - 196} y={22} fontSize={13} fill={C.ink}>Revenue</text>
      <rect x={W - 120} y={16} width={18} height={4} fill={C.peri} /><text x={W - 96} y={22} fontSize={13} fill={C.ink}>Cost</text>
      {hov != null && <Tip x={Math.min(W - 110, Math.max(110, X(s)))} y={Y(data[s].rev) - 12} text={`${data[s].label} · rev €${nf(data[s].rev)}k · cost €${nf(data[s].cost)}k`} />}
    </svg>
  );
}

export function Stacked({ data }: { data: { label: string; Sea: number; Air: number; Road: number }[] }) {
  const W = 680, H = 300, top = 30, ch = 230, max = niceMax(Math.max(...data.map(d => d.Sea + d.Air + d.Road))), step = (W - 40) / data.length;
  const cols: ['Sea' | 'Air' | 'Road', string][] = [['Sea', C.navy], ['Air', C.red], ['Road', C.pale]];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="CO2e by mode">
      <Grid x={10} y={top} w={W - 20} h={ch} n={3} />
      {data.map((d, i) => { let y = top + ch; const x = 30 + i * step + (step - 56) / 2; return (
        <g key={i} className="bar-y" style={{ animationDelay: `${i * 80}ms` }}>
          <title>{`${d.label}: Sea ${nf(d.Sea)} t · Air ${nf(d.Air)} t · Road ${nf(d.Road)} t`}</title>
          {cols.map(([k, col]) => { const h = (d[k] / max) * ch; y -= h; return <rect key={k} x={x} y={y} width={56} height={Math.max(0, h - 2)} fill={col} />; })}
          <text x={x + 28} y={top + ch + 26} textAnchor="middle" fontSize={13} fill={C.mute}>{d.label}</text>
        </g>); })}
    </svg>
  );
}

export function Gauge({ value, target, label }: { value: number; target: number; label: string }) {
  const r = 160, p = Math.min(1, value / target), L = Math.PI * r;
  return (
    <svg viewBox="0 0 400 250" className="w-full max-w-[420px] h-auto mx-auto" role="img" aria-label="Emissions vs target">
      <path d={`M${200 - r},210 A${r},${r} 0 0 1 ${200 + r},210`} fill="none" stroke={C.mist} strokeWidth={26} strokeLinecap="round" />
      <path d={`M${200 - r},210 A${r},${r} 0 0 1 ${200 + r},210`} fill="none" stroke={value > target ? C.red : C.navy} strokeWidth={26} strokeLinecap="round" strokeDasharray={`${L * p} ${L}`} className="draw" style={{ ['--len' as string]: `${L * p}`,  }} />
      <text x={200} y={180} textAnchor="middle" fontSize={64} className="num" fill={C.ink}>{label}</text>
      <text x={200} y={212} textAnchor="middle" fontSize={16} fill={C.mute}>t CO2e</text>
      <text x={40} y={244} fontSize={13} fill={C.mute}>0</text>
      <text x={360} y={244} textAnchor="end" fontSize={13} fill={C.mute}>Target {nf(target)} t</text>
    </svg>
  );
}

export function Ring({ pct }: { pct: number }) {
  const r = 80, c = 2 * Math.PI * r, len = (pct / 100) * c;
  return (
    <svg viewBox="0 0 200 200" className="w-[160px] sm:w-[180px] h-auto shrink-0" role="img" aria-label="Utilisation">
      <circle cx={100} cy={100} r={r} fill="none" stroke={C.mist} strokeWidth={22} />
      <circle cx={100} cy={100} r={r} fill="none" stroke={C.navy} strokeWidth={22} strokeLinecap="round" transform="rotate(-90 100 100)" strokeDasharray={`${len} ${c}`} className="draw" style={{ ['--len' as string]: `${len}`,  }} />
      <text x={100} y={112} textAnchor="middle" fontSize={34} className="num" fill={C.ink}>{Math.round(pct)}%</text>
    </svg>
  );
}

// ---------- route map on a Natural Earth basemap ----------
type Poly = number[][][];
let LAND: Promise<Poly[]> | null = null;
const loadLand = () => (LAND ??= fetch('/geo/land-50m.json').then(r => r.json()).then(j => j.features.flatMap((f: { geometry: { type: string; coordinates: Poly | Poly[] } }) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates as Poly] : (f.geometry.coordinates as Poly[])))));
const PORT_NAMES: Record<string, string> = { INNSA: 'Nhava Sheva', INMUN: 'Mundra', INMAA: 'Chennai', LKCMB: 'Colombo', BDCGP: 'Chittagong', CNSHA: 'Shanghai', CNNGB: 'Ningbo', KRPUS: 'Busan', VNSGN: 'Ho Chi Minh', THLCH: 'Laem Chabang', SGSIN: 'Singapore', MYPKG: 'Port Klang', MYTPP: 'Tg Pelepas', AEJEA: 'Jebel Ali', NLRTM: 'Rotterdam', DEHAM: 'Hamburg', BEANR: 'Antwerp', GBFXT: 'Felixstowe', ESVLC: 'Valencia', FRLEH: 'Le Havre', USNYC: 'New York', BOM: 'Mumbai', DEL: 'Delhi', PVG: 'Shanghai', FRA: 'Frankfurt', LHR: 'London', AMS: 'Amsterdam', CDG: 'Paris', DEDUS: 'Duisburg', FRPAR: 'Paris', PLWAW: 'Warsaw', ITMIL: 'Milan' };

export function RouteMap({ route, progress, labels }: { route: [number, number][]; progress: number; labels: { code: string; at: [number, number]; hub?: boolean; name?: string }[] }) {
  const [land, setLand] = useState<Poly[] | null>(null);
  const [view, setView] = useState({ z: 1, cx: 0, cy: 0 });
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null), svgRef = useRef<SVGSVGElement>(null);
  useEffect(() => { let on = true; loadLand().then(l => on && setLand(l)).catch(() => {}); return () => { on = false; }; }, []);
  const { box, pts, cum, len } = useMemo(() => {
    // equirectangular with cos(lat) correction so shapes look right at mid latitudes
    const lats = route.map(p => p[0]), mid = (Math.max(...lats) + Math.min(...lats)) / 2, k = Math.cos((mid * Math.PI) / 180);
    const pts = route.map(([la, lo]) => [lo * k, -la] as [number, number]);
    let x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
    const pad = Math.max(3, (x1 - x0) * 0.08, (y1 - y0) * 0.12); x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    const aspect = 780 / 400; let w = x1 - x0, h = y1 - y0;
    if (w / h < aspect) { const nw = h * aspect; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / aspect; y0 -= (nh - h) / 2; h = nh; }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { box: { x0, y0, w, h, k }, pts, cum, len: cum[cum.length - 1] };
  }, [route]);
  const w = box.w / view.z, h = box.h / view.z, vx = box.x0 + (box.w - w) / 2 + view.cx, vy = box.y0 + (box.h - h) / 2 + view.cy;
  const landPath = useMemo(() => {
    if (!land) return '';
    const bx0 = box.x0 / box.k - 10, bx1 = (box.x0 + box.w) / box.k + 10, by0 = -(box.y0 + box.h) - 10, by1 = -box.y0 + 10;
    let d = '';
    for (const poly of land) { const ring = poly[0]; let minx = 999, maxx = -999, miny = 999, maxy = -999; for (const [x, y] of ring) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
      if (maxx < bx0 || minx > bx1 || maxy < by0 || miny > by1) continue;
      for (const r of poly) d += 'M' + r.map(([x, y]) => `${(x * box.k).toFixed(2)},${(-y).toFixed(2)}`).join('L') + 'Z'; }
    return d;
  }, [land, box]);
  const at = (q: number): [number, number] => { const d = q * len; for (let i = 1; i < pts.length; i++) if (d <= cum[i]) { const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; } return pts[pts.length - 1]; };
  const p = Math.max(0, Math.min(1, progress)), ship = at(p), dd = p * len;
  const done: [number, number][] = []; for (let i = 0; i < pts.length && cum[i] <= dd; i++) done.push(pts[i]); done.push(ship);
  const rest: [number, number][] = [ship, ...pts.filter((_, i) => cum[i] > dd)];
  const line = (l: [number, number][]) => l.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(3)},${q[1].toFixed(3)}`).join('');
  const u = w / 780; // 1 screen px in map units
  // label placement: preferred side first; flip / nudge when a label would leave the frame, sit under the zoom controls or the legend, or hit another label
  const placed = (() => {
    const out: { l: (typeof labels)[number]; x: number; y: number; tw: number; name: string; lx: number; ly: number }[] = [];
    const m = 4 * u, avoid = [{ x0: vx + w - 48 * u, y0: vy + h - 124 * u, x1: vx + w, y1: vy + h }, { x0: vx, y0: vy + h - 38 * u, x1: vx + 220 * u, y1: vy + h }];
    const hit = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
    labels.forEach((l, i) => {
      const x = l.at[1] * box.k, y = -l.at[0], name = l.name ?? PORT_NAMES[l.code] ?? l.code, right = i === 0 || !!l.hub, tw = (name.length + l.code.length + 2) * 7 * u + 16 * u, th = 24 * u;
      const R = x + u * 12, L = x - u * 12 - tw, C = x - tw / 2;
      const cands: [number, number][] = [[right ? R : L, y - u * 12], [right ? L : R, y - u * 12], [C, y - u * 40], [C, y + u * 16]];
      const ok = ([lx, ly]: [number, number]) => { const r = { x0: lx, y0: ly, x1: lx + tw, y1: ly + th };
        return r.x0 >= vx + m && r.x1 <= vx + w - m && r.y0 >= vy + m && r.y1 <= vy + h - m && !avoid.some(a => hit(r, a)) && !out.some(o => hit(r, { x0: o.lx, y0: o.ly, x1: o.lx + o.tw, y1: o.ly + th })); };
      const [lx, ly] = cands.find(ok) ?? cands[0];
      out.push({ l, x, y, tw, name, lx, ly });
    });
    return out;
  })();
  const onDown = (e: React.PointerEvent) => { (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy }; };
  const onMove = (e: React.PointerEvent) => { if (!drag.current || !svgRef.current) return; const s = w / svgRef.current.clientWidth; setView(v => ({ ...v, cx: drag.current!.cx - (e.clientX - drag.current!.x) * s, cy: drag.current!.cy - (e.clientY - drag.current!.y) * s })); };
  const zoom = (f: number) => setView(v => ({ ...v, z: Math.max(1, Math.min(8, v.z * f)) }));
  const btn = 'w-8 h-8 rounded-lg bg-white border border-line text-navy font-bold shadow-sm hover:bg-mist';
  return (
    <div className="relative">
      <svg ref={svgRef} viewBox={`${vx} ${vy} ${w} ${h}`} className="w-full h-auto rounded-[10px] touch-none cursor-grab active:cursor-grabbing select-none" role="img" aria-label="Route map"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }} onWheel={e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.25 : 0.8); } }}>
        <rect x={vx - w} y={vy - h} width={w * 3} height={h * 3} fill="#E8ECF6" />
        {landPath ? <path d={landPath} fill="#FFFFFF" stroke="#B9C2EA" strokeWidth={u * 1} fillRule="evenodd" /> : <text x={vx + w / 2} y={vy + h / 2} textAnchor="middle" fontSize={u * 13} fill="#7A84A8">Loading map…</text>}
        <path d={line(pts)} fill="none" stroke="#fff" strokeWidth={u * 9} strokeLinecap="round" strokeLinejoin="round" />
        <path d={line(rest)} fill="none" stroke="#2D3688" strokeWidth={u * 3.5} strokeDasharray={`${u * 7} ${u * 6}`} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} />
        {p > 0 && <path d={line(done)} fill="none" stroke="#2D3688" strokeWidth={u * 5} strokeLinecap="round" strokeLinejoin="round" />}
        {placed.map(({ l, x, y, tw, name, lx, ly }, i) => {
          return <g key={l.code + i}>
            <circle cx={x} cy={y} r={u * 7} fill="#fff" stroke={l.hub ? '#D33A35' : '#2D3688'} strokeWidth={u * 3.5} />
            <g transform={`translate(${lx},${ly})`}><rect width={tw} height={u * 24} rx={u * 6} fill="#161C46" /><text x={u * 8} y={u * 16.5} fontSize={u * 12} fill="#fff" fontWeight={700}>{name}<tspan fill="#B9C2EA" fontWeight={400} fontFamily="Consolas, monospace"> {l.code}</tspan></text></g>
          </g>; })}
        {p > 0 && p < 1 && <g>
          <circle cx={ship[0]} cy={ship[1]} r={u * 10} fill="rgba(211,58,53,.3)"><animate attributeName="r" from={u * 10} to={u * 26} dur="1.8s" repeatCount="indefinite" /><animate attributeName="opacity" from="1" to="0" dur="1.8s" repeatCount="indefinite" /></circle>
          <circle cx={ship[0]} cy={ship[1]} r={u * 9} fill="#D33A35" stroke="#fff" strokeWidth={u * 3} />
        </g>}
      </svg>
      <div className="absolute right-2 bottom-2 flex flex-col gap-1.5">
        <button className={btn} aria-label="Zoom in" onClick={() => zoom(1.4)}>+</button><button className={btn} aria-label="Zoom out" onClick={() => zoom(1 / 1.4)}>−</button>
        <button className={`${btn} text-[11px]`} aria-label="Fit route" onClick={() => setView({ z: 1, cx: 0, cy: 0 })}>⤢</button>
      </div>
      <div className="absolute left-2 bottom-2 bg-white/90 rounded-md px-2 py-1 text-[11px] text-mute flex gap-3"><span className="inline-flex items-center gap-1"><span className="w-4 h-1 bg-navy rounded" />sailed</span><span className="inline-flex items-center gap-1"><span className="w-4 border-t-2 border-dashed border-navy" />remaining</span><span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red" />vessel</span></div>
    </div>
  );
}

// ---------- generic kit ----------
export type Series = { key: string; label: string; color: string };
function useTip() { const [t, setT] = useState<{ i: number } | null>(null); return { t, on: (i: number) => setT({ i }), off: () => setT(null) }; }
function TipBox({ x, y, W, lines, title }: { x: number; y: number; W: number; title: string; lines: [string, string, string][] }) {
  const w = 190, h = 26 + lines.length * 18, left = Math.max(4, Math.min(W - w - 4, x - w / 2));
  return <g pointerEvents="none"><rect x={left} y={Math.max(2, y - h - 10)} width={w} height={h} rx={8} fill={C.ink} opacity={0.96} />
    <text x={left + 12} y={Math.max(2, y - h - 10) + 18} fontSize={12} fontWeight={700} fill="#fff">{title}</text>
    {lines.map(([c, l, v], i) => <g key={i}><rect x={left + 12} y={Math.max(2, y - h - 10) + 28 + i * 18} width={8} height={8} rx={2} fill={c} /><text x={left + 26} y={Math.max(2, y - h - 10) + 36 + i * 18} fontSize={11.5} fill="#E9ECF7">{l}</text><text x={left + w - 12} y={Math.max(2, y - h - 10) + 36 + i * 18} fontSize={11.5} fontWeight={700} textAnchor="end" fill="#fff">{v}</text></g>)}
  </g>;
}
export function VBars({ data, series, stacked = false, unit = '', height = 300, label = 'label', dec = 0, highlightLast = false }: { data: Record<string, unknown>[]; series: Series[]; stacked?: boolean; unit?: string; height?: number; label?: string; dec?: number; highlightLast?: boolean }) {
  const { t, on, off } = useTip();
  const W = 720, H = height, top = 20, ch = H - 60, left = 44;
  const val = (d: Record<string, unknown>, k: string) => Number(d[k] ?? 0) || 0;
  const peak = Math.max(1, ...data.map(d => (stacked ? series.reduce((a, s) => a + val(d, s.key), 0) : Math.max(...series.map(s => val(d, s.key))))));
  // small values: keep the 4 gridline labels whole numbers (e.g. 0 2 4 6 8 rather than 0 2 4 5 7)
  const max = dec === 0 && peak < 40 && (niceMax(peak) / 4) % 1 ? Math.ceil((peak * 1.08) / 4) * 4 : niceMax(peak);
  const step = (W - left - 10) / Math.max(1, data.length), gw = Math.min(56, step * 0.7), bw = stacked ? gw : gw / series.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" onMouseLeave={off}>
      {[0, 1, 2, 3, 4].map(i => <g key={i}><rect x={left} y={top + ch - (ch * i) / 4} width={W - left - 10} height={1} fill={C.line} /><text x={left - 6} y={top + ch - (ch * i) / 4 + 4} fontSize={11} textAnchor="end" fill={C.mute}>{nf((max * i) / 4)}</text></g>)}
      {data.map((d, i) => { const x0 = left + i * step + (step - gw) / 2; let acc = 0; return (
        <g key={i} onMouseEnter={() => on(i)}>
          <rect x={left + i * step} y={top} width={step} height={ch} fill={t?.i === i ? 'rgba(233,236,247,.6)' : 'transparent'} />
          {series.map((s, j) => { const v = val(d, s.key), h = (v / max) * ch; const y = stacked ? top + ch - acc - h : top + ch - h; const x = stacked ? x0 : x0 + j * bw; if (stacked) acc += h;
            const col = highlightLast && i === data.length - 1 && series.length === 1 ? C.red : s.color;
            return <rect key={s.key} className="bar-y" style={{ animationDelay: `${i * 35}ms` }} x={x} y={y} width={Math.max(1, bw - (stacked ? 0 : 2))} height={Math.max(0, h - (stacked ? 1 : 0))} rx={stacked ? 0 : 3} fill={col} />; })}
          <text x={left + i * step + step / 2} y={top + ch + 18} textAnchor="middle" fontSize={data.length > 14 ? 9.5 : 11.5} fill={C.mute}>{String(d[label])}</text>
        </g>); })}
      {t && data[t.i] && <TipBox W={W} x={left + t.i * step + step / 2} y={top + 40} title={String(data[t.i][label])} lines={series.map(s => [s.color, s.label, `${nf(val(data[t.i], s.key), dec)}${unit}`])} />}
    </svg>
  );
}
export function Lines({ data, series, unit = '', height = 300, label = 'label', dec = 1, area = false, yMin }: { data: Record<string, unknown>[]; series: Series[]; unit?: string; height?: number; label?: string; dec?: number; area?: boolean; yMin?: number }) {
  const { t, on, off } = useTip();
  const W = 720, H = height, top = 20, ch = H - 60, left = 44;
  const vals = data.flatMap(d => series.map(s => d[s.key])).filter((v): v is number => typeof v === 'number');
  const lo = yMin ?? Math.max(0, Math.floor(Math.min(...vals, 0) * 0.9)), hi = niceMax(Math.max(1, ...vals));
  const X = (i: number) => left + 10 + (i * (W - left - 30)) / Math.max(1, data.length - 1), Y = (v: number) => top + ch - ((v - lo) / (hi - lo || 1)) * ch;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" onMouseLeave={off}>
      {[0, 1, 2, 3, 4].map(i => <g key={i}><rect x={left} y={top + (ch * i) / 4} width={W - left - 10} height={1} fill={C.line} /><text x={left - 6} y={top + ch - (ch * i) / 4 + 4} fontSize={11} textAnchor="end" fill={C.mute}>{nf(lo + ((hi - lo) * i) / 4, hi - lo < 10 ? 1 : 0)}</text></g>)}
      <g className="grow-clip">{series.map((s, j) => { const pts = data.map((d, i) => (typeof d[s.key] === 'number' ? [X(i), Y(d[s.key] as number)] : null)).filter(Boolean) as number[][];
        const p = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0]},${q[1]}`).join('');
        return <g key={s.key}>{area && j === 0 && pts.length > 1 && <path d={`${p}L${pts[pts.length - 1][0]},${top + ch}L${pts[0][0]},${top + ch}Z`} fill={s.color} opacity={0.12} />}<path d={p} fill="none" stroke={s.color} strokeWidth={j ? 2.5 : 3.2} strokeLinejoin="round" />{pts.map((q, i) => <circle key={i} cx={q[0]} cy={q[1]} r={t?.i === i ? 5 : 3.2} fill="#fff" stroke={s.color} strokeWidth={2} />)}</g>; })}</g>
      {data.map((d, i) => <g key={i}><rect x={X(i) - (W - left) / data.length / 2} y={top} width={(W - left) / data.length} height={ch} fill="transparent" onMouseEnter={() => on(i)} />{(data.length <= 13 || i % 2 === 0) && <text x={X(i)} y={top + ch + 18} textAnchor="middle" fontSize={11} fill={C.mute}>{String(d[label])}</text>}</g>)}
      {t && <line x1={X(t.i)} x2={X(t.i)} y1={top} y2={top + ch} stroke={C.pale} strokeDasharray="3 3" />}
      {t && data[t.i] && <TipBox W={W} x={X(t.i)} y={top + 40} title={String(data[t.i][label])} lines={series.map(s => [s.color, s.label, typeof data[t.i][s.key] === 'number' ? `${nf(data[t.i][s.key] as number, dec)}${unit}` : '—'])} />}
    </svg>
  );
}
