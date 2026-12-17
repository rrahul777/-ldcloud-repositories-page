import { Manrope } from 'next/font/google';
import '@/styles/tokens.css';
import '@/styles/globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['200', '300', '400', '500', '600', '700', '800'],
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata = {
  title: 'LD Cloud — Repositories Catalog',
  description:
    'Standalone public Linux package mirror catalog served over HTTP, HTTPS, and rsync.',
  icons: {
    icon: '/logo1.png',
    shortcut: '/logo1.png',
    apple: '/logo1.png',
  },
};

export const viewport = {
  themeColor: '#07111e',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={manrope.variable}>
      <body>{children}</body>
    </html>
  );
}
