/**
 * Play-test results (Phase 10.3): reads testers' pasted summaries (the text the
 * game's "Copy play-test summary" makes, plus their answers, which are ignored)
 * and prints the Markdown tables for PROGRESS.md.
 *
 * Rules: only each tester's first playthrough counts (a second "New game" ends
 * it), because first-time play is what we're measuring. An objective's time runs
 * from the previous objective, chapter start, new game or resumed save. Small
 * samples, so medians and ranges only, never means.
 * No imports: scripts/playtest-report.mjs runs this file directly in Node.
 */

export interface TesterFile {
  name: string;
  text: string;
}

export function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

const secs = (mss: string) => {
  const [m, s] = mss.split(':').map(Number);
  return m * 60 + s;
};
const mss = (seconds: number) => {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

interface Tester {
  name: string;
  device: string;
  chapters: Map<number, number>;
  objectives: Map<string, number>;
  battles: Map<string, { tries: number; hpShare: number }>;
  /** Per 'place|graphics': frames and seconds, summed over visits. */
  fps: Map<string, { frames: number; seconds: number }>;
}

function parse(file: TesterFile): Tester {
  const t: Tester = { name: file.name, device: '?', chapters: new Map(), objectives: new Map(), battles: new Map(), fps: new Map() };
  let runs = 0;
  let since = 0;
  for (const raw of file.text.split(/\r?\n/)) {
    const line = raw.trim();
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^Device: (.+)$/)) && t.device === '?') t.device = m[1];
    else if (line === 'New game') {
      if (++runs > 1) break;
      since = 0;
    } else if ((m = line.match(/^Continued from a save \(play time (\d+:\d\d)\)$/))) since = secs(m[1]);
    else if ((m = line.match(/^(\d+:\d\d)\s+Done: (.+)$/))) {
      if (!t.objectives.has(m[2])) t.objectives.set(m[2], secs(m[1]) - since);
      since = secs(m[1]);
    } else if ((m = line.match(/^(\d+:\d\d)\s+Chapter \d+ begins$/))) since = secs(m[1]);
    else if ((m = line.match(/^\d+:\d\d\s+Battle won: (.+) \(try (\d+), HP (\d+)\/(\d+), \d+ turns\)$/))) {
      if (!t.battles.has(m[1])) t.battles.set(m[1], { tries: Number(m[2]), hpShare: Number(m[3]) / Number(m[4]) });
    } else if ((m = line.match(/^\d+:\d\d\s+Frame rate: (.+), (\d+) fps \(Graphics: (\w+), (\d+) s\)$/))) {
      const key = `${m[1]}|${m[3]}`;
      const sum = t.fps.get(key) ?? { frames: 0, seconds: 0 };
      t.fps.set(key, { frames: sum.frames + Number(m[2]) * Number(m[4]), seconds: sum.seconds + Number(m[4]) });
    } else if ((m = line.match(/^\d+:\d\d\s+Chapter (\d+) complete \(chapter time (\d+:\d\d)\)$/))) {
      if (!t.chapters.has(Number(m[1]))) t.chapters.set(Number(m[1]), secs(m[2]));
    }
  }
  return t;
}

/** Values of `key` across testers, in the order each key first appears. */
function collect<V>(testers: Tester[], pick: (t: Tester) => Map<string | number, V>) {
  const out = new Map<string | number, V[]>();
  for (const t of testers) for (const [k, v] of pick(t)) out.set(k, [...(out.get(k) ?? []), v]);
  return out;
}

const range = (v: number[]) => `${mss(Math.min(...v))}–${mss(Math.max(...v))}`;

export function playtestReport(files: TesterFile[]): string {
  const testers = files.map(parse);
  const lines = [`Play-test results: ${testers.length} testers. First playthrough only; medians and ranges (no means with so few testers).`, ''];

  lines.push('#### Chapter play time (target 15–20 min)', '', '| Chapter | Finished | Median | Range |', '|---|---|---|---|');
  const chapters = collect(testers, (t) => t.chapters);
  for (const c of [...chapters.keys()].sort()) {
    const v = chapters.get(c)!;
    lines.push(`| ${c} | ${v.length} | ${mss(median(v))} | ${range(v)} |`);
  }

  lines.push('', '#### Time to finish each objective (long times show where testers got stuck)', '', '| Objective | Testers | Median | Range |', '|---|---|---|---|');
  for (const [text, v] of collect(testers, (t) => t.objectives)) lines.push(`| ${text} | ${v.length} | ${mss(median(v))} | ${range(v)} |`);

  lines.push('', '#### Battles', '', '| Battle | Won by | Median tries | Most tries | Median health left |', '|---|---|---|---|---|');
  for (const [enemy, v] of collect(testers, (t) => t.battles)) {
    const tries = v.map((b) => b.tries);
    lines.push(`| ${enemy} | ${v.length} | ${median(tries)} | ${Math.max(...tries)} | ${Math.round(median(v.map((b) => b.hpShare)) * 100)}% |`);
  }

  lines.push('', '#### Frame rate (each tester weighted by time spent there)', '', '| Place | Graphics | Testers | Median fps | Lowest fps |', '|---|---|---|---|---|');
  for (const [key, v] of collect(testers, (t) => t.fps)) {
    const [place, graphics] = String(key).split('|');
    const rates = v.map((f) => f.frames / f.seconds);
    lines.push(`| ${place} | ${graphics} | ${v.length} | ${Math.round(median(rates))} | ${Math.round(Math.min(...rates))} |`);
  }

  lines.push('', '#### Testers', '', '| File | Device | Chapters finished |', '|---|---|---|');
  for (const t of testers) lines.push(`| ${t.name} | ${t.device} | ${[...t.chapters.keys()].join(', ') || 'none'} |`);
  return lines.join('\n');
}
