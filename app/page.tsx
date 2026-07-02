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
        Runs on a <strong>sample</strong> Monster Hunter World dataset. Save builds to your browser
        and share them with a link — no account needed.
      </p>
      <p>
        <Link className="cta" href="/build">
          Open the Builder →
        </Link>
      </p>
    </section>
  );
}
