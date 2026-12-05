import { useEffect, useState } from 'react';
import { BookOpen, Feather, Play, RotateCcw, Settings as SettingsIcon, Sparkles, Users } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { audio } from '../audio/AudioManager';
import { Clouds } from '../components/ui';
import { asset, click } from '../components/uiUtils';
import { SettingsPanel } from '../components/SettingsPanel';

/** Opening view (title) that becomes the main menu after the first interaction. */
export function TitleScreen({ initial }: { initial: 'title' | 'menu' }) {
  const [stage, setStage] = useState(initial);
  const [settings, setSettings] = useState(false);
  const go = useGame((s) => s.go);
  const continueGame = useGame((s) => s.continueGame);
  const hasSave = useGame((s) => s.hasSave)();

  useEffect(() => {
    if (stage !== 'title') return;
    const advance = (e: Event) => {
      // stop the same key press from activating the menu button that receives focus next
      e.preventDefault();
      audio.unlock();
      audio.opening();
      setStage('menu');
    };
    window.addEventListener('keydown', advance, { once: true });
    window.addEventListener('pointerdown', advance, { once: true });
    return () => {
      window.removeEventListener('keydown', advance);
      window.removeEventListener('pointerdown', advance);
    };
  }, [stage]);

  return (
    <div className="screen">
      <div className={`backdrop ${stage === 'menu' ? 'dim' : ''}`} />
      <Clouds />
      <img className="volcano-peek" src={asset('assets/characters/volcano.png')} alt="" />
      <div className="title-wrap">
        <div className="title-card">
          <h1 className="title-mark">
            <span>Welcome to</span>
            Kauaʻi Haven
          </h1>
          {stage === 'title' ? (
            <>
              <p className="title-sub">An asymmetrical board game for four players on the island of Kauaʻi.</p>
              <p className="press">Press any key to begin</p>
            </>
          ) : (
            <nav className="paper menu" aria-label="Main menu">
              {hasSave && (
                <button
                  className="btn primary"
                  autoFocus
                  onClick={() => {
                    click();
                    continueGame();
                  }}
                >
                  <RotateCcw size={20} /> Continue game
                </button>
              )}
              <button className={`btn ${hasSave ? '' : 'primary'}`} autoFocus={!hasSave} onClick={() => (click(), go('setup'))}>
                <Play size={20} /> New game
              </button>
              <button className="btn" onClick={() => (click(), go('story'))}>
                <Sparkles size={20} /> Story &amp; factions
              </button>
              <button className="btn" onClick={() => (click(), go('howto'))}>
                <BookOpen size={20} /> How to play
              </button>
              <button className="btn" onClick={() => (click(), setSettings(true))}>
                <SettingsIcon size={20} /> Settings
              </button>
              <button className="btn" onClick={() => (click(), go('credits'))}>
                <Users size={20} /> Credits
              </button>
              <p className="menu-foot">
                <Feather size={13} style={{ verticalAlign: -2 }} /> Decolonial Game Design · Fall 2026
              </p>
            </nav>
          )}
        </div>
      </div>
      {settings && <SettingsPanel onClose={() => setSettings(false)} />}
    </div>
  );
}
