/**
 * Phase 10.5: the reader pack, every line of the story as a readable script for
 * an outside reader from Sarawak. Built from the game's own dialogue data, so it
 * can't drift from the game: if dialogue changes, this test fails until the pack
 * is rebuilt with `npx vitest run -u tests/unit/readerPack.test.ts`.
 */
import { expect, it } from 'vitest';
import { CHARACTERS } from '../../src/data/characters';
import { DIALOGUES } from '../../src/data/dialogue';
import type { DialogueDef } from '../../src/game/dialogue/types';
import { CHAPTER1_DIALOGUE } from '../../src/chapters/chapter1/data';
import { ARCHIVES_DIALOGUE } from '../../src/chapters/chapter1/archivesData';
import { VAULT_DIALOGUE } from '../../src/chapters/chapter1/vaultData';
import { RECORDS_DIALOGUE } from '../../src/chapters/chapter1/recordsData';
import { BOAT_DIALOGUE } from '../../src/chapters/chapter2/boatData';
import { VILLAGE_C2_DIALOGUE } from '../../src/chapters/chapter2/villageData';
import { LANDING_DIALOGUE } from '../../src/chapters/chapter2/waystationData';
import { HALL_DIALOGUE } from '../../src/chapters/chapter2/hallData';
import { JETTY_DIALOGUE } from '../../src/chapters/chapter2/jettyData';
import { BOAT_NIGHT_DIALOGUE } from '../../src/chapters/chapter3/boatNightData';
import { KUCHING_DIALOGUE } from '../../src/chapters/chapter3/kuchingData';
import { GATE_DIALOGUE } from '../../src/chapters/chapter3/palaceData';
import { HEARING_DIALOGUE } from '../../src/chapters/chapter3/audienceData';
import { EPILOGUE_DIALOGUE } from '../../src/chapters/chapter3/epilogueData';

/** In the order the chapters register them, which follows the story. */
const CHAPTERS: [string, DialogueDef[]][] = [
  ["Chapter 1 · The Capital's Shadow", [...CHAPTER1_DIALOGUE, ...ARCHIVES_DIALOGUE, ...VAULT_DIALOGUE, ...RECORDS_DIALOGUE]],
  ['Chapter 2 · The River Remembers', [...BOAT_DIALOGUE, ...VILLAGE_C2_DIALOGUE, ...LANDING_DIALOGUE, ...HALL_DIALOGUE, ...JETTY_DIALOGUE]],
  ["Chapter 3 · The Crown's Word", [...BOAT_NIGHT_DIALOGUE, ...KUCHING_DIALOGUE, ...GATE_DIALOGUE, ...HEARING_DIALOGUE, ...EPILOGUE_DIALOGUE]],
];
const later = new Set(CHAPTERS.flatMap(([, defs]) => defs.map((d) => d.id)));
CHAPTERS.unshift(['Chapter 0 · The Forgotten Heir (the prologue)', Object.values(DIALOGUES).filter((d) => !later.has(d.id))]);

const HEADER = `# Paladin — reader pack

*Paladin: Legacy of the White Rajah* is a short story-driven game set in an **imagined, alternate-history Sarawak**. Its monarchy, the Paladin order and the events are invented and do not depict real history. This pack prints every line of the story in the order it is usually met, so you can read it without playing.

## What we would like from you
You are reading as someone who knows Sarawak. Please note anything that rings false, however small, and mark it with the conversation number (for example **2.14**). In particular:

1. **Names.** Do the characters' names and forms of address (Kak, Uncle, Auntie, titles) fit who they are and where they live?
2. **How people speak.** Does anyone sound wrong for their background, age or job? Is there a word or phrase someone would not say?
3. **Places and daily life.** Kuching's waterfront, the river, the village, boats, food, homes: is anything inaccurate or oddly described?
4. **Sensitive themes.** The story deals with land, survey pegs, lost records and a royal court. Is anything handled carelessly, one-sidedly, or in a way that could hurt or offend a real community?
5. **Stereotypes.** Is any group shown as a stereotype or in a lesser light?
6. **Anything else** you would change, and anything that felt right.

There are no wrong answers, and short notes are fine. Your notes will be recorded with what was changed because of them.

## How to read the script
- **Name:** a character speaking. *Italic lines* are narration. Lines in quotation boxes are words carved in stone.
- "Replies" are choices the player picks from.
- Conversations are numbered by chapter; the small code after the number is for the developer.
`;

function line(l: DialogueDef['lines'][number]): string {
  if (l.style === 'inscription') return `> ${l.text}`;
  if (!l.speaker) return `*${l.text}*`;
  return `**${CHARACTERS[l.speaker].name}:** ${l.text}`;
}

function buildPack(): string {
  const out = [HEADER];
  CHAPTERS.forEach(([title, defs], c) => {
    out.push(`\n## ${title}\n`);
    defs.forEach((d, i) => {
      out.push(`### ${c}.${i + 1} <small>(${d.id})</small>\n`);
      out.push(d.lines.map(line).join('\n\n'));
      if (d.choices?.length) out.push(`\nReplies: ${d.choices.map((ch) => `"${ch.label}"`).join(' · ')}`);
      out.push('');
    });
  });
  return out.join('\n');
}

it('the reader pack matches the game dialogue', async () => {
  await expect(buildPack()).toMatchFileSnapshot('../../docs/READER_PACK.md');
});
