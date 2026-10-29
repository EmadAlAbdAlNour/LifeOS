import type { Metadata } from 'next';
import './globals.css';

import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: 'Life OS',
  description: 'Private, unified personal life-management operating system',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
