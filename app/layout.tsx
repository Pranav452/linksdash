import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Links — freight analytics (demo)', description: 'Track, analyse and report on every shipment. Demo environment with sample data.', icons: { icon: '/linkslogo.png' } };
export const viewport: Viewport = { themeColor: '#2D3688', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
