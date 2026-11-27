'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { COLUMNS, PRESETS } from '@/lib/columns';
import { useGF, useMeta, fmt, dLong, DEFAULT_FROM, DEFAULT_TO } from '@/lib/client';

// ---------- toasts ----------
type Toast = { id: number; title: string; body?: string; tone?: 'ok' | 'bad' | 'info'; progress?: boolean };
const ToastCtx = createContext<{ push: (t: Omit<Toast, 'id'>) => number; update: (id: number, t: Partial<Toast>) => void }>({ push: () => 0, update: () => {} });
export const useToast = () => useContext(ToastCtx);
export function ToastHost({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => { const id = Date.now() + Math.random(); setList(l => [...l, { ...t, id }]); if (!t.progress) setTimeout(() => setList(l => l.filter(x => x.id !== id)), 4500); return id; }, []);
  const update = useCallback((id: number, t: Partial<Toast>) => { setList(l => l.map(x => (x.id === id ? { ...x, ...t } : x))); if (t.progress === false) setTimeout(() => setList(l => l.filter(x => x.id !== id)), 4500); }, []);
  return <ToastCtx.Provider value={{ push, update }}>{children}
    <div className="fixed z-[60] bottom-4 right-4 left-4 sm:left-auto sm:w-[380px] space-y-2" aria-live="polite">
      {list.map(t => <div key={t.id} role="status" className="card-in bg-ink text-white rounded-xl p-3.5 flex gap-3 items-start shadow-[0_8px_30px_rgba(15,21,66,.35)]">
        <span className={`w-7 h-7 rounded-full grid place-items-center shrink-0 ${t.tone === 'ok' ? 'bg-ok' : t.tone === 'bad' ? 'bg-red' : 'bg-navy'}`}>{t.progress ? <span className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin" /> : t.tone === 'bad' ? '!' : '✓'}</span>
        <div className="min-w-0 flex-1"><div className="font-bold text-[14px] truncate">{t.title}</div>{t.body && <div className="text-[12.5px] text-pale">{t.body}</div>}
          {t.progress && <div className="h-[3px] bg-white/15 mt-2 overflow-hidden rounded"><div className="h-full w-1/3 bg-redl animate-[shimmer_1.1s_linear_infinite]" style={{ transform: 'translateX(-100%)' }} /></div>}</div>
        <button aria-label="Dismiss" onClick={() => setList(l => l.filter(x => x.id !== t.id))} className="text-pale hover:text-white">×</button>
      </div>)}
    </div>
  </ToastCtx.Provider>;
}

// ---------- export log (session) ----------
export type ExportRec = { name: string; rows: number; size: number; at: string; user: string; format: string; scope: string };
const KEY = 'links.exports';
export function readExports(): ExportRec[] { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch { return []; } }
function recordExport(r: ExportRec) { try { sessionStorage.setItem(KEY, JSON.stringify([r, ...readExports()].slice(0, 50))); window.dispatchEvent(new Event('links-exports')); } catch { /* storage unavailable */ } }
export function useExports() { const [l, setL] = useState<ExportRec[]>([]); useEffect(() => { const f = () => setL(readExports()); f(); window.addEventListener('links-exports', f); return () => window.removeEventListener('links-exports', f); }, []); return l; }

export type ExportOpts = { title: string; scope?: 'view' | 'filtered' | 'report' | 'job'; extra?: string; job?: string; sections?: string[]; preset?: string };
/** core download: fetch the server-built file, save it, log it */
export function useDownload() {
  const { push, update } = useToast(); const { data: meta } = useMeta();
  return async (params: URLSearchParams, label: string) => {
    const id = push({ title: `Preparing ${label}…`, body: 'Building workbook on the server', progress: true });
    try {
      const r = await fetch(`/api/export?${params}`); if (!r.ok) throw new Error();
      const blob = await r.blob(), name = r.headers.get('X-File-Name') || 'Links_export.xlsx', rows = Number(r.headers.get('X-Row-Count'));
      const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000);
      recordExport({ name, rows, size: blob.size, at: new Date().toISOString(), user: meta?.session?.user ?? 'Nakul', format: name.split('.').pop() ?? '', scope: params.get('scope') ?? 'filtered' });
      update(id, { title: `Downloaded ${name}`, body: `${fmt(rows)} rows · ${fmt(blob.size / 1024, 0)} KB`, tone: 'ok', progress: false });
    } catch { update(id, { title: 'Export failed', body: 'Please try again', tone: 'bad', progress: false }); }
  };
}

const SECTIONS = ['Shipments', 'Containers', 'Milestones', 'Financials', 'CO2', 'Liner performance'];
export function ExportButton(props: ExportOpts & { className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button onClick={() => setOpen(true)} className={props.className ?? 'h-9 px-3.5 rounded-[10px] bg-navy hover:bg-ink text-white text-[13px] font-bold inline-flex items-center gap-2'}>
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 13.5h11" /></svg>{props.label ?? 'Export'}</button>
    {open && <ExportDialog {...props} onClose={() => setOpen(false)} />}
  </>;
}
export function ExportDialog({ title, scope: s0 = 'filtered', extra = '', job, sections: sec0, preset = 'Operations', onClose }: ExportOpts & { onClose: () => void }) {
  const { gf, qs } = useGF(); const download = useDownload();
  const [scope, setScope] = useState(s0), [cols, setCols] = useState<string[]>(PRESETS[preset] ?? PRESETS.Operations), [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [sections, setSections] = useState<string[]>(sec0 ?? ['Shipments', 'Containers', 'Milestones']), [summary, setSummary] = useState(true);
  const [from, setFrom] = useState(gf.from || DEFAULT_FROM), [to, setTo] = useState(gf.to || DEFAULT_TO), [busy, setBusy] = useState(false);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const toggle = (l: string[], v: string) => (l.includes(v) ? l.filter(x => x !== v) : [...l, v]);
  async function go() {
    setBusy(true);
    const p = new URLSearchParams(qs); p.set('from', from); p.set('to', to);
    new URLSearchParams(extra).forEach((v, k) => p.set(k, v));
    p.set('scope', scope); p.set('format', format); p.set('cols', cols.join(',')); p.set('sections', ['Shipments', ...sections.filter(x => x !== 'Shipments')].join(',')); p.set('summary', summary ? '1' : '0'); p.set('title', title.replace(/\s+/g, '_'));
    if (job) p.set('job', job);
    onClose(); await download(p, `${title}.${format}`);
  }
  const opt = (on: boolean) => `px-3 h-8 rounded-full text-[12.5px] font-bold border ${on ? 'bg-navy text-white border-navy' : 'bg-white text-navy border-line hover:border-pale'}`;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-3" role="dialog" aria-modal aria-label="Export">
      <div className="absolute inset-0 bg-[rgba(15,21,66,.35)]" onClick={onClose} />
      <div className="relative card-in bg-white rounded-[14px] w-full max-w-[640px] max-h-[92dvh] overflow-y-auto shadow-[0_20px_60px_rgba(15,21,66,.35)]">
        <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3"><div><h2 className="font-serif font-bold text-[20px]">Export · {title}</h2><p className="text-[12.5px] text-mute">Global filters are applied server-side. Files are generated from current data.</p></div><button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full hover:bg-ice text-mute text-xl">×</button></div>
        <div className="p-5 space-y-5 text-[13px]">
          {!job && <div><div className="lbl mb-2">Scope</div><div className="flex flex-wrap gap-2">
            {extra && <button className={opt(scope === 'view')} onClick={() => setScope('view')}>Current view</button>}
            <button className={opt(scope === 'filtered')} onClick={() => setScope('filtered')}>Filtered shipments (ETD in range)</button>
            <button className={opt(scope === 'report')} onClick={() => setScope('report')}>Full report (all dates)</button></div></div>}
          {!job && scope !== 'report' && <div className="grid grid-cols-2 gap-3"><label><span className="lbl">From (ETD)</span><input type="date" value={from} onChange={e => setFrom(e.target.value)} className="mt-1 w-full h-9 rounded-lg border border-line px-2" /></label><label><span className="lbl">To (ETD)</span><input type="date" value={to} onChange={e => setTo(e.target.value)} className="mt-1 w-full h-9 rounded-lg border border-line px-2" /></label></div>}
          <div><div className="flex items-center justify-between mb-2"><span className="lbl">Columns ({cols.length})</span><div className="flex gap-1.5 flex-wrap">{Object.keys(PRESETS).map(k => <button key={k} onClick={() => setCols(PRESETS[k])} className="text-[11.5px] px-2 h-6 rounded-full bg-mist text-navy font-bold">{k}</button>)}</div></div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 max-h-[180px] overflow-y-auto border border-line rounded-lg p-2.5">{COLUMNS.map(c => <label key={c.id} className="flex items-center gap-2 py-0.5 cursor-pointer"><input type="checkbox" checked={cols.includes(c.id)} onChange={() => setCols(toggle(cols, c.id))} className="accent-[#2D3688]" /><span className="truncate" title={c.erp}>{c.label}</span></label>)}</div></div>
          <div><div className="lbl mb-2">Format</div><div className="flex gap-2"><button className={opt(format === 'xlsx')} onClick={() => setFormat('xlsx')}>Excel (.xlsx)</button><button className={opt(format === 'csv')} onClick={() => setFormat('csv')}>CSV</button></div></div>
          {format === 'xlsx' && <div><div className="lbl mb-2">Workbook sheets</div><div className="flex flex-wrap gap-2">{SECTIONS.map(s => <button key={s} disabled={s === 'Shipments'} className={opt(s === 'Shipments' || sections.includes(s))} onClick={() => setSections(toggle(sections, s))}>{s}</button>)}</div>
            <label className="flex items-center gap-2 mt-3 cursor-pointer"><input type="checkbox" checked={summary} onChange={e => setSummary(e.target.checked)} className="accent-[#2D3688]" />Include summary sheet (logo, filters applied, KPI totals)</label></div>}
          <p className="text-[12px] text-mute">Period {dLong(from)} – {dLong(to)} · {gf.client || gf.group || 'All clients'} · {gf.office || 'All offices'} · {gf.mode || 'All modes'}</p>
        </div>
        <div className="px-5 py-4 border-t border-line flex justify-end gap-2"><button onClick={onClose} className="h-9 px-4 rounded-[10px] border border-line">Cancel</button><button disabled={busy || !cols.length} onClick={go} className="h-9 px-5 rounded-[10px] bg-navy text-white font-bold disabled:opacity-50">Generate & download</button></div>
      </div>
    </div>
  );
}
