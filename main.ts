// Nonogram solver entry point (v2). Work-dir copy; the submission repo must be
// created after entries open (2026-12-02T12:00:00Z = 19:00 WIB) per the kit rules.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readPuzzle, solvePuzzle, UNKNOWN, FILLED } from './solver.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const TOTAL_BUDGET = Number(process.env.NONO_BUDGET ?? 450000);
const ids = readdirSync(I).sort();
let remaining = TOTAL_BUDGET;
for (const id of ids) {
  const p = readPuzzle(readFileSync(join(I, id, 'puzzle.txt'), 'utf8'));
  const cells = p.width * p.height;
  // Small puzzles are cheap; medium ones need a real budget (i005 took ~76k
  // with the reference prober); big ones get a lottery ticket each.
  const share = cells < 1000 ? 15000 : cells < 2500 ? 120000 : 70000;
  const budget = { work: 0, max: Math.min(remaining, share) };
  const sol = solvePuzzle(p, budget);
  remaining -= budget.work;
  const rows = [];
  for (let y = 0; y < p.height; y++) {
    let s = '';
    for (let x = 0; x < p.width; x++) {
      const v = sol ? sol[y * p.width + x] : UNKNOWN;
      s += v === FILLED ? '#' : '.';
    }
    rows.push(s);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), rows.join('\n') + '\n');
  console.error(`${id} ${p.width}x${p.height} ${sol ? 'SOLVED' : 'UNSOLVED'} work=${budget.work}/${budget.max} remaining=${remaining}`);
}
