import { useState, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronRight, ChevronUp, CircleSlash, Lightbulb, MousePointerClick, TrendingUp, Undo2, X } from 'lucide-react';
import { highlightTargets, uiSelection, useGame } from '../store/gameStore';
import { useSettings } from '../store/settingsStore';
import { ATTRACTIONS, RULES } from '../engine/config';
import { activeFaction, legalActions, researchCenterStanding } from '../engine/game';
import { pieceName, touristPlan, turnGuide, type GuideStep, type StepId } from '../engine/guidance';
import type { GameAction, GameState } from '../engine/types';
import { TILE_IDS, tileTitle } from '../data/tiles';
import { FACTION_STORIES, NARRATOR, VERMIN_STORY } from '../data/narrative';
import { FACTION_FACTS } from '../data/factionFacts';
import { nextTip } from '../data/tips';
import { FACTION_COLOR } from '../styles/theme';
import { Modal } from './ui';
import { asset, click, possessive } from './uiUtils';

const STEP_ICON: Record<StepId, string> = {
  fly: 'assets/birds/bird.png',
  nest: 'assets/structures/nest_empty.png',
  egg: 'assets/structures/egg.png',
  move: 'assets/characters/locals.png',
  repel: 'assets/ui/repellent.png',
  restore: 'assets/structures/farm.png',
  collect: 'assets/structures/egg.png',
  build: 'assets/structures/factory.png',
  sell: 'assets/ui/coins.png',
  buy: 'assets/ui/pesticide.png',
  travel: 'assets/characters/tourist.png',
  spray: 'assets/ui/pesticide.png',
  visit: 'assets/ui/vp_coin.png',
};

const PANEL_ACTION: Partial<Record<StepId, GameAction>> = {
  nest: { type: 'BIRD_BUILD_NEST' },
  egg: { type: 'BIRD_LAY_EGG' },
  repel: { type: 'LOCALS_REPEL' },
  restore: { type: 'LOCALS_RESTORE' },
  collect: { type: 'LOCALS_COLLECT_EGG' },
  sell: { type: 'CORP_SELL_MARKET' },
  buy: { type: 'TOURIST_BUY_PESTICIDE' },
  visit: { type: 'TOURIST_VISIT' },
};

function StatusPill({ step }: { step: GuideStep }) {
  if (step.status === 'done')
    return (
      <span className="pill done">
        <Check size={12} aria-hidden /> Done
      </span>
    );
  if (step.status === 'blocked')
    return (
      <span className="pill blocked">
        <CircleSlash size={12} aria-hidden /> Not available
      </span>
    );
  return <span className={`pill ${step.required ? 'required' : 'optional'}`}>{step.required ? 'Required' : 'Optional'}</span>;
}

/** One action card. Unavailable cards stay focusable and explain themselves when pressed. */
function ActionCard({
  step,
  color,
  armed,
  detail,
  cost,
  onActivate,
}: {
  step: GuideStep;
  color: string;
  armed: boolean;
  detail: boolean;
  cost?: ReactNode;
  onActivate: () => void;
}) {
  const notify = useGame((s) => s.notify);
  const blocked = step.status === 'blocked';
  const done = step.status === 'done';
  const boardStep = step.where !== 'panel';
  return (
    <button
      className={`action ${armed ? 'armed' : ''} ${done ? 'done' : ''} ${blocked ? 'blocked' : ''} ${step.required && !done ? 'required' : ''}`}
      style={{ ['--c' as string]: color }}
      aria-disabled={blocked || done}
      aria-describedby={`why-${step.id}`}
      title={blocked ? step.reason ?? undefined : undefined}
      onClick={() => {
        click();
        if (done) notify(`${step.label}: already done this turn.`, 'info');
        else if (blocked) notify(step.reason ?? `${step.label} is not available right now.`, 'warn');
        else onActivate();
      }}
    >
      <img src={asset(STEP_ICON[step.id])} alt="" />
      <span>
        <span className="t">
          {step.label} <StatusPill step={step} />
        </span>
        {detail && !blocked && !done && (
          <span className="d" style={{ display: 'block' }}>
            {step.effect}
          </span>
        )}
        {blocked && step.reason && (
          <span className="why" id={`why-${step.id}`} style={{ display: 'block' }}>
            {step.reason}
          </span>
        )}
        {!blocked && !done && boardStep && (
          <span className="where" style={{ display: 'block' }}>
            <MousePointerClick size={13} aria-hidden /> {armed ? 'Choose a lit tile on the board' : step.id === 'spray' ? 'Press, then choose a lit tile' : 'On the board'}
          </span>
        )}
      </span>
      {cost != null ? <span className="cost">{cost}</span> : <ChevronRight size={18} aria-hidden />}
    </button>
  );
}

function Res({ icon, value, label }: { icon: string; value: ReactNode; label: string }) {
  return (
    <div className="paper-inset res" title={label}>
      <img src={asset(icon)} alt="" />
      <span>
        <b>{value}</b>
        <small>{label}</small>
      </span>
    </div>
  );
}

export function ActionDock({ game }: { game: GameState }) {
  const f = activeFaction(game);
  const story = FACTION_STORIES[f];
  const color = FACTION_COLOR[f];
  const dispatch = useGame((s) => s.dispatch);
  const notify = useGame((s) => s.notify);
  const spraying = useGame((s) => s.spraying);
  const selectedPiece = useGame((s) => s.selectedPiece);
  const setSpraying = useGame((s) => s.setSpraying);
  const nudgeBoard = useGame((s) => s.nudgeBoard);
  const undo = useGame((s) => s.undo);
  const undoTop = useGame((s) => s.undoStack.at(-1)?.label ?? null);
  const undoLock = useGame((s) => s.undoLock);
  const detail = useSettings((s) => s.guideDetail);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const guide = turnGuide(game, { spraying, selectedPiece });
  const nothingDone =
    !game.turn.moved && !game.turn.acted && !game.turn.bought && !game.turn.sprayed && !game.turn.visited && !game.turn.built && game.turn.sold === 0;
  const hasOtherMoves = legalActions(game).some((a) => a.type !== 'END_TURN');

  const endTurn = () => {
    click();
    if (!guide.canEnd) {
      notify(guide.endReason ?? 'You cannot end the turn yet.', 'warn');
      return;
    }
    if (nothingDone && hasOtherMoves) setConfirmEnd(true);
    else dispatch({ type: 'END_TURN' });
  };

  const activate = (step: GuideStep) => {
    const panel = PANEL_ACTION[step.id];
    if (panel) {
      dispatch(panel);
      return;
    }
    if (step.id === 'spray') {
      setSpraying(!spraying);
      return;
    }
    const n = guide.boardTask && 'targets' in guide.boardTask ? guide.boardTask.targets.length : 0;
    const what: Partial<Record<StepId, string>> = {
      fly: `Click one of the ${n} lit tiles to fly there.`,
      build: `Click one of the ${n} lit tiles to choose a factory site.`,
      travel: RULES.tourists.moveAnywhere
        ? 'Click any tile to travel there. Brightly lit tiles are attractions you can still visit.'
        : `Click one of the ${n} lit neighbouring tiles to travel there.`,
      move: selectedPiece
        ? RULES.locals.moveAnywhere
          ? 'Click any tile to move the selected piece, or its own tile to keep it there.'
          : 'Click a lit tile next to the selected piece.'
        : 'Click one of your circled pieces on the board, or pick one below.',
    };
    nudgeBoard(what[step.id] ?? 'Choose a lit tile on the board.');
  };

  const costOf = (step: GuideStep): ReactNode => {
    switch (step.id) {
      case 'build':
        return step.effect.split(' · ')[0];
      case 'sell':
        return `+${game.corpteva.marketPrice}c`;
      case 'buy':
        return `${RULES.tourists.pesticidePrice}c`;
      case 'visit': {
        const a = ATTRACTIONS[game.tourists.tile];
        return a ? `${a.cost}c → ${a.vp} VP` : undefined;
      }
      case 'repel':
      case 'restore':
      case 'collect':
        return '+1 VP';
      default:
        return undefined;
    }
  };

  const task = guide.boardTask;
  const armedStep: StepId | null = !task
    ? null
    : task.kind === 'fly'
      ? 'fly'
      : task.kind === 'build'
        ? 'build'
        : task.kind === 'travel'
          ? 'travel'
          : task.kind === 'spray'
            ? 'spray'
            : 'move';

  return (
    <aside className="paper dock" aria-label={`${story.name} turn`}>
      <div className="dock-head" style={{ ['--c' as string]: color }}>
        <img src={asset(story.art)} alt="" />
        <span className="round-tag">Round {game.round} · your turn</span>
        <h2>{game.players[f].name}</h2>
        <p>
          {game.players[f].name !== story.name ? `${story.name} · ` : ''}
          {FACTION_FACTS[f].goal}
        </p>
      </div>
      {/* keyed per turn so each player starts at the top of the panel */}
      <div className="dock-body" key={`${game.round}-${game.turnIndex}`}>
        <GuideCard game={game} color={color} />
        <div>
          <p className="section-label">This turn</p>
          <div className="steps">
            {guide.steps.length === 0 && <p className="hint" style={{ ['--c' as string]: color }}>No actions are possible this turn.</p>}
            {guide.steps.map((st) => (
              <div key={st.id} style={{ display: 'contents' }}>
                <ActionCard step={st} color={color} armed={armedStep === st.id} detail={detail} cost={costOf(st)} onActivate={() => activate(st)} />
                {st.id === 'move' && task?.kind === 'pick-piece' && <PiecePicker game={game} color={color} />}
                {st.id === 'move' && task?.kind === 'move-piece' && <SelectedPiece game={game} color={color} pieceId={task.pieceId} />}
              </div>
            ))}
          </div>
        </div>
        <Resources game={game} />
        <FactionExtras game={game} />
        <TargetPicker game={game} color={color} />
      </div>
      <div className="dock-foot">
        <div className="foot-row">
          <button
            className={`btn back-btn ${undoTop ? '' : 'locked'}`}
            onClick={() => {
              click();
              undo();
            }}
            aria-disabled={!undoTop}
            title={undoTop ? `Take back: ${undoTop}` : (undoLock ?? 'Nothing to take back yet this turn')}
            aria-label={undoTop ? `Back: take back “${undoTop}”` : 'Back: nothing to take back'}
          >
            <Undo2 size={17} aria-hidden /> Back
          </button>
          <button className={`btn faction end-btn ${guide.canEnd ? '' : 'locked'}`} style={{ ['--c' as string]: color }} onClick={endTurn} aria-disabled={!guide.canEnd} aria-describedby="end-note">
            End {possessive(story.name)} turn
          </button>
        </div>
        <p id="end-note" className={`end-note ${guide.canEnd ? '' : 'warn'}`}>
          {guide.endNote}
        </p>
      </div>
      {confirmEnd && (
        <Modal
          title="End the turn without acting?"
          onClose={() => setConfirmEnd(false)}
          labelledBy="confirm-end"
          actions={
            <>
              <button className="btn" onClick={() => setConfirmEnd(false)} autoFocus>
                Keep playing
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  setConfirmEnd(false);
                  dispatch({ type: 'END_TURN' });
                }}
              >
                End turn
              </button>
            </>
          }
        >
          <p>
            The {story.name} have not done anything yet. Still available:{' '}
            {guide.steps
              .filter((s) => s.status === 'todo')
              .map((s) => s.label.toLowerCase())
              .join(', ')}
            .
          </p>
        </Modal>
      )}
    </aside>
  );
}

/* ------------------------------------------------------------ guide card */

/** Writers' lines (XLSX) for this moment, in the order they should be heard. */
function narrationFor(game: GameState): { id: string; who: string; art: string; text: string }[] {
  const f = activeFaction(game);
  const story = FACTION_STORIES[f];
  const out: { id: string; who: string; art: string; text: string }[] = [];
  if (game.round === 1 && f === RULES.turnOrder[0]) out.push({ id: 'intro', who: NARRATOR.name, art: 'assets/characters/volcano.png', text: NARRATOR.intro });
  if (game.round === RULES.vermin.firstSpreadRound && f === RULES.turnOrder[0])
    out.push({ id: 'vermin', who: NARRATOR.name, art: 'assets/characters/volcano.png', text: VERMIN_STORY });
  if (game.round === 1) out.push({ id: `r1-${f}`, who: story.name, art: story.art, text: story.firstTurn });
  if (game.round === 2) out.push({ id: `r2-${f}`, who: story.name, art: story.art, text: story.secondTurn });
  return out;
}

function GuideCard({ game, color }: { game: GameState; color: string }) {
  const spraying = useGame((s) => s.spraying);
  const selectedPiece = useGame((s) => s.selectedPiece);
  const heard = useGame((s) => s.narrationHeard);
  const markHeard = useGame((s) => s.markNarrationHeard);
  const guided = useSettings((s) => s.guided);
  const detail = useSettings((s) => s.guideDetail);
  const seenTips = useSettings((s) => s.seenTips);
  const setSettings = useSettings((s) => s.set);
  const [expanded, setExpanded] = useState<string | null>(null);
  const guide = turnGuide(game, { spraying, selectedPiece });
  const line = guided ? narrationFor(game).find((n) => !heard.includes(n.id)) : undefined;
  const tip = detail ? nextTip(game, seenTips) : null;
  return (
    <section className="guide" style={{ ['--c' as string]: color }} aria-live="polite" aria-label="What to do next">
      <div className="guide-top">
        <span className="guide-label">Next</span>
        <button
          className="btn ghost small guide-toggle"
          onClick={() => setSettings({ guideDetail: !detail })}
          aria-pressed={!detail}
          title={detail ? 'Show only the essential next step' : 'Show explanations and tips'}
        >
          {detail ? <ChevronUp size={16} /> : <ChevronDown size={16} />} {detail ? 'Less help' : 'More help'}
        </button>
      </div>
      <p className="guide-headline">{guide.headline}</p>
      {detail && guide.detail && <p className="guide-detail">{guide.detail}</p>}
      {line && (
        <div className="guide-voice">
          <img src={asset(line.art)} alt="" />
          <div className="bubble">
            <span className="who">{line.who}</span>
            <span className={`voice-text ${expanded === line.id ? 'open' : ''}`}>{line.text}</span>
            <span className="voice-actions">
              {line.text.length > 180 && (
                <button className="btn ghost small" onClick={() => setExpanded(expanded === line.id ? null : line.id)} aria-expanded={expanded === line.id}>
                  {expanded === line.id ? 'Show less' : 'Read all'}
                </button>
              )}
              <button className="btn small" onClick={() => markHeard(line.id)}>
                {line.id === 'intro' ? 'Thank you' : 'Got it'}
              </button>
            </span>
          </div>
        </div>
      )}
      {tip && !line && (
        <div className="guide-tip">
          <Lightbulb size={16} aria-hidden />
          <div>
            <b>{tip.title}.</b> {tip.text}
          </div>
          <button className="icon-btn tiny" onClick={() => setSettings({ seenTips: [...seenTips, tip.id] })} aria-label={`Dismiss tip: ${tip.title}`} title="Got it">
            <X size={14} />
          </button>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------ resources */

function Resources({ game }: { game: GameState }) {
  const f = activeFaction(game);
  const vp = <Res icon="assets/ui/vp_coin.png" value={`${game.players[f].vp}/${RULES.victoryPoints}`} label="VP" />;
  if (f === 'birds') {
    const nests = TILE_IDS.filter((id) => game.tiles[id].nest).length;
    const eggs = TILE_IDS.filter((id) => game.tiles[id].egg).length;
    return (
      <div className="resources">
        {vp}
        <Res icon="assets/structures/nest_empty.png" value={nests} label="Nests" />
        <Res icon="assets/structures/egg.png" value={eggs} label="Eggs" />
      </div>
    );
  }
  if (f === 'locals')
    return (
      <div className="resources">
        {vp}
        <Res icon="assets/characters/locals.png" value={game.locals.pieces.length} label="Pieces" />
        <Res icon="assets/structures/research_center.svg" value={researchCenterStanding(game) ? 'Open' : 'Lost'} label="Research" />
      </div>
    );
  if (f === 'corpteva')
    return (
      <div className="resources">
        {vp}
        <Res icon="assets/ui/coins.png" value={game.corpteva.coins} label="Coins" />
        <Res icon="assets/ui/pesticide.png" value={game.corpteva.pesticide} label="Pesticide" />
        <Res icon="assets/structures/factory.png" value={game.corpteva.factories.length} label="Factories" />
      </div>
    );
  return (
    <div className="resources">
      {vp}
      <Res icon="assets/ui/coins.png" value={game.tourists.coins} label="Coins" />
      <Res icon="assets/ui/pesticide.png" value={game.tourists.pesticide} label="Pesticide" />
    </div>
  );
}

/* ---------------------------------------------------------- Locals helpers */

function PiecePicker({ game, color }: { game: GameState; color: string }) {
  const selectPiece = useGame((s) => s.selectPiece);
  const notify = useGame((s) => s.notify);
  return (
    <div className="piece-list" role="group" aria-label="Choose a piece to move">
      {game.locals.pieces.map((p) => (
        <button
          key={p.id}
          className="chip piece-chip"
          style={{ borderColor: color }}
          onClick={() => {
            click();
            selectPiece(p.id);
            notify(
              RULES.locals.moveAnywhere
                ? `${pieceName(game, p.id)} selected. Click any tile to move it${RULES.locals.mayStay ? ', or its own tile to keep it there' : ''}.`
                : `${pieceName(game, p.id)} selected. Now click a lit neighbouring tile.`,
              'info',
            );
          }}
        >
          <img src={asset('assets/characters/locals.png')} alt="" />
          {pieceName(game, p.id)} · at {p.tile}
        </button>
      ))}
    </div>
  );
}

function SelectedPiece({ game, color, pieceId }: { game: GameState; color: string; pieceId: string }) {
  const cancel = useGame((s) => s.cancelSelection);
  const dispatch = useGame((s) => s.dispatch);
  const p = game.locals.pieces.find((x) => x.id === pieceId);
  if (!p) return null;
  return (
    <div className="selected-piece" style={{ ['--c' as string]: color }}>
      <span>
        <b>{pieceName(game, pieceId)}</b> selected at {tileTitle(p.tile)} ({p.tile}).
      </span>
      {RULES.locals.mayStay && (
        <button className="btn small" onClick={() => (click(), dispatch({ type: 'LOCALS_MOVE', pieceId, tile: p.tile }))}>
          Keep it here
        </button>
      )}
      <button className="btn small" onClick={() => cancel()}>
        Choose another
      </button>
    </div>
  );
}

/* ------------------------------------------------------------- extras */

function FactionExtras({ game }: { game: GameState }) {
  const f = activeFaction(game);
  if (f === 'birds') {
    const eggs = TILE_IDS.filter((id) => game.tiles[id].egg);
    if (!eggs.length) return null;
    return (
      <div>
        <p className="section-label">Hatching</p>
        <div className="stat-row" style={{ marginTop: 10 }}>
          {eggs.map((id) => {
            const left = game.tiles[id].egg!.turnsLeft;
            return (
              <span className="chip" key={id} title={tileTitle(id)}>
                <img src={asset('assets/structures/egg.png')} alt="" /> {tileTitle(id)}: {left === 1 ? 'hatches next Birds turn' : `${left} turns`}
              </span>
            );
          })}
        </div>
      </div>
    );
  }
  if (f === 'corpteva') {
    const c = game.corpteva;
    return (
      <div className="paper-inset market">
        <TrendingUp color={FACTION_COLOR.corpteva} aria-hidden />
        <span>
          Open market: <b>{c.marketPrice}</b> coin{c.marketPrice === 1 ? '' : 's'} per pesticide · Tourists pay {RULES.corpteva.touristSalePrice} coin each
        </span>
      </div>
    );
  }
  if (f === 'tourists') {
    const tr = game.tourists;
    const plan = new Map(touristPlan(game).map((p) => [p.tile, p.steps]));
    return (
      <div>
        <p className="section-label">Itinerary</p>
        <div className="stat-row" style={{ marginTop: 10 }}>
          {Object.keys(ATTRACTIONS)
            .map(Number)
            .map((id) => {
              const seen = tr.visited.includes(id);
              const steps = plan.get(id);
              const a = ATTRACTIONS[id];
              return (
                <span
                  className={`chip ${seen ? 'seen' : ''}`}
                  key={id}
                  title={`${a.cost} coin${a.cost > 1 ? 's' : ''} → ${a.vp} VP${
                    seen
                      ? ' · visited'
                      : steps === 0
                        ? ' · you are here'
                        : steps != null
                          ? RULES.tourists.moveAnywhere
                            ? ' · one trip away'
                            : ` · ${steps} step${steps === 1 ? '' : 's'} away`
                          : a.cost > tr.coins
                            ? ' · cannot afford'
                            : ' · blocked by vermin'
                  }`}
                >
                  {seen && <Check size={13} />} {tileTitle(id)}
                  {!seen && steps === 0 && <small className="dist">here</small>}
                  {!seen && steps != null && steps > 0 && !RULES.tourists.moveAnywhere && <small className="dist">{steps}</small>}
                  {!seen && steps == null && <small className="dist">{a.cost > tr.coins ? `${a.cost}c` : 'vermin'}</small>}
                </span>
              );
            })}
        </div>
      </div>
    );
  }
  return null;
}

/** Keyboard/screen-reader alternative to clicking lit tiles on the board. */
function TargetPicker({ game, color }: { game: GameState; color: string }) {
  const spraying = useGame((s) => s.spraying);
  const selectedPiece = useGame((s) => s.selectedPiece);
  const sel = uiSelection({ spraying, selectedPiece });
  const clickTile = useGame((s) => s.clickTile);
  const dispatch = useGame((s) => s.dispatch);
  const setHover = useGame((s) => s.setHover);
  const targets = highlightTargets(game, sel);
  const task = turnGuide(game, sel).boardTask;
  if (!targets.length) return null;
  const featured = task && 'featured' in task ? new Set(task.featured) : null;
  const ordered = featured ? [...targets.filter((t) => featured.has(t)), ...targets.filter((t) => !featured.has(t))] : targets;
  const choose = (t: number) =>
    task?.kind === 'move-piece' ? dispatch({ type: 'LOCALS_MOVE', pieceId: task.pieceId, tile: t }) : clickTile(t);
  return (
    <details className="picker">
      <summary>Choose a tile by name ({targets.length})</summary>
      <div className="stat-row" style={{ marginTop: 8 }}>
        {ordered.map((t) => (
          <button
            key={t}
            className={`chip ${featured && !featured.has(t) ? 'plain' : ''}`}
            style={{ cursor: 'pointer', borderColor: color }}
            onClick={() => choose(t)}
            onFocus={() => setHover(t)}
            onMouseEnter={() => setHover(t)}
            onBlur={() => setHover(null)}
          >
            {t} · {tileTitle(t)}
          </button>
        ))}
      </div>
    </details>
  );
}
