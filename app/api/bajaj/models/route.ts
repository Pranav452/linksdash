import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { modelsSummary } from '@/lib/bajaj/models';

export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  return NextResponse.json({ models: modelsSummary(g.ds) });
}
