import { Home, RotateCcw } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { RULES } from '../engine/config';
import { FACTIONS } from '../engine/types';
import { TILE_IDS } from '../data/tiles';
import { FACTION_STORIES } from '../data/narrative';
import { FACTION_COLOR } from '../styles/theme';
import { Clouds } from '../components/ui';
import { asset } from '../components/uiUtils';

export function ResultsScreen() {
  const game = useGame((s) => s.game);
  const go = useGame((s) => s.go);
  if (!game || !game.winner) {
    return (
      <div className="screen">
        <div className="backdrop dim" />
        <div className="title-wrap">
          <button className="btn primary" onClick={() => go('menu')}>Back to menu</button>
        </div>
      </div>
    );
  }
  const w = game.winner;
  const story = FACTION_STORIES[w];
  const ranked = [...FACTIONS].sort((a, b) => game.players[b].vp - game.players[a].vp);
  const startStructures = RULES.locals.structures.length;
  const standing = TILE_IDS.filter((id) => game.tiles[id].structure).length;
  const stats = [
    { v: game.round, l: 'Rounds played' },
    { v: game.birds.hatched, l: 'Eggs hatched' },
    { v: game.corpteva.factories.length, l: 'Factories standing' },
    { v: game.tourists.visited.length, l: 'Attractions visited' },
    { v: `${standing}/${startStructures}`, l: 'Farms & center standing' },
    { v: TILE_IDS.filter((id) => game.tiles[id].vermin).length, l: 'Tiles with vermin' },
    { v: TILE_IDS.filter((id) => game.tiles[id].pesticide).length, l: 'Tiles still poisoned' },
  ];
  return (
    <div className="screen">
      <div className="backdrop dim" />
      <Clouds />
      <div className="scroll-page">
        <div className="results">
          <article className="paper winner" style={{ ['--c' as string]: FACTION_COLOR[w] }}>
            <div className="art">
              <img src={asset(story.art)} alt="" />
            </div>
            <div className="txt">
              <span className="tag">Round {game.round} · Victory</span>
              <h1 style={{ fontSize: 'clamp(34px, 5vw, 54px)' }}>
                {game.players[w].name !== story.name ? `${game.players[w].name} wins` : w === 'corpteva' ? 'Corpteva wins' : `The ${story.name} win`}
              </h1>
              <p style={{ margin: 0, color: 'var(--ink-soft)' }}>
                {w === 'corpteva' ? 'Corpteva was' : `The ${story.name} were`} the first to reach {RULES.victoryPoints} victory points, which ends the game
                immediately.
              </p>
            </div>
          </article>
          <section className="paper standings" aria-label="Final standings">
            {ranked.map((f, i) => (
              <div className="standing" key={f} style={{ ['--c' as string]: FACTION_COLOR[f] }}>
                <span className="rank">{i + 1}</span>
                <img src={asset(FACTION_STORIES[f].art)} alt="" style={{ width: 48, height: 40, objectFit: 'contain' }} />
                <div>
                  <b>{game.players[f].name}</b>
                  {game.players[f].name !== FACTION_STORIES[f].name && <span style={{ color: 'var(--muted)' }}> · {FACTION_STORIES[f].name}</span>}
                  <div className="bar">
                    <i style={{ width: `${Math.min(100, (game.players[f].vp / RULES.victoryPoints) * 100)}%` }} />
                  </div>
                </div>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700 }}>{game.players[f].vp}</span>
              </div>
            ))}
          </section>
          <section className="paper stats" aria-label="The island at the end">
            {stats.map((s) => (
              <div className="stat" key={s.l}>
                <b>{s.v}</b>
                <small>{s.l}</small>
              </div>
            ))}
          </section>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <button className="btn" onClick={() => go('menu')}>
              <Home size={18} /> Main menu
            </button>
            <button className="btn primary" onClick={() => go('setup')}>
              <RotateCcw size={18} /> Play again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
