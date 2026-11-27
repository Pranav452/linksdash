'use client';
import useSWR from 'swr';
import { useState } from 'react';
import { fetcher, fmt, pctf, eurK, dShort, useGF, withGF, useMeta } from '@/lib/client';
import { Card, Tile, ErrorNote } from '@/components/ui';
import { PageHeader, BarList } from '@/components/Page';
import { Table } from '@/components/Table';
/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Clients() {
  const { qs } = useGF(); const { data: meta } = useMeta();
  const { data, error } = useSWR<{ rows: any[] }>(`/api/clients?${qs}`, fetcher, { keepPreviousData: true });
  const [q, setQ] = useState('');
  const rows = data?.rows.filter(r => !q || (r.name + r.group + r.country + r.manager).toLowerCase().includes(q.toLowerCase()));
  const tot = (k: string) => data?.rows.reduce((a, r) => a + (r[k] ?? 0), 0);
  return (
    <>
      <PageHeader title="Clients" sub={meta?.session?.role === 'admin' ? 'Admin view · all client accounts across offices' : 'Your account'} exportOpts={{ title: 'Client portfolio', preset: 'Finance', sections: ['Shipments', 'Financials'] }} />
      {error && <ErrorNote msg={error.message} />}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Tile first label="Client accounts" v={data?.rows.length} loading={!data} /><Tile label="Client groups" v={data && new Set(data.rows.map(r => r.group)).size} loading={!data} delay={60} />
        <Tile label="Active shipments" v={tot('active')} loading={!data} delay={120} /><Tile label="Shipments in period" v={tot('shipments')} loading={!data} delay={180} />
        <Tile label="TEU in period" v={tot('teu')} loading={!data} delay={240} /><Tile label="Revenue in period" v={data && (tot('revenue') ?? 0) / 1e6} dec={2} pre="€" suf=" M" loading={!data} delay={300} />
      </div>
      <div className="grid xl:grid-cols-2 gap-4 mt-4">
        <Card title="Top clients by revenue"><BarList rows={data?.rows.slice(0, 8).map(r => ({ label: r.name, sub: r.group, v: r.revenue }))} fmtv={eurK} href={i => withGF(`/clients/${data!.rows[i].code}`, qs)} /></Card>
        <Card title="Revenue by client group"><BarList rows={data && Object.entries(data.rows.reduce((a: Record<string, number>, r) => ({ ...a, [r.group]: (a[r.group] ?? 0) + r.revenue }), {} as Record<string, number>) as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([g, v]) => ({ label: g, v }))} fmtv={eurK} color="#6C7BD0" /></Card>
      </div>
      <Card className="mt-4" title="Client accounts" right={<input value={q} onChange={e => setQ(e.target.value)} placeholder="Filter by name, group, country, manager…" className="h-8 w-[260px] max-w-full rounded-lg bg-ice border border-line px-2.5 text-[12.5px] outline-none" />}>
        <Table rows={rows} pageSize={15} href={r => withGF(`/clients/${r.code}`, qs)} cols={[{ key: 'name', label: 'Client' }, { key: 'code', label: 'Code', mono: true }, { key: 'group', label: 'Group' }, { key: 'country', label: 'Country' }, { key: 'manager', label: 'Account manager' }, { key: 'active', label: 'Active', align: 'right' }, { key: 'shipments', label: 'Shipments', align: 'right' }, { key: 'teu', label: 'TEU', align: 'right' }, { key: 'revenue', label: 'Revenue', align: 'right', render: r => eurK(r.revenue as number) }, { key: 'margin', label: 'Margin', align: 'right', render: r => pctf(r.margin as number) }, { key: 'onTime', label: 'On-time', align: 'right', render: r => pctf(r.onTime as number) }, { key: 'co2', label: 'CO2e t', align: 'right', render: r => fmt(r.co2 as number, 1) }, { key: 'lastActivity', label: 'Last activity', render: r => dShort(r.lastActivity as string) }]} />
      </Card>
    </>
  );
}
