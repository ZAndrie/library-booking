import type { Metadata, Viewport } from 'next';
import './globals.css';
import ToastProvider from '@/frontend/components/ToastProvider';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#8B1515',
};

export const metadata: Metadata = {
  title: 'Cor Jesu College Library — Room & Laptop Booking',
  description:
    'Cor Jesu College Learning Information and Resource Center room reservations and laptop borrowing.',
  icons: {
    icon: '/cjc-logo.png',
    apple: '/cjc-logo.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7F7F8] font-sans antialiased text-slate-900 selection:bg-[#8B1515] selection:text-white">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
