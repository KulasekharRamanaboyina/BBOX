import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '5MC BBOX — 5M Collective',
  description: '5M Collective — Official Team Communication, Decisions & Document Management',
  icons: {
    icon: '/5m-collective-logo.png',
    apple: '/5m-collective-logo.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#070B14] text-slate-100 min-h-screen selection:bg-amber-500 selection:text-slate-950 font-sans">
        {children}
      </body>
    </html>
  );
}
