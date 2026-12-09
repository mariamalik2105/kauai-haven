import { ArrowLeft } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { RULES } from '../engine/config';
import { FACTION_FACTS } from '../data/factionFacts';
import { FACTION_STORIES, VERMIN_STORY } from '../data/narrative';
import { FACTION_COLOR } from '../styles/theme';
import type { FactionId, GameState } from '../engine/types';
import { activeFaction } from '../engine/game';
import { turnGuide } from '../engine/guidance';
import { asset } from '../components/uiUtils';

const ORDER: FactionId[] = ['birds', 'locals', 'corpteva', 'tourists'];

/** "Your turn right now": the live turn guide, shown at the top of in-game Help. */
export function TurnHelp({ game }: { game: GameState }) {
  const spraying = useGame((s) => s.spraying);
  const selectedPiece = useGame((s) => s.selectedPiece);
  const f = activeFaction(game);
  const guide = turnGuide(game, { spraying, selectedPiece });
  return (
    <section className="rule-card turn-help" style={{ ['--c' as string]: FACTION_COLOR[f] }}>
      <h3>
        <img src={asset(FACTION_STORIES[f].art)} alt="" />
        {game.players[f].name}: your turn right now
      </h3>
      <p style={{ margin: '8px 0 4px', fontWeight: 700 }}>{guide.headline}</p>
      {guide.detail && <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-soft)' }}>{guide.detail}</p>}
      <ul className="turn-steps">
        {guide.steps.map((st) => (
          <li key={st.id} className={st.status}>
            <b>{st.label}</b> — {st.status === 'done' ? 'done this turn.' : st.status === 'blocked' ? `not available. ${st.reason}` : st.required ? 'required.' : 'optional.'}{' '}
            {st.status === 'todo' && <span>{st.effect}</span>}
          </li>
        ))}
        <li className={guide.canEnd ? 'todo' : 'blocked'}>
          <b>End turn</b> — {guide.endNote}
        </li>
      </ul>
      <p className="tag" style={{ marginTop: 10 }}>Controls</p>
      <ul>
        <li>Lit tiles are the ones you can choose. Hover a tile to see what clicking it would do; click to act.</li>
        <li>Esc cancels a selection. Drag to pan, scroll or + / − to zoom, 0 to see the whole island. H opens this help.</li>
      </ul>
    </section>
  );
}

export function RulesReference({ compact = false, focus }: { compact?: boolean; focus?: FactionId }) {
  const order = focus ? [focus, ...ORDER.filter((f) => f !== focus)] : ORDER;
  return (
    <div className="howto">
      <section className={compact ? '' : 'paper'}>
        <h2>The island</h2>
        <ul>
          <li>
            Four players share one device. The first faction to <b>{RULES.victoryPoints} victory points</b> wins at once.
          </li>
          <li>
            Each round the island moves first: <b>vermin spread {RULES.vermin.spreadPerRound} tile{RULES.vermin.spreadPerRound === 1 ? '' : 's'} at a time</b>{' '}
            into a neighbouring tile, repellent wears down, and the pesticide market shifts. Then{' '}
            {RULES.turnOrder.map((f) => FACTION_STORIES[f].name).join(', then ')} take their turns.
          </li>
          {RULES.vermin.respawnWhenGone && (
            <li>
              Vermin always come back: if every infestation has been cleared, {RULES.vermin.respawnCount} new ones appear on random tiles at the start of
              the next round.
            </li>
          )}
          <li>Tiles are the 24 numbered regions on the map. Two tiles are neighbours when their drawn borders touch.</li>
          <li>Lit tiles show where you can go or act; brightly lit ones are worth a visit. Hover any tile to read what is there.</li>
          <li>
            Changed your mind? <b>Back</b> (or Ctrl+Z) takes back your last action this turn, until you end the turn. A dice challenge cannot be taken back.
          </li>
        </ul>
      </section>
      <div className="cols">
        {order.map((f) => {
          const facts = FACTION_FACTS[f];
          return (
            <section key={f} className={`paper rule-card ${f === focus ? 'focus' : ''}`} style={{ ['--c' as string]: FACTION_COLOR[f] }}>
              <h3>
                <img src={asset(FACTION_STORIES[f].art)} alt="" />
                {FACTION_STORIES[f].name}
              </h3>
              <p style={{ margin: '6px 0 0', fontSize: 14 }}>{facts.goal}</p>
              <p className="tag" style={{ marginTop: 12 }}>Start</p>
              <ul>{facts.start.map((s) => <li key={s}>{s}</li>)}</ul>
              <p className="tag" style={{ marginTop: 12 }}>On your turn</p>
              <ul>{facts.turn.map((s) => <li key={s}>{s}</li>)}</ul>
              <p className="tag" style={{ marginTop: 12 }}>Scoring</p>
              <ul>{facts.scoring.map((s) => <li key={s}>{s}</li>)}</ul>
              <p className="tag" style={{ marginTop: 12 }}>Watch out</p>
              <ul>{facts.watch.map((s) => <li key={s}>{s}</li>)}</ul>
            </section>
          );
        })}
      </div>
      <section className={`${compact ? '' : 'paper'} rule-card`} style={{ ['--c' as string]: FACTION_COLOR.vermin }}>
        <h3>
          <img src={asset('assets/characters/vermin.png')} alt="" /> Vermin
        </h3>
        <p style={{ fontSize: 14 }}>{VERMIN_STORY}</p>
      </section>
    </div>
  );
}

export function HowToPlayScreen() {
  const go = useGame((s) => s.go);
  return (
    <div className="screen">
      <div className="backdrop dim" />
      <div className="scroll-page">
        <header className="page-head">
          <button className="icon-btn" onClick={() => go('menu')} aria-label="Back to menu">
            <ArrowLeft size={20} />
          </button>
          <h1>How to play</h1>
        </header>
        <RulesReference />
      </div>
    </div>
  );
}
