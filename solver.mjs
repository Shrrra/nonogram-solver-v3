// Nonogram solver core v2 — written from scratch (standard DP line solving,
// placement-branching DFS, placement probing). Deterministic: all budgets are
// counted in line solves, never the wall clock.
export const UNKNOWN = 0, FILLED = 1, EMPTY = 2;

export function readPuzzle(text) {
  const lines = text.trim().split('\n');
  const [width, height] = lines[0].split(' ').map(Number);
  const clue = (l) => (l.trim() === '0' ? [] : l.trim().split(' ').map(Number));
  return {
    width, height,
    rows: lines.slice(1, 1 + height).map(clue),
    cols: lines.slice(1 + height, 1 + height + width).map(clue),
  };
}

function hasFilled(line, a, b) { for (let i = a; i < b; i++) if (line[i] === FILLED) return true; return false; }
function hasEmpty(line, a, b) { for (let i = a; i < b; i++) if (line[i] === EMPTY) return true; return false; }

// Exact line solving: out gets the cells every consistent placement agrees on.
// Returns false on contradiction.
export function solveLine(line, clue, out) {
  const L = line.length, k = clue.length;
  const W = L + 1;
  const fwd = new Uint8Array((k + 1) * W);
  for (let i = 0; i <= L; i++) fwd[i] = hasFilled(line, 0, i) ? 0 : 1;
  for (let j = 1; j <= k; j++) {
    const len = clue[j - 1];
    for (let i = 1; i <= L; i++) {
      let ok = 0;
      if (fwd[j * W + i - 1] && line[i - 1] !== FILLED) ok = 1;
      const s = i - len;
      if (!ok && s >= 0 && !hasEmpty(line, s, i)) {
        if (j === 1) ok = fwd[s] ? 1 : 0;
        else if (s >= 1 && line[s - 1] !== FILLED && fwd[(j - 1) * W + s - 1]) ok = 1;
      }
      fwd[j * W + i] = ok;
    }
  }
  if (!fwd[k * W + L]) return false;
  const W2 = L + 2;
  const bwd = new Uint8Array((k + 1) * W2);
  for (let i = 0; i <= L; i++) bwd[k * W2 + i] = hasFilled(line, i, L) ? 0 : 1;
  for (let j = k - 1; j >= 0; j--) {
    const len = clue[j];
    for (let i = L - 1; i >= 0; i--) {
      let ok = 0;
      if (line[i] !== FILLED && bwd[j * W2 + i + 1]) ok = 1;
      const e = i + len;
      if (!ok && e <= L && !hasEmpty(line, i, e)) {
        if (j === k - 1) ok = bwd[k * W2 + e] ? 1 : 0;
        else if (e < L && line[e] !== FILLED && bwd[(j + 1) * W2 + e + 1]) ok = 1;
      }
      bwd[j * W2 + i] = ok;
    }
  }
  const fillMark = new Int32Array(L + 1);
  for (let j = 0; j < k; j++) {
    const len = clue[j];
    for (let s = 0; s + len <= L; s++) {
      if (hasEmpty(line, s, s + len)) continue;
      const left = j === 0 ? !!fwd[s] : (s >= 1 && line[s - 1] !== FILLED && !!fwd[j * W + s - 1]);
      if (!left) continue;
      const e = s + len;
      const right = j === k - 1 ? !!bwd[k * W2 + e] : (e < L && line[e] !== FILLED && !!bwd[(j + 1) * W2 + e + 1]);
      if (!right) continue;
      fillMark[s]++; fillMark[e]--;
    }
  }
  let run = 0;
  for (let c = 0; c < L; c++) {
    run += fillMark[c];
    const canFill = run > 0;
    let canEmpty = false;
    if (line[c] !== FILLED) {
      for (let j = 0; j <= k; j++) {
        if (fwd[j * W + c] && bwd[j * W2 + c + 1]) { canEmpty = true; break; }
      }
    }
    if (!canFill && !canEmpty) return false;
    out[c] = canFill && canEmpty ? UNKNOWN : canFill ? FILLED : EMPTY;
  }
  return true;
}

export function countPlacements(line, clue, cap) {
  const L = line.length, k = clue.length;
  const W = L + 1;
  const dp = new Float64Array((k + 1) * W);
  for (let i = 0; i <= L; i++) dp[i] = hasFilled(line, 0, i) ? 0 : 1;
  for (let j = 1; j <= k; j++) {
    const len = clue[j - 1];
    for (let i = 1; i <= L; i++) {
      let v = 0;
      if (dp[j * W + i - 1] && line[i - 1] !== FILLED) v += dp[j * W + i - 1];
      const s = i - len;
      if (s >= 0 && !hasEmpty(line, s, i)) {
        if (j === 1) v += dp[s];
        else if (s >= 1 && line[s - 1] !== FILLED) v += dp[(j - 1) * W + s - 1];
      }
      dp[j * W + i] = Math.min(cap + 1, v);
    }
  }
  return dp[k * W + L];
}

export function enumPlacements(line, clue, cap) {
  const L = line.length, k = clue.length;
  const out = [];
  const cur = [];
  const rec = (j, pos) => {
    if (out.length >= cap) return;
    if (j === k) {
      for (let i = pos; i < L; i++) if (line[i] === FILLED) return;
      out.push(cur.slice());
      return;
    }
    let rem = 0;
    for (let t = j; t < k; t++) rem += clue[t] + (t > j ? 1 : 0);
    const maxStart = L - rem;
    for (let s = pos; s <= maxStart; s++) {
      if (hasEmpty(line, s, s + clue[j])) continue;
      if (hasFilled(line, pos, s)) continue;
      // separator cell right after this block must not be FILLED (unless end of line)
      if (s + clue[j] < L && line[s + clue[j]] === FILLED) continue;
      cur.push([s, clue[j]]);
      rec(j + 1, s + clue[j] + 1);
      cur.pop();
      if (out.length >= cap) return;
    }
  };
  rec(0, 0);
  return out;
}

export function verify(p, grid) {
  const { width: W, height: H } = p;
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const clueOf = (cells) => {
    const out = []; let run = 0;
    for (const c of cells) { if (c === FILLED) run++; else if (run) { out.push(run); run = 0; } }
    if (run) out.push(run);
    return out;
  };
  for (let y = 0; y < H; y++) if (!same(clueOf(grid.subarray(y * W, (y + 1) * W)), p.rows[y])) return false;
  for (let x = 0; x < W; x++) {
    const col = []; for (let y = 0; y < H; y++) col.push(grid[y * W + x]);
    if (!same(clueOf(col), p.cols[x])) return false;
  }
  return true;
}

export function propagate(p, grid, budget, dirtyRows = null, dirtyCols = null) {
  const { width: W, height: H } = p;
  const rowDirty = dirtyRows ?? new Uint8Array(H).fill(1);
  const colDirty = dirtyCols ?? new Uint8Array(W).fill(1);
  const rowBuf = new Int8Array(W), rowOut = new Int8Array(W);
  const colBuf = new Int8Array(H), colOut = new Int8Array(H);
  for (let more = true; more;) {
    more = false;
    for (let y = 0; y < H; y++) {
      if (!rowDirty[y]) continue;
      rowDirty[y] = 0;
      let unk = 0;
      for (let x = 0; x < W; x++) { rowBuf[x] = grid[y * W + x]; if (rowBuf[x] === UNKNOWN) unk++; }
      if (!unk) continue;
      if (++budget.work > budget.max) return 'budget';
      if (!solveLine(rowBuf, p.rows[y], rowOut)) return 'contradiction';
      for (let x = 0; x < W; x++) if (rowOut[x] !== rowBuf[x]) { grid[y * W + x] = rowOut[x]; colDirty[x] = 1; more = true; }
    }
    for (let x = 0; x < W; x++) {
      if (!colDirty[x]) continue;
      colDirty[x] = 0;
      let unk = 0;
      for (let y = 0; y < H; y++) { colBuf[y] = grid[y * W + x]; if (colBuf[y] === UNKNOWN) unk++; }
      if (!unk) continue;
      if (++budget.work > budget.max) return 'budget';
      if (!solveLine(colBuf, p.cols[x], colOut)) return 'contradiction';
      for (let y = 0; y < H; y++) if (colOut[y] !== colBuf[y]) { grid[y * W + x] = colOut[y]; rowDirty[y] = 1; more = true; }
    }
  }
  for (let i = 0; i < grid.length; i++) if (grid[i] === UNKNOWN) return 'stuck';
  return verify(p, grid) ? 'solved' : 'contradiction';
}

const PLACEMENT_CAP = 48;

// Pick the branch line: among lines with unknown cells, prefer fewest unknowns,
// compute placement counts only for the few best candidates.
function pickBranch(p, grid) {
  const { width: W, height: H } = p;
  const cands = [];
  for (let y = 0; y < H; y++) {
    let n = 0; for (let x = 0; x < W; x++) if (grid[y * W + x] === UNKNOWN) n++;
    if (n) cands.push({ isRow: true, idx: y, unk: n });
  }
  for (let x = 0; x < W; x++) {
    let n = 0; for (let y = 0; y < H; y++) if (grid[y * W + x] === UNKNOWN) n++;
    if (n) cands.push({ isRow: false, idx: x, unk: n });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => a.unk - b.unk);
  const tmp = new Int8Array(Math.max(W, H));
  let best = null;
  for (const c of cands.slice(0, 8)) {
    const L = c.isRow ? W : H;
    const clue = c.isRow ? p.rows[c.idx] : p.cols[c.idx];
    if (c.isRow) for (let x = 0; x < W; x++) tmp[x] = grid[c.idx * W + x];
    else for (let y = 0; y < H; y++) tmp[y] = grid[y * W + c.idx];
    const cnt = countPlacements(tmp.subarray(0, L), clue, PLACEMENT_CAP);
    if (cnt > 1 && (!best || cnt < best.count)) {
      best = { isRow: c.isRow, idx: c.idx, count: cnt, line: tmp.slice(0, L), clue };
      if (cnt === 2) break;
    }
  }
  return best;
}

function applyPlacement(p, grid, branch, pl) {
  const L = branch.line.length;
  const vals = new Int8Array(L).fill(EMPTY);
  for (const [s, len] of pl) for (let i = s; i < s + len; i++) vals[i] = FILLED;
  if (branch.isRow) { for (let x = 0; x < p.width; x++) grid[branch.idx * p.width + x] = vals[x]; }
  else { for (let y = 0; y < p.height; y++) grid[y * p.width + branch.idx] = vals[y]; }
}

// One trial: set one cell, propagate only from its row/column.
function trial(p, grid, cell, value, budget) {
  const g = grid.slice();
  g[cell] = value;
  const { width: W, height: H } = p;
  const dr = new Uint8Array(H);
  const dc = new Uint8Array(W);
  dr[(cell / W) | 0] = 1;
  dc[cell % W] = 1;
  const st = propagate(p, g, budget, dr, dc);
  return { grid: g, status: st };
}

// Cell probing: line-solve, then try every unknown cell both ways; a value that
// contradicts is ruled out, cells both trials agree on are set. Repeat passes
// until nothing moves. Returns 'solved' | 'stuck' | 'contradiction' | 'budget'.
export function probe(p, grid, budget) {
  let st = propagate(p, grid, budget);
  if (st !== 'stuck') return st;
  for (let moved = true; moved;) {
    moved = false;
    for (let cell = 0; cell < grid.length; cell++) {
      if (grid[cell] !== UNKNOWN) continue;
      const a = trial(p, grid, cell, FILLED, budget);
      if (budget.work > budget.max) return 'budget';
      if (a.status === 'solved') { grid.set(a.grid); return 'solved'; }
      const b = trial(p, grid, cell, EMPTY, budget);
      if (budget.work > budget.max) return 'budget';
      // Either trial solving the puzzle outright IS a solution (any valid grid counts).
      if (b.status === 'solved') { grid.set(b.grid); return 'solved'; }
      if (a.status === 'contradiction' && b.status === 'contradiction') return 'contradiction';
      if (a.status === 'contradiction') { grid.set(b.grid); moved = true; }
      else if (b.status === 'contradiction') { grid.set(a.grid); moved = true; }
      else {
        let changed = false;
        for (let i = 0; i < grid.length; i++) {
          if (grid[i] === UNKNOWN && a.grid[i] !== UNKNOWN && a.grid[i] === b.grid[i]) { grid[i] = a.grid[i]; changed = true; }
        }
        if (changed) {
          st = propagate(p, grid, budget);
          if (st !== 'stuck') return st;
          moved = true;
        }
      }
      if (budget.work > budget.max) return 'budget';
    }
  }
  return 'stuck';
}

function dfs(p, grid, budget, depth, useProbe) {
  // Probing is powerful on small/medium puzzles but pure waste on the big
  // random ones (root probe on i007 spent 40k line solves and settled 3 of
  // 4026 cells), so big puzzles use plain propagation in the search.
  const st = useProbe ? probe(p, grid, budget) : propagate(p, grid, budget);
  if (st === 'solved') return grid;
  if (st !== 'stuck') return null;
  if (depth > 500) return null;
  const branch = pickBranch(p, grid);
  if (!branch) return null;
  if (branch.count <= PLACEMENT_CAP) {
    const placements = enumPlacements(branch.line, branch.clue, PLACEMENT_CAP);
    for (const pl of placements) {
      const g = grid.slice();
      applyPlacement(p, g, branch, pl);
      const r = dfs(p, g, budget, depth + 1, useProbe);
      if (r) return r;
      if (budget.work > budget.max) return null;
    }
    return null;
  }
  // fallback: single-cell branch on first unknown of sparsest line
  let cell = -1, bestN = Infinity;
  for (let y = 0; y < p.height; y++) {
    let n = 0, first = -1;
    for (let x = 0; x < p.width; x++) if (grid[y * p.width + x] === UNKNOWN) { n++; if (first < 0) first = y * p.width + x; }
    if (n > 0 && n < bestN) { bestN = n; cell = first; }
  }
  for (const v of [FILLED, EMPTY]) {
    const g = grid.slice(); g[cell] = v;
    const r = dfs(p, g, budget, depth + 1, useProbe);
    if (r) return r;
    if (budget.work > budget.max) return null;
  }
  return null;
}

export function solvePuzzle(p, budget) {
  const grid = new Int8Array(p.width * p.height);
  // Cell probing only pays off on small/medium puzzles (<= 2500 cells).
  const useProbe = p.width * p.height <= 2500;
  return dfs(p, grid, budget, 0, useProbe);
}
