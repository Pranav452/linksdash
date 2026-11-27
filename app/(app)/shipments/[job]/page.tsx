import { Suspense } from 'react';
import ShipmentFile from '@/components/ShipmentFile';
import { TableS } from '@/components/skeletons';
export default async function Page({ params }: { params: Promise<{ job: string }> }) {
  const { job } = await params;
  return <Suspense fallback={<TableS />}><ShipmentFile job={decodeURIComponent(job)} /></Suspense>;
}
