'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useActiveTitle } from '../../lib/data/title-context';
import { getMonsters } from '../../lib/data/monsters';
import { buildQuestions, questionsById } from '../../lib/domain/guess/questions';
import { searchQuestions } from '../../lib/domain/guess/search';
import { ask, giveUp, guess, newGame, remaining, restore } from '../../lib/domain/guess/game';
import {
  ELEMENTS,
  STATUSES,
  type Ailment,
  type GameState,
  type MonsterFacts,
  type MonsterType,
  type Stars,
} from '../../lib/domain/guess/types';
import { Combobox, type ComboOption } from './Combobox';

/** Browser save for the game in progress (FR-010). One game at a time. */
const KEY = 'mhlm.guess.v1';

const TYPE_LABEL: Record<MonsterType, string> = {
  'flying-wyvern': 'Flying Wyvern',
  'elder-dragon': 'Elder Dragon',
  'brute-wyvern': 'Brute Wyvern',
  'fanged-wyvern': 'Fanged Wyvern',
  'bird-wyvern': 'Bird Wyvern',
  'piscine-wyvern': 'Piscine Wyvern',
  'fanged-beast': 'Fanged Beast',
  relict: 'Relict',
};

const AILMENT_LABEL: Record<Ailment, string> = {
  fireblight: 'fireblight',
  waterblight: 'waterblight',
  thunderblight: 'thunderblight',
  iceblight: 'iceblight',
  dragonblight: 'dragonblight',
  blastblight: 'blastblight',
  poison: 'poison',
  sleep: 'sleep',
  paralysis: 'paralysis',
  bleed: 'bleeding',
  stun: 'stun',
  mud: 'mud',
  effluvia: 'effluvial buildup',
  'defense-down': 'defense down',
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const stars = (n: Stars) => (n === 0 ? '✕' : '★'.repeat(n));
/** Loose name match for the guess box: case, spaces, hyphens and apostrophes don't matter. */
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function loadSave(): unknown {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Guess the Monster (Feature 004): the game picks a secret monster; the player asks yes/no
 *  questions found by typing, guesses by name, or gives up. */
export function GuessGame() {
  const { titleId } = useActiveTitle();
  const bundle = getMonsters(titleId);
  if (!bundle) {
    return (
      <p className="guess-unavailable">
        Guess the Monster needs monster data, which this game title doesn&apos;t have yet. Switch
        the title to <strong>Monster Hunter: World</strong> to play.
      </p>
    );
  }
  return (
    <Game
      key={titleId}
      titleId={titleId}
      monsters={bundle.monsters}
      copyrightLine={bundle.provenance.sizeSource.copyright}
    />
  );
}

function Game({
  titleId,
  monsters,
  copyrightLine,
}: {
  titleId: string;
  monsters: MonsterFacts[];
  copyrightLine: string;
}) {
  const questions = useMemo(() => buildQuestions(monsters), [monsters]);
  const byId = useMemo(() => questionsById(questions), [questions]);
  const monsterById = useMemo(() => new Map(monsters.map((m) => [m.id, m])), [monsters]);
  const [state, setState] = useState<GameState | null>(null);
  const [announce, setAnnounce] = useState('');
  const [showFit, setShowFit] = useState(false);

  // Restore the saved game, or start one. Runs on the client only (SSR-safe).
  useEffect(() => {
    setState(restore(loadSave(), titleId, monsters, byId) ?? newGame(titleId, monsters));
  }, [titleId, monsters, byId]);

  useEffect(() => {
    if (!state) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // storage full or blocked: the game still works, it just won't survive a reload
    }
  }, [state]);

  const secret = state ? monsterById.get(state.secretId) : undefined;
  const askedIds = useMemo(
    () => new Map(state?.asked.map((a) => [a.questionId, a.answer]) ?? []),
    [state],
  );
  const fit = useMemo(
    () => (state ? remaining(monsters, byId, state) : monsters),
    [monsters, byId, state],
  );

  const questionOptions = useCallback(
    (query: string): ComboOption[] =>
      searchQuestions(questions, query, 12).map((q) => {
        const answer = askedIds.get(q.id);
        return answer === undefined
          ? { id: q.id, label: q.text }
          : { id: q.id, label: q.text, note: `asked: ${answer ? 'Yes' : 'No'}`, disabled: true };
      }),
    [questions, askedIds],
  );

  const guessed = useMemo(() => new Set(state?.guesses ?? []), [state]);
  const monsterOptions = useCallback(
    (query: string): ComboOption[] => {
      const q = squash(query);
      if (!q) return [];
      return monsters
        .filter((m) => squash(m.name).includes(q))
        .sort(
          (a, b) =>
            Number(!squash(a.name).startsWith(q)) - Number(!squash(b.name).startsWith(q)) ||
            a.name.localeCompare(b.name),
        )
        .slice(0, 10)
        .map((m) =>
          guessed.has(m.id)
            ? { id: m.id, label: m.name, note: 'guessed: No', disabled: true }
            : { id: m.id, label: m.name },
        );
    },
    [monsters, guessed],
  );

  if (!state || !secret) return <p className="muted">Loading…</p>;
  const playing = state.status === 'playing';
  const wrongGuesses = state.guesses.filter((id) => id !== state.secretId);

  function onAsk(questionId: string) {
    const q = byId.get(questionId);
    if (!state || !secret || !q) return;
    const next = ask(state, q, secret);
    setState(next);
    const answer = next.asked.find((a) => a.questionId === questionId)?.answer;
    if (answer !== undefined) setAnnounce(`${q.text} ${answer ? 'Yes.' : 'No.'}`);
  }

  function onGuess(monsterId: string) {
    if (!state) return;
    const m = monsterById.get(monsterId);
    const next = guess(state, monsterId);
    setState(next);
    if (m) {
      setAnnounce(next.status === 'won' ? `Yes! It's ${m.name}.` : `No, it isn't ${m.name}.`);
    }
  }

  function onGiveUp() {
    if (!state || !secret) return;
    setState(giveUp(state));
    setAnnounce(`It was ${secret.name}.`);
  }

  function onNewGame() {
    setState(newGame(titleId, monsters));
    setShowFit(false);
    setAnnounce('New game. A new monster has been picked.');
  }

  const counts = `${state.asked.length} question${state.asked.length === 1 ? '' : 's'} and ${state.guesses.length} guess${state.guesses.length === 1 ? '' : 'es'}`;

  return (
    <div className="guess-game">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announce}
      </p>

      {playing ? (
        <section className="guess-play" aria-label="Ask or guess">
          <Combobox
            label="Ask a yes/no question"
            placeholder='Type a word, e.g. "fire", "elder" or "roar"'
            optionsFor={questionOptions}
            onPick={onAsk}
            showWhenEmpty
            emptyText="No question matches that. Try a broader word, like an element, an ailment or a monster type."
            buttonLabel="Ask"
          />
          <Combobox
            label="Guess the monster"
            placeholder="Type a monster's name"
            optionsFor={monsterOptions}
            onPick={onGuess}
            emptyText="No monster has a name like that."
            buttonLabel="Guess"
          />
          <div className="guess-actions">
            <span className="muted small">So far: {counts}</span>
            <button type="button" className="guess-secondary" onClick={onGiveUp}>
              Give up
            </button>
          </div>
        </section>
      ) : (
        <section className={`guess-result ${state.status}`} aria-label="Result">
          <h2>
            {state.status === 'won' ? `You got it: ${secret.name}!` : `It was ${secret.name}.`}
          </h2>
          <p>{state.status === 'won' ? `Found in ${counts}.` : `You gave up after ${counts}.`}</p>
          <MonsterSummary
            monster={secret}
            variantName={secret.variantOf ? monsterById.get(secret.variantOf)?.name : undefined}
          />
          <button type="button" className="cta" onClick={onNewGame}>
            New game
          </button>
        </section>
      )}

      <section className="guess-log" aria-labelledby="asked-heading">
        <h2 id="asked-heading">Your questions</h2>
        {state.asked.length === 0 ? (
          <p className="muted small">None yet. Ask a question above to start narrowing it down.</p>
        ) : (
          <ol className="guess-asked" reversed>
            {[...state.asked].reverse().map((a) => (
              <li key={a.questionId}>
                <span>{byId.get(a.questionId)?.text ?? a.questionId}</span>
                <span className={`badge ${a.answer ? 'yes' : 'no'}`}>
                  {a.answer ? 'Yes' : 'No'}
                </span>
              </li>
            ))}
          </ol>
        )}
        {wrongGuesses.length > 0 && (
          <p className="guess-wrong">
            Not it:{' '}
            {wrongGuesses.map((id, i) => (
              <span key={id}>
                {i > 0 && ', '}
                <s>{monsterById.get(id)?.name ?? id}</s>
              </span>
            ))}
          </p>
        )}
      </section>

      <section className="guess-fit" aria-labelledby="fit-heading">
        <h2 id="fit-heading">
          Monsters that still fit: <span className="guess-fit-count">{fit.length}</span>
          <span className="muted small"> of {monsters.length}</span>
        </h2>
        <button
          type="button"
          className="linklike small"
          aria-expanded={showFit}
          aria-controls="fit-list"
          onClick={() => setShowFit((v) => !v)}
        >
          {showFit ? 'Hide them' : 'Show them'}
        </button>
        <ul id="fit-list" className="guess-fit-list" hidden={!showFit}>
          {showFit &&
            [...fit]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((m) => <li key={m.id}>{m.name}</li>)}
        </ul>
      </section>

      <p className="muted small guess-note">
        Answers come from the MHWorldData dataset ({monsters.length} Monster Hunter: World and
        Iceborne large monsters; Furious Rajang, Raging Brachydios and Safi&apos;jiiva are left out
        because the data has no ailments for them). Weaknesses are for each monster&apos;s normal
        form. There are no questions about habitats, breakable parts, wind pressure or tremors
        because the data doesn&apos;t cover every monster. Sizes are the game&apos;s size for an
        average one (the figure crowns are measured from), taken from the SmartHunter overlay&apos;s
        game data (MIT licence, {copyrightLine}).
      </p>
    </div>
  );
}

/** 1704.22 cm → "17.0 m"; Zorah Magdaros's 25764.59 → "257.6 m". */
function formatSize(cm: number): string {
  return `${(cm / 100).toFixed(1)} m`;
}

function MonsterSummary({ monster, variantName }: { monster: MonsterFacts; variantName?: string }) {
  return (
    <dl className="guess-facts">
      <dt>Type</dt>
      <dd>
        {TYPE_LABEL[monster.type]}
        {monster.expansion === 'iceborne' ? ' (Iceborne)' : ''}
        {variantName ? `, a variant of ${variantName}` : ''}
      </dd>
      <dt>Elements</dt>
      <dd>{ELEMENTS.map((e) => `${cap(e)} ${stars(monster.weakness[e])}`).join(' · ')}</dd>
      <dt>Status</dt>
      <dd>{STATUSES.map((s) => `${cap(s)} ${stars(monster.statusWeakness[s])}`).join(' · ')}</dd>
      <dt>Inflicts</dt>
      <dd>
        {monster.inflicts.length
          ? monster.inflicts.map((a) => AILMENT_LABEL[a]).join(', ')
          : 'nothing'}
      </dd>
      <dt>Size</dt>
      <dd>{formatSize(monster.sizeCm)} (average)</dd>
    </dl>
  );
}
