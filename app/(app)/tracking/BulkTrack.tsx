'use client';
import { useState } from 'react';
import Link from 'next/link';
import { dShort, fmt } from '@/lib/client';
import { Card, StatusPill, Pill } from '@/components/ui';
import { SectionTitle } from '@/components/Page';
/* eslint-disable @typescript-eslint/no-explicit-any */
/** Bulk lookup: one container / MAWB / job per line → live status table (like the ERP's upload tracker). */
export default function BulkTrack() {
  const [text, setText] = useState(''), [rows, setRows] = useState<any[] | null>(null), [busy, setBusy] = useState(false);
  async function run() {
    const refs = [...new Set(text.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean))].slice(0, 25); if (!refs.length) return;
    setBusy(true);
    const out = await Promise.all(refs.map(async q => { const r = await fetch(`/api/track?q=${encodeURIComponent(q)}`); const j = await r.json(); return r.ok ? { q, ...j } : { q, error: j.error }; }));
    setRows(out); setBusy(false);
  }
  const loadTransit = async () => { const r = await fetch('/api/grid?status=In%20transit&window=all&sort=eta&dir=asc'); const j = await r.json(); setText(j.rows.slice(0, 6).map((x: any) => x.ref).join('\n')); };
  return (
    <>
      <SectionTitle sub="up to 25 references at once">Bulk tracking</SectionTitle>
      <Card>
        <div className="grid lg:grid-cols-[320px_1fr] gap-4">
          <div><label className="lbl" htmlFor="bulk">One container / MAWB / job number per row</label>
            <textarea id="bulk" value={text} onChange={e => setText(e.target.value)} rows={8} placeholder={'MSKU 448210 1\nLNK-24-08790\n176-1234567'} className="mt-2 w-full rounded-[10px] bg-ice border border-line p-3 font-[family-name:var(--font-mono)] text-[13px] outline-none focus:border-navy" />
            <div className="flex gap-2 mt-2"><button onClick={run} disabled={busy} className="h-9 px-4 rounded-[10px] bg-navy text-white text-[13px] font-bold disabled:opacity-50">{busy ? 'Checking…' : 'Track all'}</button><button onClick={loadTransit} className="h-9 px-3 rounded-[10px] border border-line text-[13px]">Load in-transit</button></div></div>
          <div className="overflow-x-auto">{!rows ? <p className="text-mute text-[13px] p-6 text-center">Paste references and press Track all. Results show live ETA and whether the carrier changed it.</p> :
            <table className="w-full text-[13px] min-w-[720px]"><thead><tr className="text-left border-b border-line">{['Container / MAWB', 'Job', 'Client', 'Route', 'Carrier', 'Vessel / voyage', 'ETD / ATD', 'Live ETA', 'ETA changed', 'Status'].map(h => <th key={h} className="lbl !text-[11px] font-normal py-2 pr-2">{h}</th>)}</tr></thead>
              <tbody>{rows.map(r => r.error ? <tr key={r.q} className="border-b border-line"><td className="py-2 font-[family-name:var(--font-mono)]">{r.q}</td><td colSpan={9} className="text-red">{r.error}</td></tr> :
                <tr key={r.q} className="border-b border-line hover:bg-ice"><td className="py-2 pr-2 font-[family-name:var(--font-mono)]">{r.container?.no ?? r.ref}</td><td className="pr-2"><Link className="text-navy hover:underline font-[family-name:var(--font-mono)]" href={`/shipments/${r.job}`}>{r.job}</Link></td><td className="pr-2">{r.client}</td><td className="pr-2 font-[family-name:var(--font-mono)]">{r.origin} › {r.dest}</td><td className="pr-2">{r.carrier}</td><td className="pr-2">{r.vessel} {r.voyage}</td><td className="pr-2">{dShort(r.atd ?? r.etd)}</td><td className="pr-2 font-bold">{dShort(r.ata ?? r.eta)}</td>
                  <td className="pr-2">{r.etaOriginal && r.etaOriginal !== r.eta ? <Pill tone="bad">{fmt((Date.parse(r.eta) - Date.parse(r.etaOriginal)) / 864e5, 0)} d</Pill> : <span className="text-mute">—</span>}</td><td><StatusPill s={r.status} /></td></tr>)}</tbody></table>}</div>
        </div>
      </Card>
    </>
  );
}
