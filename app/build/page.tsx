'use client';

import { useEffect, useMemo, useState } from 'react';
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
  const [name, setName] = useState('');
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const build = useMemo(() => computeBuild(selection, idx), [selection, idx]);
  const decorations = idx.data.decorations;

  // Load an existing loadout when arriving via /build?load=<id> (FR-016 open/edit).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('load');
    if (!id) return;
    (async () => {
      const res = await fetch(`/api/v1/loadouts/${id}`);
      if (!res.ok) {
        setSaveMsg(res.status === 401 ? 'Sign in to open your saved loadouts.' : 'Could not load that loadout.');
        return;
      }
      const row = (await res.json()) as { id: string; name: string; selection: Selection };
      setSelection(row.selection);
      setName(row.name);
      setLoadedId(row.id);
    })();
  }, []);

  // Extra searchable text so gear can be filtered by the skills it grants (FR-010).
  const skillWords = (grants: { skillId: string }[]): string =>
    grants.map((g) => idx.skill.get(g.skillId)?.name ?? '').join(' ');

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

  async function saveLoadout() {
    setSaving(true);
    setSaveMsg(null);
    try {
      const body = {
        name: name.trim() || 'Untitled loadout',
        titleId: idx.data.title.id,
        dataVersion: idx.data.title.dataVersion,
        selection,
      };
      const url = loadedId ? `/api/v1/loadouts/${loadedId}` : '/api/v1/loadouts';
      const res = await fetch(url, {
        method: loadedId ? 'PUT' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 401) return setSaveMsg('Please sign in to save (see the Sign in link above).');
      if (res.status === 503) return setSaveMsg('Saving needs the Supabase backend (not configured yet).');
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        return setSaveMsg(err?.error ?? 'Save failed.');
      }
      const row = (await res.json()) as { id: string };
      setLoadedId(row.id);
      setSaveMsg('Saved.');
    } finally {
      setSaving(false);
    }
  }

  const weaponSel = selection.weapon;
  const weapon = weaponSel ? idx.weapon.get(weaponSel.id) : undefined;

  return (
    <div className="builder">
      <section className="builder-controls">
        <div className="builder-topline">
          <h1>Loadout Builder</h1>
          <button
            type="button"
            className="reset"
            onClick={() => {
              setSelection(EMPTY);
              setLoadedId(null);
              setName('');
              setSaveMsg(null);
            }}
          >
            Reset
          </button>
        </div>
        <p className="muted small">Title: {idx.data.title.name}</p>

        {/* Save bar */}
        <div className="save-bar">
          <input
            type="text"
            className="gear-search"
            placeholder="Loadout name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Loadout name"
          />
          <button type="button" className="cta" onClick={saveLoadout} disabled={saving}>
            {saving ? '…' : loadedId ? 'Update' : 'Save'}
          </button>
          {saveMsg && <span className="muted small">{saveMsg}</span>}
        </div>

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
