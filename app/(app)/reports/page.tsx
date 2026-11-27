'use client';
import { useState } from 'react';
import { fmt, dLong, useGF, useMeta } from '@/lib/client';
import { Card, Pill } from '@/components/ui';
import { PageHeader, SectionTitle } from '@/components/Page';
import { Table } from '@/components/Table';
import { ExportDialog, useDownload, useExports } from '@/components/Export';
import { PRESETS } from '@/lib/columns';

const T = [
  { id: 'monthly', a: 'Monthly volume', b: 'TEU, shipments and tonnage by month, mode and origin', kind: 'bars', preset: 'Operations', sections: ['Shipments', 'Containers'] },
  { id: 'lane', a: 'Lane performance', b: 'Transit, delays, dwell and on-time per lane', kind: 'line', preset: 'Operations', sections: ['Shipments', 'Milestones'] },
  { id: 'pnl', a: 'Client P&L', b: 'Revenue, cost, margin and charge breakdown', kind: 'line', preset: 'Finance', sections: ['Shipments', 'Financials'] },
  { id: 'co2', a: 'Carbon statement', b: 'CO2e per shipment, mode, lane and client', kind: 'bars', preset: 'Sustainability', sections: ['Shipments', 'CO2'] },
  { id: 'carrier', a: 'Carrier scorecard', b: 'Liner on-time, transit, rolls and ETA revisions', kind: 'bars', preset: 'Operations', sections: ['Shipments', 'Liner performance'] },
  { id: 'exceptions', a: 'Exceptions', b: 'Late, rolled and data-quality exceptions', kind: 'line', preset: 'Operations', sections: ['Shipments', 'Milestones'], extra: 'flag=late' },
];
const SCHED = [
  { name: 'Weekly operations pack', template: 'Lane performance', freq: 'Mondays 07:00', to: 'ops-team@links.example', fmt: 'xlsx' },
  { name: 'Monthly client P&L', template: 'Client P&L', freq: '1st of month 06:00', to: 'finance@links.example', fmt: 'xlsx' },
  { name: 'Quarterly carbon statement', template: 'Carbon statement', freq: 'Quarterly', to: 'sustainability@links.example', fmt: 'xlsx' },
  { name: 'Daily exceptions', template: 'Exceptions', freq: 'Daily 06:30', to: 'control-tower@links.example', fmt: 'csv' },
];
const runs = (i: number) => Array.from({ length: 4 }, (_, k) => ({ at: new Date(Date.parse('2024-12-09T06:00:00Z') - (k * [7, 30, 91, 1][i]) * 864e5).toISOString(), rows: 1800 - i * 300 - k * 37, ok: !(i === 3 && k === 2) }));

export default function Reports() {
  const { qs } = useGF(); const { data: meta } = useMeta(); const download = useDownload(); const exports = useExports();
  const [dlg, setDlg] = useState<(typeof T)[number] | null>(null), [open, setOpen] = useState<number | null>(0);
  const run = (t: (typeof T)[number]) => { const p = new URLSearchParams(qs); if (t.extra) new URLSearchParams(t.extra).forEach((v, k) => p.set(k, v)); p.set('scope', t.extra ? 'view' : 'filtered'); p.set('format', 'xlsx'); p.set('cols', PRESETS[t.preset].join(',')); p.set('sections', t.sections.join(',')); p.set('title', t.a.replace(/\s+/g, '_')); download(p, `${t.a}.xlsx`); };
  return (
    <>
      <PageHeader title="Reports & exports" sub="Saved templates, schedules and this session's downloads" exportOpts={{ title: 'Shipments report', sections: ['Shipments', 'Containers', 'Milestones', 'Financials', 'CO2', 'Liner performance'] }} />
      <SectionTitle sub="Run & download applies the current global filters">Report templates</SectionTitle>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {T.map((r, i) => <Card key={r.id} className="!p-[18px]" delay={i * 60}>
          <div className="rounded-[10px] bg-ice h-[110px] overflow-hidden"><svg viewBox="0 0 364 110" className="w-full h-full" preserveAspectRatio="none">
            {r.kind === 'bars' ? Array.from({ length: 9 }, (_, j) => { const h = 22 + ((j * 37 + i * 13) % 66); return <rect key={j} className="bar-y" x={22 + j * 36} y={98 - h} width={22} height={h} fill={j === 8 ? '#D33A35' : '#B9C2EA'} />; })
              : <polyline fill="none" stroke="#2D3688" strokeWidth={3} points={Array.from({ length: 10 }, (_, j) => `${22 + j * 36},${78 - ((j * 29 + i * 17) % 44) - j * 2 + 14}`).join(' ')} />}</svg></div>
          <div className="font-bold text-[16px] mt-3">{r.a}</div><div className="text-[13px] text-mute">{r.b}</div>
          <div className="text-[11.5px] text-mute mt-1">Sheets: Summary, {r.sections.join(', ')} · columns: {r.preset}</div>
          <div className="flex gap-2 mt-3"><button onClick={() => run(r)} className="h-8 px-3 rounded-lg bg-navy text-white text-[12.5px] font-bold">Run & download</button><button onClick={() => setDlg(r)} className="h-8 px-3 rounded-lg border border-line text-[12.5px] font-bold text-navy">Customise…</button></div>
        </Card>)}
      </div>
      <SectionTitle sub="delivered by e-mail from the reporting service">Scheduled reports</SectionTitle>
      <Card className="!p-0 overflow-hidden"><table className="w-full text-[13px]"><thead className="bg-ice"><tr className="text-left">{['Schedule', 'Template', 'Frequency', 'Recipients', 'Format', 'Last run', ''].map(h => <th key={h} className="lbl !text-[11px] font-normal py-2.5 px-3 first:pl-4">{h}</th>)}</tr></thead>
        <tbody>{SCHED.map((s, i) => { const r = runs(i); return [
          <tr key={s.name} className="border-t border-line hover:bg-ice cursor-pointer" onClick={() => setOpen(open === i ? null : i)}><td className="py-2.5 px-3 pl-4 font-bold">{s.name}</td><td className="px-3">{s.template}</td><td className="px-3">{s.freq}</td><td className="px-3 text-mute">{s.to}</td><td className="px-3 uppercase">{s.fmt}</td><td className="px-3">{dLong(r[0].at)} {r[0].ok ? <Pill tone="ok">sent</Pill> : <Pill tone="bad">failed</Pill>}</td><td className="px-3 text-navy">{open === i ? '▴' : '▾'} history</td></tr>,
          open === i && <tr key={s.name + 'h'}><td colSpan={7} className="px-4 pb-3 bg-ice/60"><div className="lbl !text-[10.5px] py-2">Recent runs</div><ul className="grid sm:grid-cols-2 xl:grid-cols-4 gap-2">{r.map((x, k) => <li key={k} className="rounded-lg bg-white border border-line px-3 py-2 text-[12.5px]"><div className="font-semibold">{dLong(x.at)}</div><div className="text-mute">{x.ok ? `${fmt(x.rows)} rows · delivered` : 'SMTP timeout · retried 06:45 ✓'}</div></li>)}</ul></td></tr>]; })}</tbody></table></Card>
      <SectionTitle sub="this browser session">Recent exports</SectionTitle>
      <Card><Table rows={exports} pageSize={10} empty="No exports yet in this session — run a template or use Export on any page." cols={[{ key: 'name', label: 'File', mono: true }, { key: 'format', label: 'Format', render: r => String(r.format).toUpperCase() }, { key: 'scope', label: 'Scope' }, { key: 'rows', label: 'Rows', align: 'right', render: r => fmt(r.rows as number) }, { key: 'size', label: 'Size', align: 'right', render: r => `${fmt((r.size as number) / 1024, 0)} KB` }, { key: 'at', label: 'Time', render: r => new Date(r.at as string).toLocaleTimeString('en-GB') }, { key: 'user', label: 'User', render: r => `${r.user}${meta?.session?.role === 'client' ? ' (client)' : ''}` }]} /></Card>
      {dlg && <ExportDialog title={dlg.a} preset={dlg.preset} sections={dlg.sections} extra={dlg.extra} scope={dlg.extra ? 'view' : 'filtered'} onClose={() => setDlg(null)} />}
    </>
  );
}
