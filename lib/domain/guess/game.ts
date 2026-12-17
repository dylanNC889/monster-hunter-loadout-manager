// Game rules for Guess the Monster (Feature 004, FR-002, FR-006–FR-010), as
// specs/004-guess-the-monster/plan.md "Game". Pure and immutable: every function returns a
// new state, or the same state object when the move is not allowed. Storage is the UI's
// job; `restore` only validates a value it read back.

import type { AskedQuestion, GameState, GameStatus, MonsterFacts, Question } from './types';

const STATUSES: readonly GameStatus[] = ['playing', 'won', 'gave-up'];

/** A new game with a secret picked uniformly at random: `random()` in [0, 1) → roster index. */
export function newGame(
  titleId: string,
  monsters: readonly MonsterFacts[],
  random: () => number = Math.random,
): GameState {
  const n = monsters.length;
  if (n === 0) throw new Error('newGame: the roster is empty');
  const r = random();
  const i = Number.isFinite(r) ? Math.min(n - 1, Math.max(0, Math.floor(r * n))) : 0;
  return {
    version: 1,
    titleId,
    secretId: monsters[i]!.id,
    asked: [],
    guesses: [],
    status: 'playing',
  };
}

/**
 * Asks `question` about `secret` (the monster whose id is `state.secretId`) and records
 * the answer. Unchanged if the game is over or the question was already asked (FR-006).
 * Throws if `secret` is not the game's secret: answering about another monster would be a
 * wrong answer, never a valid move.
 */
export function ask(state: GameState, question: Question, secret: MonsterFacts): GameState {
  if (secret.id !== state.secretId) {
    throw new Error(`ask: ${secret.id} is not this game's secret`);
  }
  if (state.status !== 'playing') return state;
  if (state.asked.some((a) => a.questionId === question.id)) return state;
  return {
    ...state,
    asked: [...state.asked, { questionId: question.id, answer: question.answer(secret) }],
  };
}

/** Records a guess; the secret wins. Unchanged if the game is over or it was already guessed. */
export function guess(state: GameState, monsterId: string): GameState {
  if (state.status !== 'playing') return state;
  if (state.guesses.includes(monsterId)) return state;
  return {
    ...state,
    guesses: [...state.guesses, monsterId],
    status: monsterId === state.secretId ? 'won' : 'playing',
  };
}

/** Ends a game in progress (FR-008); a finished game is unchanged. */
export function giveUp(state: GameState): GameState {
  return state.status === 'playing' ? { ...state, status: 'gave-up' } : state;
}

/**
 * Monsters still consistent with the game (FR-009): every asked question gives the recorded
 * answer, and they were not guessed wrongly. Asked ids missing from `questionsById` are
 * skipped (`restore` never lets them in).
 */
export function remaining(
  monsters: readonly MonsterFacts[],
  questionsById: ReadonlyMap<string, Question>,
  state: GameState,
): MonsterFacts[] {
  const wrong = new Set(state.guesses.filter((id) => id !== state.secretId));
  const checks = state.asked.flatMap((a) => {
    const question = questionsById.get(a.questionId);
    return question ? [{ question, answer: a.answer }] : [];
  });
  return monsters.filter(
    (m) =>
      !wrong.has(m.id) && checks.every(({ question, answer }) => question.answer(m) === answer),
  );
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * A saved game, validated against the current title and data (FR-010), or null to start
 * afresh. Accepted only if it is a version-1 game for `titleId` whose secret is in the
 * roster, whose asked questions all exist, are not repeated and still get the recorded
 * answer for the secret (so a save from older data is discarded), whose guesses are
 * distinct roster ids, and whose status agrees with the guesses (won ⇔ the last guess is
 * the secret). Returns a clean copy holding only the GameState fields.
 */
export function restore(
  saved: unknown,
  titleId: string,
  monsters: readonly MonsterFacts[],
  questionsById: ReadonlyMap<string, Question>,
): GameState | null {
  if (!isRecord(saved)) return null;
  const { version, secretId, asked, guesses, status } = saved;
  if (version !== 1 || saved.titleId !== titleId) return null;
  if (typeof status !== 'string' || !STATUSES.includes(status as GameStatus)) return null;
  const secret = monsters.find((m) => m.id === secretId);
  if (!secret) return null;
  if (!Array.isArray(asked) || !Array.isArray(guesses)) return null;

  const outAsked: AskedQuestion[] = [];
  for (const a of asked as unknown[]) {
    if (!isRecord(a) || typeof a.questionId !== 'string' || typeof a.answer !== 'boolean') {
      return null;
    }
    const { questionId, answer } = a;
    const question = questionsById.get(questionId);
    if (!question || question.answer(secret) !== answer) return null;
    if (outAsked.some((x) => x.questionId === questionId)) return null;
    outAsked.push({ questionId, answer });
  }

  const rosterIds = new Set(monsters.map((m) => m.id));
  const outGuesses: string[] = [];
  for (const g of guesses as unknown[]) {
    if (typeof g !== 'string' || !rosterIds.has(g) || outGuesses.includes(g)) return null;
    outGuesses.push(g);
  }

  const secretAt = outGuesses.indexOf(secret.id);
  const won = secretAt !== -1 && secretAt === outGuesses.length - 1;
  if (status === 'won' ? !won : secretAt !== -1) return null;

  return {
    version: 1,
    titleId,
    secretId: secret.id,
    asked: outAsked,
    guesses: outGuesses,
    status: status as GameStatus,
  };
}
