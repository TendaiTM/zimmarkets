// app/layout.tsx
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { Toaster } from 'react-hot-toast';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'ZimMarket - Zimbabwe\'s Largest Marketplace',
  description: 'Buy, sell, and auction items across Zimbabwe. Secure payments with EcoCash, OneMoney & Telecash.',
  keywords: ['Zimbabwe', 'marketplace', 'auctions', 'buy and sell', 'EcoCash', 'mobile money'],
  authors: [{ name: 'ZimMarket' }]
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.ico" />
        <meta name="theme-color" content="#3b82f6" />
      </head>
      <body className={`${inter.className} bg-gray-50`}>
        <AuthProvider>
          <main>
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}