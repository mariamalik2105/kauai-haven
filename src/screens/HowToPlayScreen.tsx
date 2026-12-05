import { ArrowLeft } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { RULES } from '../engine/config';
import { FACTION_FACTS } from '../data/factionFacts';
import { FACTION_STORIES, VERMIN_STORY } from '../data/narrative';
import { FACTION_COLOR } from '../styles/theme';
import type { FactionId } from '../engine/types';
import { asset } from '../components/uiUtils';

const ORDER: FactionId[] = ['birds', 'locals', 'corpteva', 'tourists'];

export function RulesReference({ compact = false }: { compact?: boolean }) {
  return (
    <div className="howto">
      <section className={compact ? '' : 'paper'}>
        <h2>The island</h2>
        <ul>
          <li>
            Four players share one device. The first faction to <b>{RULES.victoryPoints} victory points</b> wins at once.
          </li>
          <li>
            Each round the island moves first: <b>vermin spread</b> to {RULES.vermin.spreadPerRound} neighbouring tiles, repellent wears down, and the
            pesticide market shifts. Then {RULES.turnOrder.map((f) => FACTION_STORIES[f].name).join(', then ')} take their turns.
          </li>
          <li>Tiles are the 24 numbered regions on the map. Two tiles are neighbours when their drawn borders touch.</li>
          <li>Lit tiles show where you can go or act. Hover any tile to read what is there.</li>
        </ul>
      </section>
      <div className="cols">
        {ORDER.map((f) => {
          const facts = FACTION_FACTS[f];
          return (
            <section key={f} className="paper rule-card" style={{ ['--c' as string]: FACTION_COLOR[f] }}>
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
