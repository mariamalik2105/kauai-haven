import { ArrowLeft } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { CREDITS } from '../data/narrative';

export function CreditsScreen() {
  const go = useGame((s) => s.go);
  return (
    <div className="screen">
      <div className="backdrop dim" />
      <div className="scroll-page">
        <header className="page-head">
          <button className="icon-btn" onClick={() => go('menu')} aria-label="Back to menu">
            <ArrowLeft size={20} />
          </button>
          <h1>Credits</h1>
        </header>
        <div className="howto">
          <section className="paper">
            <h2>Kauaʻi Haven</h2>
            <p style={{ marginTop: 0 }}>A collaborative project for Decolonial Game Design, Fall 2026.</p>
            <div className="cols" style={{ marginTop: 12 }}>
              {CREDITS.map((c) => (
                <div key={c.role}>
                  <p className="tag" style={{ margin: 0 }}>{c.role}</p>
                  {c.names.map((n) => (
                    <p key={n} style={{ margin: '2px 0', fontWeight: 700 }}>{n}</p>
                  ))}
                </div>
              ))}
            </div>
          </section>
          <section className="paper">
            <h2>About the materials</h2>
            <ul>
              <li>Board, game pieces and character drawings: the Art &amp; Assets team. The research-center marker is a temporary stand-in drawn in their style.</li>
              <li>Faction introductions and tutorial dialogue: the Writing team.</li>
              <li>Rules: the Mechanics &amp; Systems team (December 1 systems layout).</li>
              <li>
                Cultural research drew on Kumu Sabra Kauka’s words in <i>Ka Wai Ola</i>, and resources from the University of Hawaiʻi and the Hawaiʻi
                Division of Aquatic Resources.
              </li>
              <li>Music and sound are synthesized in the browser for this build; the audio team’s chosen recordings are listed in the project documentation.</li>
              <li>Typefaces: Comfortaa (Johan Aakerlund) and Fraunces (Undercase Type), SIL Open Font License.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
