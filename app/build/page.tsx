'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ARMOR_SLOTS,
  type ArmorSlot,
  type PieceSelection,
  type Selection,
  type SkillGrant,
} from '../../lib/domain/types';
import { computeBuild } from '../../lib/domain/build';
import { explainSkills } from '../../lib/domain/explain';
import { useGameData } from '../../lib/data/useGameData';
import { useActiveTitle } from '../../lib/data/title-context';
import { getGameIndex } from '../../lib/data/registry';
import { ARMOR_RANK_ORDER, armorRankLabel, weaponTypeLabel } from '../../lib/data/labels';
import {
  describeMissing,
  findMissingEntities,
  isStaleVersion,
  pruneMissing,
} from '../../lib/data/stale';
import { GearListbox } from '../../components/build/GearListbox';
import { DecorationSlots } from '../../components/build/DecorationSlots';
import { SkillsPanel } from '../../components/build/SkillsPanel';
import { getOne, saveNew, updateOne } from '../../lib/local/store';
import { createGoal } from '../../lib/local/goal-store';
import { decodeBuild, encodeBuild } from '../../lib/share/encode';
import { appUrl } from '../../lib/site/url';

const EMPTY: Selection = { weapon: null, armor: {}, charm: null };

const SLOT_LABEL: Record<ArmorSlot, string> = {
  head: 'Head',
  chest: 'Chest',
  arms: 'Arms',
  waist: 'Waist',
  legs: 'Legs',
};

const WEAPON_SORTS = [
  { key: 'rarity', label: 'Rarity (high → low)' },
  { key: 'attack', label: 'Attack (high → low)' },
  { key: 'affinity', label: 'Affinity (high → low)' },
  { key: 'slots', label: 'Slots (most)' },
  { key: 'slotLevels', label: 'Slot value (most)' },
  { key: 'name', label: 'Name (A–Z)' },
];
const ARMOR_SORTS = [
  { key: 'rarity', label: 'Rarity (high → low)' },
  { key: 'defense', label: 'Defense (high → low)' },
  { key: 'slots', label: 'Slots (most)' },
  { key: 'slotLevels', label: 'Slot value (most)' },
  { key: 'name', label: 'Name (A–Z)' },
];

// Elements first, status effects second (matches the in-game ordering).
const ELEMENT_ORDER = [
  'Fire',
  'Water',
  'Thunder',
  'Ice',
  'Dragon',
  'Poison',
  'Paralysis',
  'Sleep',
  'Blast',
];

export default function BuildPage() {
  const idx = useGameData();
  const { titleId, setTitleId } = useActiveTitle();
  const [selection, setSelection] = useState<Selection>(EMPTY);
  const [selectionTitle, setSelectionTitle] = useState(titleId);
  const [name, setName] = useState('');
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const build = useMemo(() => computeBuild(selection, idx), [selection, idx]);
  const sources = useMemo(() => explainSkills(selection, idx), [selection, idx]);
  const decorations = idx.data.decorations;

  // Skill-filter options per gear type: only skills that some item of that type
  // actually grants, so (e.g.) the weapon list shows the ~6 Kjárr skills, not all 178.
  const skillFilters = useMemo(() => {
    const toOptions = (ids: Set<string>) =>
      idx.data.skills
        .filter((s) => ids.has(s.id))
        .map((s) => ({ id: s.id, name: s.name }))
        .sort((a, b) => a.name.localeCompare(b.name));
    const granted = (items: { skills: { skillId: string }[] }[]) =>
      new Set(items.flatMap((x) => x.skills.map((g) => g.skillId)));
    const armor = {} as Record<ArmorSlot, { id: string; name: string }[]>;
    for (const slot of ARMOR_SLOTS) {
      armor[slot] = toOptions(granted(idx.data.armor.filter((a) => a.slot === slot)));
    }
    return {
      weapon: toOptions(granted(idx.data.weapons)),
      armor,
      charm: toOptions(granted(idx.data.charms)),
    };
  }, [idx]);
  const weaponElements = useMemo(() => {
    const present = new Set(
      idx.data.weapons.map((w) => w.element).filter((e): e is string => Boolean(e)),
    );
    return ELEMENT_ORDER.filter((e) => present.has(e));
  }, [idx]);

  /**
   * Adopt a selection saved against possibly-older game data (T056): drop gear the
   * current data no longer knows about, and say so, rather than leaving an empty
   * picker beside a build that merely claims to be invalid.
   */
  function adoptSelection(
    incoming: Selection,
    incomingTitleId: string,
    savedVersion: string | null,
  ): void {
    // Resolve against the incoming build's OWN title, not the active one.
    const loadIdx = getGameIndex(incomingTitleId);
    if (!loadIdx) {
      setMsg(`That build is for an unsupported game title (${incomingTitleId}).`);
      return;
    }
    setTitleId(incomingTitleId);
    setSelectionTitle(incomingTitleId);

    const missing = findMissingEntities(incoming, loadIdx);
    setSelection(missing.length ? pruneMissing(incoming, loadIdx) : incoming);

    const current = loadIdx.data.title.dataVersion;
    if (missing.length) {
      const one = missing.length === 1;
      const from = savedVersion ? ` (${savedVersion})` : '';
      setWarning(
        `This build was made with older game data${from}. ` +
          `${missing.length} item${one ? '' : 's'} no longer exist${one ? 's' : ''} and ` +
          `${one ? 'was' : 'were'} cleared: ${describeMissing(missing)}.`,
      );
    } else if (isStaleVersion(savedVersion, current)) {
      setWarning(
        `This build was made with older game data (${savedVersion}), but all its gear still exists.`,
      );
    }
  }

  // On arrival: ?b=<encoded> loads a shared build; ?load=<id> loads a saved one.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const b = params.get('b');
    if (b) {
      const decoded = decodeBuild(b);
      if (decoded) {
        // Share links carry no data version; only missing gear is detectable.
        adoptSelection(decoded.selection, decoded.titleId, null);
        setMsg('Loaded a shared build. Save it to keep your own copy.');
      } else {
        setMsg('That shared build link looks invalid.');
      }
      return;
    }
    const id = params.get('load');
    if (id) {
      const found = getOne(window.localStorage, id);
      if (found) {
        adoptSelection(found.selection, found.titleId, found.dataVersion);
        setName(found.name);
        setLoadedId(found.id);
      } else {
        setMsg('Could not find that saved loadout in this browser.');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switching the active title resets the build (gear differs per title; FR-009).
  useEffect(() => {
    if (titleId !== selectionTitle) {
      setSelection(EMPTY);
      setSelectionTitle(titleId);
      setLoadedId(null);
      setName('');
      setMsg(null);
      setWarning(null);
    }
  }, [titleId, selectionTitle]);

  const skillNames = (grants: SkillGrant[]): string =>
    grants.map((g) => `${idx.skill.get(g.skillId)?.name ?? g.skillId} +${g.level}`).join(', ');

  function selectWeapon(id: string | null) {
    if (!id) return setSelection((s) => ({ ...s, weapon: null }));
    const w = idx.weapon.get(id);
    if (!w) return;
    setSelection((s) => ({ ...s, weapon: { id, decorations: w.slots.map(() => null) } }));
  }
  function setWeaponDeco(i: number, decoId: string | null) {
    setSelection((s) => (s.weapon ? { ...s, weapon: replaceDeco(s.weapon, i, decoId) } : s));
  }

  function selectArmor(slot: ArmorSlot, id: string | null) {
    if (!id) return setSelection((s) => ({ ...s, armor: { ...s.armor, [slot]: null } }));
    const piece = idx.armor.get(id);
    if (!piece) return;
    setSelection((s) => ({
      ...s,
      armor: { ...s.armor, [slot]: { id, decorations: piece.decorationSlots.map(() => null) } },
    }));
  }
  function setArmorDeco(slot: ArmorSlot, i: number, decoId: string | null) {
    setSelection((s) => {
      const cur = s.armor[slot];
      if (!cur) return s;
      return { ...s, armor: { ...s.armor, [slot]: replaceDeco(cur, i, decoId) } };
    });
  }

  function selectCharm(id: string | null) {
    setSelection((s) => ({ ...s, charm: id ? { id } : null }));
  }

  function save() {
    const draft = {
      name: name.trim() || 'Untitled loadout',
      titleId: idx.data.title.id,
      dataVersion: idx.data.title.dataVersion,
      selection,
    };
    if (loadedId) {
      updateOne(window.localStorage, loadedId, draft);
      setMsg('Updated (saved in this browser).');
    } else {
      const saved = saveNew(window.localStorage, draft);
      setLoadedId(saved.id);
      setMsg('Saved in this browser.');
    }
  }

  async function copyLink() {
    const url = appUrl('/build', `?b=${encodeBuild(idx.data.title.id, selection)}`);
    try {
      await navigator.clipboard.writeText(url);
      setMsg('Build link copied to clipboard.');
    } catch {
      setMsg(url);
    }
  }

  // Snapshot the current build as a planner goal (FR-001, FR-002). Independent of
  // any saved loadout — assembling a target directly here is a valid goal source.
  function setAsGoal() {
    createGoal(window.localStorage, {
      name: `${name.trim() || 'Untitled'} (goal)`,
      titleId: idx.data.title.id,
      dataVersion: idx.data.title.dataVersion,
      selection,
    });
    setMsg('Set as a goal — open the Planner to see what it takes to make it.');
  }

  function reset() {
    setSelection(EMPTY);
    setLoadedId(null);
    setName('');
    setMsg(null);
    setWarning(null);
  }

  const weaponSel = selection.weapon;
  const weapon = weaponSel ? idx.weapon.get(weaponSel.id) : undefined;

  return (
    <div className="builder">
      <section className="builder-controls">
        <div className="builder-topline">
          <h1>Loadout Builder</h1>
          <button type="button" className="reset" onClick={reset}>
            Reset
          </button>
        </div>
        <p className="muted small">Title: {idx.data.title.name}</p>

        <div className="save-bar">
          <input
            type="text"
            className="gear-search"
            placeholder="Loadout name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Loadout name"
          />
          <button type="button" className="cta" onClick={save}>
            {loadedId ? 'Update' : 'Save'}
          </button>
          <button type="button" onClick={copyLink}>
            Copy link
          </button>
          <button type="button" onClick={setAsGoal}>
            Set as goal
          </button>
        </div>
        {msg && <p className="badge ok save-msg">{msg}</p>}
        {warning && (
          <p className="badge warn save-msg" role="status">
            {warning}
          </p>
        )}

        <nav className="gear-jump" aria-label="Jump to gear piece">
          <a href="#slot-weapon">Weapon</a>
          {ARMOR_SLOTS.map((slot) => (
            <a key={slot} href={`#slot-${slot}`}>
              {SLOT_LABEL[slot]}
            </a>
          ))}
          <a href="#slot-charm">Charm</a>
        </nav>

        <fieldset className="group" id="slot-weapon">
          <legend>Weapon</legend>
          <GearListbox
            label="Weapon"
            groupNoun="type"
            sorts={WEAPON_SORTS}
            filters={{
              skills: skillFilters.weapon,
              rarity: true,
              slots: true,
              elements: weaponElements,
            }}
            value={weaponSel?.id ?? null}
            onChange={selectWeapon}
            options={idx.data.weapons.map((w) => ({
              id: w.id,
              name: w.name,
              group: weaponTypeLabel(w.type),
              rarity: w.rarity,
              slots: w.slots,
              element: w.element,
              skillIds: w.skills.map((g) => g.skillId),
              metrics: { attack: w.attack ?? 0, affinity: w.affinity ?? 0 },
              detail:
                [
                  w.element,
                  w.attack ? `Atk ${w.attack}` : '',
                  w.affinity ? `Aff ${w.affinity}%` : '',
                  skillNames(w.skills),
                ]
                  .filter(Boolean)
                  .join(' · ') || undefined,
              // The type moves into the category dropdown, but stays searchable.
              keywords: `${weaponTypeLabel(w.type)} ${w.type} ${w.element ?? ''} ${skillNames(w.skills)}`,
            }))}
          />
          {weapon && weaponSel && (
            <>
              {weapon.skills.length > 0 && (
                <p className="piece-skills">{skillNames(weapon.skills)}</p>
              )}
              <DecorationSlots
                owner="Weapon"
                slots={weapon.slots}
                value={weaponSel.decorations}
                decorations={decorations}
                idx={idx}
                onChange={setWeaponDeco}
              />
            </>
          )}
        </fieldset>

        <fieldset className="group">
          <legend>Armor</legend>
          {ARMOR_SLOTS.map((slot) => {
            const sel = selection.armor[slot] ?? null;
            const piece = sel ? idx.armor.get(sel.id) : undefined;
            return (
              <div key={slot} className="armor-row" id={`slot-${slot}`}>
                <GearListbox
                  label={SLOT_LABEL[slot]}
                  groupNoun="rank"
                  groupOrder={ARMOR_RANK_ORDER}
                  sorts={ARMOR_SORTS}
                  filters={{ skills: skillFilters.armor[slot], rarity: true, slots: true }}
                  value={sel?.id ?? null}
                  onChange={(id) => selectArmor(slot, id)}
                  options={idx.data.armor
                    .filter((a) => a.slot === slot)
                    .map((a) => ({
                      id: a.id,
                      name: a.name,
                      hint: a.setName,
                      group: a.rank ? armorRankLabel(a.rank) : undefined,
                      rarity: a.rarity,
                      slots: a.decorationSlots,
                      skillIds: a.skills.map((g) => g.skillId),
                      metrics: { defense: a.defense ?? 0 },
                      detail:
                        [a.defense ? `Def ${a.defense}` : '', skillNames(a.skills)]
                          .filter(Boolean)
                          .join(' · ') || undefined,
                      // Velkhana's armor is named "Rimeguard": the monster makes it findable.
                      keywords: `${a.monster ?? ''} ${skillNames(a.skills)}`,
                    }))}
                />
                {piece && sel && (
                  <>
                    {piece.skills.length > 0 && (
                      <p className="piece-skills">{skillNames(piece.skills)}</p>
                    )}
                    <DecorationSlots
                      owner={SLOT_LABEL[slot]}
                      slots={piece.decorationSlots}
                      value={sel.decorations}
                      decorations={decorations}
                      idx={idx}
                      onChange={(i, decoId) => setArmorDeco(slot, i, decoId)}
                    />
                  </>
                )}
              </div>
            );
          })}
        </fieldset>

        <fieldset className="group" id="slot-charm">
          <legend>Charm</legend>
          <GearListbox
            label="Charm"
            filters={{ skills: skillFilters.charm, rarity: true }}
            value={selection.charm?.id ?? null}
            onChange={selectCharm}
            options={idx.data.charms.map((c) => ({
              id: c.id,
              name: c.name,
              rarity: c.rarity,
              skillIds: c.skills.map((g) => g.skillId),
              detail: skillNames(c.skills) || undefined,
              keywords: skillNames(c.skills),
            }))}
          />
          {selection.charm &&
            (() => {
              const c = idx.charm.get(selection.charm.id);
              return c ? <p className="piece-skills">{skillNames(c.skills)}</p> : null;
            })()}
        </fieldset>
      </section>

      <SkillsPanel build={build} sources={sources} />
    </div>
  );
}

function replaceDeco(piece: PieceSelection, i: number, decoId: string | null): PieceSelection {
  return { ...piece, decorations: piece.decorations.map((d, idx) => (idx === i ? decoId : d)) };
}
