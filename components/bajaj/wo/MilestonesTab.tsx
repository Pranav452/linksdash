'use client';
import { Card } from '@/components/ui';
import type { F } from './WOFile';
import { Chip, Est, KV, Empty, sd, dd, dShort, dLong, fmt } from './parts';

const DAY = 86400000;

function Dumbbell({ planned, actual, t0, span, tone, est }: { planned: string | null; actual: string | null; t0: number; span: number; tone: string | null; est?: boolean }) {
  const x = (iso: string) => ((Date.parse(iso) - t0) / span) * 100;
  const c = tone === 'late' ? '#D33A35' : tone === 'warn' ? '#E0A030' : est ? '#E0A030' : '#2D3688';
  const a = actual ? x(actual) : null, p = planned ? x(planned) : null;
  return <div className="relative h-full">
    {a != null && p != null && <span className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full" style={{ left: `${Math.min(a, p)}%`, width: `${Math.max(0.4, Math.abs(a - p))}%`, background: c, opacity: 0.35 }} />}
    {p != null && <span title={`Planned ${dLong(planned)}`} className="absolute top-1/2 w-3 h-3 -ml-1.5 -translate-y-1/2 rounded-full border-2 bg-white" style={{ left: `${p}%`, borderColor: '#B9C2EA' }} />}
    {a != null && <span title={`Actual ${dLong(actual)}`} className="absolute top-1/2 w-3 h-3 -ml-1.5 -translate-y-1/2 rounded-full border-2 border-white" style={{ left: `${a}%`, background: c }} />}
  </div>;
}

function Timeline({ f }: { f: F }) {
  const ms = f.milestones;
  const all = ms.flatMap(m => [m.planned, m.actual, m.revised]).filter(Boolean) as string[];
  if (!all.length) return <Empty icon="info" title="No milestone dates yet" body="This work order has no dated milestones on the sheet. Dates appear here as soon as the D/O, pick-up and gate-in are recorded." />;
  const ts = all.map(Date.parse), t0 = Math.min(...ts) - DAY, t1 = Math.max(...ts) + DAY, span = t1 - t0;
  const ticks: number[] = []; const step = Math.max(1, Math.ceil(span / DAY / 4)) * DAY; for (let t = t0 + step / 2; t < t1 - step / 3; t += step) ticks.push(t);
  const today = Date.parse(f.today), todayX = today > t0 && today < t1 ? ((today - t0) / span) * 100 : null;
  const dot = (m: F['milestones'][number]) => <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${m.state === 'done' ? (m.actualEst ? 'bg-[#E0A030]' : m.tone === 'late' ? 'bg-red' : 'bg-navy') : m.state === 'missing' ? 'bg-pale' : 'bg-white border-2 border-pale'}`} />;
  return <>
  <ol className="sm:hidden">{ms.map(m => <li key={m.key} className="flex items-center gap-2.5 py-2.5 border-b border-line last:border-0 text-[13px]">{dot(m)}
    <span className="min-w-0 flex-1"><span className={`block truncate ${m.state === 'done' ? 'font-semibold' : 'text-mute'}`}>{m.label}</span><span className="block text-[11px] text-mute">{m.planned ? `${m.plannedLabel ?? 'plan'} ${dShort(m.planned)}` : m.group}</span></span>
    <span className="text-right shrink-0"><span className="block tabular-nums font-semibold">{m.actual ? dShort(m.actual) : <span className="font-normal text-mute italic text-[12px]">{m.state === 'missing' ? 'not on sheet' : m.state === 'plan' ? 'planned' : 'pending'}</span>}</span>{m.chip && <span className="block mt-0.5"><Chip tone={m.tone}>{m.chip}</Chip></span>}</span></li>)}</ol>
  <div className="hidden sm:block overflow-x-auto -mx-1 px-1"><div className="min-w-[620px]">
    <div className="grid grid-cols-[minmax(170px,1.2fr)_minmax(140px,2fr)_68px_84px_118px] gap-x-3 items-end pb-2 border-b border-line">
      <span className="lbl !text-[11px]">Milestone</span>
      <div className="relative h-4 text-[10.5px] text-mute">{ticks.map(t => <span key={t} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((t - t0) / span) * 100}%` }}>{dShort(new Date(t).toISOString())}</span>)}</div>
      <span className="lbl !text-[11px] text-right">Planned</span><span className="lbl !text-[11px] text-right">Actual</span><span className="lbl !text-[11px] text-right">Result</span>
    </div>
    <ol>{ms.map(m => <li key={m.key} className="grid grid-cols-[minmax(170px,1.2fr)_minmax(140px,2fr)_68px_84px_118px] gap-x-3 items-center h-11 border-b border-line last:border-0 text-[13px]">
      <div className="min-w-0 flex items-center gap-2.5">
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${m.state === 'done' ? (m.actualEst ? 'bg-[#E0A030]' : m.tone === 'late' ? 'bg-red' : 'bg-navy') : m.state === 'missing' ? 'bg-pale' : 'bg-white border-2 border-pale'}`} />
        <span className="min-w-0"><span className={`block truncate ${m.state === 'done' ? 'font-semibold' : 'text-mute'}`} title={m.label}>{m.label}</span><span className="block text-[11px] text-mute -mt-0.5">{m.group}{m.revised && m.revised !== m.planned ? ` · revised ETD ${dShort(m.revised)}` : ''}</span></span>
      </div>
      <div className="relative h-full">
        {todayX != null && <span className="absolute inset-y-0 w-px bg-red/30" style={{ left: `${todayX}%` }} />}
        <Dumbbell planned={m.planned} actual={m.actual} t0={t0} span={span} tone={m.tone} est={m.actualEst} />
      </div>
      <span className="text-right tabular-nums text-mute" title={m.plannedLabel}>{m.planned ? dShort(m.planned) : '—'}</span>
      <span className="text-right tabular-nums font-semibold inline-flex items-center justify-end gap-1">{m.actual ? <>{dShort(m.actual)}{m.actualEst && <Est tip="ETA has passed: arrival assumed on ETA" className="" />}</> : <span className="font-normal text-mute italic text-[12px]">{m.state === 'missing' ? 'not on sheet' : m.state === 'plan' ? '—' : 'pending'}</span>}</span>
      <span className="text-right">{m.chip ? <Chip tone={m.tone}>{m.chip}</Chip> : m.state === 'done' ? <Chip tone="mute">done</Chip> : m.state === 'plan' ? <Chip tone="mute" title="Actual date is recorded only for buffer-yard cases">plan only</Chip> : null}</span>
    </li>)}</ol>
    <div className="flex flex-wrap gap-4 text-[11.5px] text-mute mt-3">
      <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full border-2 border-pale bg-white" />planned / deadline</span>
      <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-navy" />actual</span>
      <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red" />after its deadline</span>
      <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#E0A030]" />estimated / early arrival at port</span>
      {todayX != null && <span className="inline-flex items-center gap-1.5"><span className="w-px h-3 bg-red/50" />today</span>}
    </div>
  </div></div></>;
}

function Legs({ f }: { f: F }) {
  const legs = f.legs;
  const max = Math.max(1, ...legs.flatMap(l => [l.days ?? 0, l.lane?.med ?? 0, l.line?.med ?? 0]));
  const total = legs.every(l => l.days != null) ? legs.reduce((s, l) => s + (l.days ?? 0), 0) : null;
  const tl = legs.every(l => l.lane?.med != null) ? legs.reduce((s, l) => s + (l.lane?.med ?? 0), 0) : null;
  return <div>
    <div className="space-y-4">{legs.map(l => { const d = l.days, ref = l.lane?.med ?? l.line?.med ?? null, diff = d != null && ref != null ? d - ref : null;
      return <div key={l.key}>
        <div className="flex items-baseline justify-between gap-2 text-[13px]"><span className="truncate" title={l.label}>{l.label}</span>
          <span className="inline-flex items-center gap-1.5 shrink-0"><b className="tabular-nums">{dd(d)}</b>{diff != null && <Chip tone={diff > 0.5 ? 'late' : diff < -0.5 ? 'early' : 'on'}>{sd(diff)}</Chip>}</span></div>
        <div className="relative h-3 mt-1.5 rounded-full bg-mist">
          {d != null && <span className="absolute inset-y-0 left-0 rounded-full bar-x" style={{ width: `${Math.max(2, (d / max) * 100)}%`, background: diff != null && diff > 0.5 ? '#D33A35' : '#2D3688' }} />}
          {l.lane?.med != null && <span title={`Lane median ${dd(l.lane.med)} (${fmt(l.lane.n)} WOs)`} className="absolute -top-1 -bottom-1 w-[3px] rounded bg-ink" style={{ left: `calc(${(l.lane.med / max) * 100}% - 1px)` }} />}
          {l.line?.med != null && <span title={`Business-line median ${dd(l.line.med)} (${fmt(l.line.n)} WOs)`} className="absolute -top-1 -bottom-1 w-[3px] rounded bg-[#E0A030]" style={{ left: `calc(${(l.line.med / max) * 100}% - 1px)` }} />}
        </div>
        <div className="flex justify-between text-[11.5px] text-mute mt-1"><span>{l.lane?.med != null ? `lane ${dd(l.lane.med)} · n ${fmt(l.lane.n)}` : 'no lane data'}</span><span>{l.line?.med != null ? `${f.tab} ${dd(l.line.med)}` : `no ${f.tab} data`}</span></div>
      </div>; })}</div>
    <div className="flex items-center justify-between mt-4 pt-3 border-t border-line text-[13px]"><span className="font-bold">Pick-up → on board</span><span className="inline-flex items-center gap-1.5"><b className="tabular-nums">{dd(total)}</b>{total != null && tl != null && <Chip tone={total - tl > 0.5 ? 'late' : total - tl < -0.5 ? 'early' : 'on'}>{sd(total - tl)} vs lane</Chip>}</span></div>
    <div className="flex flex-wrap gap-3 text-[11.5px] text-mute mt-3"><span className="inline-flex items-center gap-1.5"><span className="w-3 h-1.5 rounded bg-navy" />this WO</span><span className="inline-flex items-center gap-1.5"><span className="w-[3px] h-3 rounded bg-ink" />lane median</span><span className="inline-flex items-center gap-1.5"><span className="w-[3px] h-3 rounded bg-[#E0A030]" />business-line median</span></div>
  </div>;
}

export function MilestonesTab({ f }: { f: F }) {
  const k = f.kpi; const dep = f.milestones.find(m => m.key === 'departure'), si = f.milestones.find(m => m.key === 'si');
  return <div className="grid xl:grid-cols-3 gap-4 items-stretch">
    <Card title="Planned vs actual" className="xl:col-span-2" right={<span className="text-[12px] text-mute">{f.milestones.filter(m => m.state === 'done').length} of {f.milestones.length} recorded</span>}><Timeline f={f} /></Card>
    <div className="flex flex-col gap-4">
      <Card title="Turnaround vs benchmarks" right={<span className="text-[12px] text-mute" title="Medians computed across all work orders on the same discharge port and the same business line">medians</span>}><Legs f={f} /></Card>
      <Card title="Schedule reliability" className="flex-1">
        <KV k="ETD at D/O" v={f.doEtd ? dLong(f.doEtd) : null} /><KV k="Current ETD" v={f.curEtd ? dLong(f.curEtd) : null} />
        <KV k="Shipped on board" v={dep?.actual ? dLong(dep.actual) : null} />
        <KV k="ETD slip" v={k.slip.days != null ? sd(k.slip.days) : null} />
        <KV k="Gate cut-off" v={k.cutoff.status === 'Unknown' ? null : <span className="inline-flex items-center gap-1.5">{k.cutoff.days != null && <Chip tone={k.cutoff.days > 0 ? 'late' : 'early'}>{sd(k.cutoff.days)}</Chip>}{k.cutoff.status}</span>} />
        <KV k="SI vs SI cut-off" v={si?.chip ? <Chip tone={si.tone}>{si.chip}</Chip> : si?.actual ? 'Filed' : null} />
        <KV k="Lane on-time at gate" v={k.cutoff.laneOnTimePct != null ? `${fmt(k.cutoff.laneOnTimePct)}%` : <span className="text-mute font-normal italic">No lane data</span>} />
        <KV k="Lane median ETD slip" v={k.slip.laneMed != null ? sd(k.slip.laneMed) : <span className="text-mute font-normal italic">No lane data</span>} />
      </Card>
    </div>
  </div>;
}
