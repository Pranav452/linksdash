'use client';
import { useState } from 'react';
import Image from 'next/image';

export default function Login() {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [username, setU] = useState(''), [password, setP] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
    if (!r.ok) { setErr((await r.json().catch(() => ({}))).error || 'Invalid username or password'); setBusy(false); return; }
    const home = (await r.json().catch(() => ({}))).home || '/overview';
    const next = new URLSearchParams(location.search).get('next');
    location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : home;
  }
  return (
    <main className="min-h-dvh grid lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden lg:flex flex-col justify-between p-14 text-white overflow-hidden" style={{ background: 'linear-gradient(135deg,#0C1238,#1D2665)' }}>
        <div aria-hidden className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,.06) 1.4px, transparent 1.5px)', backgroundSize: '36px 36px' }} />
        <svg aria-hidden className="absolute -left-20 bottom-0 w-[140%] opacity-[.08]" viewBox="0 0 2000 1100"><path d="M-100 900 Q700 1250 2100 80" stroke="#D33A35" strokeWidth="120" fill="none" strokeLinecap="round" /></svg>
        <div className="relative flex items-center gap-3 text-[#D33A35] font-[family-name:var(--font-din)] tracking-[.3em] text-sm"><span className="w-10 h-0.5 bg-[#D33A35]" />TRACK · ANALYSE · REPORT</div>
        <div className="relative">
          <h1 className="font-serif font-bold text-6xl leading-[1.05]">Every box,<br />live.</h1>
          <p className="mt-6 max-w-md text-[#AEB6DA] text-lg">Tracking, transit, margin and carbon for your whole network — in one place.</p>
        </div>
        <p className="relative text-[#AEB6DA] text-sm">© 2024 Links Logistics BV</p>
      </section>
      <section className="flex items-center justify-center p-6 bg-ice">
        <form onSubmit={submit} className="card-in w-full max-w-sm bg-white rounded-[14px] border border-line shadow-[0_4px_18px_rgba(22,28,70,.06)] p-8">
          <Image src="/linkslogo.png" alt="Links" width={120} height={60} priority className="h-[60px] w-[120px]" />
          <h2 className="mt-6 font-serif font-bold text-2xl">Sign in</h2>
          <p className="text-sm text-mute mt-1">Use your Links account.</p>
          <label className="block mt-6 lbl" htmlFor="un">Username</label>
          <input id="un" value={username} onChange={e => setU(e.target.value)} autoComplete="username" autoFocus required className="mt-2 w-full h-11 rounded-[10px] bg-ice border border-line px-3 outline-none focus:border-navy" />
          <label className="block mt-4 lbl" htmlFor="pw">Password</label>
          <input id="pw" type="password" value={password} onChange={e => setP(e.target.value)} autoComplete="current-password" required className="mt-2 w-full h-11 rounded-[10px] bg-ice border border-line px-3 outline-none focus:border-navy" />
          {err && <p role="alert" className="mt-3 text-[13px] text-red">{err}</p>}
          <button disabled={busy} className="mt-6 w-full h-11 rounded-[10px] bg-navy hover:bg-ink text-white font-semibold transition-colors disabled:opacity-70">{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </section>
    </main>
  );
}
