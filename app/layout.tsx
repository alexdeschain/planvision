import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Planus - AI Floor Plan Visualizer',
  description: 'Transform 2D floor plans into 3D visualizations with AI',
  keywords: ['floor plan', '3D visualization', 'AI', 'interior design', 'architecture'],
  authors: [{ name: 'Planus Team' }],
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
          {children}
        </main>
      </body>
    </html>
  );
}
