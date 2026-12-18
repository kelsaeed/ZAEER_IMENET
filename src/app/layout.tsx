import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic, IBM_Plex_Mono, Reem_Kufi } from 'next/font/google';
import './globals.css';
import { SettingsProvider } from '@/hooks/useSettings';
import { UserProvider } from '@/hooks/useUser';
import ThemeProfileSync from '@/components/ThemeProfileSync';
import PrefsAccountSync from '@/components/PrefsAccountSync';
import ThemeDecor from '@/components/ThemeDecor';
import PreviewBanner from '@/components/PreviewBanner';
import PerfOverlay from '@/components/PerfOverlay';

// Interface: IBM Plex Sans Arabic, drawn for Arabic with a matching Latin.
// Display: Reem Kufi for the wordmark and large headings only, a carved
// Kufic shape that suits the stone-and-bone board. Mono for clocks and
// board coordinates.
const uiFont = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ui',
  display: 'swap',
});
const displayFont = Reem_Kufi({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600'],
  variable: '--font-display',
  display: 'swap',
});
const monoFont = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Zaeer Imenet — Ancient Strategy Game',
  description: 'A 16x16 two-player strategy board game with 6 unique piece types, life cycle combat, and tactical gameplay.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#141311',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${uiFont.variable} ${displayFont.variable} ${monoFont.variable}`}>
      <head>
        <link rel="preconnect" href="https://drive.google.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://docs.google.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://www.google.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://drive.google.com" />
        <link rel="dns-prefetch" href="https://lh3.googleusercontent.com" />
      </head>
      <body>
        <SettingsProvider>
          <UserProvider>
            <ThemeProfileSync />
            <PrefsAccountSync />
            {children}
            <ThemeDecor />
            <PreviewBanner />
            <PerfOverlay />
          </UserProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}