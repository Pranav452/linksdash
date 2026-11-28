'use client';
import { Card } from '@/components/ui';
import { BTitle, ExportB } from '@/components/bajaj/bits';

const R: [string, string, string, string][] = [
  ['Work orders (filtered)', 'All work orders in the current filters, with ETA/ETD provenance and estimate methods', 'wos', 'Work_orders'],
  ['Containers', 'Every container number with ISO 6346 check-digit validation', 'containers', 'Containers'],
  ['Export milestones', 'D/O → gate open → pick-up → dispatch → reported → gated-in → SI/VGM → SOB → BL → courier', 'milestones', 'Milestones'],
  ['Buffer yard & detention', 'Buffer stays, TAT and reasons; detention free days and payable charges (INR)', 'buffer,charges', 'Buffer_and_detention'],
  ['Full workbook', 'All of the above in one workbook', 'wos,containers,milestones,buffer,charges', 'Full_workbook'],
];
export default function Reports() {
  return <div><BTitle title="Reports & exports" sub="Excel workbooks built on the server, scoped to the Bajaj Auto workspace and the filters in the bar above" />
    <div className="grid md:grid-cols-2 gap-4">{R.map(([t, s, sec, name]) => <Card key={t} title={t} right={<ExportB sections={sec} title={name} label="Download .xlsx" />}><p className="text-[13px] text-mute">{s}</p></Card>)}</div></div>;
}
