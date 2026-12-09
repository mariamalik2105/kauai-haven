import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Minus, Plus } from 'lucide-react';
import { ActionDock } from '../components/ActionDock';
import { Chronicle, TopBar } from '../components/HudPanels';
import { FeedbackCallout, HoverCard, PromptBanner } from '../components/BoardOverlays';
import { SettingsPanel } from '../components/SettingsPanel';
import { Die, Modal } from '../components/ui';
import { asset, click, possessive } from '../components/uiUtils';
import { RulesReference, TurnHelp } from './HowToPlayScreen';
import { useGame } from '../store/gameStore';
import { useSettings } from '../store/settingsStore';
import { activeFaction, contestedStructures, currentFactoryCost } from '../engine/game';
import type { FactionId, GameEvent, GameState } from '../engine/types';
import { FACTION_STORIES } from '../data/narrative';
import { ADJACENCY, TILE_IDS } from '../data/tiles';
import { FACTION_FACTS } from '../data/factionFacts';
import { turnGuide } from '../engine/guidance';
import { FACTION_COLOR } from '../styles/theme';
import { RULES } from '../engine/config';
import { tileTitle } from '../data/tiles';
import { audio } from '../audio/AudioManager';

// Phaser is large; load it only when a game starts so the menus open instantly.
const PhaserBoard = lazy(() => import('../components/PhaserBoard').then((m) => ({ default: m.PhaserBoard })));

export function GameScreen() {
  const game = useGame((s) => s.game);
  const go = useGame((s) => s.go);
  const [help, setHelp] = useState(false);
  const [settings, setSettings] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const recenter = useGame((s) => s.recenter);
  const zoom = useGame((s) => s.zoom);

  const cancelSelection = useGame((s) => s.cancelSelection);
  const undo = useGame((s) => s.undo);

  // keyboard: +/- zoom, 0 recenter, Esc cancels the current selection, H opens help
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const dialogOpen = !!document.querySelector('.overlay');
      if (e.key === 'Escape' && !dialogOpen) cancelSelection();
      if (dialogOpen) return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        undo();
        return;
      }
      if (e.key === '+' || e.key === '=') zoom(0.15);
      if (e.key === '-') zoom(-0.15);
      if (e.key === '0') recenter();
      if (e.key === 'h' || e.key === 'H' || e.key === '?') setHelp(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom, recenter, cancelSelection, undo]);

  if (!game) return null;
  return (
    <div className="screen">
      <Suspense fallback={<div className="board-loading">Preparing the island…</div>}>
        <PhaserBoard />
      </Suspense>
      <div className="hud">
        <TopBar game={game} onHelp={() => setHelp(true)} onSettings={() => setSettings(true)} onMenu={() => setLeaving(true)} />
        {game.status === 'playing' && <ActionDock game={game} />}
        <PromptBanner game={game} />
        <Chronicle game={game} />
        <div className="zoom-ctl">
          <button className="icon-btn" onClick={() => zoom(0.2)} aria-label="Zoom in" title="Zoom in (+)">
            <Plus size={20} />
          </button>
          <button className="icon-btn" onClick={() => zoom(-0.2)} aria-label="Zoom out" title="Zoom out (−)">
            <Minus size={20} />
          </button>
          <button className="icon-btn" onClick={recenter} aria-label="Show whole island" title="Show whole island (0)">
            <Crosshair size={20} />
          </button>
        </div>
      </div>
      <HoverCard game={game} />
      <FeedbackCallout />
      <TurnCues game={game} />
      <PendingConfirm game={game} />
      <DiceChallenge game={game} />
      <TurnCard game={game} />
      {help && (
        <Modal title="How to play" onClose={() => setHelp(false)} className="wide-modal" labelledBy="rules-ref">
          {game.status === 'playing' && <TurnHelp game={game} />}
          <RulesReference compact focus={game.status === 'playing' ? activeFaction(game) : undefined} />
        </Modal>
      )}
      {settings && <SettingsPanel onClose={() => setSettings(false)} />}
      {leaving && (
        <Modal
          title="Leave the island?"
          onClose={() => setLeaving(false)}
          labelledBy="leave"
          actions={
            <>
              <button className="btn" onClick={() => setLeaving(false)}>
                Stay
              </button>
              <button className="btn primary" onClick={() => go('menu')}>
                Save &amp; return to menu
              </button>
            </>
          }
        >
          <p>Your game is saved automatically after every move. Choose “Continue game” from the menu to pick up where you left off.</p>
        </Modal>
      )}
    </div>
  );
}

/** Plays the faction turn cue (DEC1L Coding Systems) and island-phase sounds. */
function TurnCues({ game }: { game: GameState }) {
  const last = useRef<string>('');
  useEffect(() => {
    if (game.status !== 'playing') {
      if (last.current !== 'end') {
        last.current = 'end';
        audio.sfx('victory');
      }
      return;
    }
    const key = `${game.round}-${game.turnIndex}`;
    if (key === last.current) return;
    const first = last.current === '';
    last.current = key;
    if (first) return;
    if (game.events.some((e) => e.kind === 'round')) audio.turnCue('vermin');
    setTimeout(() => audio.turnCue(activeFaction(game)), 700);
  }, [game]);
  return null;
}

/** REV7: make the vermin's once-a-round spread obvious to every player, not only the first of the round. */
function VerminNote({ game }: { game: GameState }) {
  const v = RULES.vermin;
  const rate = `${v.spreadPerRound} neighbouring tile${v.spreadPerRound === 1 ? '' : 's'}`;
  let text: string;
  if (game.round < v.firstSpreadRound) text = `Vermin start spreading in round ${v.firstSpreadRound}: ${rate} at the start of each round.`;
  else {
    const spread = game.log.filter(
      (e) => e.round === game.round && e.faction === 'vermin' && (e.text.startsWith('Vermin spread') || e.text.startsWith('Vermin return')),
    );
    text = spread.length
      ? `${spread.map((e) => e.text).join(' ')} Vermin spread to ${rate} at the start of every round.`
      : `No new vermin this round: repellent and pesticide held them back. Vermin spread to ${rate} at the start of every round${
          v.respawnWhenGone ? `, and if all are cleared, ${v.respawnCount} new infestations appear` : ''
        }.`;
  }
  return (
    <p className="vermin-note">
      <img src={asset('assets/characters/vermin.png')} alt="" />
      <span>{text}</span>
    </p>
  );
}

function islandNews(events: GameEvent[]): string[] {
  const out: string[] = [];
  for (const e of events) {
    if (e.kind === 'nest-destroyed' && e.by === 'vermin') out.push(`A nest at ${tileTitle(e.tile)} was overrun`);
    if (e.kind === 'egg-hatched') out.push(`An egg hatched at ${tileTitle(e.tile)}!`);
    if (e.kind === 'market') out.push(`Market price: ${e.price} coin${e.price === 1 ? '' : 's'}`);
    if (e.kind === 'income' && e.pesticide) out.push(`Corpteva produced ${e.pesticide} pesticide`);
  }
  return out;
}

function TurnCard({ game }: { game: GameState }) {
  const turnCard = useGame((s) => s.turnCard);
  const dismiss = useGame((s) => s.dismissTurnCard);
  const enabled = useSettings((s) => s.turnCards);
  const news = useMemo(() => islandNews(game.events), [game.events]);
  useEffect(() => {
    if (!turnCard || !enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turnCard, enabled, dismiss]);
  if (!turnCard || !enabled || game.status !== 'playing') return null;
  const f = turnCard;
  const story = FACTION_STORIES[f];
  const name = game.players[f].name;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="turn-title">
      <div className="paper turn-card" style={{ ['--c' as string]: FACTION_COLOR[f] }}>
        <div className="band">
          <img src={asset(story.art)} alt="" />
        </div>
        <div className="body">
          <span className="tag">Round {game.round}</span>
          <h2 id="turn-title">{name === story.name ? `${possessive(story.name)} turn` : `${name}, you’re up`}</h2>
          {name !== story.name && <p style={{ margin: 0, fontWeight: 700 }}>Playing the {story.name}</p>}
          <VerminNote game={game} />
          {news.length > 0 && (
            <div className="events">
              {news.map((n) => (
                <span className="chip" key={n}>
                  {n}
                </span>
              ))}
            </div>
          )}
          <p className="turn-card-goal">
            <b>Goal:</b> {FACTION_FACTS[f].goal}
            <br />
            <b>This turn:</b> {turnGuide(game).headline}
          </p>
          <p style={{ margin: 0, color: 'var(--ink-soft)' }}>Pass the device to the {story.name} player.</p>
          <button
            className="btn faction"
            style={{ ['--c' as string]: FACTION_COLOR[f] }}
            autoFocus
            onClick={() => {
              click();
              dismiss();
            }}
          >
            Begin turn
          </button>
        </div>
      </div>
    </div>
  );
}

/** Confirmation for costly or irreversible choices: factory sites and farm-destroying sprays. */
function PendingConfirm({ game }: { game: GameState }) {
  const pending = useGame((s) => s.pending);
  const confirm = useGame((s) => s.confirmPending);
  const cancel = useGame((s) => s.cancelPending);
  if (!pending || !('tile' in pending)) return null;
  const tile = pending.tile;
  if (pending.type === 'TOURIST_SPRAY') {
    const farms = TILE_IDS.filter((id) => game.tiles[id].structure === 'farm' && (id === tile || ADJACENCY[tile].includes(id)));
    return (
      <Modal
        title={`Spray pesticide at ${tileTitle(tile)}?`}
        onClose={cancel}
        labelledBy="spray-confirm"
        actions={
          <>
            <button className="btn" onClick={cancel} autoFocus>
              Choose another tile
            </button>
            <button className="btn faction" style={{ ['--c' as string]: FACTION_COLOR.tourists }} onClick={confirm}>
              Spray anyway
            </button>
          </>
        }
      >
        <ul className="facts" style={{ marginTop: 10 }}>
          <li>
            <img src={asset('assets/ui/pesticide.png')} alt="" /> Uses 1 pesticide and clears the vermin here.
          </li>
          <li>
            <img src={asset('assets/structures/farm.png')} alt="" />
            <span>
              Pesticide destroys the {farms.map(tileTitle).join(' and ')} farm{farms.length > 1 ? 's' : ''} on or beside this tile. The Locals lose{' '}
              {farms.length > 1 ? 'those pieces' : 'that piece'}.
            </span>
          </li>
          <li>
            <img src={asset('assets/birds/bird.png')} alt="" /> Birds cannot land here until the Locals restore it.
          </li>
        </ul>
      </Modal>
    );
  }
  if (pending.type !== 'CORP_BUILD_FACTORY') return null;
  const contested = contestedStructures(game, tile);
  const cost = currentFactoryCost(game);
  const t = game.tiles[tile];
  const losses: string[] = [];
  if (t.nest) losses.push(t.egg ? 'a nest with an egg' : 'a nest');
  if (t.vermin) losses.push('vermin');
  if (t.pesticide) losses.push('pesticide residue');
  return (
    <Modal
      title={`Build at ${tileTitle(tile)}?`}
      onClose={cancel}
      labelledBy="factory-confirm"
      actions={
        <>
          <button className="btn" onClick={cancel}>
            Choose another site
          </button>
          <button className="btn faction" style={{ ['--c' as string]: FACTION_COLOR.corpteva }} onClick={confirm} autoFocus>
            {contested.length ? 'Build and face the challenge' : 'Build factory'}
          </button>
        </>
      }
    >
      <ul className="facts" style={{ marginTop: 10 }}>
        <li>
          <img src={asset('assets/ui/coins.png')} alt="" /> Cost: {cost === 0 ? 'free' : `${cost} coins (you have ${game.corpteva.coins})`} · Reward: +3 VP
        </li>
        {losses.length > 0 && (
          <li>
            <img src={asset('assets/structures/factory.png')} alt="" /> The factory destroys {losses.join(', ')} here.
          </li>
        )}
        {contested.length > 0 && (
          <li>
            <img src={asset('assets/characters/locals.png')} alt="" />
            <span>
              The Locals will challenge: {contested.map((c) => (c === 20 ? 'the research center' : `${tileTitle(c)} farm`)).join(', ')}. Both sides roll a die; higher wins.
              Win and {contested.length > 1 ? 'those structures are' : 'it is'} destroyed. Lose and you still pay the cost.
            </span>
          </li>
        )}
      </ul>
    </Modal>
  );
}

function DiceChallenge({ game }: { game: GameState }) {
  const diceEvent = game.events.find((e): e is Extract<GameEvent, { kind: 'dice' }> => e.kind === 'dice');
  const [closedSeq, setClosedSeq] = useState<number | null>(null);
  const [settledSeq, setSettledSeq] = useState<number | null>(null);
  const [face, setFace] = useState<[number, number]>([1, 1]);
  const seq = game.eventSeq;
  useEffect(() => {
    if (!diceEvent) return;
    audio.sfx('dice');
    const iv = setInterval(() => setFace([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]), 90);
    const to = setTimeout(
      () => {
        clearInterval(iv);
        setSettledSeq(seq);
      },
      useSettings.getState().reducedMotion ? 50 : 1300,
    );
    return () => {
      clearInterval(iv);
      clearTimeout(to);
    };
  }, [diceEvent, seq]);
  if (!diceEvent || closedSeq === seq) return null;
  const r = diceEvent.result;
  const rolling = settledSeq !== seq;
  const shown: [number, number] = rolling ? face : [r.corpteva.at(-1)!, r.locals.at(-1)!];
  const rerolls = r.corpteva.length - 1;
  const winner: FactionId = r.winner;
  const close = () => setClosedSeq(seq);
  return (
    <Modal
      title="The Locals challenge the factory"
      labelledBy="dice"
      onClose={rolling ? undefined : close}
      actions={
        !rolling && (
          <button className="btn primary" onClick={close} autoFocus>
            Continue
          </button>
        )
      }
    >
      <p style={{ margin: 0 }}>Site: {tileTitle(r.tile)}</p>
      <div className="dice-row">
        <div className="die-col" style={{ color: FACTION_COLOR.corpteva }}>
          <Die value={shown[0]} rolling={rolling} />
          Corpteva{RULES.corpteva.challengeCorptevaBonus ? ` (+${RULES.corpteva.challengeCorptevaBonus})` : ''}
        </div>
        <div className="die-col" style={{ color: FACTION_COLOR.locals }}>
          <Die value={shown[1]} rolling={rolling} />
          Locals
        </div>
      </div>
      {!rolling && (
        <p style={{ textAlign: 'center', fontWeight: 700, fontSize: 18, margin: '6px 0 0' }} aria-live="assertive">
          {winner === 'corpteva' ? 'Corpteva wins — the factory goes up.' : 'The Locals win — no factory is built.'}
          {rerolls > 0 && (
            <span style={{ display: 'block', fontSize: 13, fontWeight: 400, color: 'var(--ink-soft)' }}>
              ({rerolls} tied roll{rerolls > 1 ? 's were' : ' was'} re-rolled)
            </span>
          )}
        </p>
      )}
    </Modal>
  );
}
