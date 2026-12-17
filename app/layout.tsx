import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { ActiveTitleProvider } from '../lib/data/title-context';
import { TitleSelector } from '../components/app-shell/TitleSelector';

export const metadata: Metadata = {
  title: 'Monster Hunter Loadout Manager',
  description: 'Build, validate, save, and share Monster Hunter loadouts.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ActiveTitleProvider>
          <header className="site-header">
            <Link href="/" className="brand">
              MH Loadout Manager
            </Link>
            <nav>
              <TitleSelector />
              <Link href="/build">Builder</Link>
              <Link href="/loadouts">My Loadouts</Link>
              <Link href="/plan">Planner</Link>
              <Link href="/guides">Guides</Link>
              <Link href="/guess">Guess</Link>
            </nav>
          </header>
          <main className="site-main">{children}</main>
        </ActiveTitleProvider>
      </body>
    </html>
  );
}
