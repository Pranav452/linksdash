'use client';
import { use } from 'react';
import WOFile from '@/components/bajaj/wo/WOFile';

export default function WODetail({ params }: { params: Promise<{ wo: string }> }) {
  const { wo } = use(params);
  return <WOFile wo={wo} />;
}
