import { useState, type ReactNode } from 'react';
import { Check, ChevronRight, TrendingUp } from 'lucide-react';
import { highlightTargets, useGame } from '../store/gameStore';
import { ATTRACTIONS, RULES } from '../engine/config';
import { activeFaction, currentFactoryCost, legalActions, researchCenterStanding, validate } from '../engine/game';
import type { GameAction, GameState } from '../engine/types';
import { TILE_IDS, tileTitle } from '../data/tiles';
import { FACTION_STORIES } from '../data/narrative';
import { FACTION_FACTS } from '../data/factionFacts';
import { FACTION_COLOR } from '../styles/theme';
import { Modal } from './ui';
import { asset, click, possessive } from './uiUtils';

interface ActionProps {
  icon: string;
  title: string;
  desc: string;
  cost?: ReactNode;
  action?: GameAction;
  /** For tile-targeted steps: not a button press but a board interaction. */
  reason?: string | null;
  done?: boolean;
  armed?: boolean;
  onClick?: () => void;
  color: string;
}

function ActionButton({ icon, title, desc, cost, reason, done, armed, onClick, color }: ActionProps) {
  const disabled = !!reason && !done && !armed;
  return (
    <button
      className={`action ${armed ? 'armed' : ''} ${done ? 'done' : ''}`}
      style={{ ['--c' as string]: color }}
      disabled={disabled || done}
      onClick={() => {
        click();
        onClick?.();
      }}
      aria-describedby={undefined}
    >
      <img src={asset(icon)} alt="" />
      <span>
        <span className="t">{title}</span>
        <span className="d" style={{ display: 'block' }}>{desc}</span>
        {done ? (
          <span className="d" style={{ display: 'block', fontWeight: 700 }}>
            <Check size={13} style={{ verticalAlign: -2 }} /> Done this turn
          </span>
        ) : disabled ? (
          <span className="why" style={{ display: 'block' }}>{reason}</span>
        ) : null}
      </span>
      {cost != null ? <span className="cost">{cost}</span> : <ChevronRight size={18} aria-hidden />}
    </button>
  );
}

function Res({ icon, value, label }: { icon: string; value: ReactNode; label: string }) {
  return (
    <div className="paper-inset res">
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
  const [confirmEnd, setConfirmEnd] = useState(false);
  const endReason = validate(game, { type: 'END_TURN' });
  const nothingDone =
    !game.turn.moved && !game.turn.acted && !game.turn.bought && !game.turn.sprayed && !game.turn.visited && !game.turn.built && game.turn.sold === 0;
  const hasOtherMoves = legalActions(game).some((a) => a.type !== 'END_TURN');

  const endTurn = () => {
    if (nothingDone && hasOtherMoves) setConfirmEnd(true);
    else dispatch({ type: 'END_TURN' });
  };

  return (
    <aside className="paper dock" aria-label={`${story.name} actions`}>
      <div className="dock-head" style={{ ['--c' as string]: color }}>
        <img src={asset(story.art)} alt="" />
        <h2>{game.players[f].name}</h2>
        <p>{game.players[f].name !== story.name ? `${story.name} · ` : ''}{FACTION_FACTS[f].goal}</p>
      </div>
      <div className="dock-body">
        {f === 'birds' && <BirdsDock game={game} color={color} />}
        {f === 'locals' && <LocalsDock game={game} color={color} />}
        {f === 'corpteva' && <CorptevaDock game={game} color={color} />}
        {f === 'tourists' && <TouristsDock game={game} color={color} />}
        <TargetPicker game={game} color={color} />
      </div>
      <div className="dock-foot">
        <button className="btn faction" style={{ ['--c' as string]: color }} onClick={endTurn} disabled={!!endReason} title={endReason ?? undefined}>
          End {possessive(story.name)} turn
        </button>
        {endReason && <p className="why" style={{ margin: '6px 0 0', fontSize: 12, color: '#8a3a22', fontWeight: 700 }}>{endReason}</p>}
      </div>
      {confirmEnd && (
        <Modal
          title="End the turn without acting?"
          onClose={() => setConfirmEnd(false)}
          labelledBy="confirm-end"
          actions={
            <>
              <button className="btn" onClick={() => setConfirmEnd(false)}>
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
          <p>The {story.name} still have moves available this turn.</p>
        </Modal>
      )}
    </aside>
  );
}

/** Keyboard/screen-reader alternative to clicking lit tiles on the board. */
function TargetPicker({ game, color }: { game: GameState; color: string }) {
  const mode = useGame((s) => s.mode);
  const selectedPiece = useGame((s) => s.selectedPiece);
  const clickTile = useGame((s) => s.clickTile);
  const setHover = useGame((s) => s.setHover);
  const targets = highlightTargets(game, mode, selectedPiece);
  if (!targets.length) return null;
  return (
    <details className="picker">
      <summary>Choose a lit tile by name ({targets.length})</summary>
      <div className="stat-row" style={{ marginTop: 8 }}>
        {targets.map((t) => (
          <button
            key={t}
            className="chip"
            style={{ cursor: 'pointer', borderColor: color }}
            onClick={() => clickTile(t)}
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

function Hint({ color, children }: { color: string; children: ReactNode }) {
  return (
    <p className="hint" style={{ ['--c' as string]: color }}>
      {children}
    </p>
  );
}

/* ----------------------------------------------------------------- Birds */
function BirdsDock({ game, color }: { game: GameState; color: string }) {
  const dispatch = useGame((s) => s.dispatch);
  const eggs = TILE_IDS.filter((id) => game.tiles[id].egg);
  const nests = TILE_IDS.filter((id) => game.tiles[id].nest);
  const here = game.birds.tile;
  return (
    <>
      <div className="resources">
        <Res icon="assets/ui/vp_coin.png" value={game.players.birds.vp} label="Victory" />
        <Res icon="assets/structures/nest_empty.png" value={nests.length} label="Nests" />
        <Res icon="assets/structures/egg.png" value={eggs.length} label="Eggs" />
      </div>
      <p className="section-label">This turn</p>
      <div className="steps">
        <ActionButton
          color={color}
          icon="assets/birds/bird.png"
          title="Fly"
          desc={game.turn.moved ? `Landed at ${tileTitle(here!)}` : 'Click any lit tile. Humans and pesticide close a tile to Birds.'}
          done={game.turn.moved}
          armed={!game.turn.moved}
        />
        <ActionButton
          color={color}
          icon="assets/structures/nest_empty.png"
          title="Build a nest"
          desc={here ? `At ${tileTitle(here)}` : 'Fly somewhere first'}
          done={game.turn.acted && !!here && game.tiles[here].nest && !game.tiles[here].egg}
          reason={validate(game, { type: 'BIRD_BUILD_NEST' })}
          onClick={() => dispatch({ type: 'BIRD_BUILD_NEST' })}
        />
        <ActionButton
          color={color}
          icon="assets/structures/egg.png"
          title="Lay an egg"
          desc={`Hatches after ${RULES.birds.eggTurnsToHatch} Birds turns for +${RULES.birds.vpPerHatch} VP`}
          done={game.turn.acted && !!here && !!game.tiles[here].egg}
          reason={validate(game, { type: 'BIRD_LAY_EGG' })}
          onClick={() => dispatch({ type: 'BIRD_LAY_EGG' })}
        />
      </div>
      {eggs.length > 0 && (
        <>
          <p className="section-label">Eggs on the island</p>
          <div className="stat-row">
            {eggs.map((id) => (
              <span className="chip" key={id} title={tileTitle(id)}>
                <img src={asset('assets/structures/egg.png')} alt="" /> {id}: {game.tiles[id].egg!.turnsLeft} to hatch
              </span>
            ))}
          </div>
        </>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- Locals */
function LocalsDock({ game, color }: { game: GameState; color: string }) {
  const dispatch = useGame((s) => s.dispatch);
  const selectedPiece = useGame((s) => s.selectedPiece);
  const selectPiece = useGame((s) => s.selectPiece);
  const moved = game.locals.pieces.find((p) => p.id === game.turn.pieceId);
  const homeName = (home: number) => (home === 20 ? 'Research center' : `${tileTitle(home)} farm`);
  return (
    <>
      <div className="resources">
        <Res icon="assets/ui/vp_coin.png" value={game.players.locals.vp} label="Victory" />
        <Res icon="assets/characters/locals.png" value={game.locals.pieces.length} label="Pieces" />
        <Res icon="assets/structures/research_center.svg" value={researchCenterStanding(game) ? 'Open' : 'Lost'} label="Research" />
      </div>
      {game.locals.pieces.length === 0 ? (
        <Hint color={color}>Every farm and the research center have been lost. The Locals can only pass.</Hint>
      ) : (
        <>
          <p className="section-label">1 · Move one piece</p>
          {!game.turn.moved ? (
            <div className="steps">
              {game.locals.pieces.map((p) => (
                <button
                  key={p.id}
                  className={`action ${selectedPiece === p.id ? 'armed' : ''}`}
                  style={{ ['--c' as string]: color }}
                  onClick={() => {
                    click();
                    selectPiece(selectedPiece === p.id ? null : p.id);
                  }}
                  aria-pressed={selectedPiece === p.id}
                >
                  <img src={asset('assets/characters/locals.png')} alt="" />
                  <span>
                    <span className="t">{homeName(p.home)} piece</span>
                    <span className="d" style={{ display: 'block' }}>
                      Now at {tileTitle(p.tile)} ({p.tile})
                    </span>
                  </span>
                  <ChevronRight size={18} aria-hidden />
                </button>
              ))}
              <Hint color={color}>{selectedPiece ? 'Now click a lit neighbouring tile on the board.' : 'Pick a piece here or click it on the board.'}</Hint>
            </div>
          ) : (
            <Hint color={color}>
              <Check size={14} style={{ verticalAlign: -2 }} /> {homeName(moved!.home)} piece moved to {tileTitle(moved!.tile)}.
            </Hint>
          )}
          <p className="section-label">2 · Act where it lands (optional)</p>
          <div className="steps">
            <ActionButton
              color={color}
              icon="assets/ui/repellent.png"
              title="Repel vermin"
              desc={`Safe for Birds. Protects the tile for ${RULES.locals.repellentRounds} rounds.`}
              cost={`+${RULES.locals.vpRepel} VP`}
              reason={validate(game, { type: 'LOCALS_REPEL' })}
              onClick={() => dispatch({ type: 'LOCALS_REPEL' })}
            />
            <ActionButton
              color={color}
              icon="assets/structures/farm.png"
              title="Restore the land"
              desc="Heal a tile harmed by pesticide so Birds can return."
              cost={`+${RULES.locals.vpRestore} VP`}
              reason={validate(game, { type: 'LOCALS_RESTORE' })}
              onClick={() => dispatch({ type: 'LOCALS_RESTORE' })}
            />
            <ActionButton
              color={color}
              icon="assets/structures/egg.png"
              title="Collect an egg"
              desc="Carry it to the Juliet Rice Wichman Botanical Research Center."
              cost={`+${RULES.locals.vpCollectEgg} VP`}
              reason={validate(game, { type: 'LOCALS_COLLECT_EGG' })}
              onClick={() => dispatch({ type: 'LOCALS_COLLECT_EGG' })}
            />
          </div>
        </>
      )}
    </>
  );
}

/* -------------------------------------------------------------- Corpteva */
function CorptevaDock({ game, color }: { game: GameState; color: string }) {
  const dispatch = useGame((s) => s.dispatch);
  const mode = useGame((s) => s.mode);
  const setMode = useGame((s) => s.setMode);
  const c = game.corpteva;
  const cost = currentFactoryCost(game);
  const canBuildSomewhere = TILE_IDS.some((t) => validate(game, { type: 'CORP_BUILD_FACTORY', tile: t }) === null);
  const buildReason = game.turn.built
    ? null
    : canBuildSomewhere
      ? null
      : validate(game, { type: 'CORP_BUILD_FACTORY', tile: TILE_IDS.find((t) => t !== 6 && !game.tiles[t].factory) ?? 1 });
  return (
    <>
      <div className="resources">
        <Res icon="assets/ui/vp_coin.png" value={game.players.corpteva.vp} label="Victory" />
        <Res icon="assets/ui/coins.png" value={c.coins} label="Coins" />
        <Res icon="assets/ui/pesticide.png" value={c.pesticide} label="Pesticide" />
        <Res icon="assets/structures/factory.png" value={c.factories.length} label="Factories" />
      </div>
      <div className="paper-inset" style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <TrendingUp color={FACTION_COLOR.corpteva} aria-hidden />
        <span style={{ fontSize: 13, fontWeight: 700 }}>
          Open market: <b style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>{c.marketPrice}</b> coin{c.marketPrice === 1 ? '' : 's'} per pesticide
        </span>
      </div>
      <p className="section-label">This turn</p>
      <div className="steps">
        <ActionButton
          color={color}
          icon="assets/structures/factory.png"
          title={mode === 'build' ? 'Choose a site on the board…' : 'Build a factory'}
          desc={
            c.turnsTaken === 0
              ? 'Required on your first turn. Destroys whatever is on the tile.'
              : 'Destroys whatever is on the tile. White-lit sites will be challenged by the Locals.'
          }
          cost={cost === 0 ? 'Free' : `${cost} coins`}
          done={game.turn.built}
          armed={mode === 'build'}
          reason={buildReason}
          onClick={() => setMode(mode === 'build' ? 'default' : 'build')}
        />
        <ActionButton
          color={color}
          icon="assets/ui/coins.png"
          title="Sell to the open market"
          desc="Sell 1 pesticide at today’s price."
          cost={`+${c.marketPrice}`}
          reason={validate(game, { type: 'CORP_SELL_MARKET' })}
          onClick={() => dispatch({ type: 'CORP_SELL_MARKET' })}
        />
      </div>
      <Hint color={color}>Tourists may buy your pesticide on their turn: +{RULES.corpteva.touristSalePrice} coin each.</Hint>
    </>
  );
}

/* -------------------------------------------------------------- Tourists */
function TouristsDock({ game, color }: { game: GameState; color: string }) {
  const dispatch = useGame((s) => s.dispatch);
  const mode = useGame((s) => s.mode);
  const setMode = useGame((s) => s.setMode);
  const tr = game.tourists;
  const here = tr.tile;
  const a = ATTRACTIONS[here];
  const canSpray = TILE_IDS.some((t) => validate(game, { type: 'TOURIST_SPRAY', tile: t }) === null);
  const sprayReason = game.turn.sprayed ? null : canSpray ? null : tr.pesticide < 1 ? 'The Tourists have no pesticide.' : 'No vermin here or next door.';
  return (
    <>
      <div className="resources">
        <Res icon="assets/ui/vp_coin.png" value={game.players.tourists.vp} label="Victory" />
        <Res icon="assets/ui/coins.png" value={tr.coins} label="Coins" />
        <Res icon="assets/ui/pesticide.png" value={tr.pesticide} label="Pesticide" />
      </div>
      <p className="section-label">This turn</p>
      <div className="steps">
        <ActionButton
          color={color}
          icon="assets/ui/pesticide.png"
          title="Buy pesticide from Corpteva"
          desc={`Corpteva has ${game.corpteva.pesticide} in stock.`}
          cost={`${RULES.tourists.pesticidePrice} coin`}
          done={game.turn.bought}
          reason={validate(game, { type: 'TOURIST_BUY_PESTICIDE' })}
          onClick={() => dispatch({ type: 'TOURIST_BUY_PESTICIDE' })}
        />
        <ActionButton
          color={color}
          icon="assets/characters/tourist.png"
          title="Travel"
          desc={game.turn.moved ? `Arrived at ${tileTitle(here)}` : 'Click a lit neighbouring tile. Vermin block the way.'}
          done={game.turn.moved}
          armed={!game.turn.moved && mode === 'default'}
        />
        <ActionButton
          color={color}
          icon="assets/ui/pesticide.png"
          title={mode === 'spray' ? 'Choose a vermin tile…' : 'Spray pesticide'}
          desc="Clears vermin here or next door — but poisons the land for Birds, and destroys farms on or beside it."
          done={game.turn.sprayed}
          armed={mode === 'spray'}
          reason={sprayReason}
          onClick={() => setMode(mode === 'spray' ? 'default' : 'spray')}
        />
        <ActionButton
          color={color}
          icon="assets/ui/vp_coin.png"
          title={a ? `Visit ${tileTitle(here)}` : 'Visit an attraction'}
          desc={a ? 'Pay the entry fee.' : 'Travel to an attraction first.'}
          cost={a ? `${a.cost}c → ${a.vp} VP` : undefined}
          done={game.turn.visited}
          reason={validate(game, { type: 'TOURIST_VISIT' })}
          onClick={() => dispatch({ type: 'TOURIST_VISIT' })}
        />
      </div>
      <p className="section-label">Itinerary</p>
      <div className="stat-row">
        {Object.keys(ATTRACTIONS)
          .map(Number)
          .map((id) => {
            const seen = tr.visited.includes(id);
            return (
              <span className="chip" key={id} style={seen ? { background: 'var(--paper-2)', textDecoration: 'line-through' } : undefined} title={`${ATTRACTIONS[id].cost} coin(s), ${ATTRACTIONS[id].vp} VP`}>
                {seen && <Check size={13} />} {id} · {tileTitle(id)}
              </span>
            );
          })}
      </div>
    </>
  );
}
