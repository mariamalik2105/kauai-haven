# Audio manifest

The audio team supplied links, not files. Titles were read from YouTube's public oEmbed endpoint; nothing was downloaded.

| Team file (intended use) | Destination | Title / owner | Licence status | In game |
|---|---|---|---|---|
| USE FIRST 20 SECONDS FOR OPENING MUSIC | youtu.be/cTMOQiY0axo | "Leaving" by AERØHEAD — BreakingCopyright channel | Marked royalty-free on YouTube; redistribution terms must be confirmed on the artist's licence page | Synthesized opening sting; drop-in `public/assets/music/opening.mp3` plays first 20 s |
| USE FULL LOOP FOR DEFAULT MUSIC | youtu.be/8KhS-QVFpcg | "Oahu Beach Stroll – no copyright hawaiian music" — Freesound Music | "No copyright" claim; confirm terms and attribution | Generative ambient pads; drop-in `default_loop.mp3` loops |
| EXCERPT FOR JUNGLE NOISE | youtu.be/rc4dHR3Ang0 | "Jungle and Rainforest Sound Effects – Tropical Forest Ambiences from Costa Rica" — A Sound Effect | Commercial sound library preview; **not licensed for redistribution**. Also recorded in Costa Rica, not Kauaʻi | Synthesized wind + bird phrases; drop-in `jungle.mp3` |
| USE FACTORY NOISE FOR CORPS | youtube.com/watch?v=2kVf_qNfblQ | "Real factory noise recording" — Chaos Order | Unknown | Synthesized machinery hum/clank on Corpteva turns |
| extra bird sounds | youtu.be/zt2sF1unTDs | "Relaxing Bird Sounds for Sleep…" — Nature's symphony | Unknown; species not identified (likely not Hawaiian) | Synthesized chirps |
| fire sound fx | youtu.be/GdwhlKKw0Lc | "Burning Fire with Sound Effects" — NextVerse | Unknown | Synthesized crackle on the island (vermin) phase |
| Macaulay Library Bird Noises | Macaulay Library search, taxon `hawcre` | Cornell Lab — recordings of the Hawaiʻi creeper | Macaulay media need per-recording permission from Cornell for use in products | Not used |
| egg hatch sound fx (Sound FX Assets) | youtu.be/upNXbO47tzc | "Egg Hatch Sound Effect" — ALexis KB Sounds | Unknown | Synthesized crack + chime; drop-in `public/assets/sounds/egg_hatch.mp3` |

## Implementation (`src/audio/AudioManager.ts`)
- Web Audio graph: master → music / ambient / effects buses → compressor. Volumes and mute are persisted (`kauai-haven.settings.v1`).
- Starts only after the first click or key press (browser autoplay rules).
- Turn cues follow DEC1L "Coding Systems": bird calls (Birds), crowd murmur (Tourists), machinery (Corpteva), fire (island/vermin phase), plus a soft pluck figure for Locals.
- Effects: fly, step, nest, egg, hatch, collect, repel, restore, spray, factory, destroy, visit, vermin, dice, error, victory. Identical cues within 80 ms are dropped.
- Optional licensed files are fetched at startup from the paths above; a missing file silently falls back to synthesis.

## To use the team's picks legally
Confirm each licence (or obtain written permission), save the trimmed files under the paths above, and record the attribution in Credits. For Kauaʻi bird calls, request permission for specific Macaulay Library recordings of Kauaʻi species.
