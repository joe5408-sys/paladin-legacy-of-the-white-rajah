/**
 * Phase 10.3: turns testers' pasted play-test summaries into the results tables.
 */
import { describe, expect, it } from 'vitest';
import { median, playtestReport } from '../../src/game/playtest/report';

const A = `Paladin play-test summary
Device: touch screen · 390×844 · Graphics: light

New game
 0:40  Done: Find the ancestral family home.
 2:00  Done: Speak with Aunt Mara.
 3:10  Battle lost: Covenant Guardian (turn 5)
 3:50  Battle won: Covenant Guardian (try 2, HP 12/40, 7 turns)
 4:00  Frame rate: Village, 30 fps (Graphics: light, 60 s)
 4:30  Frame rate: Village, 60 fps (Graphics: light, 20 s)
 5:00  Chapter 0 complete (chapter time 5:00)
 5:10  Chapter 1 begins
New game
 0:10  Done: Find the ancestral family home.

What device: iPhone 13. Games: monthly.
I got lost looking for the house.`;

const B = `Paladin play-test summary
Device: mouse and keyboard · 1280×720 · Graphics: full

New game
 1:00  Done: Find the ancestral family home.
Continued from a save (play time 1:30)
 2:30  Done: Speak with Aunt Mara.
 4:00  Battle won: Covenant Guardian (try 1, HP 30/40, 6 turns)
 6:00  Frame rate: Village, 50 fps (Graphics: light, 40 s)
 7:00  Chapter 0 complete (chapter time 7:00)`;

const report = playtestReport([
  { name: 'tester-a.txt', text: A },
  { name: 'tester-b.txt', text: B },
]);

describe('median', () => {
  it('takes the middle value, or the mean of the two middle values', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('play-test report', () => {
  it('gives chapter times as median and range over testers who finished', () => {
    expect(report).toContain('| 0 | 2 | 6:00 | 5:00–7:00 |');
  });

  it('times each objective from the event before it, counting only the first run', () => {
    // A: 0:40 (the second run's 0:10 is ignored); B: 1:00.
    expect(report).toContain('| Find the ancestral family home. | 2 | 0:50 | 0:40–1:00 |');
    // A: 2:00 - 0:40 = 1:20; B: resumed at 1:30, so 2:30 - 1:30 = 1:00.
    expect(report).toContain('| Speak with Aunt Mara. | 2 | 1:10 | 1:00–1:20 |');
  });

  it('summarizes battles by tries and health left', () => {
    expect(report).toContain('| Covenant Guardian | 2 | 1.5 | 2 | 53% |');
  });

  it('gives frame rates per place and setting, each tester weighted by time spent', () => {
    // A: (30*60 + 60*20) / 80 = 37.5; B: 50. Median 43.75, lowest 37.5.
    expect(report).toContain('| Village | light | 2 | 44 | 38 |');
  });

  it('lists each tester with device and chapters finished', () => {
    expect(report).toContain('| tester-a.txt | touch screen · 390×844 · Graphics: light | 0 |');
    expect(report).toContain('| tester-b.txt | mouse and keyboard · 1280×720 · Graphics: full | 0 |');
  });

  it('says how many testers it read', () => {
    expect(report).toContain('2 testers');
  });
});
