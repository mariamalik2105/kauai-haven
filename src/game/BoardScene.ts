/**
 * Phaser 4 board renderer. Displays the authoritative GameState from the store; it never
 * changes rules state itself — clicks go back through the store to the engine.
 */
import Phaser from 'phaser';
import { BOARD, TILE_GEOMETRY, TILE_IDS } from '../data/tiles';
import { highlightTargets, uiSelection, useGame } from '../store/gameStore';
import { useSettings } from '../store/settingsStore';
import { activeFaction, contestedStructures, legalActions } from '../engine/game';
import { tilePreview, turnGuide } from '../engine/guidance';
import type { GameEvent, GameState, TileId } from '../engine/types';
import { FACTION_COLOR, hex, OCEAN, OCEAN_DEEP } from '../styles/theme';
import { audio } from '../audio/AudioManager';

const W = BOARD.width;
const H = BOARD.height;
const BASE = import.meta.env.BASE_URL;

type Slot = 'structure' | 'nest' | 'vermin' | 'bird' | 'locals' | 'tourist' | 'repel' | 'pesticide';
/** Token positions as angles (degrees, 0 = east, 90 = south) on a ring around each tile's numeral,
 *  so pieces never cover the board numbers. Repellent sits behind the numeral. */
const SLOT_ANGLE: Record<Slot, number | null> = {
  structure: 150,
  nest: 85,
  vermin: -35,
  bird: 22,
  locals: 210,
  tourist: -95,
  repel: null,
  pesticide: -150,
};

/** Island extent in board space (union of tile polygons), used to frame the camera. */
const ISLAND = (() => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const id of TILE_IDS) {
    const p = TILE_GEOMETRY[id].polygon;
    for (let i = 0; i < p.length; i += 2) {
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
      y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
    }
  }
  return { x0: x0 - 30, y0: y0 - 30, x1: x1 + 30, y1: y1 + 30 };
})();

interface Visual {
  key: string;
  obj: Phaser.GameObjects.Container;
  tile: TileId;
  badge?: Phaser.GameObjects.Text;
}

export class BoardScene extends Phaser.Scene {
  private polys = new Map<TileId, Phaser.Geom.Polygon>();
  private desat = new Map<TileId, Phaser.GameObjects.Image>();
  private tint!: Phaser.GameObjects.Graphics;
  private hl!: Phaser.GameObjects.Graphics;
  private hover!: Phaser.GameObjects.Graphics;
  private tokens!: Phaser.GameObjects.Container;
  private visuals = new Map<string, Visual>();
  private labels = new Map<TileId, Phaser.GameObjects.Text>();
  private waves!: Phaser.GameObjects.TileSprite;
  private unsub: Array<() => void> = [];
  private lastEventSeq = -1;
  private lastGameRef: GameState | null = null;
  private pulse = 0;
  private drag = { down: false, moved: false, x: 0, y: 0, sx: 0, sy: 0 };
  private recenterSeq = 0;
  private zoomSeq = 0;
  private flashSeq = 0;
  private nudgeSeq = 0;
  /** Seconds remaining for the strong "here are your targets" pulse. */
  private nudge = 0;

  constructor() {
    super('board');
  }

  preload() {
    const a = (p: string) => `${BASE}assets/${p}`;
    this.load.image('board', a('terrain/board.webp'));
    for (const id of TILE_IDS) this.load.image(`desat-${id}`, a(`terrain/tiles/desat_${id}.webp`));
    this.load.image('bird', a('birds/bird.png'));
    this.load.image('locals', a('characters/locals.png'));
    this.load.image('tourist', a('characters/tourist.png'));
    this.load.image('corp', a('characters/corp.png'));
    this.load.image('vermin', a('characters/vermin.png'));
    this.load.image('nest', a('structures/nest.png'));
    this.load.image('nest-empty', a('structures/nest_empty.png'));
    this.load.image('egg', a('structures/egg.png'));
    this.load.image('factory', a('structures/factory.png'));
    this.load.image('farm', a('structures/farm.png'));
    this.load.svg('research', a('structures/research_center.svg'), { width: 320, height: 260 });
    this.load.image('repellent', a('ui/repellent.png'));
    this.load.image('pesticide', a('ui/pesticide.png'));
    this.load.image('vp', a('ui/vp_coin.png'));
  }

  create() {
    this.cameras.main.setBackgroundColor(OCEAN_DEEP);
    this.makeWaveTexture();
    this.waves = this.add.tileSprite(W / 2, H / 2, W * 4, H * 4, 'waves').setAlpha(0.55);

    // soft cast shadow under the island
    this.add.image(W / 2 + 14, H / 2 + 22, 'board').setTint(0x0b2a30).setTintMode(Phaser.TintModes.FILL).setAlpha(0.35);
    this.add.image(W / 2, H / 2, 'board');

    for (const id of TILE_IDS) {
      const g = TILE_GEOMETRY[id];
      const pts: number[] = g.polygon;
      this.polys.set(id, new Phaser.Geom.Polygon(pts));
      const [x, y, w, h] = (g as unknown as { overlay: number[] }).overlay;
      this.desat.set(id, this.add.image(x + w / 2, y + h / 2, `desat-${id}`).setVisible(false).setAlpha(0));
    }
    this.tint = this.add.graphics();
    this.hl = this.add.graphics();
    this.hover = this.add.graphics();
    for (const id of TILE_IDS) {
      const [lx, ly] = TILE_GEOMETRY[id].label;
      const t = this.add
        .text(lx, ly, String(id), {
          fontFamily: 'Comfortaa, sans-serif',
          fontStyle: '700',
          fontSize: '46px',
          color: '#ffffff',
          stroke: '#1c2b2a',
          strokeThickness: 7,
        })
        .setOrigin(0.5)
        .setAlpha(0.95);
      this.labels.set(id, t);
    }
    this.tokens = this.add.container(0, 0);

    this.setupCamera();
    this.setupInput();

    const store = useGame;
    this.unsub.push(
      store.subscribe((s) => {
        if (s.game && s.game !== this.lastGameRef) this.syncState(s.game);
        if (s.recenterSeq !== this.recenterSeq) {
          this.recenterSeq = s.recenterSeq;
          this.fitCamera(true);
        }
        if (s.zoomRequest.seq !== this.zoomSeq) {
          this.zoomSeq = s.zoomRequest.seq;
          this.zoomBy(s.zoomRequest.delta);
        }
        if (s.flash.seq !== this.flashSeq) {
          this.flashSeq = s.flash.seq;
          if (s.flash.tile != null) this.flashTile(s.flash.tile);
        }
        if (s.nudgeSeq !== this.nudgeSeq) {
          this.nudgeSeq = s.nudgeSeq;
          this.nudge = 1.6;
        }
      }),
    );
    const initial = store.getState();
    this.recenterSeq = initial.recenterSeq;
    this.zoomSeq = initial.zoomRequest.seq;
    this.flashSeq = initial.flash.seq;
    this.nudgeSeq = initial.nudgeSeq;
    if (initial.game) {
      this.lastEventSeq = initial.game.eventSeq; // don't replay old events on (re)load
      this.syncState(initial.game, true);
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsub.forEach((u) => u()));
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.unsub.forEach((u) => u()));
    this.scale.on(Phaser.Scale.Events.RESIZE, () => this.fitCamera(false));

    if (import.meta.env.DEV) {
      // Test hook for scripts/shoot.mjs (browser automation); not present in production builds.
      (window as unknown as { __kh: unknown }).__kh = {
        tileScreen: (id: TileId) => {
          const cam = this.cameras.main;
          const [x, y] = TILE_GEOMETRY[id].anchor;
          const r = this.game.canvas.getBoundingClientRect();
          return { x: r.left + (x - cam.worldView.x) * cam.zoom, y: r.top + (y - cam.worldView.y) * cam.zoom };
        },
        zoom: (d: number) => this.zoomBy(d),
        store: useGame,
        legal: legalActions,
        contested: contestedStructures,
        guide: turnGuide,
      };
    }
  }

  update(_t: number, dt: number) {
    const reduced = useSettings.getState().reducedMotion;
    if (!reduced) {
      this.waves.tilePositionX += dt * 0.006;
      this.waves.tilePositionY += dt * 0.0035;
    }
    this.pulse += dt / 1000;
    this.nudge = Math.max(0, this.nudge - dt / 1000);
    this.drawOverlays();
  }

  /* ---------------------------------------------------------------- camera */

  private minZoom = 0.3;
  private fitZoom = 1;

  private setupCamera() {
    this.fitCamera(true);
  }

  private fitCamera(force: boolean) {
    const cam = this.cameras.main;
    const vw = this.scale.width;
    const vh = this.scale.height;
    // leave room for the HUD: top bar, action dock (left) and tile panel (right) on wide screens
    const wide = vw > 1100;
    const left = wide ? 356 : 16;
    const right = wide ? 16 : 16;
    // wide: top bar (92) + the turn prompt banner above the board; narrow: the banner sits above the bottom dock
    const top = wide ? 92 + 70 : 132;
    const bottom = wide ? 16 : Math.round(vh * 0.46) + 24 + 70;
    const iw = ISLAND.x1 - ISLAND.x0;
    const ih = ISLAND.y1 - ISLAND.y0;
    const z = Math.min((vw - left - right) / iw, (vh - top - bottom) / ih);
    this.fitZoom = Math.max(0.12, z);
    this.minZoom = this.fitZoom * 0.75;
    if (force || cam.zoom < this.minZoom) {
      cam.setZoom(this.fitZoom);
      const cx = (ISLAND.x0 + ISLAND.x1) / 2;
      const cy = (ISLAND.y0 + ISLAND.y1) / 2;
      // centre the island inside the free area between the HUD panels
      const dx = (left - right) / 2 / this.fitZoom;
      const dy = (top - bottom) / 2 / this.fitZoom;
      cam.centerOn(cx - dx, cy - dy);
    }
    this.clampCamera();
  }

  private clampCamera() {
    const cam = this.cameras.main;
    const view = cam.worldView;
    const cx = view.centerX;
    const cy = view.centerY;
    const nx = Phaser.Math.Clamp(cx, -200, W + 200);
    const ny = Phaser.Math.Clamp(cy, -200, H + 200);
    if (nx !== cx || ny !== cy) cam.centerOn(nx, ny);
  }

  private zoomBy(delta: number, px?: number, py?: number) {
    const cam = this.cameras.main;
    const before = cam.getWorldPoint(px ?? this.scale.width / 2, py ?? this.scale.height / 2);
    const z = Phaser.Math.Clamp(cam.zoom * (1 + delta), this.minZoom, this.fitZoom * 3.2);
    cam.setZoom(z);
    cam.preRender();
    const after = cam.getWorldPoint(px ?? this.scale.width / 2, py ?? this.scale.height / 2);
    cam.scrollX += before.x - after.x;
    cam.scrollY += before.y - after.y;
    this.clampCamera();
  }

  /* ----------------------------------------------------------------- input */

  private tileAt(wx: number, wy: number): TileId | null {
    for (const [id, p] of this.polys) if (Phaser.Geom.Polygon.Contains(p, wx, wy)) return id;
    return null;
  }

  /** Board-space pointer → page coordinates (for the HTML hover card and click feedback). */
  private screenPoint(p: Phaser.Input.Pointer) {
    const r = this.game.canvas.getBoundingClientRect();
    return { x: r.left + p.x * (r.width / this.scale.width), y: r.top + p.y * (r.height / this.scale.height) };
  }

  private setupInput() {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.drag = { down: true, moved: false, x: p.x, y: p.y, sx: this.cameras.main.scrollX, sy: this.cameras.main.scrollY };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const cam = this.cameras.main;
      if (this.drag.down) {
        const dx = p.x - this.drag.x;
        const dy = p.y - this.drag.y;
        if (!this.drag.moved && Math.hypot(dx, dy) > 8) this.drag.moved = true;
        if (this.drag.moved) {
          cam.scrollX = this.drag.sx - dx / cam.zoom;
          cam.scrollY = this.drag.sy - dy / cam.zoom;
          this.clampCamera();
        }
      }
      const wp = cam.getWorldPoint(p.x, p.y);
      const t = this.tileAt(wp.x, wp.y);
      const store = useGame.getState();
      store.setHover(t, t != null && !this.drag.moved ? this.screenPoint(p) : null);
      this.game.canvas.style.cursor = this.drag.moved ? 'grabbing' : t != null ? this.cursorFor(t) : 'grab';
    });
    const release = (p: Phaser.Input.Pointer) => {
      if (this.drag.down && !this.drag.moved) {
        const wp = this.cameras.main.getWorldPoint(p.x, p.y);
        const t = this.tileAt(wp.x, wp.y);
        const store = useGame.getState();
        if (t != null) store.clickTile(t, this.screenPoint(p));
        else if (store.game?.status === 'playing' && turnGuide(store.game, uiSelection(store)).boardTask)
          store.notify('That is open ocean. Click one of the numbered tiles on the island.', 'info', null, this.screenPoint(p));
      }
      this.drag.down = false;
      this.drag.moved = false;
    };
    this.input.on('pointerup', release);
    this.input.on('gameout', () => {
      this.drag.down = false;
      useGame.getState().setHover(null, null);
    });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      this.zoomBy(dy > 0 ? -0.12 : 0.12, p.x, p.y);
    });
  }

  private cursorFor(tile: TileId) {
    const s = useGame.getState();
    if (!s.game || s.game.status !== 'playing') return 'default';
    const pv = tilePreview(s.game, uiSelection(s), tile);
    if (pv.verb == null) return 'help';
    return pv.ok ? 'pointer' : 'not-allowed';
  }

  /** Brief red outline on a tile the player could not use. */
  private flashTile(tile: TileId) {
    const reduced = useSettings.getState().reducedMotion;
    const pts = this.polyPoints(tile);
    const g = this.add.graphics();
    const draw = (k: number) => {
      g.clear();
      g.fillStyle(0xb9542f, 0.22 * (1 - k));
      g.fillPoints(pts, true);
      g.lineStyle(7, 0xb9542f, 1 - k);
      g.strokePoints(pts, true);
    };
    if (reduced) {
      draw(0.2);
      this.time.delayedCall(600, () => g.destroy());
      return;
    }
    this.tweens.addCounter({ from: 0, to: 1, duration: 900, ease: 'Quad.In', onUpdate: (tw) => draw(tw.getValue() ?? 0), onComplete: () => g.destroy() });
  }

  /* -------------------------------------------------------------- overlays */

  private polyPoints(id: TileId) {
    return this.polys.get(id)!.points;
  }

  private drawOverlays() {
    const s = useGame.getState();
    const game = s.game;
    this.tint.clear();
    this.hl.clear();
    this.hover.clear();
    if (!game) return;

    // Persistent tile states: vermin haze, repellent wash.
    for (const id of TILE_IDS) {
      const t = game.tiles[id];
      if (t.vermin) {
        this.tint.fillStyle(hex(FACTION_COLOR.vermin), 0.3);
        this.tint.fillPoints(this.polyPoints(id), true);
        this.tint.lineStyle(4, 0x4a2a12, 0.75);
        this.tint.strokePoints(this.polyPoints(id), true);
      } else if (t.repellent > 0) {
        this.tint.fillStyle(0x7fc4f0, 0.16);
        this.tint.fillPoints(this.polyPoints(id), true);
      }
    }

    // Legal targets for the active player's current board step.
    const f = game.status === 'playing' ? activeFaction(game) : null;
    const ui = uiSelection(s);
    const guide = f ? turnGuide(game, ui) : null;
    const task = guide?.boardTask ?? null;
    const targets = f ? highlightTargets(game, ui) : [];
    const targetSet = new Set(targets);
    const color = f ? hex(FACTION_COLOR[f]) : 0xffffff;
    const reduced = useSettings.getState().reducedMotion;
    const wave = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(this.pulse * 3.2);
    const boost = this.nudge > 0 ? Math.min(1, this.nudge) : 0;

    // While choosing a tile, gently veil the tiles that cannot be chosen so legal ones stand out.
    if (targets.length) {
      for (const id of TILE_IDS) {
        if (targetSet.has(id)) continue;
        this.tint.fillStyle(0x12323a, 0.2);
        this.tint.fillPoints(this.polyPoints(id), true);
      }
    }
    // REV7 free movement makes nearly every tile legal: tiles worth going to (task.featured) get the full
    // glow, the rest only a thin outline so the board stays readable.
    const featured = task && 'featured' in task ? new Set(task.featured) : null;
    for (const id of targets) {
      const risky = f === 'corpteva' && contestedStructures(game, id).length > 0;
      const pts = this.polyPoints(id);
      if (featured && !featured.has(id)) {
        this.hl.lineStyle(3, color, 0.6 + boost * 0.4);
        this.hl.strokePoints(pts, true);
        continue;
      }
      this.hl.fillStyle(risky ? 0xffffff : color, (reduced ? 0.22 : 0.12 + 0.14 * wave) + boost * 0.25);
      this.hl.fillPoints(pts, true);
      this.hl.lineStyle(11, 0x1f2a28, 0.45); // dark halo: contrast on any terrain
      this.hl.strokePoints(pts, true);
      this.hl.lineStyle(6, risky ? 0xffffff : color, 1);
      this.hl.strokePoints(pts, true);
      this.hl.lineStyle(2, 0xffffff, risky ? 0.4 : 0.75);
      this.hl.strokePoints(pts, true);
    }

    // Locals: pieces that can be picked up; the selected one and where it starts.
    if (f === 'locals' && task && (task.kind === 'pick-piece' || task.kind === 'move-piece')) {
      const selected = task.kind === 'move-piece' ? task.pieceId : null;
      for (const p of game.locals.pieces) {
        const g = TILE_GEOMETRY[p.tile];
        const [x, y] = this.slotPos(p.tile, 'locals', this.localsIndex(game, p.id));
        const r = this.tokenSize(g.id) * 0.62;
        if (p.id === selected) {
          this.hl.lineStyle(10, 0x1f2a28, 0.5);
          this.hl.strokeCircle(x, y, r + 4);
          this.hl.lineStyle(6, 0xffffff, 1);
          this.hl.strokeCircle(x, y, r + 4);
          this.hl.lineStyle(3, color, 1);
          this.hl.strokeCircle(x, y, r + 11 + (reduced ? 0 : 3 * wave));
          this.hl.lineStyle(5, 0xffffff, 0.85);
          this.hl.strokePoints(this.polyPoints(p.tile), true);
        } else {
          const a = selected ? 0.35 : 0.55 + 0.4 * wave + boost * 0.4;
          this.hl.lineStyle(selected ? 3 : 5, color, Math.min(1, a));
          this.hl.strokeCircle(x, y, r + (selected || reduced ? 0 : 4 * wave));
        }
      }
    }

    const hv = s.hoverTile;
    if (hv != null) {
      const pts = this.polyPoints(hv);
      const onTarget = targetSet.has(hv);
      if (onTarget) {
        this.hover.fillStyle(0xffffff, 0.22);
        this.hover.fillPoints(pts, true);
        this.hover.lineStyle(8, 0xffffff, 1);
        this.hover.strokePoints(pts, true);
      } else if (targets.length) {
        this.hover.lineStyle(4, 0xe9ddc4, 0.6);
        this.hover.strokePoints(pts, true);
      } else {
        this.hover.fillStyle(0xffffff, 0.1);
        this.hover.fillPoints(pts, true);
        this.hover.lineStyle(4, 0xfffbea, 0.95);
        this.hover.strokePoints(pts, true);
      }
    }
    const pend = s.pending && 'tile' in s.pending ? s.pending.tile : null;
    if (pend != null) {
      this.hover.fillStyle(color, 0.4);
      this.hover.fillPoints(this.polyPoints(pend), true);
      this.hover.lineStyle(8, 0xffffff, 1);
      this.hover.strokePoints(this.polyPoints(pend), true);
    }
  }

  /* --------------------------------------------------------------- tokens */

  private radius(id: TileId) {
    return Math.min(TILE_GEOMETRY[id].inradius, 105);
  }
  private tokenSize(id: TileId) {
    return Phaser.Math.Clamp(this.radius(id) * 0.8, 62, 80);
  }
  private slotPos(id: TileId, slot: Slot, index = 0): [number, number] {
    const [lx, ly] = TILE_GEOMETRY[id].label;
    const angle = SLOT_ANGLE[slot];
    if (angle == null) return [lx, ly];
    const size = this.tokenSize(id);
    const ring = 30 + size * 0.55;
    const a = ((angle + index * 42) * Math.PI) / 180;
    return [lx + Math.cos(a) * ring, ly + Math.sin(a) * ring];
  }
  private localsIndex(game: GameState, pieceId: string) {
    const p = game.locals.pieces.find((x) => x.id === pieceId)!;
    return game.locals.pieces.filter((x) => x.tile === p.tile).findIndex((x) => x.id === pieceId);
  }

  private makeDisc(size: number, ring: number, texture: string, artScale = 0.78) {
    const c = this.add.container(0, 0);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.28);
    g.fillEllipse(3, size * 0.5, size * 0.95, size * 0.32);
    g.fillStyle(ring, 1);
    g.fillCircle(0, 0, size / 2);
    g.fillStyle(0xf6eedc, 1);
    g.fillCircle(0, 0, size / 2 - 5);
    g.lineStyle(2, 0x1f2a28, 0.85);
    g.strokeCircle(0, 0, size / 2);
    g.strokeCircle(0, 0, size / 2 - 5);
    const img = this.add.image(0, 0, texture);
    const s = (size * artScale) / Math.max(img.width, img.height);
    img.setScale(s);
    c.add([g, img]);
    return c;
  }

  private makeArt(texture: string, size: number, shadow = true) {
    const c = this.add.container(0, 0);
    const img = this.add.image(0, 0, texture);
    img.setScale(size / Math.max(img.width, img.height));
    if (shadow) {
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.25);
      g.fillEllipse(2, img.displayHeight * 0.45, img.displayWidth * 0.9, img.displayHeight * 0.22);
      c.add(g);
    }
    c.add(img);
    return c;
  }

  private makeBadge(text: string, color: string) {
    return this.add
      .text(0, 0, text, {
        fontFamily: 'Comfortaa, sans-serif',
        fontStyle: '700',
        fontSize: '22px',
        color: '#ffffff',
        backgroundColor: color,
        padding: { x: 7, y: 3 },
        stroke: '#1f2a28',
        strokeThickness: 2,
      })
      .setOrigin(0.5);
  }

  private desired(game: GameState) {
    type D = { key: string; tile: TileId; slot: Slot; index?: number; build: () => Visual['obj']; badge?: [string, string]; variant?: string };
    const out: D[] = [];
    for (const id of TILE_IDS) {
      const t = game.tiles[id];
      const size = this.tokenSize(id);
      if (t.factory) out.push({ key: `factory-${id}`, tile: id, slot: 'structure', build: () => this.makeArt('factory', size * 1.2) });
      if (t.structure === 'farm') out.push({ key: `farm-${id}`, tile: id, slot: 'structure', build: () => this.makeArt('farm', size * 1.25) });
      if (t.structure === 'research') out.push({ key: `research-${id}`, tile: id, slot: 'structure', build: () => this.makeArt('research', size * 1.15) });
      if (t.nest)
        out.push({
          key: `nest-${id}`,
          tile: id,
          slot: 'nest',
          variant: t.egg ? 'egg' : 'empty',
          build: () => this.makeArt(t.egg ? 'nest' : 'nest-empty', size * 1.1),
          badge: t.egg ? [String(t.egg.turnsLeft), FACTION_COLOR.birds] : undefined,
        });
      if (t.vermin) out.push({ key: `vermin-${id}`, tile: id, slot: 'vermin', build: () => this.makeArt('vermin', size * 1.05) });
      if (t.repellent > 0 && !t.vermin)
        out.push({
          key: `repel-${id}`,
          tile: id,
          slot: 'repel',
          build: () => this.makeArt('repellent', size * 2.1, false).setAlpha(0.8),
          badge: [String(t.repellent), FACTION_COLOR.locals],
        });
      if (t.pesticide) out.push({ key: `pest-${id}`, tile: id, slot: 'pesticide', build: () => this.makeArt('pesticide', size * 0.8) });
    }
    for (const p of game.locals.pieces) {
      out.push({
        key: `local-${p.id}`,
        tile: p.tile,
        slot: 'locals',
        index: this.localsIndex(game, p.id),
        build: () => this.makeDisc(this.tokenSize(p.tile) * 0.95, hex(FACTION_COLOR.locals), 'locals'),
      });
    }
    out.push({
      key: 'tourist',
      tile: game.tourists.tile,
      slot: 'tourist',
      build: () => this.makeDisc(this.tokenSize(game.tourists.tile) * 0.95, hex(FACTION_COLOR.tourists), 'tourist', 0.74),
    });
    if (game.birds.tile != null)
      out.push({ key: 'bird', tile: game.birds.tile, slot: 'bird', build: () => this.makeArt('bird', this.tokenSize(game.birds.tile!) * 1.15) });
    return out;
  }

  private syncState(game: GameState, initial = false) {
    this.lastGameRef = game;
    for (const id of TILE_IDS) {
      const img = this.desat.get(id)!;
      const on = game.tiles[id].pesticide;
      if (on && !img.visible) {
        img.setVisible(true);
        this.tweens.add({ targets: img, alpha: 1, duration: initial ? 0 : 900 });
      } else if (!on && img.visible) {
        this.tweens.add({ targets: img, alpha: 0, duration: 900, onComplete: () => img.setVisible(false) });
      }
    }

    const reduced = useSettings.getState().reducedMotion;
    const want = this.desired(game);
    const seen = new Set<string>();
    for (const d of want) {
      const vkey = d.variant ? `${d.key}:${d.variant}` : d.key;
      seen.add(vkey);
      const [x, y] = this.slotPos(d.tile, d.slot, d.index ?? 0);
      let v = this.visuals.get(vkey);
      if (!v) {
        const obj = d.build();
        obj.setPosition(x, y);
        this.tokens.add(obj);
        v = { key: vkey, obj, tile: d.tile };
        this.visuals.set(vkey, v);
        if (!initial && !reduced) {
          const finalAlpha = obj.alpha;
          obj.setScale(0.2).setAlpha(0);
          this.tweens.add({ targets: obj, scale: 1, duration: 420, ease: 'Back.Out' });
          this.tweens.add({ targets: obj, alpha: finalAlpha, duration: 300 });
        }
        if (d.key === 'bird' && !reduced) this.idleBob(obj);
      } else if (v.tile !== d.tile || v.obj.x !== x || v.obj.y !== y) {
        this.moveToken(v, d.tile, x, y, d.key === 'bird', reduced || initial);
      }
      if (d.badge) {
        if (!v.badge) {
          v.badge = this.makeBadge(d.badge[0], d.badge[1]);
          v.badge.setPosition(this.tokenSize(d.tile) * 0.55, -this.tokenSize(d.tile) * 0.45);
          v.obj.add(v.badge);
        } else v.badge.setText(d.badge[0]);
      }
    }
    for (const [k, v] of this.visuals) {
      if (seen.has(k)) continue;
      this.visuals.delete(k);
      if (initial || reduced) v.obj.destroy();
      else
        this.tweens.add({
          targets: v.obj,
          alpha: 0,
          scale: 0.4,
          duration: 380,
          ease: 'Quad.In',
          onComplete: () => v.obj.destroy(),
        });
    }

    // keep tokens drawn top-to-bottom for a tabletop look
    this.tokens.sort('y');

    if (!initial && game.eventSeq !== this.lastEventSeq) {
      this.lastEventSeq = game.eventSeq;
      this.playEvents(game.events, reduced);
    }
  }

  private idleBob(obj: Phaser.GameObjects.Container) {
    const img = obj.list[obj.list.length - 1] as Phaser.GameObjects.Image;
    this.tweens.add({ targets: img, y: -5, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  private moveToken(v: Visual, tile: TileId, x: number, y: number, fly: boolean, instant: boolean) {
    v.tile = tile;
    this.tweens.killTweensOf(v.obj);
    if (instant) {
      v.obj.setPosition(x, y).setScale(1).setAlpha(1);
      return;
    }
    if (fly) {
      const sx = v.obj.x;
      const sy = v.obj.y;
      const dist = Math.hypot(x - sx, y - sy);
      const lift = Math.min(260, 80 + dist * 0.35);
      const img = v.obj.list[v.obj.list.length - 1] as Phaser.GameObjects.Image;
      const flap = this.tweens.add({ targets: img, scaleY: img.scaleY * 0.55, duration: 110, yoyo: true, repeat: -1 });
      v.obj.setScale(1);
      if (x < sx) img.setFlipX(true);
      else img.setFlipX(false);
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: Math.min(1600, 600 + dist * 0.9),
        ease: 'Sine.InOut',
        onUpdate: (tw) => {
          const k = tw.getValue() ?? 0;
          v.obj.setPosition(sx + (x - sx) * k, sy + (y - sy) * k - Math.sin(Math.PI * k) * lift);
          v.obj.setScale(1 + Math.sin(Math.PI * k) * 0.25);
        },
        onComplete: () => {
          flap.stop();
          img.setScale(img.scaleX, Math.abs(img.scaleX));
          v.obj.setPosition(x, y).setScale(1);
          this.tokens.sort('y');
        },
      });
      return;
    }
    // walk: small hop
    const sx = v.obj.x;
    const sy = v.obj.y;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 700,
      ease: 'Sine.InOut',
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 0;
        v.obj.setPosition(sx + (x - sx) * k, sy + (y - sy) * k - Math.abs(Math.sin(Math.PI * 2 * k)) * 22);
      },
      onComplete: () => this.tokens.sort('y'),
    });
  }

  /* --------------------------------------------------------------- effects */

  private playEvents(events: GameEvent[], reduced: boolean) {
    for (const e of events) {
      switch (e.kind) {
        case 'vermin-spread':
        case 'vermin-spawn':
          e.tiles.forEach((t, i) => this.time.delayedCall(i * 260, () => this.ripple(t, hex(FACTION_COLOR.vermin), reduced)));
          audio.sfx('vermin');
          break;
        case 'sprayed':
          this.puff(e.tile, 'pesticide', reduced);
          this.ripple(e.tile, 0x9be26a, reduced);
          audio.sfx('spray');
          break;
        case 'repelled':
          this.ripple(e.tile, 0x7fc4f0, reduced);
          audio.sfx('repel');
          break;
        case 'restored':
          this.ripple(e.tile, 0x6fcf5a, reduced);
          audio.sfx('restore');
          break;
        case 'egg-hatched':
          this.ripple(e.tile, hex(FACTION_COLOR.birds), reduced);
          this.floatText(e.tile, '+1 VP', FACTION_COLOR.birds, reduced);
          audio.sfx('hatch');
          break;
        case 'egg-laid':
          audio.sfx('egg');
          break;
        case 'nest-built':
          audio.sfx('nest');
          break;
        case 'egg-collected':
          this.floatText(e.tile, '+1 VP', FACTION_COLOR.locals, reduced);
          audio.sfx('collect');
          break;
        case 'nest-destroyed':
          this.ripple(e.tile, 0x5a2b10, reduced);
          audio.sfx('destroy');
          break;
        case 'factory-built':
          this.ripple(e.tile, hex(FACTION_COLOR.corpteva), reduced);
          this.floatText(e.tile, '+3 VP', FACTION_COLOR.corpteva, reduced);
          audio.sfx('factory');
          break;
        case 'factory-blocked':
          this.ripple(e.tile, hex(FACTION_COLOR.locals), reduced);
          break;
        case 'structure-destroyed':
          this.ripple(e.tile, 0x2a1a10, reduced);
          if (!reduced) this.cameras.main.shake(260, 0.004);
          audio.sfx('destroy');
          break;
        case 'visited':
          this.ripple(e.tile, hex(FACTION_COLOR.tourists), reduced);
          audio.sfx('visit');
          break;
        case 'bird-flew':
          audio.sfx('fly');
          break;
        case 'local-moved':
        case 'tourist-moved':
          audio.sfx('step');
          break;
        case 'vp': {
          if (e.faction === 'locals' && e.reason !== 'Collected an egg') {
            const piece = useGame.getState().game?.locals.pieces.find((p) => p.id === useGame.getState().game?.turn.pieceId);
            if (piece) this.floatText(piece.tile, `+${e.amount} VP`, FACTION_COLOR.locals, reduced);
          }
          if (e.faction === 'tourists') {
            const t = useGame.getState().game?.tourists.tile;
            if (t) this.floatText(t, `+${e.amount} VP`, FACTION_COLOR.tourists, reduced);
          }
          break;
        }
        default:
          break;
      }
    }
  }

  private ripple(tile: TileId, color: number, reduced: boolean) {
    const pts = this.polyPoints(tile);
    const g = this.add.graphics();
    const draw = (k: number) => {
      g.clear();
      g.fillStyle(color, 0.45 * (1 - k));
      g.fillPoints(pts, true);
      g.lineStyle(8 * (1 - k) + 2, color, 1 - k);
      g.strokePoints(pts, true);
    };
    if (reduced) {
      draw(0.3);
      this.time.delayedCall(500, () => g.destroy());
      return;
    }
    this.tweens.addCounter({ from: 0, to: 1, duration: 1100, ease: 'Quad.Out', onUpdate: (tw) => draw(tw.getValue() ?? 0), onComplete: () => g.destroy() });
  }

  private puff(tile: TileId, texture: string, reduced: boolean) {
    if (reduced) return;
    const [x, y] = TILE_GEOMETRY[tile].anchor;
    const img = this.add.image(x, y, texture).setAlpha(0.9);
    img.setScale(90 / Math.max(img.width, img.height));
    this.tweens.add({ targets: img, y: y - 70, alpha: 0, scale: img.scale * 1.6, duration: 1200, ease: 'Quad.Out', onComplete: () => img.destroy() });
  }

  private floatText(tile: TileId, text: string, color: string, reduced: boolean) {
    const [x, y] = TILE_GEOMETRY[tile].anchor;
    const c = this.add.container(x, y - 30);
    const coin = this.add.image(-48, 0, 'vp');
    coin.setScale(44 / coin.width);
    const t = this.add
      .text(0, 0, text, { fontFamily: 'Comfortaa, sans-serif', fontStyle: '700', fontSize: '36px', color: '#fff', stroke: color, strokeThickness: 8 })
      .setOrigin(0, 0.5);
    c.add([coin, t]);
    if (reduced) {
      this.time.delayedCall(1200, () => c.destroy());
      return;
    }
    c.setScale(0.6);
    this.tweens.add({ targets: c, y: y - 110, scale: 1, duration: 600, ease: 'Back.Out' });
    this.tweens.add({ targets: c, alpha: 0, delay: 1300, duration: 500, onComplete: () => c.destroy() });
  }

  /** Procedural ocean texture: soft swell lines drawn once into a canvas. */
  private makeWaveTexture() {
    if (this.textures.exists('waves')) return;
    const size = 512;
    const tex = this.textures.createCanvas('waves', size, size)!;
    const ctx = tex.getContext();
    ctx.fillStyle = OCEAN;
    ctx.fillRect(0, 0, size, size);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const len = 30 + rnd() * 70;
      ctx.strokeStyle = `rgba(255,255,255,${0.04 + rnd() * 0.07})`;
      ctx.lineWidth = 2 + rnd() * 2;
      ctx.lineCap = 'round';
      for (const ox of [-size, 0, size])
        for (const oy of [-size, 0, size]) {
          ctx.beginPath();
          ctx.moveTo(x + ox, y + oy);
          ctx.quadraticCurveTo(x + ox + len / 2, y + oy - 6, x + ox + len, y + oy);
          ctx.stroke();
        }
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(20,60,70,${0.05 + rnd() * 0.06})`;
      const x = rnd() * size;
      const y = rnd() * size;
      ctx.beginPath();
      ctx.ellipse(x, y, 30 + rnd() * 60, 10 + rnd() * 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    tex.refresh();
  }
}
