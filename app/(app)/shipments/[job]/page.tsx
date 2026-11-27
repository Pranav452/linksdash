import { Suspense } from 'react';
import ShipmentsView from '@/components/ShipmentsView';
import { TableS } from '@/components/skeletons';
export default async function Page({ params }: { params: Promise<{ job: string }> }) {
  const { job } = await params;
  return <Suspense fallback={<TableS />}><ShipmentsView job={decodeURIComponent(job)} /></Suspense>;
}
