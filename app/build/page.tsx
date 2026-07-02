'use client';

import { useMemo, useState } from 'react';
import { ARMOR_SLOTS, type ArmorSlot, type PieceSelection, type Selection } from '../../lib/domain/types';
import { computeBuild } from '../../lib/domain/build';
import { useGameData } from '../../lib/data/useGameData';
import { GearPicker } from '../../components/build/GearPicker';
import { DecorationSlots } from '../../components/build/DecorationSlots';
import { SkillsPanel } from '../../components/build/SkillsPanel';

const EMPTY: Selection = { weapon: null, armor: {}, charm: null };

const SLOT_LABEL: Record<ArmorSlot, string> = {
  head: 'Head',
  chest: 'Chest',
  arms: 'Arms',
  waist: 'Waist',
  legs: 'Legs',
};

export default function BuildPage() {
  const idx = useGameData();
  const [selection, setSelection] = useState<Selection>(EMPTY);

  const build = useMemo(() => computeBuild(selection, idx), [selection, idx]);

  const decorations = idx.data.decorations;

  // Extra searchable text so gear can be filtered by the skills it grants (FR-010).
  const skillWords = (grants: { skillId: string }[]): string =>
    grants.map((g) => idx.skill.get(g.skillId)?.name ?? '').join(' ');

  // --- Weapon ---
  function selectWeapon(id: string | null) {
    if (!id) return setSelection((s) => ({ ...s, weapon: null }));
    const w = idx.weapon.get(id);
    if (!w) return;
    setSelection((s) => ({ ...s, weapon: { id, decorations: w.slots.map(() => null) } }));
  }
  function setWeaponDeco(i: number, decoId: string | null) {
    setSelection((s) => (s.weapon ? { ...s, weapon: replaceDeco(s.weapon, i, decoId) } : s));
  }

  // --- Armor ---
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

  // --- Charm ---
  function selectCharm(id: string | null) {
    setSelection((s) => ({ ...s, charm: id ? { id } : null }));
  }

  const weaponSel = selection.weapon;
  const weapon = weaponSel ? idx.weapon.get(weaponSel.id) : undefined;

  return (
    <div className="builder">
      <section className="builder-controls">
        <div className="builder-topline">
          <h1>Loadout Builder</h1>
          <button type="button" className="reset" onClick={() => setSelection(EMPTY)}>
            Reset
          </button>
        </div>
        <p className="muted small">Title: {idx.data.title.name}</p>

        {/* Weapon */}
        <fieldset className="group">
          <legend>Weapon</legend>
          <GearPicker
            label="Weapon"
            searchable
            value={weaponSel?.id ?? null}
            onChange={selectWeapon}
            options={idx.data.weapons.map((w) => ({
              id: w.id,
              name: w.name,
              hint: w.type,
              keywords: skillWords(w.skills),
            }))}
          />
          {weapon && weaponSel && (
            <DecorationSlots
              slots={weapon.slots}
              value={weaponSel.decorations}
              decorations={decorations}
              onChange={setWeaponDeco}
            />
          )}
        </fieldset>

        {/* Armor */}
        <fieldset className="group">
          <legend>Armor</legend>
          {ARMOR_SLOTS.map((slot) => {
            const sel = selection.armor[slot] ?? null;
            const piece = sel ? idx.armor.get(sel.id) : undefined;
            return (
              <div key={slot} className="armor-row">
                <GearPicker
                  label={SLOT_LABEL[slot]}
                  searchable
                  value={sel?.id ?? null}
                  onChange={(id) => selectArmor(slot, id)}
                  options={idx.data.armor
                    .filter((a) => a.slot === slot)
                    .map((a) => ({
                      id: a.id,
                      name: a.name,
                      hint: a.setId ?? a.groupId,
                      keywords: skillWords(a.skills),
                    }))}
                />
                {piece && sel && (
                  <DecorationSlots
                    slots={piece.decorationSlots}
                    value={sel.decorations}
                    decorations={decorations}
                    onChange={(i, decoId) => setArmorDeco(slot, i, decoId)}
                  />
                )}
              </div>
            );
          })}
        </fieldset>

        {/* Charm */}
        <fieldset className="group">
          <legend>Charm</legend>
          <GearPicker
            label="Charm"
            searchable
            value={selection.charm?.id ?? null}
            onChange={selectCharm}
            options={idx.data.charms.map((c) => ({
              id: c.id,
              name: c.name,
              keywords: skillWords(c.skills),
            }))}
          />
        </fieldset>
      </section>

      <SkillsPanel build={build} />
    </div>
  );
}

function replaceDeco(piece: PieceSelection, i: number, decoId: string | null): PieceSelection {
  return { ...piece, decorations: piece.decorations.map((d, idx) => (idx === i ? decoId : d)) };
}
