# Rule conflicts, gaps and provisional resolutions

All values below live in `src/engine/config.ts` and can be changed in one place. **Status: awaiting confirmation from Mechanics & Systems (Carter James)** unless marked resolved.

## Version comparison
| Topic | INITIAL | Nov 23 | Nov 24 | Dec 1 (programming section) | Dec 3 XLSX tutorial |
|---|---|---|---|---|---|
| Factions | Vermin, Locals, Birds, Corp | + Tourists, vermin NPC | same | Birds, Locals, Corpteva, Tourists; vermin by Volcano | same |
| Start VP (B/L/C/T) | — | 7/5/3/0 | 7/3/1/0 | **7/0/0/0** | 7/0/**1**/0 |
| Locals VP | — | — | 1 kill, 2 egg | **1 repel, 1 restore, 1 egg** | 1 each (same) |
| Tourist money | — | $860 | $860 | **12 coins** | "$860" in dialogue |
| Attractions | — | $75/200/450 | $75/150/450 | **1 coin → 1 VP; tile 24 5 coins → 5 VP** | 1 VP; "Volcano" 3 VP |
| Pesticide price | — | $20 | $20 | **1 coin** | — |
| Egg hatch | X turns | 3 | 3 | **3** | 3 |
| Vermin start | player-chosen | 2 random not 1/4/10 | 2 random not farms | **2 random not 1/4/10/20** | — |
| Vermin spread | move/breed | "more rapidly" | adjacent, every round | **2 random adjacent** | "2 tiles at a time" |

**Dec 7 revisions** (`Program/Revisions to the Online Version -- Dec 7 2026.docx`, "REV7"): the team's playtest corrections to the online version. They are the newest source and override DEC1 on the points they cover (#26–33 below): vermin spread 1 tile, Corpteva produces 1 pesticide every turn, a Back button, Tourists and Locals move anywhere, Locals may stay, Tourists start with 20 coins, tile 17 scores.

Precedence used: DEC1 top section for numbers (it is explicitly written "for Programming"); XLSX for dialogue. XLSX dialogue that states superseded numbers ($860) is shown as written by the writers but flagged for revision (#8).

## Open items
| # | Issue | Sources | Implemented | Recommendation |
|---|---|---|---|---|
| 1 | Corpteva starting VP | DEC1: 0 · XLSX F5: 1 | **0** (`startingVP`) | Confirm with Carter |
| 2 | Birds' starting tile | DEC1 "Birds Start in tile." (number missing); NOV "wherever birds live in real life" | Birds enter on their first flight to any legal tile | Kauaʻi's forest birds live in the Alakaʻi plateau region; a fixed start tile could be set if Mechanics provides one |
| 3 | Can Birds enter factory tiles? | XLSX I7 "cannot fly to any space occupied by humans" | **Blocked** (`factoriesBlockFlight`) | Confirm |
| 4 | Turn order | DECK 6 Birds last; INIT Vermin→Corp→Locals→Birds | Island phase → Corpteva → Tourists → Locals → Birds | Confirm |
| 5 | **Factory cost** (fundamental for balance) | "we still pay the cost" (XLSX F4) but no number anywhere | First factory free (DEC1 "place a 2nd factory on the first turn"); later **5 coins** | Needs a number from Mechanics |
| 6 | Corpteva starting coins, bank loan | DECK 14/15 and XLSX F2 mention a starting loan; DEC1 has none | 0 coins, no loan mechanic | Confirm whether the loan exists |
| 7 | Dice challenge details | DEC1L & XLSX I4: higher roll wins | d6 each, ties re-rolled; contested = Locals structures on or adjacent to the target; all contested structures destroyed if Corpteva wins | Confirm die size, ties, and whether only one structure is lost |
| 8 | Dialogue numbers out of date | XLSX G3 "$860", G5 "Volcano attraction 3 VP"; F3 says income + sales (matches) | Dialogue shown verbatim except "$860" which conflicts with the 12-coin rule → shown as "12 coins" with the change logged | Writers to update text |
| 9 | Locals money / repellent cost | Older: "Repellent = 2 items produced by the farms"; DECK 10 passive income; XLSX I6 tourists pay locals | Not implemented: DEC1 gives Locals no currency and one action per turn | Confirm |
| 10 | "Ruined" tiles after tourists leave | NOV23/24, DEC1L Other Systems | Not implemented; superseded by pesticide model in DEC1 + XLSX I8 | Confirm removal |
| 11 | Pesticide effect on nests/birds | INITIAL: pesticide harms birds; DEC1 silent | Pesticide does not remove nests; it blocks flight into the tile | Confirm |
| 12 | Market prices and sales | DEC1L "pseudorandom fluctuating stock market" only | Price 0–3 coins, ±1 per round, start 1, one unit per turn | Needs numbers |
| 13 | Tourist movement & spray range | DEC1 "travel to specific spots" | **Resolved by REV7 (#29)**: travel anywhere. Spray range unchanged: own or adjacent tile, only where vermin are | Confirm spray range |
| 14 | Pesticide production timing | DECK 15 "one product per turn"; DEC1 start with 1 | **Resolved by REV7 (#27)**: +1 on every Corpteva turn from round 1 | — |
| 15 | Locals must move every turn | DEC1 (a) "which piece will move" | **Resolved by REV7 (#31)**: choosing a piece is still required, but it may stay where it is | — |
| 16 | Red Dirt Waterfall (17), Kauaʻi coffee farm (8) | Listed as tourist/places without prices | REV7 makes 17 a scoring tile (#30): **PROVISIONAL 1 coin → 1 VP**. Tile 8 still not visitable | Confirm the price of 17 |
| 17 | Kalapaki Beach on tile 10 | NOV23 only | Dropped (DEC1 list omits it) | — |
| 18 | Repellent "3 turns" | DEC1 | 3 rounds (protects the tile in the round applied and the next two) | Confirm |
| 19 | Map region colours in the initial sketch | Sketch regions colour-coded without key; DEC1 "Tile Attributes (Types of Tags)" heading left empty | No terrain types implemented | Art/Mechanics to supply tile tags if wanted |
| 20 | Cultural suggestion: kalo farming / sharing food for bonus points | Cultural notes | Not implemented (not adopted by Mechanics) | Discuss with Mechanics |
| 21 | No end condition other than 10 VP | — | None added | A round limit could prevent stalls; not added without approval |
| 22 | Free factory after a lost first-turn challenge | DEC1 "place a 2nd factory on the first turn" (free is PROVISIONAL, #5) | Found in the 2026-12-05 audit: the free price applies to Corpteva's *second* factory, so if the Locals win the round-1 challenge, Corpteva's next attempt is also free (`currentFactoryCost`: `factories.length <= 1`). Unchanged | Confirm whether "free" means the first attempt only |
| 23 | Birds on a tile humans later enter | XLSX I7 restricts *flying to* human-occupied tiles only | Locals/Tourists may move onto the Birds' tile; the Birds then stay and may still build a nest or lay an egg there. Unchanged | Confirm whether humans arriving should force the Birds away, or block nesting |
| 24 | Softlock review (audit 2026-12-05; rechecked for REV7) | — | End turn is blocked only for (a) Corpteva's required round-1 factory — Corpteva acts first in round 1, so 19 open sites always exist and the factory is free; (b) Locals with pieces left — a Locals move is never blocked by anything. So a turn can always be completed under current rules; a property test (6 random games, every state) asserts it. Locals with no pieces may simply end the turn | If Mechanics ever add movement restrictions for Locals (e.g. vermin blocking), the "must move" rule (#15) would need a pass-if-stuck clause |
| 25 | Birds' flight is optional | DEC1 lists flight first but does not require it | Birds may stay and build/lay where they are; the guide labels flight Optional. Unchanged | Confirm |
| 26 | Vermin spread rate | DEC1 "2 random adjacent tiles"; REV7 "Vermin spread 1 space per turn rather than 2 – Should be more clear that" (sentence unfinished) | `spreadPerRound: 1`, still once per round at its start (the vermin's "turn"). Made clearer: every hand-over card now says where vermin spread this round and that they spread 1 tile each round; tips and rules text updated | Confirm "per turn" means once per round (not after every faction's turn), and finish the sentence about what should be clearer |
| 27 | Pesticide production | REV7 "Corpteva should be producing 1 Pesticide unit per turn, no matter what" | `productionStartsRound: 1`: +1 at the start of every Corpteva turn, including round 1 (round-1 stock is now 2) | — |
| 28 | Back button | REV7 "On a given turn, actions can be undone prior to finishing one's turn" | **Back** (and Ctrl+Z) takes back the last action of the current turn, one step at a time, until End turn. PROVISIONAL: a dice challenge cannot be taken back (both sides have seen the roll; taking it back would let Corpteva cancel a lost challenge and its cost), and actions before it in that turn are locked in with it | Confirm the dice exception |
| 29 | Tourists move anywhere | REV7 "Tourists can move anywhere, but can only score points on specific tiles" | One trip per turn to any other tile, including vermin tiles (DEC1 only forbids *visiting* a vermin tile; that rule is kept). Travel stays optional | Confirm Tourists may stand on vermin tiles |
| 30 | Tourist scoring tiles and money | REV7 tiles 2, 3, 5, 7, 9, 11, 15, 17, 21, 24; "perhaps 20 coins" | Tile 17 added (see #16). `startCoins: 20`. The Tourists' round-1 line now shows the rule value (20) instead of "12 coins" (see #8) | Confirm 20 |
| 31 | Locals may stay | REV7 "Locals can move to the spot on the board where they already are" | A Locals turn still begins by choosing one piece; it may "move" to its own tile (logged as "stays at …") and then act there. On the board: click the piece, then click it again (or "Keep it here" in the panel) | — |
| 32 | Locals move anywhere | REV7 "Locals should also be able to move anywhere on the board" | Any tile, including tiles with vermin, pesticide, factories or other pieces. Clicking a tile that holds another Locals piece switches to that piece; moving onto it is still possible from the panel's tile list | — |
| 33 | "Can Corpteva roll higher?" | REV7: "the Locals won every single time. Is this a coincidence?" | Checked: the challenge is a fair d6 against d6 with ties re-rolled. Over 2,000–3,000 simulated challenges Corpteva wins 50% (a regression test now asserts 46–54%). The on-screen dice match the engine. Four losses in a row has a 1-in-16 chance. A knob exists, `corpteva.challengeCorptevaBonus` (0 = fair); +1 would make Corpteva win 21 of 31 decisive rolls, about 68% (tie re-rolls kept). Not changed without Mechanics' decision | Mechanics to decide whether Corpteva should have an edge |
| 34 | Vermin wiped out for good | Found in review (2026-12-09): with 1 spread a round, Locals' repellent and Tourists' pesticide can clear every infestation in rounds 1–2, and with nothing to spread from they never returned | **Requested by the programming lead 2026-12-09:** "if the Vermin count runs down to 0, 2 new Vermin infestations will crop up in random spots at the start of the round". `respawnWhenGone: true`, `respawnCount: 2`. Checked at the start of each round (from round 2), in place of spreading. PROVISIONAL placement: the same tiles as the opening spawn (never 1, 4, 10, 20), never onto repellent, pesticide or a factory (XLSX B12: vermin "will not conflict with Corpteva"); a nest or egg there is destroyed as with spreading. Logged as "Vermin return" and shown on the hand-over cards | Confirm the placement rules with Mechanics |
