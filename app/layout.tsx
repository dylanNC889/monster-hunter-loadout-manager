import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Monster Hunter Loadout Manager',
  description: 'Build, validate, save, and share Monster Hunter loadouts.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link href="/" className="brand">
            MH Loadout Manager
          </Link>
          <nav>
            <Link href="/build">Builder</Link>
            <Link href="/loadouts">My Loadouts</Link>
          </nav>
        </header>
        <main className="site-main">{children}</main>
      </body>
    </html>
  );
}
