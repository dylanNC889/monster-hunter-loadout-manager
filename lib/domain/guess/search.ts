// Type-to-find search over the question catalogue (Feature 004, FR-005, SC-003), as
// specs/004-guess-the-monster/plan.md "Search". Pure.

import type { Question } from './types';
import { QUESTION_CATEGORIES } from './questions';

/** Offered, in this order, when the query is empty (broad questions to start with). */
export const STARTER_IDS: readonly string[] = [
  'type:elder-dragon',
  'type:flying-wyvern',
  'type:brute-wyvern',
  'expansion:iceborne',
  'weak:fire',
  'weak:water',
  'weak:thunder',
  'weak:ice',
  'weak:dragon',
  'roar:any',
  'variant:is',
  'size:t-rex', // so players discover the size questions
];

/** Lower-cased words: split on anything that isn't a letter or digit (so ★, ?, - drop out). */
function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 0);
}

/**
 * Questions matching `query`: every query token must be a prefix of some word of the
 * question's text or keywords. Ranked by how many query tokens equal a word exactly
 * (more first), then category order, then catalogue order. A query with no words gives
 * the starters (those present in `questions`), in STARTER_IDS order. At most `limit`.
 */
export function searchQuestions(
  questions: readonly Question[],
  query: string,
  limit = Infinity,
): Question[] {
  const max = Math.max(0, limit);
  const terms = tokenize(query);
  if (terms.length === 0) {
    const byId = new Map(questions.map((q) => [q.id, q]));
    return STARTER_IDS.flatMap((id) => {
      const q = byId.get(id);
      return q ? [q] : [];
    }).slice(0, max);
  }

  const hits: { question: Question; exact: number; category: number; index: number }[] = [];
  questions.forEach((question, index) => {
    const words = tokenize([question.text, ...question.keywords].join(' '));
    let exact = 0;
    for (const term of terms) {
      if (!words.some((w) => w.startsWith(term))) return;
      if (words.includes(term)) exact++;
    }
    hits.push({ question, exact, category: QUESTION_CATEGORIES.indexOf(question.category), index });
  });

  hits.sort((a, b) => b.exact - a.exact || a.category - b.category || a.index - b.index);
  return hits.slice(0, max).map((h) => h.question);
}
