'use client';
import dynamic from 'next/dynamic';
import { ChartSkel } from './ui';

export const MonthBars = dynamic(() => import('./charts').then(m => m.MonthBars), { ssr: false, loading: () => <ChartSkel h={300} /> });
export const Donut = dynamic(() => import('./charts').then(m => m.Donut), { ssr: false, loading: () => <ChartSkel h={260} /> });
export const Histogram = dynamic(() => import('./charts').then(m => m.Histogram), { ssr: false, loading: () => <ChartSkel h={300} /> });
export const RevCost = dynamic(() => import('./charts').then(m => m.RevCost), { ssr: false, loading: () => <ChartSkel h={320} /> });
export const Gauge = dynamic(() => import('./charts').then(m => m.Gauge), { ssr: false, loading: () => <ChartSkel h={240} /> });
export const Ring = dynamic(() => import('./charts').then(m => m.Ring), { ssr: false, loading: () => <ChartSkel h={160} /> });
export const RouteMap = dynamic(() => import('./charts').then(m => m.RouteMap), { ssr: false, loading: () => <ChartSkel h={320} /> });
export const VBars = dynamic(() => import('./charts').then(m => m.VBars), { ssr: false, loading: () => <ChartSkel h={280} /> });
export const Lines = dynamic(() => import('./charts').then(m => m.Lines), { ssr: false, loading: () => <ChartSkel h={280} /> });
