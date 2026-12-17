// The question catalogue for Guess the Monster (Feature 004, FR-003/FR-004), exactly as
// specs/004-guess-the-monster/plan.md "Question catalogue". Pure: each answer is a
// function of one monster's facts, plus — for `variant:has` and the letter questions —
// the roster the catalogue was built from. Ids are stable: saved games store them.

import {
  AILMENTS,
  ELEMENTS,
  MONSTER_TYPES,
  STATUSES,
  type Ailment,
  type Element,
  type MonsterFacts,
  type MonsterType,
  type Question,
  type QuestionCategory,
  type Stars,
  type Status,
} from './types';

/** Category order; search ranks by it after exact matches (plan.md "Search"). */
export const QUESTION_CATEGORIES: readonly QuestionCategory[] = [
  'type',
  'expansion',
  'weakness',
  'status',
  'inflicts',
  'roar',
  'traps',
  'variant',
  'name',
];

/** Search words shared by every question in a category ('roar' is per question). */
const CATEGORY_KEYWORDS: Record<QuestionCategory, readonly string[]> = {
  type: ['type', 'class', 'species', 'ecology'],
  expansion: ['expansion', 'dlc', 'base', 'game', 'master', 'rank', 'mr'],
  weakness: ['element', 'elemental', 'weakness', 'weak', 'stars'],
  status: ['status', 'weakness', 'weak', 'stars'],
  inflicts: ['ailment', 'blight', 'status', 'inflict', 'cause'],
  roar: [],
  traps: ['trap', 'capture'],
  variant: ['subspecies', 'variant', 'deviant', 'species'],
  // Not "first": "fir" would then match every name question.
  name: ['name', 'letter', 'starts', 'begins'],
};

const ELEMENT_SYNONYMS: Record<Element, readonly string[]> = {
  fire: ['flame', 'burn'],
  water: ['aqua'],
  thunder: ['lightning', 'electric'],
  ice: ['cold', 'frost'],
  dragon: [],
};

const BLIGHT_ELEMENT: Partial<Record<Ailment, Element>> = {
  fireblight: 'fire',
  waterblight: 'water',
  thunderblight: 'thunder',
  iceblight: 'ice',
  dragonblight: 'dragon',
};

const STATUS_TEXT: Record<Status, string> = {
  poison: 'Is it weak to poison? (2★ or more)',
  sleep: 'Is it weak to sleep? (2★ or more)',
  paralysis: 'Is it weak to paralysis? (2★ or more)',
  blast: 'Is it weak to blast? (2★ or more)',
  stun: 'Is it easy to stun (KO)? (2★ or more)',
};

const STATUS_EXTRA: Record<Status, readonly string[]> = {
  poison: [],
  sleep: [],
  paralysis: ['paralyze'],
  blast: [],
  stun: ['knockout'],
};

const INFLICTS_TEXT: Record<Ailment, string> = {
  fireblight: 'Can it inflict fireblight?',
  waterblight: 'Can it inflict waterblight?',
  thunderblight: 'Can it inflict thunderblight?',
  iceblight: 'Can it inflict iceblight?',
  dragonblight: 'Can it inflict dragonblight?',
  blastblight: 'Can it inflict blastblight?',
  poison: 'Can it poison you?',
  sleep: 'Can it put you to sleep?',
  paralysis: 'Can it paralyze you?',
  bleed: 'Can it make you bleed?',
  stun: 'Can it stun you?',
  mud: 'Can it cover you in mud?',
  effluvia: 'Can it inflict effluvial buildup?',
  'defense-down': 'Can it lower your defense (defense down)?',
};

const INFLICTS_EXTRA: Partial<Record<Ailment, readonly string[]>> = {
  paralysis: ['paralysis'],
};

const ROAR_WORDS = ['earplugs', 'scream'];

function question(
  id: string,
  category: QuestionCategory,
  text: string,
  answer: (m: MonsterFacts) => boolean,
  extra: readonly string[] = [],
): Question {
  return { id, category, text, keywords: [...CATEGORY_KEYWORDS[category], ...extra], answer };
}

/** 'flying-wyvern' → 'Flying Wyvern'. */
function typeLabel(type: MonsterType): string {
  return type
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function article(label: string): 'a' | 'an' {
  return /^[aeiou]/i.test(label) ? 'an' : 'a';
}

function firstLetter(name: string): string {
  return name.trim().charAt(0).toLowerCase();
}

function maxStars(m: MonsterFacts): Stars {
  return Math.max(...ELEMENTS.map((el) => m.weakness[el])) as Stars;
}

/** Every question of the catalogue, in catalogue order (categories in QUESTION_CATEGORIES order). */
export function buildQuestions(monsters: readonly MonsterFacts[]): Question[] {
  const out: Question[] = [];

  for (const type of MONSTER_TYPES) {
    const label = typeLabel(type);
    out.push(
      question(`type:${type}`, 'type', `Is it ${article(label)} ${label}?`, (m) => m.type === type),
    );
  }

  out.push(
    question(
      'expansion:iceborne',
      'expansion',
      'Is it from Iceborne?',
      (m) => m.expansion === 'iceborne',
    ),
  );

  for (const el of ELEMENTS) {
    out.push(
      question(
        `weak:${el}`,
        'weakness',
        `Is it weak to ${el}? (2★ or more)`,
        (m) => m.weakness[el] >= 2,
        ELEMENT_SYNONYMS[el],
      ),
    );
  }
  for (const el of ELEMENTS) {
    out.push(
      question(
        `best:${el}`,
        'weakness',
        `Is ${el} its biggest elemental weakness?`,
        (m) => m.weakness[el] > 0 && m.weakness[el] === maxStars(m),
        [...ELEMENT_SYNONYMS[el], 'best', 'most', 'top'],
      ),
    );
  }
  for (const el of ELEMENTS) {
    out.push(
      question(
        `resist:${el}`,
        'weakness',
        `Does ${el} barely hurt it? (0★)`,
        (m) => m.weakness[el] === 0,
        [...ELEMENT_SYNONYMS[el], 'resist', 'resistant', 'resistance', 'immune'],
      ),
    );
  }

  for (const st of STATUSES) {
    out.push(
      question(
        `status:${st}`,
        'status',
        STATUS_TEXT[st],
        (m) => m.statusWeakness[st] >= 2,
        STATUS_EXTRA[st],
      ),
    );
  }

  for (const a of AILMENTS) {
    const el = BLIGHT_ELEMENT[a];
    out.push(
      question(`inflicts:${a}`, 'inflicts', INFLICTS_TEXT[a], (m) => m.inflicts.includes(a), [
        ...(el ? ELEMENT_SYNONYMS[el] : []),
        ...(INFLICTS_EXTRA[a] ?? []),
      ]),
    );
  }

  out.push(
    question('roar:any', 'roar', 'Can it roar?', (m) => m.roar !== 'none', ROAR_WORDS),
    question(
      'roar:large',
      'roar',
      'Does it have a big roar? (large)',
      (m) => m.roar === 'large' || m.roar === 'extreme',
      ROAR_WORDS,
    ),
    // No wind/tremor questions: those columns are empty upstream for most Iceborne monsters,
    // so they would answer a wrong "No" (never guess data).
  );

  out.push(
    question(
      'trap:pitfall',
      'traps',
      'Can it be caught in a pitfall trap?',
      (m) => m.traps.pitfall,
    ),
    question('trap:shock', 'traps', 'Does a shock trap work on it?', (m) => m.traps.shock),
  );

  const parents = new Set(monsters.flatMap((m) => (m.variantOf === null ? [] : [m.variantOf])));
  out.push(
    question(
      'variant:is',
      'variant',
      'Is it a variant or subspecies of another monster?',
      (m) => m.variantOf !== null,
    ),
    question('variant:has', 'variant', 'Does it have a variant or subspecies?', (m) =>
      parents.has(m.id),
    ),
  );

  out.push(
    question('name:words', 'name', 'Is its name more than one word?', (m) =>
      m.name.trim().includes(' '),
    ),
  );
  const letters = [...new Set(monsters.map((m) => firstLetter(m.name)))]
    .filter((l) => /^[a-z]$/.test(l))
    .sort();
  for (const l of letters) {
    out.push(
      question(
        `letter:${l}`,
        'name',
        `Does its name start with ${l.toUpperCase()}?`,
        (m) => firstLetter(m.name) === l,
      ),
    );
  }

  return out;
}

/** Lookup by id (saved games and the asked list store ids). */
export function questionsById(questions: readonly Question[]): Map<string, Question> {
  return new Map(questions.map((q) => [q.id, q]));
}
