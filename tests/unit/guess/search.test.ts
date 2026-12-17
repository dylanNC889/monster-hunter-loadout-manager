import { describe, it, expect } from 'vitest';
import type { MonsterFacts } from '../../../lib/domain/guess/types';
import { buildQuestions } from '../../../lib/domain/guess/questions';
import { searchQuestions, STARTER_IDS } from '../../../lib/domain/guess/search';

// T009 / FR-005, SC-003: every query token must be a prefix of some question token (text +
// keywords); exact token matches rank first, then category order, then catalogue order;
// an empty query offers the starters.

function monster(id: string, name: string): MonsterFacts {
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
  };
}

const questions = buildQuestions([
  monster('m-rathalos', 'Rathalos'),
  monster('m-teostra', 'Teostra'),
  monster('m-jagras', 'Great Jagras'),
]);
const ids = (query: string, limit?: number) =>
  searchQuestions(questions, query, limit).map((q) => q.id);

const FIRE = ['weak:fire', 'best:fire', 'resist:fire', 'inflicts:fireblight'];
const SIZE = [
  'size:smart-cars',
  'size:corollas',
  'size:t-rex',
  'size:minis',
  'size:teslas',
  'size:cricket-pitch',
  'size:nba-court',
  'size:boeing-737',
  'size:olympic-pool',
];

describe('STARTER_IDS', () => {
  it('is the plan.md starter set, in order', () => {
    expect(STARTER_IDS).toEqual([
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
      'size:t-rex',
    ]);
  });
});

describe('searchQuestions — empty query', () => {
  it('returns the starters in STARTER_IDS order', () => {
    expect(ids('')).toEqual([...STARTER_IDS]);
    expect(ids('   ')).toEqual([...STARTER_IDS]);
  });

  it('treats a query with no letters or digits as empty', () => {
    expect(ids('★')).toEqual([...STARTER_IDS]);
    expect(ids('?! ()')).toEqual([...STARTER_IDS]);
  });

  it('skips starters missing from the catalogue and respects the limit', () => {
    const some = questions.filter((q) => q.id !== 'type:elder-dragon');
    expect(searchQuestions(some, '').map((q) => q.id)).toEqual(STARTER_IDS.slice(1));
    expect(ids('', 3)).toEqual(STARTER_IDS.slice(0, 3));
  });
});

describe('searchQuestions — matching (every token is a word prefix)', () => {
  it('"fir" finds the fire weakness, biggest, resist and fireblight questions, and only those', () => {
    expect(ids('fir')).toEqual(FIRE);
  });

  it('"fire" finds fire weakness and fireblight, and nothing unrelated (US1 scenario 1)', () => {
    expect(ids('fire')).toEqual(FIRE);
  });

  it('every token must match: "weak fire" narrows to the fire weakness questions', () => {
    expect(ids('weak fire')).toEqual(['weak:fire', 'best:fire', 'resist:fire']);
    expect(ids('fire weak')).toEqual(['weak:fire', 'best:fire', 'resist:fire']);
  });

  it('matches on keywords as well as the text', () => {
    expect(ids('lightning')).toEqual([
      'weak:thunder',
      'best:thunder',
      'resist:thunder',
      'inflicts:thunderblight',
    ]);
    expect(ids('earplugs')).toEqual(['roar:any', 'roar:large']);
    expect(ids('scream')).toEqual(['roar:any', 'roar:large']);
    expect(ids('mr')).toEqual(['expansion:iceborne']);
    expect(ids('capture')).toEqual(['trap:pitfall', 'trap:shock']);
    expect(ids('subspecies')).toEqual(['variant:is', 'variant:has']);
  });

  it('returns [] when any token matches nothing', () => {
    expect(ids('xyzzy')).toEqual([]);
    expect(ids('fire xyzzy')).toEqual([]);
    // No wind or tremor questions exist (incomplete source data), so these find nothing.
    for (const gone of ['wind', 'windproof', 'tremor', 'quake']) expect(ids(gone)).toEqual([]);
    // A token must be a prefix of a word, not any substring of one.
    expect(ids('blight fireb')).toEqual(['inflicts:fireblight']);
    expect(ids('ireblight')).toEqual([]);
  });

  it('is case-insensitive', () => {
    expect(ids('FIRE')).toEqual(ids('fire'));
    expect(ids('Elder DRAGON')[0]).toBe('type:elder-dragon');
  });

  it('ignores punctuation and ★ in the query', () => {
    expect(ids('fire?')).toEqual(FIRE);
    expect(ids('"weak, fire!"')).toEqual(['weak:fire', 'best:fire', 'resist:fire']);
    expect(ids('(0★)')).toEqual([
      'resist:fire',
      'resist:water',
      'resist:thunder',
      'resist:ice',
      'resist:dragon',
    ]);
    expect(ids('Is it weak to fire? (2★ or more)')[0]).toBe('weak:fire');
    expect(ids('defense-down')).toEqual(['inflicts:defense-down']);
  });
});

describe('searchQuestions — ranking', () => {
  it('ranks exact token matches first: "r" puts "Does its name start with R?" first', () => {
    const res = searchQuestions(questions, 'r');
    expect(res[0]!.text).toBe('Does its name start with R?');
    expect(res.length).toBeGreaterThan(1); // roar, resist, relict, rank... still match by prefix
    expect(res.map((q) => q.id)).toContain('roar:any');
  });

  it('exact beats category order: "ice" ranks weak:ice above expansion:iceborne', () => {
    const res = ids('ice');
    expect(res.slice(0, 3)).toEqual(['weak:ice', 'best:ice', 'resist:ice']);
    expect(res).toContain('expansion:iceborne');
    expect(res.indexOf('expansion:iceborne')).toBeGreaterThan(res.indexOf('resist:ice'));
  });

  it('more exact tokens rank higher, even across categories', () => {
    // "weak to": weak:* and status:* match both tokens exactly ("Is it weak to ..."); best:*
    // matches "weak" exactly but "to" only as a prefix (of its "top" keyword), so the
    // best:* questions drop below the status ones despite the earlier category.
    expect(ids('weak to')).toEqual([
      'weak:fire',
      'weak:water',
      'weak:thunder',
      'weak:ice',
      'weak:dragon',
      'status:poison',
      'status:sleep',
      'status:paralysis',
      'status:blast',
      'status:stun',
      'best:fire',
      'best:water',
      'best:thunder',
      'best:ice',
      'best:dragon',
    ]);
    // "weak dragon": the elder-dragon type question has no "weak" word, so it drops out.
    expect(ids('weak dragon')[0]).toBe('weak:dragon');
    expect(ids('weak dragon')).not.toContain('type:elder-dragon');
  });

  it('then category order, then catalogue order', () => {
    // "dragon" is exact in type:elder-dragon (type) and the dragon weakness questions.
    expect(ids('dragon').slice(0, 4)).toEqual([
      'type:elder-dragon',
      'weak:dragon',
      'best:dragon',
      'resist:dragon',
    ]);
    // "poison": status before inflicts.
    expect(ids('poison')).toEqual(['status:poison', 'inflicts:poison']);
  });

  it('respects the limit', () => {
    expect(ids('weak', 3)).toEqual(['weak:fire', 'weak:water', 'weak:thunder']);
    expect(ids('weak', 0)).toEqual([]);
  });
});

describe('searchQuestions — the wacky questions (sizes, name trivia)', () => {
  it('"car" finds the four car comparisons in catalogue order, so "car" + Enter asks smart cars', () => {
    // Only size questions have "car", so moving size to the end of the category order changes
    // nothing here.
    expect(ids('car')).toEqual(['size:smart-cars', 'size:corollas', 'size:minis', 'size:teslas']);
    expect(ids('cars')).toEqual(ids('car'));
  });

  it('"dino", "trex", "sue", "rex" and "tyrannosaurus" find the T. rex question', () => {
    for (const query of [
      'dino',
      'dinosaur',
      'trex',
      'sue',
      'rex',
      't rex',
      'T. rex',
      'tyrannosaurus',
    ])
      expect(ids(query), query).toEqual(['size:t-rex']);
  });

  it('"fun" and "wacky" find both name-trivia questions, then all nine size questions', () => {
    // All 11 match exactly (keyword); name ranks before size, the last category.
    const wacky = ['name:punctuation', 'name:double-letter', ...SIZE];
    expect(ids('fun')).toEqual(wacky);
    expect(ids('wacky')).toEqual(wacky);
    // All 11 fit in the 12 the question picker shows.
    expect(ids('fun', 12)).toEqual(wacky);
  });

  it('"size", "long" and "compare" find exactly the nine size questions', () => {
    for (const query of ['size', 'long', 'longer', 'length', 'compare', 'metres', 'meters'])
      expect(ids(query), query).toEqual(SIZE);
  });

  it('finds each comparison by its own words', () => {
    expect(ids('toyota')).toEqual(['size:corollas']);
    expect(ids('mini')).toEqual(['size:minis']);
    expect(ids('tesla')).toEqual(['size:teslas']);
    expect(ids('sport')).toEqual(['size:cricket-pitch', 'size:nba-court']);
    expect(ids('basketball')).toEqual(['size:nba-court']);
    expect(ids('plane')).toEqual(['size:boeing-737']);
    expect(ids('737')).toEqual(['size:boeing-737']);
    expect(ids('pool')).toEqual(['size:olympic-pool']);
    expect(ids('hyphen')).toEqual(['name:punctuation']);
    expect(ids('apostrophe')).toEqual(['name:punctuation']);
    expect(ids('double')).toEqual(['name:double-letter']);
  });

  it('"big": the big-roar question, the nine sizes, then the "biggest" weakness questions', () => {
    // roar:large says "a big roar" and the sizes have the keyword "big": both exact, and roar
    // ranks before size. best:* only prefix-match "big" (their text says "biggest"), and any
    // exact match outranks a prefix match whatever the category, so they come last.
    expect(ids('big')).toEqual([
      'roar:large',
      ...SIZE,
      'best:fire',
      'best:water',
      'best:thunder',
      'best:ice',
      'best:dragon',
    ]);
    expect(ids('bigger')).toEqual(SIZE);
    expect(ids('big car')).toEqual(ids('car'));
  });

  it('"t" + Enter asks "Does its name start with T?", not the T. rex question', () => {
    // Both match "t" exactly ("Sue the T. rex" → sue, the, t, rex). Size is the last category,
    // so the letter question wins the tie.
    expect(ids('t')[0]).toBe('letter:t');
    expect(ids('t').slice(0, 2)).toEqual(['letter:t', 'size:t-rex']);
    expect(ids('r')[0]).toBe('letter:r');
  });

  it('the new words do not leak into the old searches', () => {
    expect(ids('fir')).toEqual(FIRE); // no "first" anywhere
    expect(ids('pit')[0]).toBe('trap:pitfall'); // "pitch" is a prefix match too, but later
    expect(ids('pit')).toEqual(['trap:pitfall', 'size:cricket-pitch']);
    expect(ids('name').slice(0, 3)).toEqual([
      'name:words',
      'name:punctuation',
      'name:double-letter',
    ]);
  });
});

describe('SC-003: common categories in three keystrokes + Enter', () => {
  it.each([
    ['fir', 'weak:fire'],
    ['wat', 'weak:water'],
    ['thu', 'weak:thunder'],
    ['ice', 'weak:ice'],
    ['eld', 'type:elder-dragon'],
    ['fly', 'type:flying-wyvern'],
    ['bru', 'type:brute-wyvern'],
    ['exp', 'expansion:iceborne'],
    ['poi', 'status:poison'],
    ['sle', 'status:sleep'],
    ['par', 'status:paralysis'],
    ['stu', 'status:stun'],
    ['roa', 'roar:any'],
    ['pit', 'trap:pitfall'],
    ['sho', 'trap:shock'],
    ['var', 'variant:is'],
    ['car', 'size:smart-cars'],
    ['din', 'size:t-rex'],
    ['siz', 'size:smart-cars'],
    ['dou', 'name:double-letter'],
    ['hyp', 'name:punctuation'],
    ['apo', 'name:punctuation'],
  ])('"%s" → %s first', (query, expected) => {
    expect(ids(query)[0]).toBe(expected);
  });
});
