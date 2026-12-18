import type { Metadata } from 'next';
import { Inter, Outfit } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const dynamic = 'force-dynamic';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ProposeAI — Turn Messy Notes into $5k+ B2B Client Proposals',
  description:
    'AI-powered structured proposal generator using OpenAI Structured Outputs and Puppeteer PDF rendering. Close freelance and agency deals faster.',
  keywords: [
    'AI proposal generator',
    'B2B proposal software',
    'OpenAI structured outputs',
    'Puppeteer PDF generator',
    'freelance proposal generator',
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en" className={`${inter.variable} ${outfit.variable}`}>
        <body className="min-h-screen bg-slate-50 text-slate-900 flex flex-col antialiased bg-dot-pattern selection:bg-blue-600 selection:text-white">
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </body>
      </html>
    </ClerkProvider>
  );
}
