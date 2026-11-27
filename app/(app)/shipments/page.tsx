import { Suspense } from 'react';
import ShipmentsView from '@/components/ShipmentsView';
import { TableS } from '@/components/skeletons';
export default function Page() { return <Suspense fallback={<TableS />}><ShipmentsView /></Suspense>; }
