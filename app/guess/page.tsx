// Guess the Monster (Feature 004). Code-split: this route segment is the ONLY place that
// imports the monsters bundle (via lib/data/monsters), so other sections never load it (SC-004).

import { GuessGame } from '../../components/guess/GuessGame';

export const metadata = {
  title: 'Guess the Monster',
};

export default function GuessPage() {
  return (
    <section>
      <h1>Guess the Monster</h1>
      <p className="muted small">
        A large monster has been picked in secret. Ask yes/no questions to narrow it down, then
        guess its name. Type a word to find questions, for example &ldquo;fire&rdquo;,
        &ldquo;elder&rdquo; or &ldquo;trap&rdquo;, or try &ldquo;car&rdquo; or &ldquo;wacky&rdquo;
        to compare its size with everyday things.
      </p>
      <GuessGame />
    </section>
  );
}
