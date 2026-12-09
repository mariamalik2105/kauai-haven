/**
 * Writing team's text. Source: Written Materials/Kaua'i Haven1203newest.xlsx (Sheet1, Dec 3)
 * unless noted. Text is verbatim except:
 *  - apostrophes used as ʻokina are written as ʻ (U+02BB) (DECISION_LOG D-007)
 *  - "bird sound effect" stage direction (D2) is played as a sound, not shown
 *  - "Kaua'I" (I5) capitalisation typo corrected
 *  - "$860" (G3) shown as the current starting coins (RULES.tourists.startCoins: 12 in DEC1, 20 since the
 *    Dec 7 revisions) to match the rules (RULE_CONFLICTS #8, #30)
 *  - vermin "2 tiles at a time" (B12) shown with the current spread rate (RULES.vermin.spreadPerRound: 1 since
 *    the Dec 7 revisions; RULE_CONFLICTS #26)
 */
import { RULES } from '../engine/config';
import type { FactionId } from '../engine/types';

export const NARRATOR = {
  name: 'Waiʻaleʻale',
  /** XLSX B2 */
  intro:
    'Well hi there! My name is Waiʻaleʻale, and welcome to Kauaʻi. I’ve been on this island for over 500,000 years. I used to be quite the hothead, but I’ve since cooled off, being one of the wettest places on Earth and all. I always welcome new visitors.',
  /** XLSX B3 */
  overview:
    "Kauaʻi Haven is an asymmetrical board game meant for four players. You will each take the role of one faction with different goals to complete on the island of Kauaʻi, Hawaii.",
  /** XLSX B13 */
  next: 'Now, hear from the factions themselves.',
  /** XLSX I2 */
  interactionsIntro:
    "You might have noticed, but you'll interact with other players in interesting and unique ways. It's important to remember this as you play through Kauaʻi Haven.",
};

export interface FactionStory {
  id: FactionId;
  name: string;
  /** XLSX A-column "Introduction" row (B4/B6/B8/B10) */
  role: string;
  /** XLSX "Background" row (B5/B7/B9/B11) */
  background: string;
  /** XLSX row 2 */
  intro: string;
  /** XLSX row 3 */
  firstTurn: string;
  /** XLSX row 4 */
  secondTurn: string;
  art: string;
}

export const FACTION_STORIES: Record<FactionId, FactionStory> = {
  birds: {
    id: 'birds',
    name: 'Birds',
    role: "As the birds of Kauaʻi, your primary goal will be to make nests and reproduce, and to survive against the threat of extinction.",
    background:
      'The island of Kauaʻi is home to many species of forest birds, some of which are endangered. While conservation efforts exist, these birds are often left to fend for themselves, struggling to survive from habitat loss, invasive species, disease, and industrialization. These include the ʻakikiki, ʻakekeʻe, puaiohi, and ʻiʻiwi.',
    intro:
      'Chirp chirp! Greetings from Kauaʻi. You’ll be playing as me, the Birds. There are many bird species native to Kauaʻi, and some of us are endangered. You must fight for our survival and persist against the scary humans on the island. As an animal species, our primary objective is to feed and reproduce by laying eggs. We were the first inhabitants of this island, and you will have the ability to fly to any space not occupied by a human faction. Once you find a place to rest, build a nest and lay an egg. Your egg will need 3 turns until it can hatch, but you are free to move while your chick gets ready to hatch. Be wary of the humans, we birds stick together.',
    firstTurn:
      'For our first round, we’ll need to build a nest. This will allow you to lay eggs and for new birds to join our ranks. Choose a spot not occupied by any humans.',
    secondTurn:
      'Now, you can lay an egg! Eggs will take three turns to hatch, but in the meantime you can go ahead and fly to other spots to build nests. Just make sure to steer clear of the humans!',
    art: 'assets/birds/bird.png',
  },
  locals: {
    id: 'locals',
    name: 'Locals',
    role: 'When playing as the locals, you are tending to farms and making attempts to save the native birds.',
    background:
      'Kauaʻi, being one of Hawaii’s main islands, hosts over 70,000 residents. These residents often reside in tight-knit, rural communities. Many locals have jobs in tourism, agriculture, healthcare, public service, or freelance jobs. Outside of work, they regularly make efforts to deter vermin, upkeep personal gardens, and go fishing. Spirituality is deeply foundational to their lives and is intertwined to their daily tasks in many ways.',
    intro:
      'Aloha. Welcome to the beautiful island of Kauaʻi, Hawaii. We have three villages on this island, but we are all one big community! Many families have their own small farms and contribute produce to the markets. We create and distribute our own mosquito repellent, which is much better than the crud those corporations are putting out! Ours doesn’t harm the birds at all! Last thing you should know is that we have the Juliet Rice Wichman Botanical Research Center. There is a local preservation effort to collect eggs laid by local birds and take them to this center to ensure they can safely hatch and save the endangered species. We are happy to have you support the cause!',
    firstTurn:
      'On Kauaʻi, we have three farms and the Juliet Rice Wichman Botanical Research Center. You start the game with 4 pieces on the board representing the farms and research center. You can choose one of these pieces to move, and then decide if you want to perform an action. Your first step should be to spray repellent to deter pesky vermin. Our repellent is safe for birds, and won’t affect them. The vermin may come back after 3 turns when the repellent wears off, but it’s important to deter them as much as we can to protect the birds.',
    secondTurn:
      'As long as your research center is still standing, you can collect eggs after they are laid by birds, and take them to the research center to protect them from the outside world. You can also choose to spray more repellent, or do nothing!',
    art: 'assets/characters/locals.png',
  },
  corpteva: {
    id: 'corpteva',
    name: 'Corpteva',
    role: 'The Corporations will primarily work to build factories to sell more pesticide. Money is a major factor of their gameplay.',
    background:
      'Industrialization on Kauaʻi began in the mid-19th century with sugarcane plantations agriculture, transforming the island’s landscape and economy into an export-driven market. Now, pesticide companies such as Corpteva, reign over the island’s market, obtaining land to construct factories and achieve their financial objectives.',
    intro:
      'Hello, and welcome to Corpteva. We are in charge of producing pesticides on the island of Kauaʻi. Our goal is to produce, sell, and expand. We will start the game by getting a loan from the bank. We can then begin producing the pesticides and will gain one product per turn. We will campaign for tourists to buy this product so we can acquire the funds to expand. Nothing gets in the way of our expansion, and that means that we must gather the funds to buy out the land, no matter what, or who is there.',
    firstTurn:
      'Welcome to your first day on the job. You gain 1 coin per turn, and an additional coin for each pesticide bought by tourists. Today you must choose where our next factory will be located and start construction!',
    secondTurn:
      'Congratulations on your first construction! You can now continue to build factories. When deciding, keep in mind that choosing a place adjacent to the locals allows them to challenge our construction. If they win, we still pay the cost and have to move on. If we win, we take over the property. If you take over a farm you will reduce the income locals receive. Choose wisely!',
    art: 'assets/characters/corp.png',
  },
  tourists: {
    id: 'tourists',
    name: 'Tourists',
    role: 'The tourists will have a set amount of money and a list of places to see.',
    background:
      'Tourism is the primary driver of Kauaʻi’s economy. Busiest in the summer, tourists come to Hawaii’s oldest main island to see the sights and beautiful views on the “Garden Isle”. While they don’t harm the environment as much as corporations, they still contribute to the weakening ecosystem on the island.',
    intro:
      'Howdy friend! Thank you for joining us on this vacation. This island is beautiful, and I can’t wait to explore it! You got the itinerary I made, right? It lists all the places we should see while we’re here. We have been saving up for awhile, so hopefully we can see it all! Oh, and don’t worry about any of those nasty bugs, we got the best pesticides on the whole island to keep them away!',
    firstTurn:
      `I hope you got some good sleep on the plane! We got ${RULES.tourists.startCoins} coins and a bunch of places to visit labeled on the map! Our goal is to see as much as possible, but, of course, each attraction has a price tag. To start we should pick an attraction to head towards. We can buy pesticides from Corpteva to keep us safe as we go and allow us to travel without worrying about Vermin. Keep in mind the costs as you plan out your route!`,
    secondTurn:
      'Keep on your way to that attraction! Once you get there you will have to pay the entry fee to get in! Visit as many places as you can, but don’t forget the cost of pesticides!',
    art: 'assets/characters/tourist.png',
  },
};

/** XLSX B12 */
export const VERMIN_STORY =
  `While you're enjoying Kauaʻi, you'll have to deal with vermin roaming around the island. Mosquitos and rats will spread across the island and disrupt your activities ${RULES.vermin.spreadPerRound} tile${RULES.vermin.spreadPerRound === 1 ? '' : 's'} at a time. Although Birds can visit infected tiles, they cannot lay eggs on infected tiles, and if the Vermin enter a tile with a nest on it, those eggs will be destroyed. Tourists are not able to visit Vermin-infected tiles, while Locals can spray repellent to deter them temporarily. Vermin will be stopped by pesticide-sprayed tiles, but otherwise, they will not conflict with Corpteva. Be wary and stay clear of these pests, a natural part of life.`;

/** XLSX H3:I8 */
export const INTERACTIONS: { title: string; text: string; factions: FactionId[] }[] = [
  {
    title: 'Birds and Locals',
    factions: ['birds', 'locals'],
    text: "Birds cannot fly to any space occupied by humans. Locals will try to help the Birds whenever possible by safely transporting their eggs to the research center. They can also spray repellent to deter vermin, and this is safe for Birds (unlike Corpteva's pesticides).",
  },
  {
    title: 'Locals and Corpteva',
    factions: ['locals', 'corpteva'],
    text: 'Like any big business, Corpteva is always expanding. This will prove worrisome for the Locals. Corpteva can choose to build a factory next to a Local-owned farm, which results in a dice roll. If Locals win, Corpteva will lose money and the opportunity to build that factory. If Corpteva wins, they will build the factory and the farm will be destroyed, along with its production. This is the same for the research center, which, if destroyed, Locals will not be able to protect eggs anymore.',
  },
  {
    title: 'Corpteva and Tourists',
    factions: ['corpteva', 'tourists'],
    text: 'Corpteva profits from anything they can, including selling pesticide to tourists wanting to travel Kauaʻi safely.',
  },
  {
    title: 'Birds and Corpteva',
    factions: ['birds', 'corpteva'],
    text: 'Birds cannot fly to any space occupied by humans. Corpteva will disrupt Local activities, which in turn disrupts the Birds.',
  },
  {
    title: 'Birds and Tourists',
    factions: ['birds', 'tourists'],
    text: 'Birds cannot fly to any space occupied by humans. When Tourists spray pesticide on a tile, Birds cannot fly to these spots until they are restored by Locals.',
  },
];

/**
 * Field notes on nests — UNTITLED BIRD GAME.docx, "November 10 · Nests" (Art & Assets research).
 * Shown in the Birds codex; no species art exists yet (ASSET_MANIFEST gap G-1).
 */
export const NEST_NOTES = [
  {
    species: 'Puaiohi',
    note: 'In natural cavities and shelves; moss and hairlike tree fern fibers; often spill over the exit of the cavity in a messy way.',
  },
  {
    species: 'ʻAkikiki',
    note: 'Near terminal tree branches; moss, lichen, spider webs, and native plant fibers; a neat, open, cup-like shape.',
  },
  {
    species: 'ʻAkekeʻe',
    note: 'Up high, specifically in ʻōhiʻa lehua trees; moss, lined with soft plant material on the inside. Few have been found by researchers.',
  },
];

/** Team roster — UNTITLED BIRD GAME.docx */
export const CREDITS: { role: string; names: string[] }[] = [
  { role: 'Project Leads', names: ['Eliane Bettocchi', 'Evan Torner'] },
  { role: 'Art & Assets', names: ['Grace Mangiacarne', 'Julia Semple', 'Brooke Stephenson'] },
  { role: 'Programming', names: ['Maria Malik'] },
  { role: 'Mechanics & Systems', names: ['Carter James'] },
  { role: 'Writing', names: ['Zach Shultz', 'Elise Meyer'] },
  { role: 'Cultural Research & Outreach', names: ['Farangiz Khabibullaeva', 'Swastik Sapkota'] },
];
