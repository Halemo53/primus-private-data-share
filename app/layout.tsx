import type { Metadata } from 'next';
import { Bricolage_Grotesque, DM_Sans, IBM_Plex_Mono } from 'next/font/google';
import { AppProvider } from '@/components/AppProvider';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import './globals.css';

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-bricolage-grotesque',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Primus Private Data Share',
  description:
    'Privacy-preserving peer-to-peer data sharing marketplace using AES-256-GCM/RSA-OAEP encryption simulation and Primus zkTLS payment verification.',
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/favicon.svg',
  },
  openGraph: {
    title: 'Primus Private Data Share',
    description:
      'Privacy-preserving peer-to-peer data sharing marketplace using AES-256-GCM/RSA-OAEP encryption simulation and Primus zkTLS payment verification.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Primus Private Data Share',
    description:
      'Privacy-preserving peer-to-peer data sharing marketplace using AES-256-GCM/RSA-OAEP encryption simulation and Primus zkTLS payment verification.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${bricolageGrotesque.variable} ${dmSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-[#f7f8fa] text-slate-900" suppressHydrationWarning>
        <AppProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </AppProvider>
      </body>
    </html>
  );
}
