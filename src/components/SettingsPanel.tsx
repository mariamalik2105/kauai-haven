import { Volume2, VolumeX } from 'lucide-react';
import { useSettings } from '../store/settingsStore';
import { audio } from '../audio/AudioManager';
import { Modal } from './ui';

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  const slider = (key: 'master' | 'music' | 'ambient' | 'sfx', label: string) => (
    <label className="slider">
      {label}
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={s[key]}
        onChange={(e) => s.set({ [key]: Number(e.target.value) })}
        onPointerUp={() => key === 'sfx' && audio.sfx('select')}
      />
      <span>{Math.round(s[key] * 100)}</span>
    </label>
  );
  return (
    <Modal title="Settings" onClose={onClose} labelledBy="settings-title">
      <div style={{ display: 'grid', gap: 14, marginTop: 12 }}>
        <h3 style={{ fontSize: 18 }}>Sound</h3>
        {slider('master', 'Master')}
        {slider('music', 'Music')}
        {slider('ambient', 'Ambience')}
        {slider('sfx', 'Effects')}
        <button className="btn small" style={{ justifySelf: 'start' }} onClick={() => s.set({ muted: !s.muted })} aria-pressed={s.muted}>
          {s.muted ? <VolumeX size={18} /> : <Volume2 size={18} />} {s.muted ? 'Unmute all' : 'Mute all'}
        </button>
        <h3 style={{ fontSize: 18, marginTop: 8 }}>Play</h3>
        <label className="toggle">
          <input type="checkbox" checked={s.guided} onChange={(e) => s.set({ guided: e.target.checked })} />
          Waiʻaleʻale’s and the factions’ tutorial lines (first two rounds)
        </label>
        <label className="toggle">
          <input type="checkbox" checked={s.guideDetail} onChange={(e) => s.set({ guideDetail: e.target.checked })} />
          Detailed turn help and first-time tips (off: next step only)
        </label>
        <button
          className="btn small"
          style={{ justifySelf: 'start' }}
          onClick={() => s.set({ seenTips: [] })}
          disabled={s.seenTips.length === 0}
        >
          Show first-time tips again
        </button>
        <label className="toggle">
          <input type="checkbox" checked={s.turnCards} onChange={(e) => s.set({ turnCards: e.target.checked })} />
          Hand-over card between turns (shared device)
        </label>
        <label className="toggle">
          <input type="checkbox" checked={s.reducedMotion} onChange={(e) => s.set({ reducedMotion: e.target.checked })} />
          Reduce motion
        </label>
      </div>
    </Modal>
  );
}
