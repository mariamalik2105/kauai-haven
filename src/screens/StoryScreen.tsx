import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { FACTION_STORIES, INTERACTIONS, NARRATOR, NEST_NOTES, VERMIN_STORY } from '../data/narrative';
import { FACTION_COLOR } from '../styles/theme';
import type { FactionId } from '../engine/types';
import { Clouds } from '../components/ui';
import { asset, click } from '../components/uiUtils';
import { audio } from '../audio/AudioManager';

interface Slide {
  kicker: string;
  title: string;
  art: string;
  color: string;
  quote?: string;
  body?: string[];
  extra?: ReactNode;
  cue?: FactionId | 'vermin';
}

const ORDER: FactionId[] = ['birds', 'locals', 'corpteva', 'tourists'];

export function StoryScreen() {
  const go = useGame((s) => s.go);
  const slides = useMemo<Slide[]>(() => {
    const s: Slide[] = [
      { kicker: 'Mount Waiʻaleʻale', title: 'Aloha, visitor', art: 'assets/characters/volcano.png', color: FACTION_COLOR.volcano, quote: NARRATOR.intro },
      { kicker: 'Waiʻaleʻale', title: 'Kauaʻi Haven', art: 'assets/characters/volcano.png', color: FACTION_COLOR.volcano, body: [NARRATOR.overview, NARRATOR.next] },
    ];
    for (const f of ORDER) {
      const st = FACTION_STORIES[f];
      s.push({
        kicker: 'The factions',
        title: st.name,
        art: st.art,
        color: FACTION_COLOR[f],
        body: [st.background, st.role],
        cue: f,
        extra:
          f === 'birds' ? (
            <div className="paper-inset" style={{ padding: '10px 14px', fontSize: 13 }}>
              <b>Field notes on nests</b> (Art &amp; Assets research)
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {NEST_NOTES.map((n) => (
                  <li key={n.species}>
                    <b>{n.species}:</b> {n.note}
                  </li>
                ))}
              </ul>
            </div>
          ) : undefined,
      });
      s.push({ kicker: `The ${st.name} speak`, title: `Meet the ${st.name}`, art: st.art, color: FACTION_COLOR[f], quote: st.intro, cue: f });
    }
    s.push({ kicker: 'A shared threat', title: 'Vermin', art: 'assets/characters/vermin.png', color: FACTION_COLOR.vermin, body: [VERMIN_STORY], cue: 'vermin' });
    s.push({
      kicker: 'Waiʻaleʻale',
      title: 'One island, four stories',
      art: 'assets/characters/volcano.png',
      color: FACTION_COLOR.volcano,
      body: [NARRATOR.interactionsIntro],
      extra: (
        <div style={{ display: 'grid', gap: 8 }}>
          {INTERACTIONS.map((it) => (
            <div key={it.title} className="paper-inset" style={{ padding: '8px 12px', fontSize: 13.5 }}>
              <b style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {it.factions.map((f) => (
                  <i key={f} style={{ width: 10, height: 10, borderRadius: 5, background: FACTION_COLOR[f], display: 'inline-block' }} />
                ))}
                {it.title}
              </b>
              {it.text}
            </div>
          ))}
        </div>
      ),
    });
    return s;
  }, []);
  const [i, setI] = useState(0);
  const slide = slides[i];
  const last = slides.length - 1;

  useEffect(() => {
    if (slide.cue) audio.turnCue(slide.cue);
  }, [slide]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((k) => Math.min(last, k + 1));
      if (e.key === 'ArrowLeft') setI((k) => Math.max(0, k - 1));
      if (e.key === 'Escape') go('menu');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, last]);

  return (
    <div className="screen">
      <div className="backdrop dim" />
      <Clouds />
      <div className="story">
        <div className="story-stage">
          <article className="paper story-card" key={i} style={{ animation: 'rise .4s ease', ['--c' as string]: slide.color }} aria-live="polite">
            <div className="story-art" style={{ ['--c' as string]: slide.color }}>
              <img src={asset(slide.art)} alt="" />
            </div>
            <div className="story-text">
              <span className="kicker">{slide.kicker}</span>
              <h2>{slide.title}</h2>
              {slide.quote && <blockquote>“{slide.quote}”</blockquote>}
              {slide.body?.map((p) => <p key={p}>{p}</p>)}
              {slide.extra}
            </div>
          </article>
        </div>
        <nav className="story-nav" aria-label="Story navigation">
          <button className="icon-btn" onClick={() => go('menu')} aria-label="Skip story">
            <X size={20} />
          </button>
          <button className="btn" onClick={() => (click(), setI(Math.max(0, i - 1)))} disabled={i === 0}>
            <ArrowLeft size={18} /> Back
          </button>
          <div className="dots" aria-label={`Page ${i + 1} of ${slides.length}`}>
            {slides.map((_, k) => (
              <i key={k} className={k === i ? 'on' : ''} />
            ))}
          </div>
          <button className="btn primary" onClick={() => (click(), i < last ? setI(i + 1) : go('menu'))} autoFocus>
            {i < last ? 'Next' : 'Done'} <ArrowRight size={18} />
          </button>
        </nav>
      </div>
    </div>
  );
}
