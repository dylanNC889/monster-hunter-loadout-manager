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
import { ARMOR_RANK_ORDER, armorRankLabel, weaponTypeLabel } from '../../lib/data/labels';
import { GearPicker } from '../../components/build/GearPicker';
import { DecorationSlots } from '../../components/build/DecorationSlots';
import { SkillsPanel } from '../../components/build/SkillsPanel';
import { getOne, saveNew, updateOne } from '../../lib/local/store';
import { decodeBuild, encodeBuild } from '../../lib/share/encode';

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
  const { titleId, setTitleId } = useActiveTitle();
  const [selection, setSelection] = useState<Selection>(EMPTY);
  const [selectionTitle, setSelectionTitle] = useState(titleId);
  const [name, setName] = useState('');
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const build = useMemo(() => computeBuild(selection, idx), [selection, idx]);
  const sources = useMemo(() => explainSkills(selection, idx), [selection, idx]);
  const decorations = idx.data.decorations;

  // On arrival: ?b=<encoded> loads a shared build; ?load=<id> loads a saved one.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const b = params.get('b');
    if (b) {
      const decoded = decodeBuild(b);
      if (decoded) {
        setTitleId(decoded.titleId);
        setSelectionTitle(decoded.titleId);
        setSelection(decoded.selection);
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
        setTitleId(found.titleId);
        setSelectionTitle(found.titleId);
        setSelection(found.selection);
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
    const url = `${window.location.origin}/build?b=${encodeBuild(idx.data.title.id, selection)}`;
    try {
      await navigator.clipboard.writeText(url);
      setMsg('Build link copied to clipboard.');
    } catch {
      setMsg(url);
    }
  }

  function reset() {
    setSelection(EMPTY);
    setLoadedId(null);
    setName('');
    setMsg(null);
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
        </div>
        {msg && <p className="badge ok save-msg">{msg}</p>}

        <fieldset className="group">
          <legend>Weapon</legend>
          <GearPicker
            label="Weapon"
            searchable
            groupNoun="type"
            value={weaponSel?.id ?? null}
            onChange={selectWeapon}
            options={idx.data.weapons.map((w) => ({
              id: w.id,
              name: w.name,
              group: weaponTypeLabel(w.type),
              // The type moves into the category dropdown, but stays searchable.
              keywords: `${weaponTypeLabel(w.type)} ${w.type} ${skillNames(w.skills)}`,
            }))}
          />
          {weapon && weaponSel && (
            <>
              {weapon.skills.length > 0 && <p className="piece-skills">{skillNames(weapon.skills)}</p>}
              <DecorationSlots
                slots={weapon.slots}
                value={weaponSel.decorations}
                decorations={decorations}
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
              <div key={slot} className="armor-row">
                <GearPicker
                  label={SLOT_LABEL[slot]}
                  searchable
                  groupNoun="rank"
                  groupOrder={ARMOR_RANK_ORDER}
                  value={sel?.id ?? null}
                  onChange={(id) => selectArmor(slot, id)}
                  options={idx.data.armor
                    .filter((a) => a.slot === slot)
                    .map((a) => ({
                      id: a.id,
                      name: a.name,
                      hint: a.setName,
                      group: a.rank ? armorRankLabel(a.rank) : undefined,
                      keywords: skillNames(a.skills),
                    }))}
                />
                {piece && sel && (
                  <>
                    {piece.skills.length > 0 && <p className="piece-skills">{skillNames(piece.skills)}</p>}
                    <DecorationSlots
                      slots={piece.decorationSlots}
                      value={sel.decorations}
                      decorations={decorations}
                      onChange={(i, decoId) => setArmorDeco(slot, i, decoId)}
                    />
                  </>
                )}
              </div>
            );
          })}
        </fieldset>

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
