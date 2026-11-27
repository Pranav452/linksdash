import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Links — freight analytics (demo)', description: 'Track, analyse and report on every shipment. Demo environment with sample data.', icons: { icon: '/linkslogo.png' } };
export const viewport: Viewport = { themeColor: '#2D3688', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Motion is an enhancement: content is visible by default; entrance animations only run while the page is visible. */}
        <script dangerouslySetInnerHTML={{ __html: "(function(){var d=document,h=d.documentElement;if(d.visibilityState==='visible'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)h.classList.add('anim');d.addEventListener('visibilitychange',function(){if(d.visibilityState!=='visible')h.classList.remove('anim')})})()" }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
