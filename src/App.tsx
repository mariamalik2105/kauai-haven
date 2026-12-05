import { useEffect } from 'react';
import { useGame } from './store/gameStore';
import { useSettings } from './store/settingsStore';
import { audio } from './audio/AudioManager';
import { TitleScreen } from './screens/TitleScreen';
import { SetupScreen } from './screens/SetupScreen';
import { StoryScreen } from './screens/StoryScreen';
import { HowToPlayScreen } from './screens/HowToPlayScreen';
import { GameScreen } from './screens/GameScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { CreditsScreen } from './screens/CreditsScreen';

export default function App() {
  const screen = useGame((s) => s.screen);
  const reduced = useSettings((s) => s.reducedMotion);

  // Browsers only allow audio after a user gesture.
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('reduced', reduced);
  }, [reduced]);

  return (
    <>
      {screen === 'title' && <TitleScreen initial="title" />}
      {screen === 'menu' && <TitleScreen initial="menu" />}
      {screen === 'setup' && <SetupScreen />}
      {screen === 'story' && <StoryScreen />}
      {screen === 'howto' && <HowToPlayScreen />}
      {screen === 'game' && <GameScreen />}
      {screen === 'results' && <ResultsScreen />}
      {screen === 'credits' && <CreditsScreen />}
      <div className="paper small-screen-note" role="note">
        Kauaʻi Haven is a tabletop-sized game. For the best experience play on a laptop or desktop, or rotate a tablet to landscape.
      </div>
    </>
  );
}
