import { describe, it, expect } from 'vitest';
import { mhWorldMonsters } from '../../../data/mh-world/monsters-current';
import type { MonsterFacts } from '../../../lib/domain/guess/types';
import {
  buildQuestions,
  questionsById,
  SIZE_REFERENCES,
} from '../../../lib/domain/guess/questions';

// T013 / SC-001, SC-002: the catalogue over the REAL bundle. Every expected answer below was
// checked by hand against MHWorldData at the pinned commit (be73622): monster_base.csv
// (ecology, traps), monster_weaknesses.csv (the `form == normal` row) and
// monster_ailments.csv (roar + ailments). The CSV values are quoted beside each. There are no
// wind/tremor questions: those columns are empty for most Iceborne monsters upstream. Sizes
// (`sizeCm`) come from SmartHunter's MonsterDataConfig.cs (plan.md "Sizes").

const monsters = mhWorldMonsters.monsters;
const questions = buildQuestions(monsters);
const byId = questionsById(questions);

function facts(name: string): MonsterFacts {
  const m = monsters.find((x) => x.name === name);
  if (!m) throw new Error(`${name} is not in the bundle`);
  return m;
}

function ans(name: string, questionId: string): boolean {
  const q = byId.get(questionId);
  if (!q) throw new Error(`no question ${questionId}`);
  return q.answer(facts(name));
}

/** Ids of the questions with this prefix ('weak:', 'inflicts:', ...) answered yes. */
function yes(name: string, prefix: string): string[] {
  const m = facts(name);
  return questions.filter((q) => q.id.startsWith(prefix) && q.answer(m)).map((q) => q.id);
}

/** Names (sorted) of the monsters that answer yes to this question. */
function sayYes(questionId: string): string[] {
  const q = byId.get(questionId);
  if (!q) throw new Error(`no question ${questionId}`);
  return monsters
    .filter((m) => q.answer(m))
    .map((m) => m.name)
    .sort();
}

describe('SC-001: known answers for real monsters', () => {
  it('Rathalos (id 31, Flying Wyvern)', () => {
    expect(yes('Rathalos', 'type:')).toEqual(['type:flying-wyvern']);
    expect(ans('Rathalos', 'expansion:iceborne')).toBe(false);
    // fire 0, water 1, thunder 2, ice 1, dragon 3
    expect(yes('Rathalos', 'weak:')).toEqual(['weak:thunder', 'weak:dragon']);
    expect(yes('Rathalos', 'best:')).toEqual(['best:dragon']);
    expect(yes('Rathalos', 'resist:')).toEqual(['resist:fire']);
    // poison 1, sleep 2, paralysis 2, blast 1, stun 2
    expect(yes('Rathalos', 'status:')).toEqual(['status:sleep', 'status:paralysis', 'status:stun']);
    // ailments row: roar large, wind large, fireblight, poison
    expect(yes('Rathalos', 'inflicts:')).toEqual(['inflicts:fireblight', 'inflicts:poison']);
    expect(ans('Rathalos', 'roar:any')).toBe(true);
    expect(ans('Rathalos', 'roar:large')).toBe(true);
    expect(ans('Rathalos', 'trap:pitfall')).toBe(true);
    expect(ans('Rathalos', 'trap:shock')).toBe(true);
    expect(ans('Rathalos', 'variant:is')).toBe(false);
    expect(ans('Rathalos', 'variant:has')).toBe(true); // Azure Rathalos, Silver Rathalos
    expect(ans('Rathalos', 'name:words')).toBe(false);
    expect(ans('Rathalos', 'letter:r')).toBe(true);
  });

  it('Teostra (id 44, Elder Dragon): no traps, fire + blast blights, a biggest-weakness tie', () => {
    expect(yes('Teostra', 'type:')).toEqual(['type:elder-dragon']);
    expect(ans('Teostra', 'trap:pitfall')).toBe(false); // pitfall_trap empty
    expect(ans('Teostra', 'trap:shock')).toBe(false); // shock_trap empty
    expect(yes('Teostra', 'inflicts:')).toEqual(['inflicts:fireblight', 'inflicts:blastblight']);
    // fire 0, water 3, thunder 1, ice 3, dragon 1
    expect(yes('Teostra', 'best:')).toEqual(['best:water', 'best:ice']);
    expect(yes('Teostra', 'resist:')).toEqual(['resist:fire']);
    // poison 2, sleep 1, paralysis 1, blast 1, stun 2
    expect(yes('Teostra', 'status:')).toEqual(['status:poison', 'status:stun']);
    expect(ans('Teostra', 'roar:large')).toBe(true);
    expect(ans('Teostra', 'variant:has')).toBe(false);
  });

  it('Kirin (id 33, Elder Dragon): no traps, no roar, thunderblight + paralysis', () => {
    expect(ans('Kirin', 'trap:pitfall')).toBe(false);
    expect(ans('Kirin', 'trap:shock')).toBe(false);
    expect(ans('Kirin', 'roar:any')).toBe(false);
    expect(yes('Kirin', 'inflicts:')).toEqual(['inflicts:thunderblight', 'inflicts:paralysis']);
    // fire 3, water 2, thunder 0, ice 2, dragon 1; paralysis 0
    expect(yes('Kirin', 'resist:')).toEqual(['resist:thunder']);
    expect(yes('Kirin', 'best:')).toEqual(['best:fire']);
    expect(ans('Kirin', 'status:paralysis')).toBe(false);
  });

  it('Pink Rathian is a variant of Rathian (and Rathian has variants)', () => {
    expect(facts('Pink Rathian').variantOf).toBe(facts('Rathian').id);
    expect(ans('Pink Rathian', 'variant:is')).toBe(true);
    expect(ans('Pink Rathian', 'variant:has')).toBe(false);
    expect(ans('Rathian', 'variant:is')).toBe(false);
    expect(ans('Rathian', 'variant:has')).toBe(true); // Pink Rathian, Gold Rathian
    expect(ans('Pink Rathian', 'name:words')).toBe(true);
    expect(ans('Pink Rathian', 'letter:p')).toBe(true);
    // ailments row: roar small, wind small
    expect(ans('Pink Rathian', 'roar:any')).toBe(true);
    expect(ans('Pink Rathian', 'roar:large')).toBe(false);
  });

  it('Velkhana (id 125) is from Iceborne; Behemoth (id 50) is a base-game update', () => {
    expect(ans('Velkhana', 'expansion:iceborne')).toBe(true);
    expect(yes('Velkhana', 'inflicts:')).toEqual(['inflicts:iceblight']);
    expect(ans('Velkhana', 'resist:ice')).toBe(true); // ice 0
    expect(ans('Behemoth', 'expansion:iceborne')).toBe(false);
    // ailments row: roar large, wind small, tremor large, fireblight, thunderblight, bleed
    expect(ans('Behemoth', 'roar:large')).toBe(true);
    expect(yes('Behemoth', 'inflicts:')).toEqual([
      'inflicts:fireblight',
      'inflicts:thunderblight',
      'inflicts:bleed',
    ]);
  });

  it('Leshen and Ancient Leshen are Relicts; Ancient Leshen is the variant', () => {
    expect(yes('Leshen', 'type:')).toEqual(['type:relict']);
    expect(yes('Ancient Leshen', 'type:')).toEqual(['type:relict']);
    expect(facts('Ancient Leshen').variantOf).toBe(facts('Leshen').id);
    expect(ans('Leshen', 'variant:has')).toBe(true);
  });

  it('alternate forms are ignored: Barroth and Alatreon use their normal-form weaknesses', () => {
    // Barroth normal: fire 3, water 0, thunder 0, ice 2, dragon 1 (mud form: fire 0, water 3).
    expect(yes('Barroth', 'weak:')).toEqual(['weak:fire', 'weak:ice']);
    expect(yes('Barroth', 'resist:')).toEqual(['resist:water', 'resist:thunder']);
    expect(yes('Barroth', 'inflicts:')).toEqual(['inflicts:waterblight', 'inflicts:mud']);
    // Alatreon normal ("fire active"): fire 0, water 2, thunder 1, ice 3, dragon 1.
    expect(yes('Alatreon', 'best:')).toEqual(['best:ice']);
    expect(yes('Alatreon', 'resist:')).toEqual(['resist:fire']);
    expect(yes('Alatreon', 'inflicts:')).toEqual([
      'inflicts:fireblight',
      'inflicts:waterblight',
      'inflicts:thunderblight',
      'inflicts:iceblight',
      'inflicts:dragonblight',
    ]);
  });

  it('Vaal Hazak inflicts effluvia; Kulu-Ya-Ku and Great Jagras inflict nothing', () => {
    expect(yes('Vaal Hazak', 'inflicts:')).toEqual(['inflicts:effluvia']);
    expect(yes('Kulu-Ya-Ku', 'inflicts:')).toEqual([]);
    expect(ans('Kulu-Ya-Ku', 'roar:any')).toBe(false);
    expect(ans('Kulu-Ya-Ku', 'name:words')).toBe(false); // hyphenated, one word
    expect(yes('Great Jagras', 'inflicts:')).toEqual([]);
    expect(ans('Great Jagras', 'name:words')).toBe(true);
  });
});

describe('sizes: base size from SmartHunter, and the nine size questions', () => {
  const sizeIds = SIZE_REFERENCES.map((r) => `size:${r.id}`);
  it('every monster has a positive size; known ones match MonsterDataConfig.cs', () => {
    for (const m of monsters) {
      expect(Number.isFinite(m.sizeCm) && m.sizeCm > 0, `${m.name}: ${m.sizeCm}`).toBe(true);
    }
    expect(facts('Rathalos').sizeCm).toBe(1704.22); // em001_00 → 1704.22f
    expect(facts('Zorah Magdaros').sizeCm).toBe(25764.59);
    expect(facts('Fatalis').sizeCm).toBe(4137.17);
    expect(facts('Ancient Leshen').sizeCm).toBe(633.81); // the later forks' value, not Leshen's
  });

  it('every cut-off is at least 0.2 m from every monster, so rounding cannot flip an answer', () => {
    const tooClose: string[] = [];
    for (const r of SIZE_REFERENCES) {
      for (const m of monsters) {
        const gap = Math.abs(m.sizeCm / 100 - r.metres);
        // `!(gap >= 0.2)` so a missing size (NaN) fails too.
        if (!(gap >= 0.2)) tooClose.push(`${r.id} (${r.metres} m): ${m.name} is ${m.sizeCm} cm`);
      }
    }
    expect(tooClose).toEqual([]);
  });

  it('Yes-counts per size question are those in plan.md (out of the 68)', () => {
    expect(monsters).toHaveLength(68);
    const counts = sizeIds.map((id) => [id, sayYes(id).length]);
    expect(counts).toEqual([
      ['size:smart-cars', 65],
      ['size:corollas', 62],
      ['size:t-rex', 55],
      ['size:minis', 47],
      ['size:teslas', 27],
      ['size:cricket-pitch', 21],
      ['size:nba-court', 6],
      ['size:boeing-737', 4],
      ['size:olympic-pool', 1],
    ]);
  });

  it('who is longest and shortest', () => {
    // Under 8.1 m: Kirin 536.26, Leshen 549.70, Ancient Leshen 633.81.
    const all = monsters.map((m) => m.name).sort();
    const notOver = (id: string) => all.filter((n) => !sayYes(id).includes(n));
    expect(notOver('size:smart-cars')).toEqual(['Ancient Leshen', 'Kirin', 'Leshen']);
    // Then Rajang 829.11, Tzitzi-Ya-Ku 894.04, Kulu-Ya-Ku 901.24 (under 9.26 m).
    expect(notOver('size:corollas')).toEqual([
      'Ancient Leshen',
      'Kirin',
      'Kulu-Ya-Ku',
      'Leshen',
      'Rajang',
      'Tzitzi-Ya-Ku',
    ]);
    // Over 28.65 m: Shara Ishvalda 2910.91, Behemoth 3423.65, Fatalis 4137.17, Xeno'jiiva
    // 4509.10, Kulve Taroth 4573.25, Zorah Magdaros 25764.59.
    expect(sayYes('size:nba-court')).toEqual([
      'Behemoth',
      'Fatalis',
      'Kulve Taroth',
      'Shara Ishvalda',
      "Xeno'jiiva",
      'Zorah Magdaros',
    ]);
    expect(sayYes('size:boeing-737')).toEqual([
      'Fatalis',
      'Kulve Taroth',
      "Xeno'jiiva",
      'Zorah Magdaros',
    ]);
    expect(sayYes('size:olympic-pool')).toEqual(['Zorah Magdaros']);
    // Rathalos (17.04 m): longer than the cars, Sue and 4 MINIs; shorter than 4 Teslas (18.88 m).
    expect(yes('Rathalos', 'size:')).toEqual([
      'size:smart-cars',
      'size:corollas',
      'size:t-rex',
      'size:minis',
    ]);
  });

  it("Ancient Leshen answers the same with the original repo's 549.70 cm", () => {
    // r00telement/SmartHunter has 549.70 (a copy of Leshen's); the later forks have 633.81. No
    // cut-off lies between 5.4 and 6.5 m, so the choice cannot change an answer.
    const used = facts('Ancient Leshen');
    const original: MonsterFacts = { ...used, sizeCm: 549.7 };
    for (const id of sizeIds) {
      expect(byId.get(id)!.answer(original), id).toBe(byId.get(id)!.answer(used));
    }
    expect(yes('Ancient Leshen', 'size:')).toEqual([]);
    for (const r of SIZE_REFERENCES) expect(r.metres < 5.4 || r.metres > 6.5, r.id).toBe(true);
  });
});

describe('name trivia on the real roster', () => {
  it('name:punctuation: the hyphenated names and the one apostrophe', () => {
    // Checked by hand against all 68 names: six with a hyphen, and Xeno'jiiva (Safi'jiiva is
    // not in the roster). No roster name uses ’.
    expect(sayYes('name:punctuation')).toEqual([
      'Coral Pukei-Pukei',
      'Kulu-Ya-Ku',
      'Pukei-Pukei',
      'Tobi-Kadachi',
      'Tzitzi-Ya-Ku',
      'Viper Tobi-Kadachi',
      "Xeno'jiiva",
    ]);
  });

  it('name:double-letter: rr, aa, ee, ll, ii, but not across a space', () => {
    // Checked by hand against all 68 names: baRRoth, giRRos, scaRRed, vAAl (twice), radobAAn,
    // uragAAn, sEEthing, namieLLe, xeno'jIIva. Not Silver Rathalos: its r and R have a space
    // between them.
    expect(sayYes('name:double-letter')).toEqual([
      'Barroth',
      'Blackveil Vaal Hazak',
      'Great Girros',
      'Namielle',
      'Radobaan',
      'Scarred Yian Garuga',
      'Seething Bazelgeuse',
      'Uragaan',
      'Vaal Hazak',
      "Xeno'jiiva",
    ]);
    expect(ans('Zinogre', 'name:double-letter')).toBe(false);
    expect(ans('Silver Rathalos', 'name:double-letter')).toBe(false);
  });
});

describe('SC-002: every monster can be told apart', () => {
  it('no two monsters give the same answer to every question', () => {
    const bySignature = new Map<string, MonsterFacts[]>();
    for (const m of monsters) {
      const signature = questions.map((q) => (q.answer(m) ? '1' : '0')).join('');
      bySignature.set(signature, [...(bySignature.get(signature) ?? []), m]);
    }
    const collisions = [...bySignature.values()]
      .filter((group) => group.length > 1)
      .map((group) => {
        const shared = questions.filter((q) => q.answer(group[0]!)).map((q) => q.id);
        return (
          `${group.map((m) => m.name).join(' = ')}: same answer to all ${questions.length} ` +
          `questions; both "yes" to ${shared.join(', ')}`
        );
      });
    if (collisions.length > 0) console.log(`SC-002 collisions:\n${collisions.join('\n')}`);
    expect(collisions).toEqual([]);
    expect(bySignature.size).toBe(monsters.length);
  });
});
