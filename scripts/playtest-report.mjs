// Prints the play-test results tables (Phase 10.3) from the summaries in playtests/*.txt.
// Usage: npm run playtest:report   (or: node scripts/playtest-report.mjs <folder>)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { playtestReport } from '../src/game/playtest/report.ts';

const dir = process.argv[2] ?? 'playtests';
let names;
try {
  names = readdirSync(dir).filter((n) => n.endsWith('.txt')).sort();
} catch {
  names = [];
}
if (names.length === 0) {
  console.error(`No .txt summaries in ${dir}/. Save each tester's pasted summary there as tester-1.txt, tester-2.txt, ...`);
  process.exit(1);
}
console.log(playtestReport(names.map((name) => ({ name, text: readFileSync(join(dir, name), 'utf8') }))));
