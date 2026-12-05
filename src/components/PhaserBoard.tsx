import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { BoardScene } from '../game/BoardScene';

/** Mounts exactly one Phaser game for the board and destroys it on unmount. */
export function PhaserBoard() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    let game: Phaser.Game | null = null;
    let cancelled = false;
    // Phaser text needs the web fonts ready before it rasterises numerals.
    const fontsReady = Promise.all([
      document.fonts.load('700 46px Comfortaa'),
      document.fonts.load('700 22px Comfortaa'),
    ]).catch(() => undefined);
    void fontsReady.then(() => {
      if (cancelled || !host.current) return;
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: host.current,
        backgroundColor: '#21505a',
        scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
        render: { antialias: true, mipmapFilter: 'LINEAR_MIPMAP_LINEAR' },
        input: { mouse: { preventDefaultWheel: true } },
        banner: false,
        scene: [BoardScene],
      });
    });
    return () => {
      cancelled = true;
      game?.destroy(true);
      game = null;
    };
  }, []);
  return <div className="board-host" ref={host} aria-label="Island board. Use the action panel or click tiles to play." role="application" />;
}
