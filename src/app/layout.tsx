import type { Metadata, Viewport } from 'next';
import { Funnel_Display, Inter, JetBrains_Mono } from 'next/font/google';

import '@/parts/kit/kit.css';
import './globals.css';

import { Shell } from '@/site/shell';
import { SITE_BLURB, SITE_NAME, SITE_URL } from '@/site/site';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });
/** Only for the name in the logo. */
const brand = Funnel_Display({ subsets: ['latin'], weight: '600', variable: '--font-brand', display: 'swap' });

// What a page gets when it sets nothing of its own. Each page adds its own title, address and share picture.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_BLURB,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} ${brand.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
