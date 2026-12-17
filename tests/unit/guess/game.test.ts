import { describe, it, expect } from 'vitest';
import type { GameState, MonsterFacts, Question } from '../../../lib/domain/guess/types';
import { buildQuestions, questionsById } from '../../../lib/domain/guess/questions';
import { ask, giveUp, guess, newGame, remaining, restore } from '../../../lib/domain/guess/game';

// T011 / FR-002, FR-006–FR-010: new game (uniform pick via an injected random), ask once,
// guess wrong/right, give up, frozen after the end, monsters still fitting, and restoring a
// saved game (stale/foreign/unknown saves rejected). States are never mutated.

function monster(id: string, name: string, over: Partial<MonsterFacts> = {}): MonsterFacts {
  return {
    id,
    name,
    type: 'flying-wyvern',
    expansion: 'base',
    weakness: { fire: 1, water: 1, thunder: 1, ice: 1, dragon: 1 },
    statusWeakness: { poison: 1, sleep: 1, paralysis: 1, blast: 1, stun: 1 },
    inflicts: [],
    roar: 'none',
    wind: 'none',
    tremor: 'none',
    traps: { pitfall: true, shock: true },
    variantOf: null,
    sizeCm: 1000,
    ...over,
  };
}

const rathalos = monster('m-rathalos', 'Rathalos', {
  weakness: { fire: 0, water: 1, thunder: 2, ice: 1, dragon: 3 },
  inflicts: ['fireblight', 'poison'],
  roar: 'large',
});
const rathian = monster('m-rathian', 'Rathian', {
  weakness: { fire: 0, water: 1, thunder: 2, ice: 1, dragon: 3 },
  inflicts: ['fireblight', 'poison'],
  roar: 'small',
});
const teostra = monster('m-teostra', 'Teostra', {
  type: 'elder-dragon',
  weakness: { fire: 0, water: 3, thunder: 1, ice: 3, dragon: 1 },
  inflicts: ['fireblight', 'blastblight'],
  roar: 'large',
  traps: { pitfall: false, shock: false },
});
const kirin = monster('m-kirin', 'Kirin', {
  type: 'elder-dragon',
  weakness: { fire: 3, water: 2, thunder: 0, ice: 2, dragon: 1 },
  inflicts: ['thunderblight', 'paralysis'],
  traps: { pitfall: false, shock: false },
});
const jagras = monster('m-jagras', 'Great Jagras', {
  type: 'fanged-wyvern',
  weakness: { fire: 3, water: 0, thunder: 2, ice: 2, dragon: 1 },
});

const ROSTER = [rathalos, rathian, teostra, kirin, jagras];
const TITLE = 'mh-world';
const questions = buildQuestions(ROSTER);
const byId = questionsById(questions);
const q = (id: string): Question => byId.get(id)!;

/** A game with a fixed secret. */
function gameWith(secret: MonsterFacts): GameState {
  return newGame(TITLE, ROSTER, () => ROSTER.indexOf(secret) / ROSTER.length);
}

/** Deep-frozen copy so any mutation by the code under test throws. */
function frozen<T>(v: T): T {
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) frozen((v as Record<string, unknown>)[k]);
    Object.freeze(v);
  }
  return v;
}

describe('newGame (FR-002)', () => {
  it('starts an empty, playing, version-1 game for the title', () => {
    expect(newGame(TITLE, ROSTER, () => 0)).toEqual({
      version: 1,
      titleId: TITLE,
      secretId: 'm-rathalos',
      asked: [],
      guesses: [],
      status: 'playing',
    });
  });

  it('maps random() = 0 to the first monster and 0.999… to the last', () => {
    expect(newGame(TITLE, ROSTER, () => 0).secretId).toBe('m-rathalos');
    expect(newGame(TITLE, ROSTER, () => 0.9999999999).secretId).toBe('m-jagras');
    expect(newGame(TITLE, ROSTER, () => 1 - Number.EPSILON).secretId).toBe('m-jagras');
  });

  it('maps [0, 1) uniformly onto the roster: each monster gets an equal share', () => {
    const n = ROSTER.length;
    const steps = n * 1000;
    const counts = new Map<string, number>();
    for (let k = 0; k < steps; k++) {
      // Evenly spaced midpoints over [0, 1), so float rounding at bucket edges can't skew it.
      const id = newGame(TITLE, ROSTER, () => (k + 0.5) / steps).secretId;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    expect([...counts.keys()]).toEqual(ROSTER.map((m) => m.id));
    for (const c of counts.values()) expect(c).toBe(1000);
    // Bucket edges: [i/n, (i+1)/n) → monster i.
    for (let i = 0; i < n; i++) {
      expect(newGame(TITLE, ROSTER, () => i / n).secretId).toBe(ROSTER[i]!.id);
      expect(newGame(TITLE, ROSTER, () => (i + 1) / n - 1e-9).secretId).toBe(ROSTER[i]!.id);
    }
  });

  it('uses Math.random by default and always picks a roster monster', () => {
    for (let k = 0; k < 50; k++) {
      expect(ROSTER.map((m) => m.id)).toContain(newGame(TITLE, ROSTER).secretId);
    }
  });

  it('throws on an empty roster', () => {
    expect(() => newGame(TITLE, [], () => 0)).toThrow();
  });
});

describe('ask (FR-006)', () => {
  it('records the answer computed from the secret, as a new state', () => {
    const s0 = frozen(gameWith(rathalos));
    const s1 = ask(s0, q('type:flying-wyvern'), rathalos);
    expect(s1).not.toBe(s0);
    expect(s1.asked).toEqual([{ questionId: 'type:flying-wyvern', answer: true }]);
    expect(s0.asked).toEqual([]);
    const s2 = ask(s1, q('type:elder-dragon'), rathalos);
    expect(s2.asked).toEqual([
      { questionId: 'type:flying-wyvern', answer: true },
      { questionId: 'type:elder-dragon', answer: false },
    ]);
    expect(s2.status).toBe('playing');
  });

  it('does not ask the same question twice (returns the state unchanged)', () => {
    const s1 = frozen(ask(gameWith(rathalos), q('weak:dragon'), rathalos));
    expect(ask(s1, q('weak:dragon'), rathalos)).toBe(s1);
  });

  it('is frozen once the game is won or given up', () => {
    const won = frozen(guess(gameWith(rathalos), 'm-rathalos'));
    expect(ask(won, q('weak:dragon'), rathalos)).toBe(won);
    const gaveUp = frozen(giveUp(gameWith(rathalos)));
    expect(ask(gaveUp, q('weak:dragon'), rathalos)).toBe(gaveUp);
  });

  it('refuses to answer for a monster that is not the secret', () => {
    expect(() => ask(gameWith(rathalos), q('weak:dragon'), teostra)).toThrow();
  });
});

describe('guess (FR-007)', () => {
  it('records a wrong guess and keeps playing', () => {
    const s0 = frozen(gameWith(rathalos));
    const s1 = guess(s0, 'm-rathian');
    expect(s1).not.toBe(s0);
    expect(s1.guesses).toEqual(['m-rathian']);
    expect(s1.status).toBe('playing');
    expect(s0.guesses).toEqual([]);
  });

  it('wins on the secret, keeping the counts of questions and guesses', () => {
    let s = gameWith(rathalos);
    s = ask(s, q('type:elder-dragon'), rathalos);
    s = guess(s, 'm-rathian');
    s = frozen(guess(s, 'm-rathalos'));
    expect(s.status).toBe('won');
    expect(s.guesses).toEqual(['m-rathian', 'm-rathalos']);
    expect(s.asked).toHaveLength(1);
  });

  it('ignores a repeated guess', () => {
    const s1 = frozen(guess(gameWith(rathalos), 'm-rathian'));
    expect(guess(s1, 'm-rathian')).toBe(s1);
  });

  it('is frozen once the game is won or given up', () => {
    const won = frozen(guess(gameWith(rathalos), 'm-rathalos'));
    expect(guess(won, 'm-rathian')).toBe(won);
    const gaveUp = frozen(giveUp(gameWith(rathalos)));
    expect(guess(gaveUp, 'm-rathalos')).toBe(gaveUp);
  });
});

describe('giveUp (FR-008)', () => {
  it('ends a playing game as given up, as a new state', () => {
    const s0 = frozen(ask(gameWith(teostra), q('roar:any'), teostra));
    const s1 = giveUp(s0);
    expect(s1).not.toBe(s0);
    expect(s1).toEqual({ ...s0, status: 'gave-up' });
    expect(s0.status).toBe('playing');
  });

  it('leaves a finished game unchanged', () => {
    const won = frozen(guess(gameWith(teostra), 'm-teostra'));
    expect(giveUp(won)).toBe(won);
    const gaveUp = frozen(giveUp(gameWith(teostra)));
    expect(giveUp(gaveUp)).toBe(gaveUp);
  });
});

describe('remaining (FR-009)', () => {
  const names = (ms: MonsterFacts[]) => ms.map((m) => m.name);

  it('is the whole roster for a new game', () => {
    expect(remaining(ROSTER, byId, gameWith(kirin))).toEqual(ROSTER);
  });

  it('keeps only monsters consistent with every answer', () => {
    let s = gameWith(kirin);
    s = ask(s, q('type:elder-dragon'), kirin); // yes
    expect(names(remaining(ROSTER, byId, s))).toEqual(['Teostra', 'Kirin']);
    s = ask(s, q('weak:fire'), kirin); // yes (3★)
    expect(names(remaining(ROSTER, byId, s))).toEqual(['Kirin']);
  });

  it('uses "no" answers too', () => {
    const s = ask(gameWith(kirin), q('type:flying-wyvern'), kirin); // no
    expect(names(remaining(ROSTER, byId, s))).toEqual(['Teostra', 'Kirin', 'Great Jagras']);
  });

  it('excludes wrong guesses but keeps the secret once won', () => {
    let s = gameWith(rathalos);
    s = guess(s, 'm-rathian');
    expect(names(remaining(ROSTER, byId, s))).toEqual([
      'Rathalos',
      'Teostra',
      'Kirin',
      'Great Jagras',
    ]);
    s = guess(s, 'm-rathalos');
    expect(names(remaining(ROSTER, byId, s))).toContain('Rathalos');
  });

  it('always contains the secret, whatever was asked', () => {
    for (const secret of ROSTER) {
      let s = gameWith(secret);
      for (const question of questions) s = ask(s, question, secret);
      const left = remaining(ROSTER, byId, s);
      expect(
        left.map((m) => m.id),
        secret.name,
      ).toContain(secret.id);
      // With every question asked, the secret is the only one left in this roster.
      expect(left, secret.name).toEqual([secret]);
    }
  });

  it('does not mutate its inputs', () => {
    const s = frozen(ask(gameWith(kirin), q('type:elder-dragon'), kirin));
    const roster = frozen([...ROSTER]);
    expect(names(remaining(roster, byId, s))).toEqual(['Teostra', 'Kirin']);
  });
});

describe('restore (FR-010)', () => {
  function played(): GameState {
    let s = gameWith(teostra);
    s = ask(s, q('type:elder-dragon'), teostra);
    s = ask(s, q('weak:fire'), teostra);
    s = guess(s, 'm-kirin');
    return s;
  }
  const r = (saved: unknown) => restore(saved, TITLE, ROSTER, byId);
  const tweak = (patch: Record<string, unknown>) => ({ ...played(), ...patch });

  it('accepts a good save, including after a JSON round trip', () => {
    const s = played();
    expect(r(s)).toEqual(s);
    expect(r(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(r(newGame(TITLE, ROSTER, () => 0))).toEqual(newGame(TITLE, ROSTER, () => 0));
  });

  it('accepts finished games', () => {
    const won = guess(played(), 'm-teostra');
    expect(r(won)).toEqual(won);
    const gaveUp = giveUp(played());
    expect(r(gaveUp)).toEqual(gaveUp);
  });

  it('returns a clean copy (unknown extra fields dropped)', () => {
    const out = r({ ...played(), extra: 'x' });
    expect(out).toEqual(played());
    expect(out).not.toHaveProperty('extra');
  });

  it('rejects anything that is not a game object', () => {
    for (const bad of [null, undefined, 42, 'game', true, [], [played()]]) {
      expect(r(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('rejects another shape version', () => {
    expect(r(tweak({ version: 2 }))).toBeNull();
    expect(r(tweak({ version: '1' }))).toBeNull();
    const noVersion: Record<string, unknown> = { ...played() };
    delete noVersion.version;
    expect(r(noVersion)).toBeNull();
  });

  it('rejects a save for another title', () => {
    expect(r(tweak({ titleId: 'mh-rise' }))).toBeNull();
    expect(restore(played(), 'mh-rise', ROSTER, byId)).toBeNull();
  });

  it('rejects an unknown or missing secret', () => {
    expect(r(tweak({ secretId: 'm-fatalis' }))).toBeNull();
    expect(r(tweak({ secretId: 7 }))).toBeNull();
    expect(r(tweak({ secretId: undefined }))).toBeNull();
  });

  it('rejects an unknown question id', () => {
    expect(r(tweak({ asked: [{ questionId: 'habitat:wildspire', answer: true }] }))).toBeNull();
  });

  it('rejects malformed arrays', () => {
    expect(r(tweak({ asked: 'type:elder-dragon' }))).toBeNull();
    expect(r(tweak({ asked: undefined }))).toBeNull();
    expect(r(tweak({ asked: [null] }))).toBeNull();
    expect(r(tweak({ asked: ['type:elder-dragon'] }))).toBeNull();
    expect(r(tweak({ asked: [{ questionId: 'type:elder-dragon' }] }))).toBeNull();
    expect(r(tweak({ asked: [{ questionId: 'type:elder-dragon', answer: 'yes' }] }))).toBeNull();
    expect(r(tweak({ guesses: 'm-kirin' }))).toBeNull();
    expect(r(tweak({ guesses: undefined }))).toBeNull();
    expect(r(tweak({ guesses: [42] }))).toBeNull();
  });

  it('rejects a bad status', () => {
    expect(r(tweak({ status: 'lost' }))).toBeNull();
    expect(r(tweak({ status: undefined }))).toBeNull();
  });

  it('rejects saves that could not have been played: repeats, unknown guesses, wrong answers', () => {
    const s = played();
    expect(r({ ...s, asked: [...s.asked, s.asked[0]] })).toBeNull(); // asked twice
    expect(r({ ...s, guesses: ['m-kirin', 'm-kirin'] })).toBeNull(); // guessed twice
    expect(r({ ...s, guesses: ['m-fatalis'] })).toBeNull(); // not in the roster
    // An answer the current data contradicts (e.g. saved against older data): stale.
    expect(r({ ...s, asked: [{ questionId: 'type:elder-dragon', answer: false }] })).toBeNull();
  });

  it('rejects a status that disagrees with the guesses', () => {
    const s = played();
    expect(r({ ...s, status: 'won' })).toBeNull(); // secret never guessed
    expect(r({ ...s, guesses: ['m-teostra'], status: 'playing' })).toBeNull();
    expect(r({ ...s, guesses: ['m-teostra', 'm-kirin'], status: 'won' })).toBeNull();
  });
});
