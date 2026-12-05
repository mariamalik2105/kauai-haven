import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Home, Settings as SettingsIcon } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { RULES, ATTRACTIONS } from '../engine/config';
import { activeFaction, contestedStructures, isHumanOccupied } from '../engine/game';
import type { FactionId, GameState, TileId } from '../engine/types';
import { TILE_INFO, tileTitle } from '../data/tiles';
import { FACTION_STORIES } from '../data/narrative';
import { FACTION_COLOR } from '../styles/theme';
import { asset } from './uiUtils';

export function TopBar({ game, onHelp, onSettings, onMenu }: { game: GameState; onHelp: () => void; onSettings: () => void; onMenu: () => void }) {
  const active = game.status === 'playing' ? activeFaction(game) : null;
  return (
    <div className="topbar">
      <div className="paper round-pill" aria-live="polite">
        <img src={asset('assets/characters/volcano.png')} alt="" width={34} height={36} style={{ objectFit: 'contain' }} />
        <div>
          <small>Round</small>
          <span className="num">{game.round}</span>
        </div>
      </div>
      <div className="paper score-strip" role="list" aria-label="Victory points">
        {RULES.turnOrder.map((f) => (
          <ScoreChip key={f} f={f} game={game} active={active === f} />
        ))}
      </div>
      <div className="spacer" />
      <div className="tools">
        <button className="icon-btn" onClick={onHelp} aria-label="Rules reference" title="Rules reference">
          <BookOpen size={20} />
        </button>
        <button className="icon-btn" onClick={onSettings} aria-label="Settings" title="Settings">
          <SettingsIcon size={20} />
        </button>
        <button className="icon-btn" onClick={onMenu} aria-label="Save and return to menu" title="Save and return to menu">
          <Home size={20} />
        </button>
      </div>
    </div>
  );
}

function ScoreChip({ f, game, active }: { f: FactionId; game: GameState; active: boolean }) {
  const vp = game.players[f].vp;
  const story = FACTION_STORIES[f];
  const name = game.players[f].name;
  return (
    <div className={`score ${active ? 'active' : ''}`} style={{ ['--c' as string]: FACTION_COLOR[f] }} role="listitem" aria-label={`${story.name}${name !== story.name ? ` (${name})` : ''}: ${vp} of ${RULES.victoryPoints} victory points${active ? ', taking their turn' : ''}`}>
      <span className="avatar">
        <img src={asset(story.art)} alt="" />
      </span>
      <span>
        <span className="name">{name}</span>
        <span className="vp-track" aria-hidden>
          {Array.from({ length: RULES.victoryPoints }, (_, i) => (
            <i key={i} className={i < vp ? 'on' : ''} />
          ))}
        </span>
      </span>
      <span className="vp">{vp}</span>
    </div>
  );
}

export function TileInspector({ game }: { game: GameState }) {
  const hover = useGame((s) => s.hoverTile);
  const selected = useGame((s) => s.selectedTile);
  const id = hover ?? selected;
  if (id == null) {
    return (
      <aside className="paper inspector" aria-live="polite">
        <span className="num">The island</span>
        <h3>Hover a tile</h3>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-soft)' }}>
          Point at any numbered region to see what is there. Drag to pan, scroll to zoom.
        </p>
      </aside>
    );
  }
  return (
    <aside className="paper inspector" aria-live="polite">
      <span className="num">Tile {id}</span>
      <h3>{tileTitle(id)}</h3>
      <TileFacts game={game} id={id} />
    </aside>
  );
}

function TileFacts({ game, id }: { game: GameState; id: TileId }) {
  const t = game.tiles[id];
  const info = TILE_INFO[id];
  const items: { icon?: string; dot?: string; text: string }[] = [];
  if (info.note) items.push({ dot: '#fffaf0', text: info.note });
  if (t.structure === 'farm') items.push({ icon: 'assets/structures/farm.png', text: 'Locals farm' });
  if (t.structure === 'research') items.push({ icon: 'assets/structures/research_center.svg', text: 'Research center — eggs can be collected while it stands' });
  if (t.factory) items.push({ icon: 'assets/structures/factory.png', text: 'Corpteva factory' });
  const a = ATTRACTIONS[id];
  if (a) {
    const seen = game.tourists.visited.includes(id);
    items.push({ icon: 'assets/ui/coins.png', text: `Attraction: ${a.cost} coin${a.cost > 1 ? 's' : ''} → ${a.vp} VP${seen ? ' (already visited)' : ''}` });
  }
  if (t.vermin) items.push({ icon: 'assets/characters/vermin.png', text: 'Overrun by vermin — no eggs, no tourists' });
  if (t.repellent > 0) items.push({ icon: 'assets/ui/repellent.png', text: `Repellent: protected for ${t.repellent} more round${t.repellent > 1 ? 's' : ''}` });
  if (t.pesticide) items.push({ icon: 'assets/ui/pesticide.png', text: 'Pesticide — Birds cannot land until Locals restore it' });
  if (t.nest) items.push({ icon: t.egg ? 'assets/structures/nest.png' : 'assets/structures/nest_empty.png', text: t.egg ? `Nest with egg — hatches in ${t.egg.turnsLeft} Birds turn${t.egg.turnsLeft > 1 ? 's' : ''}` : 'Empty nest' });
  if (game.birds.tile === id) items.push({ icon: 'assets/birds/bird.png', text: 'The Birds are here' });
  const locals = game.locals.pieces.filter((p) => p.tile === id);
  if (locals.length) items.push({ icon: 'assets/characters/locals.png', text: `${locals.length} Locals piece${locals.length > 1 ? 's' : ''}` });
  if (game.tourists.tile === id) items.push({ icon: 'assets/characters/tourist.png', text: 'The Tourists are here' });
  if (game.status === 'playing' && activeFaction(game) === 'birds' && isHumanOccupied(game, id)) items.push({ dot: FACTION_COLOR.tourists, text: 'Closed to Birds (occupied by humans)' });
  if (game.status === 'playing' && activeFaction(game) === 'corpteva' && !t.factory && id !== RULES.corpteva.startTile) {
    const c = contestedStructures(game, id);
    if (c.length) items.push({ dot: FACTION_COLOR.locals, text: `A factory here would be challenged by the Locals (${c.map(tileTitle).join(', ')})` });
  }
  if (!items.length) items.push({ dot: '#9bbf7a', text: 'Open land' });
  return (
    <ul className="facts">
      {items.map((it, i) => (
        <li key={i}>
          {it.icon ? <img src={asset(it.icon)} alt="" /> : <span className="dot" style={{ background: it.dot }} />}
          <span>{it.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function Chronicle({ game }: { game: GameState }) {
  const [open, setOpen] = useState(true);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [game.log.length, open]);
  const items = game.log.slice(-60);
  return (
    <section className="paper chronicle" aria-label="Chronicle of events">
      <header>
        <span>Chronicle</span>
        <button className="btn ghost small" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Collapse chronicle' : 'Expand chronicle'}>
          {open ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
      </header>
      {open && (
        <ol ref={list} aria-live="polite">
          {items.flatMap((e, i) => {
            const out = [];
            if (i === 0 || items[i - 1].round !== e.round) {
              out.push(
                <li className="round-mark" key={`r${i}`}>
                  Round {e.round}
                </li>,
              );
            }
            const color = e.faction === 'vermin' ? FACTION_COLOR.vermin : FACTION_COLOR[e.faction];
            out.push(
              <li key={i}>
                <i style={{ background: color }} />
                <span>{e.text}</span>
              </li>,
            );
            return out;
          })}
        </ol>
      )}
    </section>
  );
}
