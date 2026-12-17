import { describe, it, expect } from 'vitest';
import {
  AILMENTS,
  ELEMENTS,
  MONSTER_TYPES,
  STATUSES,
  type MonsterFacts,
  type Question,
} from '../../../lib/domain/guess/types';
import {
  buildQuestions,
  questionsById,
  QUESTION_CATEGORIES,
  SIZE_REFERENCES,
} from '../../../lib/domain/guess/questions';

// T007 / FR-003, FR-004: the question catalogue of plan.md ("Question catalogue"), checked
// row by row on hand-built facts. The facts are made up to hit each rule's edges; they are
// not the real game data (bundle.test.ts covers that).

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
  statusWeakness: { poison: 1, sleep: 2, paralysis: 2, blast: 1, stun: 3 },
  inflicts: ['fireblight', 'poison'],
  roar: 'large',
  wind: 'large',
});
const rathian = monster('m-rathian', 'Rathian', { roar: 'small', inflicts: ['poison'] });
const pinkRathian = monster('m-pink-rathian', 'Pink Rathian', { variantOf: 'm-rathian' });
// Biggest-weakness tie (water = ice = 3); an elder with no traps and an extreme roar.
const teostra = monster('m-teostra', 'Teostra', {
  type: 'elder-dragon',
  weakness: { fire: 0, water: 3, thunder: 1, ice: 3, dragon: 1 },
  inflicts: ['fireblight', 'blastblight'],
  roar: 'extreme',
  traps: { pitfall: false, shock: false },
});
const velkhana = monster('m-velkhana', 'Velkhana', { type: 'elder-dragon', expansion: 'iceborne' });
// Every element 0★: no element is its "biggest weakness".
const kulu = monster('m-kulu', 'Kulu-Ya-Ku', {
  type: 'bird-wyvern',
  weakness: { fire: 0, water: 0, thunder: 0, ice: 0, dragon: 0 },
  wind: 'small',
  tremor: 'small',
  traps: { pitfall: true, shock: false },
});
const anjanath = monster('m-anjanath', 'Anjanath', { type: 'brute-wyvern' });
const jagras = monster('m-jagras', 'Great Jagras', { type: 'fanged-wyvern' });

const ROSTER = [rathalos, rathian, pinkRathian, teostra, velkhana, kulu, anjanath, jagras];
const questions = buildQuestions(ROSTER);
const byId = questionsById(questions);

function q(id: string): Question {
  const found = byId.get(id);
  if (!found) throw new Error(`no question ${id}`);
  return found;
}

/** plan.md "Size questions": id, text, exact cut-off in metres, and that cut-off in cm. */
const SIZES: [id: string, text: string, metres: number, cm: number][] = [
  ['size:smart-cars', 'Is it longer than 3 smart cars end to end? (8.1 m)', 8.085, 808.5],
  ['size:corollas', 'Is it longer than 2 Toyota Corollas end to end? (9.3 m)', 9.26, 926],
  ['size:t-rex', 'Is it longer than Sue the T. rex? (12.3 m)', 12.3, 1230],
  ['size:minis', 'Is it longer than 4 MINI Coopers end to end? (15.5 m)', 15.504, 1550.4],
  ['size:teslas', 'Is it longer than 4 Tesla Model 3s end to end? (18.9 m)', 18.88, 1888],
  ['size:cricket-pitch', 'Is it longer than a cricket pitch? (20.1 m)', 20.12, 2012],
  ['size:nba-court', 'Is it longer than an NBA basketball court? (28.7 m)', 28.65, 2865],
  ['size:boeing-737', 'Is it longer than a Boeing 737-800 jet? (39.5 m)', 39.5, 3950],
  ['size:olympic-pool', 'Is it longer than an Olympic swimming pool? (50 m)', 50, 5000],
];

const EXPECTED: [id: string, category: string, text: string][] = [
  ['type:flying-wyvern', 'type', 'Is it a Flying Wyvern?'],
  ['type:elder-dragon', 'type', 'Is it an Elder Dragon?'],
  ['type:brute-wyvern', 'type', 'Is it a Brute Wyvern?'],
  ['type:fanged-wyvern', 'type', 'Is it a Fanged Wyvern?'],
  ['type:bird-wyvern', 'type', 'Is it a Bird Wyvern?'],
  ['type:piscine-wyvern', 'type', 'Is it a Piscine Wyvern?'],
  ['type:fanged-beast', 'type', 'Is it a Fanged Beast?'],
  ['type:relict', 'type', 'Is it a Relict?'],
  ['expansion:iceborne', 'expansion', 'Is it from Iceborne?'],
  ['weak:fire', 'weakness', 'Is it weak to fire? (2★ or more)'],
  ['weak:water', 'weakness', 'Is it weak to water? (2★ or more)'],
  ['weak:thunder', 'weakness', 'Is it weak to thunder? (2★ or more)'],
  ['weak:ice', 'weakness', 'Is it weak to ice? (2★ or more)'],
  ['weak:dragon', 'weakness', 'Is it weak to dragon? (2★ or more)'],
  ['best:fire', 'weakness', 'Is fire its biggest elemental weakness?'],
  ['best:water', 'weakness', 'Is water its biggest elemental weakness?'],
  ['best:thunder', 'weakness', 'Is thunder its biggest elemental weakness?'],
  ['best:ice', 'weakness', 'Is ice its biggest elemental weakness?'],
  ['best:dragon', 'weakness', 'Is dragon its biggest elemental weakness?'],
  ['resist:fire', 'weakness', 'Does fire barely hurt it? (0★)'],
  ['resist:water', 'weakness', 'Does water barely hurt it? (0★)'],
  ['resist:thunder', 'weakness', 'Does thunder barely hurt it? (0★)'],
  ['resist:ice', 'weakness', 'Does ice barely hurt it? (0★)'],
  ['resist:dragon', 'weakness', 'Does dragon barely hurt it? (0★)'],
  ['status:poison', 'status', 'Is it weak to poison? (2★ or more)'],
  ['status:sleep', 'status', 'Is it weak to sleep? (2★ or more)'],
  ['status:paralysis', 'status', 'Is it weak to paralysis? (2★ or more)'],
  ['status:blast', 'status', 'Is it weak to blast? (2★ or more)'],
  ['status:stun', 'status', 'Is it easy to stun (KO)? (2★ or more)'],
  ['inflicts:fireblight', 'inflicts', 'Can it inflict fireblight?'],
  ['inflicts:waterblight', 'inflicts', 'Can it inflict waterblight?'],
  ['inflicts:thunderblight', 'inflicts', 'Can it inflict thunderblight?'],
  ['inflicts:iceblight', 'inflicts', 'Can it inflict iceblight?'],
  ['inflicts:dragonblight', 'inflicts', 'Can it inflict dragonblight?'],
  ['inflicts:blastblight', 'inflicts', 'Can it inflict blastblight?'],
  ['inflicts:poison', 'inflicts', 'Can it poison you?'],
  ['inflicts:sleep', 'inflicts', 'Can it put you to sleep?'],
  ['inflicts:paralysis', 'inflicts', 'Can it paralyze you?'],
  ['inflicts:bleed', 'inflicts', 'Can it make you bleed?'],
  ['inflicts:stun', 'inflicts', 'Can it stun you?'],
  ['inflicts:mud', 'inflicts', 'Can it cover you in mud?'],
  ['inflicts:effluvia', 'inflicts', 'Can it inflict effluvial buildup?'],
  ['inflicts:defense-down', 'inflicts', 'Can it lower your defense (defense down)?'],
  ['roar:any', 'roar', 'Can it roar?'],
  ['roar:large', 'roar', 'Does it have a big roar? (large)'],
  ['trap:pitfall', 'traps', 'Can it be caught in a pitfall trap?'],
  ['trap:shock', 'traps', 'Does a shock trap work on it?'],
  ['variant:is', 'variant', 'Is it a variant or subspecies of another monster?'],
  ['variant:has', 'variant', 'Does it have a variant or subspecies?'],
  ['name:words', 'name', 'Is its name more than one word?'],
  // The fixed name questions come before the letters, so a search for "name" (12 shown) still
  // offers them ahead of a long run of letters.
  ['name:punctuation', 'name', 'Does its name have a hyphen or an apostrophe?'],
  ['name:double-letter', 'name', 'Does its name have a double letter, like the rr in Barroth?'],
  // Only letters some roster name starts with: Anjanath, Great Jagras, Kulu-Ya-Ku,
  // Pink Rathian, Rathalos/Rathian (one question), Teostra, Velkhana.
  ['letter:a', 'name', 'Does its name start with A?'],
  ['letter:g', 'name', 'Does its name start with G?'],
  ['letter:k', 'name', 'Does its name start with K?'],
  ['letter:p', 'name', 'Does its name start with P?'],
  ['letter:r', 'name', 'Does its name start with R?'],
  ['letter:t', 'name', 'Does its name start with T?'],
  ['letter:v', 'name', 'Does its name start with V?'],
  // Size last: its text "Sue the T. rex" has the word "t", and "t" + Enter should still ask
  // "Does its name start with T?" (search ranks ties by category order).
  ...SIZES.map(([id, text]): [string, string, string] => [id, 'size', text]),
];

describe('buildQuestions — the catalogue', () => {
  it('has exactly the plan.md ids, categories and texts, in catalogue order', () => {
    expect(questions.map((x) => [x.id, x.category, x.text])).toEqual(EXPECTED);
  });

  it('lists categories in the ranking order of plan.md', () => {
    expect(QUESTION_CATEGORIES).toEqual([
      'type',
      'expansion',
      'weakness',
      'status',
      'inflicts',
      'roar',
      'traps',
      'variant',
      'name',
      'size',
    ]);
    const order = questions.map((x) => QUESTION_CATEGORIES.indexOf(x.category));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('has one type question per monster type, with a/an by the first letter', () => {
    expect(questions.filter((x) => x.category === 'type')).toHaveLength(MONSTER_TYPES.length);
    expect(q('type:elder-dragon').text).toBe('Is it an Elder Dragon?');
    expect(q('type:flying-wyvern').text).toBe('Is it a Flying Wyvern?');
  });

  it('has unique ids, and questionsById finds every question by id', () => {
    expect(new Set(questions.map((x) => x.id)).size).toBe(questions.length);
    expect(byId.size).toBe(questions.length);
    for (const x of questions) expect(byId.get(x.id)).toBe(x);
    expect(byId.get('letter:b')).toBeUndefined();
  });

  it('builds letter questions only for letters a roster name starts with', () => {
    const letters = questions.filter((x) => x.id.startsWith('letter:')).map((x) => x.id);
    expect(letters).toEqual(['a', 'g', 'k', 'p', 'r', 't', 'v'].map((l) => `letter:${l}`));
    // Every letter question is in the 'name' category, with the letter upper-cased in the text.
    expect(q('letter:k').category).toBe('name');
    expect(q('letter:k').text).toBe('Does its name start with K?');
  });

  it('builds the nine size questions from SIZE_REFERENCES, in plan.md order', () => {
    expect(SIZE_REFERENCES.map((r) => [`size:${r.id}`, r.text, r.metres])).toEqual(
      SIZES.map(([id, text, metres]) => [id, text, metres]),
    );
    expect(questions.filter((x) => x.category === 'size').map((x) => x.id)).toEqual(
      SIZES.map(([id]) => id),
    );
    // Cut-offs only grow, so "Yes" to a longer comparison means "Yes" to every shorter one.
    const metres = SIZE_REFERENCES.map((r) => r.metres);
    expect(metres).toEqual([...metres].sort((a, b) => a - b));
    expect(new Set(metres).size).toBe(metres.length);
  });

  it('size texts end with the cut-off to one decimal', () => {
    for (const r of SIZE_REFERENCES) {
      const shown = /\((\d+(?:\.\d)?) m\)$/.exec(r.text);
      expect(shown, r.id).not.toBeNull();
      expect(Number(shown![1]), r.id).toBe(Math.round(r.metres * 10) / 10);
    }
  });

  it('builds no letter questions for an empty roster, but keeps the fixed catalogue', () => {
    const empty = buildQuestions([]);
    expect(empty.some((x) => x.id.startsWith('letter:'))).toBe(false);
    expect(empty.map((x) => x.id)).toEqual(
      EXPECTED.map(([id]) => id).filter((id) => !id.startsWith('letter:')),
    );
  });
});

describe('buildQuestions — keywords (plan.md "Keywords widen the search")', () => {
  const has = (id: string, words: string[]) => {
    for (const w of words) expect(q(id).keywords, `${id} keywords`).toContain(w);
  };

  it('weakness questions carry the weakness words and element synonyms', () => {
    const common = ['element', 'elemental', 'weakness', 'weak', 'stars'];
    for (const el of ELEMENTS) {
      for (const kind of ['weak', 'best', 'resist']) has(`${kind}:${el}`, common);
    }
    for (const kind of ['weak', 'best', 'resist']) {
      has(`${kind}:fire`, ['flame', 'burn']);
      has(`${kind}:water`, ['aqua']);
      has(`${kind}:thunder`, ['lightning', 'electric']);
      has(`${kind}:ice`, ['cold', 'frost']);
    }
  });

  it('other categories carry their words', () => {
    for (const a of AILMENTS)
      has(`inflicts:${a}`, ['ailment', 'blight', 'status', 'inflict', 'cause']);
    has('roar:any', ['earplugs', 'scream']);
    has('roar:large', ['earplugs', 'scream']);
    has('trap:pitfall', ['trap', 'capture']);
    has('trap:shock', ['trap', 'capture']);
    for (const t of MONSTER_TYPES) has(`type:${t}`, ['type', 'class', 'species', 'ecology']);
    has('expansion:iceborne', ['expansion', 'dlc', 'base', 'master', 'rank', 'mr']);
    has('variant:is', ['subspecies', 'variant', 'deviant', 'species']);
    has('variant:has', ['subspecies', 'variant', 'deviant', 'species']);
    has('name:words', ['name', 'letter', 'starts', 'begins']);
    has('letter:r', ['name', 'letter', 'starts', 'begins']);
    // Not "first": it would make "fir" match every name question.
    for (const x of questions) expect(x.keywords, x.id).not.toContain('first');
  });

  it('size questions carry the size words plus their own', () => {
    const common = [
      'size',
      'big',
      'bigger',
      'long',
      'longer',
      'length',
      'compare',
      'metres',
      'meters',
      'fun',
      'wacky',
    ];
    const own: Record<string, string[]> = {
      'size:smart-cars': ['car', 'cars', 'smart', 'fortwo'],
      'size:corollas': ['car', 'cars', 'toyota', 'corolla'],
      'size:t-rex': ['dinosaur', 'dino', 'trex', 'rex', 'tyrannosaurus', 'sue'],
      'size:minis': ['car', 'cars', 'mini', 'cooper'],
      'size:teslas': ['car', 'cars', 'tesla', 'model'],
      'size:cricket-pitch': ['cricket', 'pitch', 'sport'],
      'size:nba-court': ['basketball', 'court', 'nba', 'sport'],
      'size:boeing-737': ['plane', 'jet', 'aeroplane', 'airplane', 'aircraft', 'boeing', '737'],
      'size:olympic-pool': ['swimming', 'pool', 'olympic'],
    };
    for (const [id] of SIZES) expect(q(id).keywords, id).toEqual([...common, ...own[id]!]);
    for (const r of SIZE_REFERENCES) expect(r.keywords, r.id).toEqual(own[`size:${r.id}`]);
  });

  it('the two name-trivia questions carry the name words plus their own', () => {
    const name = ['name', 'letter', 'starts', 'begins'];
    expect(q('name:punctuation').keywords).toEqual([
      ...name,
      ...['hyphen', 'dash', 'apostrophe', 'punctuation', 'fun', 'wacky'],
    ]);
    expect(q('name:double-letter').keywords).toEqual([
      ...name,
      ...['double', 'letters', 'spelling', 'fun', 'wacky'],
    ]);
  });

  it('keywords are lower-case single words', () => {
    for (const x of questions) {
      for (const k of x.keywords) expect(k, `${x.id}: "${k}"`).toMatch(/^[a-z0-9]+$/);
    }
  });
});

describe('buildQuestions — answers', () => {
  it('type: the monster type, exactly', () => {
    expect(q('type:flying-wyvern').answer(rathalos)).toBe(true);
    expect(q('type:elder-dragon').answer(rathalos)).toBe(false);
    expect(q('type:elder-dragon').answer(teostra)).toBe(true);
    expect(q('type:bird-wyvern').answer(kulu)).toBe(true);
    for (const m of ROSTER) {
      const yes = MONSTER_TYPES.filter((t) => q(`type:${t}`).answer(m));
      expect(yes, m.name).toEqual([m.type]);
    }
  });

  it('expansion:iceborne', () => {
    expect(q('expansion:iceborne').answer(velkhana)).toBe(true);
    expect(q('expansion:iceborne').answer(rathalos)).toBe(false);
  });

  it('weak:<el> is 2★ or more', () => {
    expect(q('weak:dragon').answer(rathalos)).toBe(true); // 3
    expect(q('weak:thunder').answer(rathalos)).toBe(true); // 2
    expect(q('weak:water').answer(rathalos)).toBe(false); // 1
    expect(q('weak:fire').answer(rathalos)).toBe(false); // 0
  });

  it('best:<el> is the strictly-highest element, or each of a tie', () => {
    const best = (m: MonsterFacts) => ELEMENTS.filter((el) => q(`best:${el}`).answer(m));
    expect(best(rathalos)).toEqual(['dragon']);
    expect(best(teostra)).toEqual(['water', 'ice']); // 3 = 3: yes for both
    // All-1★ monster: a five-way tie, so every element is "biggest".
    expect(best(anjanath)).toEqual([...ELEMENTS]);
  });

  it('best:<el> is never yes when every element is 0★', () => {
    for (const el of ELEMENTS) expect(q(`best:${el}`).answer(kulu), el).toBe(false);
  });

  it('resist:<el> is exactly 0★', () => {
    expect(q('resist:fire').answer(rathalos)).toBe(true);
    expect(q('resist:water').answer(rathalos)).toBe(false);
    expect(q('resist:dragon').answer(rathalos)).toBe(false);
    for (const el of ELEMENTS) expect(q(`resist:${el}`).answer(kulu), el).toBe(true);
  });

  it('status:<st> is 2★ or more', () => {
    expect(q('status:sleep').answer(rathalos)).toBe(true); // 2
    expect(q('status:stun').answer(rathalos)).toBe(true); // 3
    expect(q('status:poison').answer(rathalos)).toBe(false); // 1
    for (const st of STATUSES) {
      const m = monster('m-x', 'X', {
        statusWeakness: { poison: 0, sleep: 0, paralysis: 0, blast: 0, stun: 0, [st]: 2 },
      });
      const yes = STATUSES.filter((s) => q(`status:${s}`).answer(m));
      expect(yes, st).toEqual([st]);
    }
  });

  it('inflicts:<ailment> is membership in `inflicts`, one question per ailment', () => {
    expect(q('inflicts:fireblight').answer(rathalos)).toBe(true);
    expect(q('inflicts:poison').answer(rathalos)).toBe(true);
    expect(q('inflicts:blastblight').answer(rathalos)).toBe(false);
    expect(q('inflicts:blastblight').answer(teostra)).toBe(true);
    for (const a of AILMENTS) {
      const m = monster('m-x', 'X', { inflicts: [a] });
      const yes = AILMENTS.filter((b) => q(`inflicts:${b}`).answer(m));
      expect(yes, a).toEqual([a]);
    }
    for (const a of AILMENTS) expect(q(`inflicts:${a}`).answer(anjanath)).toBe(false);
  });

  it('roar:any is any roar; roar:large is large or extreme', () => {
    const roar = (r: MonsterFacts['roar']) => monster('m-x', 'X', { roar: r });
    expect(q('roar:any').answer(roar('none'))).toBe(false);
    expect(q('roar:any').answer(roar('small'))).toBe(true);
    expect(q('roar:any').answer(roar('large'))).toBe(true);
    expect(q('roar:any').answer(roar('extreme'))).toBe(true);
    expect(q('roar:large').answer(roar('none'))).toBe(false);
    expect(q('roar:large').answer(roar('small'))).toBe(false);
    expect(q('roar:large').answer(roar('large'))).toBe(true);
    expect(q('roar:large').answer(roar('extreme'))).toBe(true);
  });

  it('asks nothing about wind pressure or tremors (the source lacks them for most of Iceborne)', () => {
    expect(questions.filter((x) => /^(wind|tremor):/.test(x.id))).toEqual([]);
    expect(questions.filter((x) => x.category === 'roar').map((x) => x.id)).toEqual([
      'roar:any',
      'roar:large',
    ]);
    // The roar questions read only `roar`, never wind or tremor.
    expect(q('roar:any').answer(kulu)).toBe(false); // wind + tremor but no roar
    expect(q('roar:large').answer(kulu)).toBe(false);
  });

  it('trap:pitfall and trap:shock read their own flag', () => {
    expect(q('trap:pitfall').answer(rathalos)).toBe(true);
    expect(q('trap:shock').answer(rathalos)).toBe(true);
    expect(q('trap:pitfall').answer(teostra)).toBe(false);
    expect(q('trap:shock').answer(teostra)).toBe(false);
    expect(q('trap:pitfall').answer(kulu)).toBe(true);
    expect(q('trap:shock').answer(kulu)).toBe(false);
  });

  it.each(SIZES)('%s: Yes only when strictly longer than the cut-off', (id, _text, metres, cm) => {
    const longer = (sizeCm: number) => q(id).answer(monster('m-x', 'X', { sizeCm }));
    // Just below and just above, at the data's precision (sizes have two decimals in cm).
    expect(longer(cm - 0.01)).toBe(false);
    expect(longer(cm + 0.01)).toBe(true);
    expect(longer(cm - 100)).toBe(false);
    expect(longer(cm + 100)).toBe(true);
    // Exactly at the cut-off: No, "longer than" is strict. Only checkable when the cut-off in cm
    // divides by 100 to exactly `metres` in floating point; the next test pins the one that can't.
    if (cm / 100 === metres) expect(longer(cm)).toBe(false);
  });

  it('every cut-off but 15.504 m can be hit exactly in floating point', () => {
    // 1550.4 / 100 is 15.504000000000001, and no stored number of cm divides by 100 to exactly
    // 15.504, so the MINI question has no exact-cut-off case. It can't decide a real answer:
    // every monster's size is at least 0.2 m from every cut-off (bundle.test.ts).
    const inexact = SIZES.filter(([, , metres, cm]) => cm / 100 !== metres).map(([id]) => id);
    expect(inexact).toEqual(['size:minis']);
  });

  it('size questions read only sizeCm', () => {
    const sizeYes = (m: MonsterFacts) => SIZES.map(([id]) => id).filter((id) => q(id).answer(m));
    expect(sizeYes(monster('m-x', 'X', { sizeCm: 500 }))).toEqual([]); // 5 m
    expect(sizeYes(monster('m-x', 'X', { sizeCm: 10000 }))).toEqual(SIZES.map(([id]) => id)); // 100 m
    // Rathalos-sized (17.04 m): longer than the cars, Sue and 4 MINIs, but not 4 Teslas.
    const rathalosSized = ['size:smart-cars', 'size:corollas', 'size:t-rex', 'size:minis'];
    expect(sizeYes(monster('m-x', 'X', { sizeCm: 1704.22 }))).toEqual(rathalosSized);
    // Same size, every other fact different: same answers.
    expect(sizeYes({ ...teostra, sizeCm: 1704.22 })).toEqual(rathalosSized);
    expect(sizeYes({ ...kulu, name: 'Zzz Zz', sizeCm: 1704.22 })).toEqual(rathalosSized);
  });

  it('variant:is is variantOf != null', () => {
    expect(q('variant:is').answer(pinkRathian)).toBe(true);
    expect(q('variant:is').answer(rathian)).toBe(false);
  });

  it("variant:has is true when some roster monster's variantOf is its id", () => {
    expect(q('variant:has').answer(rathian)).toBe(true);
    expect(q('variant:has').answer(pinkRathian)).toBe(false);
    expect(q('variant:has').answer(rathalos)).toBe(false); // no variant in this roster
    // Taken from the roster the catalogue was built from.
    const withAzure = buildQuestions([
      ...ROSTER,
      monster('m-azure', 'Azure Rathalos', { variantOf: 'm-rathalos' }),
    ]);
    expect(questionsById(withAzure).get('variant:has')!.answer(rathalos)).toBe(true);
  });

  it('name:words is a space in the name', () => {
    expect(q('name:words').answer(pinkRathian)).toBe(true);
    expect(q('name:words').answer(jagras)).toBe(true);
    expect(q('name:words').answer(rathalos)).toBe(false);
    expect(q('name:words').answer(kulu)).toBe(false); // hyphens are not spaces
  });

  it('letter:<l> is the first letter of the name, case-insensitively', () => {
    expect(q('letter:r').answer(rathalos)).toBe(true);
    expect(q('letter:r').answer(rathian)).toBe(true);
    expect(q('letter:r').answer(pinkRathian)).toBe(false);
    expect(q('letter:p').answer(pinkRathian)).toBe(true);
    for (const m of ROSTER) {
      const yes = questions.filter((x) => x.id.startsWith('letter:') && x.answer(m));
      expect(
        yes.map((x) => x.id),
        m.name,
      ).toEqual([`letter:${m.name[0]!.toLowerCase()}`]);
    }
  });

  it('name:punctuation is a hyphen or an apostrophe (straight or curly) in the name', () => {
    const punct = (name: string) => q('name:punctuation').answer(monster('m-x', name));
    expect(punct('Kulu-Ya-Ku')).toBe(true);
    expect(punct('Coral Pukei-Pukei')).toBe(true);
    expect(punct("Xeno'jiiva")).toBe(true);
    expect(punct('Safi’jiiva')).toBe(true); // ’, a typographic apostrophe
    expect(punct('Rathalos')).toBe(false);
    expect(punct('Great Jagras')).toBe(false); // a space isn't punctuation
    expect(punct('Barroth')).toBe(false);
    expect(q('name:punctuation').answer(kulu)).toBe(true);
    expect(q('name:punctuation').answer(pinkRathian)).toBe(false);
  });

  it('name:double-letter is the same letter twice in a row, case-insensitively', () => {
    const double = (name: string) => q('name:double-letter').answer(monster('m-x', name));
    expect(double('Barroth')).toBe(true); // rr
    expect(double('Great Girros')).toBe(true); // rr, in the second word
    expect(double('Seething Bazelgeuse')).toBe(true); // ee
    expect(double("Xeno'jiiva")).toBe(true); // ii
    expect(double('Aa Bc')).toBe(true); // A then a: case doesn't matter
    expect(double('Zinogre')).toBe(false);
    expect(double('Rathalos')).toBe(false);
    expect(double('Kulu-Ya-Ku')).toBe(false);
    // Spaces break a pair: the letters must be next to each other.
    expect(double('Ba Ab')).toBe(false); // a, space, a
    expect(double('Silver Rathalos')).toBe(false); // r, space, R
    // So does any other character between them.
    expect(double('Ab-Ba')).toBe(false);
    expect(double("Ab'ba")).toBe(false);
    expect(double('')).toBe(false);
  });

  it('answers are total: every question answers a boolean for every monster', () => {
    for (const x of questions) {
      for (const m of ROSTER) expect(typeof x.answer(m), `${x.id} / ${m.name}`).toBe('boolean');
    }
  });
});
