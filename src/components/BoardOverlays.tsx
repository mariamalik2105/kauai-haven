/**
 * HTML layers over the Phaser board: the turn prompt banner, the tile hover card and click
 * feedback. Only the banner's own buttons take pointer input; the hover card and feedback
 * are `pointer-events: none`, so nothing here can ever swallow a click meant for a tile.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, MousePointerClick, X } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { activeFaction } from '../engine/game';
import { tilePreview, turnGuide } from '../engine/guidance';
import type { GameState } from '../engine/types';
import { FACTION_STORIES } from '../data/narrative';
import { FACTION_COLOR } from '../styles/theme';
import { tileTitle } from '../data/tiles';
import { TileFacts } from './HudPanels';
import { asset } from './uiUtils';
import { audio } from '../audio/AudioManager';

export function PromptBanner({ game }: { game: GameState }) {
  const spraying = useGame((s) => s.spraying);
  const selectedPiece = useGame((s) => s.selectedPiece);
  const pending = useGame((s) => s.pending);
  const cancel = useGame((s) => s.cancelSelection);
  if (game.status !== 'playing') return null;
  const f = activeFaction(game);
  const guide = turnGuide(game, { spraying, selectedPiece });
  const task = guide.boardTask;
  // With free movement every tile is legal; count the highlighted (worthwhile) ones instead.
  const n = task && 'featured' in task ? task.featured.length : task && 'targets' in task ? task.targets.length : null;
  const cancellable = spraying || !!selectedPiece || !!pending;
  return (
    <div className="prompt" style={{ ['--c' as string]: FACTION_COLOR[f] }} role="status" aria-live="polite">
      <span className="prompt-who">
        <img src={asset(FACTION_STORIES[f].art)} alt="" />
        {game.players[f].name}
      </span>
      <span className="prompt-text">
        {task && <MousePointerClick size={16} aria-hidden style={{ verticalAlign: -3, marginRight: 6 }} />}
        {guide.headline}
        {n != null && n > 0 && <span className="prompt-count">{n} {task && 'featured' in task ? 'highlighted' : 'lit'}</span>}
      </span>
      {cancellable && (
        <button className="btn small prompt-cancel" onClick={() => cancel()} title="Cancel (Esc)">
          <X size={15} /> Cancel
        </button>
      )}
    </div>
  );
}

/** Follows the pointer over the board: tile name, what is there, and what a click would do. */
export function HoverCard({ game }: { game: GameState }) {
  const tile = useGame((s) => s.hoverTile);
  const pointer = useGame((s) => s.pointer);
  const spraying = useGame((s) => s.spraying);
  const selectedPiece = useGame((s) => s.selectedPiece);
  const turnCard = useGame((s) => s.turnCard);
  const ref = useRef<HTMLDivElement>(null);
  // Position after layout so the card can flip away from screen edges (direct DOM write, no re-render).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!pointer || !el) return;
    const r = el.getBoundingClientRect();
    const pad = 18;
    let left = pointer.x + pad;
    let top = pointer.y + pad;
    if (left + r.width > window.innerWidth - 8) left = pointer.x - r.width - pad;
    if (top + r.height > window.innerHeight - 8) top = pointer.y - r.height - pad;
    el.style.left = `${Math.max(8, left)}px`;
    el.style.top = `${Math.max(8, top)}px`;
    el.style.visibility = 'visible';
  });
  if (tile == null || !pointer || turnCard) return null;
  const pv = game.status === 'playing' ? tilePreview(game, { spraying, selectedPiece }, tile) : null;
  return (
    <div ref={ref} className="paper hover-card" style={{ visibility: 'hidden' }} aria-hidden>
      <span className="num">Tile {tile}</span>
      <h3>{tileTitle(tile)}</h3>
      <TileFacts game={game} id={tile} />
      {pv?.verb && (
        <div className={`preview ${pv.ok ? 'ok' : 'no'} ${pv.contested ? 'contested' : ''}`}>
          <b>
            {pv.ok ? <CheckCircle2 size={15} aria-hidden /> : <AlertCircle size={15} aria-hidden />} {pv.ok ? `Click: ${pv.verb}` : `Cannot ${pv.verb[0].toLowerCase()}${pv.verb.slice(1)}`}
          </b>
          {pv.ok && pv.cost && <span className="pv-cost">{pv.cost}</span>}
          {!pv.ok && pv.reason && <span>{pv.reason}</span>}
          {pv.effects.map((e) => (
            <span key={e} className="pv-effect">
              {e}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Result of the last click or action: success, explanation of a refusal, or a tip. */
export function FeedbackCallout() {
  const fb = useGame((s) => s.feedback);
  const clear = useGame((s) => s.clearFeedback);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!fb) return;
    if (fb.tone === 'warn') audio.sfx('error');
    const t = setTimeout(clear, fb.tone === 'warn' ? 5200 : 3800);
    return () => clearTimeout(t);
  }, [fb, clear]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!fb || !el || !fb.at) return;
    const r = el.getBoundingClientRect();
    let left = fb.at.x - r.width / 2;
    let top = fb.at.y - r.height - 22;
    if (top < 150) top = fb.at.y + 26;
    left = Math.min(Math.max(8, left), window.innerWidth - r.width - 8);
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.visibility = 'visible';
  }, [fb]);
  if (!fb) return null;
  const Icon = fb.tone === 'ok' ? CheckCircle2 : fb.tone === 'warn' ? AlertCircle : Info;
  return (
    <div
      ref={ref}
      key={fb.id}
      className={`paper callout ${fb.tone} ${fb.at ? 'anchored' : 'docked'}`}
      style={fb.at ? { visibility: 'hidden' } : undefined}
      role={fb.tone === 'warn' ? 'alert' : 'status'}
    >
      <Icon size={18} aria-hidden />
      <span>
        {fb.text}
        {fb.hint && <small>{fb.hint}</small>}
      </span>
    </div>
  );
}

