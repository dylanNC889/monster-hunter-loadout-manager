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

  // Every gear ref that CAN name a specific piece must resolve. The one admitted exception is
  // a deliberately weapon-agnostic build: some curated sets are armour sets that work with any
  // weapon of the right element (the anti-Alatreon element-swap sets), so their weapon is a
  // flagged placeholder carrying `swappableElement` rather than a specific item. Those are
  // identified structurally — never by an id or name allowlist — and armour/charm on those
  // builds is still held to the same 100% bar.
  it('resolves 100% of parsed build gear on the real corpus (research.md target)', () => {
    const agnostic = (b: (typeof bundle.builds)[number]) =>
      Boolean(b.weapon.swappableElement) && !b.weapon.refId;
    let refs = 0;
    let unresolved = 0;
    for (const b of bundle.builds) {
      const gear = [...(agnostic(b) ? [] : [b.weapon]), ...b.armor, ...(b.charm ? [b.charm] : [])];
      for (const r of gear) {
        refs++;
        if (!r.refId) unresolved++;
      }
    }
    expect(refs).toBeGreaterThan(1000);
    expect(unresolved).toBe(0);
  });

  // The exception above must stay narrow: a weapon may only go unresolved when the build is
  // explicitly weapon-agnostic (flagged AND element-swappable), never through a parse miss.
  it('the only unresolved weapons are explicitly weapon-agnostic element-swap builds', () => {
    const noWeapon = bundle.builds.filter((b) => !b.weapon.refId);
    expect(noWeapon.length).toBeGreaterThan(0);
    for (const b of noWeapon) {
      expect(b.weapon.unresolved).toBe(true);
      expect(b.weapon.swappableElement).toBeTruthy();
      // Armour is still fully resolved on these — only the weapon is left open.
      expect(b.armor.every((a) => Boolean(a.refId))).toBe(true);
    }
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
    // Scoped by provenance, not just the name: the weapon-agnostic anti-Alatreon sets also fan
    // out onto Charge Blade and are also named "Anti-…".
    const anti = bundle.builds.filter(
      (b) =>
        b.weaponId === 'charge-blade' &&
        b.provenanceTier === 'charge-blade' &&
        /^Anti-/i.test(b.name),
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

  // Regression: anti-alatreon-builds.md was never read — its cards carry no **Weapon** field,
  // so parseCards() (which gates on that field) skipped the file entirely. These are
  // weapon-AGNOSTIC melee armour sets for Alatreon's elemental DPS check, so each is emitted
  // once per melee weapon with an element-swap placeholder weapon.
  it('anti-Alatreon element-swap sets import across every melee weapon', () => {
    const ala = bundle.builds.filter((b) => b.provenanceTier === 'anti-alatreon');
    const RANGED = ['bow', 'light-bowgun', 'heavy-bowgun'];
    const weaponIds = new Set(ala.map((b) => b.weaponId));
    const setNames = new Set(ala.map((b) => b.name));

    // 7 curated sets × 11 melee weapons; the source covers melee only.
    expect(setNames.size).toBe(7);
    expect(weaponIds.size).toBe(11);
    expect(ala.length).toBe(77);
    for (const r of RANGED) expect(weaponIds.has(r)).toBe(false);

    // Every one is an Alatreon counter build at partial fidelity (decos never invented).
    expect(ala.every((b) => b.checkpointIds.includes('counter-alatreon'))).toBe(true);
    expect(ala.every((b) => b.fidelity === 'partial')).toBe(true);
    expect(ala.every((b) => b.armor.every((a) => a.decorations === undefined))).toBe(true);

    // The weapon is a deliberate element-swap placeholder, never a fabricated pick.
    expect(ala.every((b) => b.weapon.swappableElement === 'ice|fire')).toBe(true);
    expect(ala.every((b) => b.weapon.refId === undefined && b.weapon.unresolved === true)).toBe(true);

    // Armour IS known per slot: the source names a set per slot, resolved at β+ (recorded as an
    // inference in notes, since the source states no α/β/γ tier).
    expect(ala.every((b) => b.armor.length === 5)).toBe(true);
    expect(ala.every((b) => b.armor.every((a) => Boolean(a.refId)))).toBe(true);
    expect(ala.every((b) => b.armor.every((a) => /β\+$/.test(a.label)))).toBe(true);
    expect(ala.every((b) => /β\+ is used here/.test(b.notes ?? ''))).toBe(true);

    // Gear tiers split across the rank axis: Tier 1 is fully craftable, Tiers 2-4 need Safi/Kjárr.
    const rungs = new Set(ala.flatMap((b) => b.checkpointIds.filter((c) => c.startsWith('rank-'))));
    expect([...rungs].sort()).toEqual(['rank-endgame-safi', 'rank-mr-6']);

    // The "Escadora" set is the one the source says can skip Blight Resistance 3 — so it must
    // NOT carry that skill, while every other set does.
    const escadora = ala.filter((b) => /Escadora/.test(b.name));
    expect(escadora.length).toBe(11);
    const hasBlight = (b: (typeof ala)[number]) => b.skills.some((s) => s.name === 'Blight Resistance');
    expect(escadora.some(hasBlight)).toBe(false);
    expect(ala.filter((b) => !/Escadora/.test(b.name)).every(hasBlight)).toBe(true);

    // Set bonuses are lifted from the prose that names them, not invented from the armour.
    const bonusNames = new Set(ala.flatMap((b) => (b.setBonuses ?? []).map((s) => s.name)));
    expect(bonusNames.has('True Critical Element')).toBe(true);
    expect(bonusNames.has('Element Conversion')).toBe(true);
  });

  // Progression-derived counter tagging: to beat a gear-gated monster for the first time you
  // cannot be wearing its own gear, so the anti-X shortlist is the best curated build that uses
  // none of it. This SELECTS existing builds and adds a checkpoint — it must never create,
  // alter, or fabricate one.
  describe('progression-derived counter shortlists', () => {
    const setOf = new Map(gd.armor.map((a) => [a.id, a.setName ?? '']));
    const weaponName = new Map(gd.weapons.map((w) => [w.id, w.name]));
    const GEAR = {
      alatreon: { armorSet: /^Alatreon\b/i, weapon: /^Alatreon\b/i },
      fatalis: { armorSet: /^Dragon\b/i, weapon: /Fatalis/i },
    };
    const usesGearOf = (b: (typeof bundle.builds)[number], m: keyof typeof GEAR) => {
      const g = GEAR[m];
      const wn = (b.weapon.refId ? weaponName.get(b.weapon.refId) : null) ?? b.weapon.label;
      if (g.weapon.test(wn ?? '')) return true;
      return b.armor.some(
        (a) =>
          (a.refId && g.armorSet.test(setOf.get(a.refId) ?? '')) || g.armorSet.test(a.label ?? ''),
      );
    };
    // The hand-written cards and the curated weapon-agnostic sets are not auto-selected, so they
    // are excluded when checking what the selector itself chose.
    const autoTagged = (monster: string) =>
      bundle.builds.filter(
        (b) =>
          b.checkpointIds.includes(`counter-${monster}`) &&
          b.fidelity === 'full' &&
          b.provenanceTier !== 'anti-alatreon' &&
          !/\banti[- ]/i.test(b.name),
      );

    it('adds no builds — it only tags existing ones', () => {
      // Selection must not change the corpus: still exactly the 7 curated sets × 11 melee.
      expect(bundle.builds.filter((b) => b.provenanceTier === 'anti-alatreon').length).toBe(77);
      expect(bundle.builds.every((b) => b.armor.every((a) => a.slot))).toBe(true);
    });

    it('never recommends gear from the monster you have not beaten yet', () => {
      for (const b of autoTagged('alatreon')) {
        // Fatalis is gated behind Alatreon, so neither is available for a first clear.
        expect(usesGearOf(b, 'alatreon')).toBe(false);
        expect(usesGearOf(b, 'fatalis')).toBe(false);
      }
      // Alatreon gear IS legitimately available by the time you fight Fatalis.
      for (const b of autoTagged('fatalis')) expect(usesGearOf(b, 'fatalis')).toBe(false);
    });

    it('anti-Alatreon selections are elemental — a raw build cannot clear the elemental check', () => {
      const picks = autoTagged('alatreon');
      expect(picks.length).toBeGreaterThan(10);
      for (const b of picks) {
        const hay = `${b.weapon.element ?? ''} ${b.name}`;
        expect(hay).toMatch(/\b(ice|fire)\b/i);
      }
      // The guidance makes element mandatory for Alatreon but not for Fatalis, so the Fatalis
      // shortlist is allowed to be raw/blast — assert it genuinely isn't element-filtered.
      expect(autoTagged('fatalis').some((b) => !/\b(ice|fire|water|thunder|dragon)\b/i.test(`${b.weapon.element ?? ''} ${b.name}`))).toBe(true);
    });

    it('never relabels a set written for a different hunt', () => {
      for (const m of ['alatreon', 'fatalis']) {
        const wrong = bundle.builds.filter(
          (b) =>
            b.checkpointIds.includes(`counter-${m}`) &&
            /\banti[- ]/i.test(b.name) &&
            !new RegExp(`anti[- ]${m}`, 'i').test(b.name),
        );
        expect(wrong.map((b) => b.name)).toEqual([]);
      }
    });

    it('caps each weapon at a shortlist rather than dumping every qualifying build', () => {
      for (const m of ['alatreon', 'fatalis']) {
        for (const w of bundle.weapons) {
          const n = autoTagged(m).filter((b) => b.weaponId === w.id).length;
          expect(n).toBeLessThanOrEqual(3);
        }
      }
    });

    it('gives Fatalis per-weapon coverage it previously lacked outside Charge Blade', () => {
      const covered = new Set(
        bundle.builds
          .filter((b) => b.checkpointIds.includes('counter-fatalis'))
          .map((b) => b.weaponId),
      );
      // Was Charge Blade only; now spans the roster.
      expect(covered.size).toBeGreaterThanOrEqual(13);
      for (const w of ['great-sword', 'bow', 'heavy-bowgun', 'hammer']) expect(covered.has(w)).toBe(true);
    });
  });
});
