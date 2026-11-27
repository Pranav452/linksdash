'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export default function Sub() {
  const p = usePathname();
  return <div className="inline-flex bg-white border border-line rounded-full p-1 mb-5">{[['Transit time', '/analytics/transit'], ['Transshipment', '/analytics/transshipment']].map(([l, h]) =>
    <Link key={h} href={h} className={`px-4 h-8 grid place-items-center rounded-full text-[14px] transition-colors ${p === h ? 'bg-navy text-white font-bold' : 'text-mute hover:text-ink'}`}>{l}</Link>)}</div>;
}
