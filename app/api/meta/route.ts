import { NextResponse } from 'next/server';
import { shipments } from '@/lib/data';

export async function GET() {
  const l = shipments();
  return NextResponse.json({ clients: [...new Set(l.map(s => s.client))].sort(), total: l.length }, { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
