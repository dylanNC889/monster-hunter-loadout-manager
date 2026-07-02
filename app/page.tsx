import Link from 'next/link';

export default function HomePage() {
  return (
    <section className="intro">
      <h1>Monster Hunter Loadout Manager</h1>
      <p>
        Assemble a loadout — weapon, armor, decorations, and a charm — and see your active
        skills, set bonuses, and build validity update instantly.
      </p>
      <p className="muted">
        This is an early build running on a small <strong>sample</strong> Monster Hunter World
        dataset. Accounts, saving, and sharing are coming next.
      </p>
      <p>
        <Link className="cta" href="/build">
          Open the Builder →
        </Link>
      </p>
    </section>
  );
}
