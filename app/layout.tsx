import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { getCurrentUser } from '../lib/auth/session';

export const metadata: Metadata = {
  title: 'Monster Hunter Loadout Manager',
  description: 'Build, validate, save, and share Monster Hunter loadouts.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link href="/" className="brand">
            MH Loadout Manager
          </Link>
          <nav>
            <Link href="/build">Builder</Link>
            {user ? (
              <>
                <Link href="/loadouts">My Loadouts</Link>
                <form action="/auth/sign-out" method="post" className="inline-form">
                  <button className="linklike" type="submit">
                    Sign out
                  </button>
                </form>
              </>
            ) : (
              <Link href="/auth/sign-in">Sign in</Link>
            )}
          </nav>
        </header>
        <main className="site-main">{children}</main>
      </body>
    </html>
  );
}
