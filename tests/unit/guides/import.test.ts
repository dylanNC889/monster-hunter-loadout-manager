import { describe, it, expect } from 'vitest';
import guides from '../../../data/mh-world/mhwd-be73622/guides.json';
import gamedata from '../../../data/mh-world/mhwd-be73622/gamedata.json';
import supplement from '../../../data/mh-world/mhwd-be73622/gamedata-supplement.json';
import type { GuidesBundle } from '../../../lib/domain/guides/types';
import type { GameData } from '../../../lib/domain/types';

// Guards the SHIPPED guides.json (produced by `npm run import:guides`) against the
// gamedata bundle ∪ supplement. Asserts the FR-014/FR-015 integrity contract and the
// research.md resolution target (100% of parsed builds resolve, or are flagged).
const bundle = guides as unknown as GuidesBundle;
const gd = gamedata as unknown as GameData;
const supp = supplement as { armor?: GameData['armor']; weapons?: GameData['weapons'] };

const ids = new Set<string>([
  ...gd.armor.map((a) => a.id),
  ...gd.weapons.map((w) => w.id),
  ...gd.charms.map((c) => c.id),
  ...gd.decorations.map((d) => d.id),
  ...(supp.armor ?? []).map((a) => a.id),
  ...(supp.weapons ?? []).map((w) => w.id),
]);
const cpIds = new Set(bundle.checkpoints.map((c) => c.id));

describe('shipped guides.json bundle', () => {
  it('has builds, checkpoints, weapons, and counter guidance', () => {
    expect(bundle.builds.length).toBeGreaterThan(300);
    expect(bundle.checkpoints.length).toBeGreaterThan(0);
    expect(bundle.weapons.length).toBe(14);
    expect(bundle.counterGuidance.length).toBeGreaterThan(0);
  });

  it('every build references only existing checkpoints (FR-002)', () => {
    const bad = bundle.builds.filter((b) => b.checkpointIds.some((id) => !cpIds.has(id)));
    expect(bad.map((b) => b.id)).toEqual([]);
  });

  it('every gear ref resolves to a real id OR is flagged unresolved — never dangling (FR-014/015)', () => {
    const dangling: string[] = [];
    for (const b of bundle.builds) {
      const refs = [b.weapon, ...b.armor, ...(b.charm ? [b.charm] : [])];
      for (const r of refs) {
        if (r.refId && !ids.has(r.refId)) dangling.push(`${b.id}:${r.refId}`);
        if (!r.refId && !r.unresolved) dangling.push(`${b.id}:"${r.label}" unflagged`);
      }
    }
    expect(dangling).toEqual([]);
  });

  it('resolves 100% of parsed build gear on the real corpus (research.md target)', () => {
    let refs = 0;
    let unresolved = 0;
    for (const b of bundle.builds) {
      for (const r of [b.weapon, ...b.armor, ...(b.charm ? [b.charm] : [])]) {
        refs++;
        if (!r.refId) unresolved++;
      }
    }
    expect(refs).toBeGreaterThan(1000);
    expect(unresolved).toBe(0);
  });

  it('full-fidelity builds carry per-slot decoration arrays; partial do not (FR-006)', () => {
    for (const b of bundle.builds.slice(0, 50)) {
      for (const a of b.armor) {
        if (b.fidelity === 'full') expect(Array.isArray(a.decorations)).toBe(true);
        else expect(a.decorations).toBeUndefined();
      }
    }
  });

  // Regression: size-less combo decorations ("Critical/Protection Jewel") were dropped
  // because the parser required a trailing digit. They should now be parsed (as 4-slot).
  it('parses size-less combo decorations instead of dropping them', () => {
    const allDecos = bundle.builds.flatMap((b) => [
      ...(b.weapon.decorations ?? []),
      ...b.armor.flatMap((a) => a.decorations ?? []),
    ]);
    const combos = allDecos.filter((d) => /\/.*Jewel/.test(d.name));
    expect(combos.length).toBeGreaterThan(50);
    // Every combo deco is canonicalised with a size and resolves.
    for (const d of combos.slice(0, 100)) {
      expect(d.name).toMatch(/Jewel(\+)? \d$/);
      expect(d.unresolved).toBeUndefined();
    }
  });

  // Regression: "Gunlance" contains "Lance" and "Light/Heavy Bowgun" contain "Bow", so a
  // first-match weapon scan mislabelled them. Confirm they land on their OWN weapon and
  // spread beyond the single Fatalis checkpoint.
  it('does not mislabel Gunlance as Lance or Bowguns as Bow', () => {
    const gearLabel = (b: (typeof bundle.builds)[number]) =>
      `${b.weapon.label} ${b.name}`.toLowerCase();
    // No 'bow' build actually carries a bowgun; no 'lance' build a gunlance.
    const bowMisfits = bundle.builds.filter((b) => b.weaponId === 'bow' && /bowgun/.test(gearLabel(b)));
    const lanceMisfits = bundle.builds.filter((b) => b.weaponId === 'lance' && /gunlance/.test(gearLabel(b)));
    expect(bowMisfits.map((b) => b.id)).toEqual([]);
    expect(lanceMisfits.map((b) => b.id)).toEqual([]);
    // And these weapons now appear on more than one rank checkpoint.
    const rankCps = new Set(bundle.checkpoints.filter((c) => c.axis === 'rank').map((c) => c.id));
    for (const w of ['gunlance', 'light-bowgun', 'heavy-bowgun']) {
      const cps = new Set(
        bundle.builds
          .filter((b) => b.weaponId === w)
          .flatMap((b) => b.checkpointIds.filter((id) => rankCps.has(id))),
      );
      expect(cps.size).toBeGreaterThan(1);
    }
  });

  // Regression: Charge Blade was absent from the MR-star rank axis (not in progression.md;
  // its own guide was never parsed). Its dedicated guide now supplies rank coverage.
  it('Charge Blade has MR-star rank coverage from its own guide', () => {
    const rankCps = new Set(bundle.checkpoints.filter((c) => c.axis === 'rank').map((c) => c.id));
    const cb = bundle.builds.filter((b) => b.weaponId === 'charge-blade');
    const cbRank = new Set(cb.flatMap((b) => b.checkpointIds.filter((id) => rankCps.has(id))));
    expect(cb.length).toBeGreaterThan(30);
    expect([...cbRank].some((id) => /^rank-mr-\d/.test(id))).toBe(true);
  });

  // Regression: Dual Blades was absent from the MR-star rank axis and the mid-MR story
  // stages (only base-game HR + Safi came from the tier files). Its dedicated story-act
  // guide (dual-blades.md) now supplies the MR-star rungs and the story-stage coverage.
  it('Dual Blades has MR-star rank + mid-MR story coverage from its own guide', () => {
    const rankCps = new Set(bundle.checkpoints.filter((c) => c.axis === 'rank').map((c) => c.id));
    const storyCps = new Set(bundle.checkpoints.filter((c) => c.axis === 'story').map((c) => c.id));
    const db = bundle.builds.filter((b) => b.weaponId === 'dual-blades');
    const dbFromGuide = db.filter((b) => b.provenanceTier === 'dual-blades');
    // The 28 Honey-Hunter-World set-builder cards in the guide.
    expect(dbFromGuide.length).toBeGreaterThan(20);
    // Spans multiple MR-star rungs (mr-1..mr-4), not just HR endgame / Safi.
    const mrStars = new Set(
      db.flatMap((b) => b.checkpointIds.filter((id) => rankCps.has(id) && /^rank-mr-\d/.test(id))),
    );
    expect(mrStars.size).toBeGreaterThan(2);
    // Reaches the mid-MR story stages the tier files never supplied.
    const dbStory = new Set(db.flatMap((b) => b.checkpointIds.filter((id) => storyCps.has(id))));
    expect(dbStory.has('story-mr-early')).toBe(true);
    expect(dbStory.has('story-mr-story')).toBe(true);
    // These cards use a flat deco list (no per-piece slotting) → partial fidelity, with the
    // deco list + damage readout preserved in notes rather than fabricated per-slot.
    expect(dbFromGuide.every((b) => b.fidelity === 'partial')).toBe(true);
    expect(dbFromGuide.some((b) => /Decorations:/.test(b.notes ?? ''))).toBe(true);
    // §6 endgame: the archetype × element matrix (Standard / Frostcraft / Dragonvein Awakening /
    // Transcendence × 6 elements = 24 sets) is image-only in the guide, so each is a weapon-known
    // / armour-unspecified PARTIAL build reaching the Fatalis endgame + final story stage — never
    // fabricating the per-piece armour.
    expect(dbStory.has('story-post-fatalis')).toBe(true);
    const endgame = db.filter((b) => b.id.startsWith('db-endgame-'));
    expect(endgame.length).toBe(24);
    expect(endgame.every((b) => b.checkpointIds.includes('rank-endgame-fatalis'))).toBe(true);
    expect(endgame.every((b) => b.fidelity === 'partial' && Boolean(b.weapon.refId) && b.armor.length === 0)).toBe(true);
    // The Dragon II Fatalis pick and the many Kjárr sets §6 lists are all present.
    expect(endgame.some((b) => /Fatalis Dual Skies/.test(b.weapon.label))).toBe(true);
    expect(endgame.filter((b) => /Kj[aá]rr/.test(b.weapon.label)).length).toBeGreaterThan(8);

    // §5 postgame: the Guiding-Lands weapons (which fill the mr-6 rung) and the elemental Safi
    // claws the tier files didn't carry — image-only gear, so partial + weapon-resolved.
    const labels = new Set(db.map((b) => b.weapon.label));
    for (const w of ['Bergel Vetra', 'Demonlord Hellfists', 'Lightbreak Twins', 'Safi’s Aquaclaws', 'Safi’s Boltclaws', 'Safi’s Frostclaws']) {
      expect(labels.has(w)).toBe(true);
    }
    expect(db.some((b) => b.checkpointIds.includes('rank-mr-6'))).toBe(true);
  });

  // Regression: charge-blade.md's "Anti-monster Builds" section (cb_58–cb_72) was silently
  // dropped — cbCheckpoints() only recognised the progression/impact/elemental/focusless
  // sections, so these cards returned no checkpoint and were skipped. They are fully
  // transcribed (per-piece gear + decorations), so they import at FULL fidelity, and the
  // existing "Anti-<Monster>" name back-tagging puts them on the counter axis for free.
  it('Charge Blade anti-monster sets import and land on the counter axis', () => {
    const anti = bundle.builds.filter(
      (b) => b.weaponId === 'charge-blade' && /^Anti-/i.test(b.name),
    );
    expect(anti.length).toBe(15);
    // Fully transcribed in the source → full fidelity with real per-slot gear, not partial.
    expect(anti.every((b) => b.fidelity === 'full')).toBe(true);
    expect(anti.every((b) => b.armor.length === 5 && Boolean(b.weapon.refId))).toBe(true);

    // Alatreon is the headline: 4 sets (Defensive/Offensive × Ice/Fire), all counter-tagged.
    const alatreon = anti.filter((b) => b.checkpointIds.includes('counter-alatreon'));
    expect(alatreon.length).toBe(4);
    expect(alatreon.filter((b) => /Ice/.test(b.name)).length).toBe(2);
    expect(alatreon.filter((b) => /Fire/.test(b.name)).length).toBe(2);
    expect(alatreon.filter((b) => /Defensive/i.test(b.name)).length).toBe(2);
    expect(alatreon.filter((b) => /Offensive/i.test(b.name)).length).toBe(2);

    // The other targets the section covers all reach their counter checkpoint.
    for (const cp of [
      'counter-fatalis',
      'counter-safi-jiiva',
      'counter-kulve-taroth',
      'counter-raging-brachydios',
      'counter-furious-rajang',
      'counter-at-namielle',
    ]) {
      expect(anti.some((b) => b.checkpointIds.includes(cp))).toBe(true);
    }

    // Rank axis: "post-clear" Fatalis variants use Fatalis armour (Inheritance /
    // Transcendence); everything else is Safi/Kjárr-era gear.
    const postClear = anti.filter((b) => /post-clear/i.test(b.name));
    expect(postClear.length).toBe(4);
    expect(postClear.every((b) => b.checkpointIds.includes('rank-endgame-fatalis'))).toBe(true);
    expect(
      anti
        .filter((b) => !/post-clear/i.test(b.name))
        .every((b) => b.checkpointIds.includes('rank-endgame-safi')),
    ).toBe(true);
  });
});
