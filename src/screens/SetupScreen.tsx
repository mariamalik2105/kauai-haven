import { useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { useSettings } from '../store/settingsStore';
import { FACTION_STORIES } from '../data/narrative';
import { FACTION_FACTS } from '../data/factionFacts';
import { FACTION_COLOR } from '../styles/theme';
import { RULES } from '../engine/config';
import type { FactionId } from '../engine/types';
import { asset, click } from '../components/uiUtils';

const ORDER: FactionId[] = ['birds', 'locals', 'corpteva', 'tourists'];

export function SetupScreen() {
  const go = useGame((s) => s.go);
  const newGame = useGame((s) => s.newGame);
  const { guided, turnCards, set } = useSettings();
  const [names, setNames] = useState<Record<FactionId, string>>({ birds: '', locals: '', corpteva: '', tourists: '' });

  const start = () => {
    click();
    const n: Partial<Record<FactionId, string>> = {};
    for (const f of ORDER) if (names[f].trim()) n[f] = names[f].trim().slice(0, 24);
    newGame(n);
  };

  return (
    <div className="screen">
      <div className="backdrop dim" />
      <div className="scroll-page">
        <header className="page-head">
          <button className="icon-btn" onClick={() => go('menu')} aria-label="Back to menu">
            <ArrowLeft size={20} />
          </button>
          <h1>Gather four players</h1>
        </header>
        <p style={{ maxWidth: 1120, margin: '-8px auto 22px', color: '#f1e8d4' }}>
          Each player takes one faction and plays on this device in turn. Turn order each round:{' '}
          <b>{RULES.turnOrder.map((f) => FACTION_STORIES[f].name).join(' → ')}</b>, after the island’s vermin spread. The first faction to{' '}
          <b>{RULES.victoryPoints} victory points</b> wins.
        </p>
        <div className="faction-grid">
          {ORDER.map((f) => {
            const story = FACTION_STORIES[f];
            const facts = FACTION_FACTS[f];
            return (
              <article key={f} className="paper fcard" style={{ ['--c' as string]: FACTION_COLOR[f] }}>
                <div className="fcard-band">
                  <img src={asset(story.art)} alt={`${story.name} piece, drawn by the art team`} />
                </div>
                <div className="fcard-body">
                  <h3>{story.name}</h3>
                  <p>{facts.goal}</p>
                  <div className="stat-row">
                    {facts.start.map((s) => (
                      <span className="chip" key={s}>
                        {s}
                      </span>
                    ))}
                  </div>
                  <label className="field">
                    Player name (optional)
                    <input
                      value={names[f]}
                      maxLength={24}
                      placeholder={story.name}
                      onChange={(e) => setNames({ ...names, [f]: e.target.value })}
                    />
                  </label>
                </div>
              </article>
            );
          })}
        </div>
        <div className="paper" style={{ maxWidth: 1120, margin: '20px auto 0', padding: '18px 22px', display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
          <label className="toggle">
            <input type="checkbox" checked={guided} onChange={(e) => set({ guided: e.target.checked })} />
            First game? Let Waiʻaleʻale guide rounds 1 and 2
          </label>
          <label className="toggle">
            <input type="checkbox" checked={turnCards} onChange={(e) => set({ turnCards: e.target.checked })} />
            Show a hand-over card between turns
          </label>
          <span className="spacer" />
          <button className="btn primary" onClick={start}>
            <Play size={20} /> Begin on Kauaʻi
          </button>
        </div>
      </div>
    </div>
  );
}
