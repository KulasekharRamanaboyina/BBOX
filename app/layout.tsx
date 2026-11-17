import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BBOX 2.0 — Business Box',
  description: 'Enterprise Official Team Communication, Decisions & Document Management',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#0B0F19] text-slate-100 min-h-screen selection:bg-blue-600 selection:text-white">
        {children}
      </body>
    </html>
  );
}
