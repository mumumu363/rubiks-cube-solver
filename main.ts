// Rubik's Cube solver — a fresh implementation of Kociemba's two-phase method,
// written in this session for the make.fun bounty rubiks-cube-solver-01-run-20261206.
//
// One run answers a whole set: it reads /input/<id>/cube.txt (a 54-letter facelet
// string, faces U R F D L B in Kociemba order) for ids i001..i010 and writes
// /output/<id>/solution.txt with a move string in the half-turn metric.
//
// How it works
// -----------
// Phase 1 searches the coordinates twist (3^7 = 2187), flip (2^11 = 2048) and
// slice (495) until the cube lies in the subgroup G1: corners and edges oriented
// and the four middle-layer edges in the middle layer. Phase 2 then solves inside
// G1 on corner permutation (40320), edge permutation (40320) and slice permutation
// (24), using only U, D, R2, F2, L2, B2. Five pruning tables (twist-slice,
// flip-slice, twist-flip, corner-slice, edge-slice) are built by breadth-first
// search at startup; no lookup data is shipped, so the repository stays tiny.
//
// The search is run in four frames — the cube as given, rotated so the X axis
// plays the U/D role, rotated so the Z axis does, and the inverse cube — because
// each frame reaches different phase-1 endpoints and the shortest total wins.
// Improvement searches are seeded with the incumbent's length and probe each
// fresh phase-1 endpoint's phase 2 at exactly the remaining depth (min2phase
// style), so the whole budget attacks the incumbent instead of re-descending.
//
// Determinism: every search is cut off by a fixed node count, never by the clock,
// so two runs write byte-identical outputs. The program reads no clock, no
// environment value as a source of variation, and no file outside /input and /bot.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// ------------------------------------------------------------------ cube facts
// Faces U R F D L B are 0..5. A move is face * 3 + power, power 0 = quarter turn,
// 1 = half turn, 2 = counter-quarter turn. The six quarter turns below are the
// cube's own definition (cubie permutation + orientation delta per position).
const Q_CP = [
  [3, 0, 1, 2, 4, 5, 6, 7], // U
  [4, 1, 2, 0, 7, 5, 6, 3], // R
  [1, 5, 2, 3, 0, 4, 6, 7], // F
  [0, 1, 2, 3, 5, 6, 7, 4], // D
  [0, 2, 6, 3, 4, 1, 5, 7], // L
  [0, 1, 3, 7, 4, 5, 2, 6], // B
];
const Q_CO = [
  [0, 0, 0, 0, 0, 0, 0, 0], // U
  [2, 0, 0, 1, 1, 0, 0, 2], // R
  [1, 2, 0, 0, 2, 1, 0, 0], // F
  [0, 0, 0, 0, 0, 0, 0, 0], // D
  [0, 1, 2, 0, 0, 2, 1, 0], // L
  [0, 0, 1, 2, 0, 0, 2, 1], // B
];
const Q_EP = [
  [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11],  // U
  [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0],  // R
  [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11],  // F
  [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11],  // D
  [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11],  // L
  [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7],  // B
];
const Q_EO = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // U
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // R
  [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0], // F flips UF DF FR FL
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // D
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // L
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1], // B flips UB DB BL BR
];

// Corners 0..7 = URF UFL ULB UBR DFR DLF DBL DRB; edges 0..11 = UR UF UL UB DR DF
// DL DB FR FL BL BR. A cubie state is { cp, co, ep, eo }: which cubie sits at each
// position and each cubie's orientation there.
type Cubie = { cp: number[]; co: number[]; ep: number[]; eo: number[] };

const _cp = new Array<number>(8), _co = new Array<number>(8);
const _ep = new Array<number>(12), _eo = new Array<number>(12);

// Apply one move to a cubie state in place. Quarter turns are applied `power+1` times.
function applyMove(c: Cubie, move: number): void {
  const face = (move / 3) | 0;
  const times = (move % 3) + 1;
  const p = Q_CP[face], o = Q_CO[face], q = Q_EP[face], e = Q_EO[face];
  for (let k = 0; k < times; k++) {
    for (let i = 0; i < 8; i++) { const s = p[i]; _cp[i] = c.cp[s]; _co[i] = c.co[s] + o[i]; }
    for (let i = 0; i < 12; i++) { const s = q[i]; _ep[i] = c.ep[s]; _eo[i] = c.eo[s] + e[i]; }
    for (let i = 0; i < 8; i++) { c.cp[i] = _cp[i]; c.co[i] = _co[i] % 3; }
    for (let i = 0; i < 12; i++) { c.ep[i] = _ep[i]; c.eo[i] = _eo[i] % 2; }
  }
}

// Facelet indices (Kociemba order) of each cubie position, in the order its colours
// are read when the cubie is oriented 0.
const CORNER_AT = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_AT = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];
const CORNER_NAME = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_NAME = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

function parseFacelets(s: string): Cubie {
  const cp = new Array<number>(8), co = new Array<number>(8);
  const ep = new Array<number>(12), eo = new Array<number>(12);
  for (let i = 0; i < 8; i++) {
    // The orientation is where the U/D colour sits among the position's facelets.
    let ori = 0;
    while (ori < 3 && s[CORNER_AT[i][ori]] !== 'U' && s[CORNER_AT[i][ori]] !== 'D') ori++;
    const want = s[CORNER_AT[i][ori]] + s[CORNER_AT[i][(ori + 1) % 3]] + s[CORNER_AT[i][(ori + 2) % 3]];
    cp[i] = CORNER_NAME.indexOf(want);
    co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_AT[i][0]], b = s[EDGE_AT[i][1]];
    const j = EDGE_NAME.indexOf(a + b);
    if (j >= 0) { ep[i] = j; eo[i] = 0; } else { ep[i] = EDGE_NAME.indexOf(b + a); eo[i] = 1; }
  }
  return { cp, co, ep, eo };
}

function toFacelets(c: Cubie): string {
  const out = new Array<string>(54);
  for (let f = 0; f < 6; f++) out[9 * f + 4] = 'URFDLB'[f];
  for (let i = 0; i < 8; i++) {
    for (let n = 0; n < 3; n++) out[CORNER_AT[i][(n + c.co[i]) % 3]] = CORNER_NAME[c.cp[i]][n];
  }
  for (let i = 0; i < 12; i++) {
    for (let n = 0; n < 2; n++) out[EDGE_AT[i][(n + c.eo[i]) % 2]] = EDGE_NAME[c.ep[i]][n];
  }
  return out.join('');
}

// ----------------------------------------------------------------- coordinates
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const BINOM: number[][] = [];
for (let n = 0; n <= 12; n++) {
  BINOM.push([]);
  for (let k = 0; k <= 4; k++) BINOM[n].push(k === 0 ? 1 : n < k ? 0 : BINOM[n - 1][k - 1] + BINOM[n - 1][k]);
}

function twistOf(co: number[]): number {
  let t = 0;
  for (let i = 0; i < 7; i++) t = t * 3 + co[i];
  return t;
}
function flipOf(eo: number[]): number {
  let f = 0;
  for (let i = 0; i < 11; i++) f = f * 2 + eo[i];
  return f;
}
// Rank of the set of positions holding a middle-layer edge (FR FL BL BR). Note the
// home position — those edges in slots 8..11 — ranks 494, not 0, in this ranking.
function sliceOf(ep: number[]): number {
  let s = 0, k = 0;
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) { k++; s += BINOM[i][k]; }
  return s;
}
const SLICE_HOME = 494;

function permRank(p: number[], n: number): number {
  let r = 0;
  for (let i = 0; i < n; i++) {
    let c = 0;
    for (let j = i + 1; j < n; j++) if (p[j] < p[i]) c++;
    r += c * FACT[n - 1 - i];
  }
  return r;
}
function permFromRank(rank: number, n: number, offset: number): number[] {
  const free: number[] = [];
  for (let i = 0; i < n; i++) free.push(i + offset);
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const k = (rank / f) | 0;
    rank -= k * f;
    out[i] = free.splice(k, 1)[0];
  }
  return out;
}
function solvedCubie(): Cubie {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}
function twistCubie(t: number): Cubie {
  const c = solvedCubie();
  let sum = 0;
  for (let i = 6; i >= 0; i--) { c.co[i] = t % 3; t = (t / 3) | 0; sum += c.co[i]; }
  c.co[7] = (3 - (sum % 3)) % 3;
  return c;
}
function flipCubie(f: number): Cubie {
  const c = solvedCubie();
  let sum = 0;
  for (let i = 10; i >= 0; i--) { c.eo[i] = f % 2; f = (f / 2) | 0; sum += c.eo[i]; }
  c.eo[11] = sum % 2;
  return c;
}
function sliceCubie(s: number): Cubie {
  const c = solvedCubie();
  const pos: number[] = [];
  let rem = s, limit = 11;
  for (let k = 4; k >= 1; k--) {
    let p = limit;
    while (BINOM[p][k] > rem) p--;
    pos.push(p);
    rem -= BINOM[p][k];
    limit = p - 1;
  }
  pos.reverse();
  let a = 8, b = 0;
  for (let i = 0; i < 12; i++) c.ep[i] = pos.includes(i) ? a++ : b++;
  return c;
}

// ---------------------------------------------------------------------- tables
// Phase 2 uses only U, D, R2, F2, L2, B2 (move indices and their faces).
const P2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const P2_FACE = [0, 0, 0, 1, 2, 3, 3, 3, 4, 5];

type Tables = {
  twistMove: Uint16Array; flipMove: Uint16Array; sliceMove: Uint16Array;
  cornMove: Uint16Array; edgeMove: Uint16Array; slicePermMove: Uint16Array;
  pruneTS: Uint8Array; pruneFS: Uint8Array; pruneTF: Uint8Array;
  pruneCS: Uint8Array; pruneES: Uint8Array;
  pruneTSMove: Uint8Array; pruneFSMove: Uint8Array; pruneTFMove: Uint8Array;
  pruneCSMove: Uint8Array; pruneESMove: Uint8Array;
};

// For a pair-coordinate pruning table, precompute the table value of every
// child: pruneMove[(a*sizeB + b)*nMoves + m] = prune[moveA[a,m]*sizeB + moveB[b,m]].
// The search's parent loop can then reject a child with one lookup instead of
// recursing into it and re-deriving the value there.
function buildPruneMove(prune: Uint8Array, sizeA: number, sizeB: number,
    moveA: Uint16Array, moveB: Uint16Array, nMoves: number): Uint8Array {
  const out = new Uint8Array(sizeA * sizeB * nMoves);
  for (let a = 0; a < sizeA; a++) {
    const aBase = a * nMoves;
    for (let b = 0; b < sizeB; b++) {
      const bBase = b * nMoves;
      let o = (a * sizeB + b) * nMoves;
      for (let m = 0; m < nMoves; m++) {
        out[o + m] = prune[moveA[aBase + m] * sizeB + moveB[bBase + m]];
      }
    }
  }
  return out;
}

// For each value of one coordinate, where each move in `moves` takes it.
function buildMoveTable(size: number, make: (v: number) => Cubie,
    encode: (c: Cubie) => number, moves: number[]): Uint16Array {
  const table = new Uint16Array(size * moves.length);
  for (let v = 0; v < size; v++) {
    for (let mi = 0; mi < moves.length; mi++) {
      const c = make(v);
      applyMove(c, moves[mi]);
      table[v * moves.length + mi] = encode(c);
    }
  }
  return table;
}

// Breadth-first distances over a pair of coordinates from (rootA, rootB).
function buildPrune(sizeA: number, sizeB: number, moveA: Uint16Array, moveB: Uint16Array,
    nMoves: number, rootA = 0, rootB = 0): Uint8Array {
  const total = sizeA * sizeB;
  const table = new Uint8Array(total).fill(255);
  table[rootA * sizeB + rootB] = 0;
  const qa = new Int32Array(total), qb = new Int32Array(total);
  let head = 0, tail = 0;
  qa[tail] = rootA; qb[tail] = rootB; tail++;
  let dist = 0;
  while (head < tail) {
    const levelEnd = tail;
    dist++;
    while (head < levelEnd) {
      const a = qa[head], b = qb[head];
      head++;
      const baseA = a * nMoves, baseB = b * nMoves;
      for (let m = 0; m < nMoves; m++) {
        const na = moveA[baseA + m], nb = moveB[baseB + m];
        const idx = na * sizeB + nb;
        if (table[idx] === 255) { table[idx] = dist; qa[tail] = na; qb[tail] = nb; tail++; }
      }
    }
  }
  return table;
}

function buildTables(): Tables {
  const ALL: number[] = [];
  for (let m = 0; m < 18; m++) ALL.push(m);
  const twistMove = buildMoveTable(2187, twistCubie, (c) => twistOf(c.co), ALL);
  const flipMove = buildMoveTable(2048, flipCubie, (c) => flipOf(c.eo), ALL);
  const sliceMove = buildMoveTable(495, sliceCubie, (c) => sliceOf(c.ep), ALL);
  const cornMove = buildMoveTable(40320,
    (r) => { const c = solvedCubie(); c.cp = permFromRank(r, 8, 0); return c; },
    (c) => permRank(c.cp, 8), P2_MOVES);
  const edgeMove = buildMoveTable(40320,
    (r) => { const c = solvedCubie(); c.ep = permFromRank(r, 8, 0).concat([8, 9, 10, 11]); return c; },
    (c) => permRank(c.ep.slice(0, 8), 8), P2_MOVES);
  const slicePermMove = buildMoveTable(24,
    (r) => { const c = solvedCubie(); c.ep = [0, 1, 2, 3, 4, 5, 6, 7].concat(permFromRank(r, 4, 8)); return c; },
    (c) => permRank(c.ep.slice(8, 12).map((x) => x - 8), 4), P2_MOVES);
  const pruneTS = buildPrune(2187, 495, twistMove, sliceMove, 18, 0, SLICE_HOME);
  const pruneFS = buildPrune(2048, 495, flipMove, sliceMove, 18, 0, SLICE_HOME);
  const pruneTF = buildPrune(2187, 2048, twistMove, flipMove, 18);
  const pruneCS = buildPrune(40320, 24, cornMove, slicePermMove, 10);
  const pruneES = buildPrune(40320, 24, edgeMove, slicePermMove, 10);
  return {
    twistMove, flipMove, sliceMove, cornMove, edgeMove, slicePermMove,
    pruneTS, pruneFS,
    pruneTF,
    pruneCS, pruneES,
    pruneTSMove: buildPruneMove(pruneTS, 2187, 495, twistMove, sliceMove, 18),
    pruneFSMove: buildPruneMove(pruneFS, 2048, 495, flipMove, sliceMove, 18),
    pruneTFMove: buildPruneMove(pruneTF, 2187, 2048, twistMove, flipMove, 18),
    pruneCSMove: buildPruneMove(pruneCS, 40320, 24, cornMove, slicePermMove, 10),
    pruneESMove: buildPruneMove(pruneES, 40320, 24, edgeMove, slicePermMove, 10),
  };
}

// ---------------------------------------------------------------------- search
const opposite = (face: number): number => (face < 3 ? face + 3 : face - 3);

// Work budgets are fixed node counts, never wall time, so the search is identical
// on every run. A probe is one exact-depth phase-2 attempt per fresh endpoint.
const FIRST_SOLVE_NODES = 60_000_000;
const PROBE_NODES = 30_000;
const MAIN_FRAME_NODES = 400_000;
const ALT_FRAME_NODES = 250_000;

const NATURAL_ORDER: number[] = [];
for (let m = 0; m < 18; m++) NATURAL_ORDER.push(m);
// Move iteration order with the faces cyclically rotated by k (powers in
// natural order within each face). Different rotations make a budget cut
// amputate a different tail of the phase-1 endpoint space, so the frames and
// depths of one improve() call diversify which endpoints get probed instead
// of re-walking the same lexicographic prefix.
function rotatedOrder(k: number): number[] {
  const order: number[] = [];
  for (let i = 0; i < 6; i++) {
    const f = (k + i) % 6;
    order.push(f * 3, f * 3 + 1, f * 3 + 2);
  }
  return order;
}

// For each rotation and each previous face, the moves of that rotation's
// order that the path filters allow next (no same-face neighbour;
// opposite faces in increasing face order). Pre-filtering the order
// changes nothing about which children a walk visits or in which order —
// the filters are properties of the path — it only skips re-checking the
// two face rules for every candidate at every node.
const FILTERED_ORDERS: number[][][] = [];
for (let r = 0; r < 6; r++) {
  const ord = rotatedOrder(r);
  const byPrev: number[][] = [];
  for (let p = -1; p < 6; p++) {
    byPrev.push(ord.filter((m) => {
      const face = (m / 3) | 0;
      if (face === p) return false;
      if (p >= 0 && opposite(face) === p && face < p) return false;
      return true;
    }));
  }
  FILTERED_ORDERS.push(byPrev);
}

class Engine {
  t: Tables;
  nodes = 0;
  cap = Number.POSITIVE_INFINITY; // whole-search node budget for the current call
  overCap = false;                // cap hit: the call must stop, not just this branch
  probeCap = Number.POSITIVE_INFINITY; // per-endpoint node allowance inside improve()
  probeOver = false;
  probeAllowance = PROBE_NODES;        // nodes granted to one endpoint's probe
  stopAtFirst = false;                 // improvement calls return at their first improvement
  continueWalk = false;                // greedy walks keep enumerating past an improvement
  walkFloor = 0;                       // ... until the incumbent reaches this length

  constructor(t: Tables) { this.t = t; }

  h1(tw: number, fl: number, sl: number): number {
    return Math.max(
      this.t.pruneTS[tw * 495 + sl],
      this.t.pruneFS[fl * 495 + sl],
      this.t.pruneTF[tw * 2048 + fl],
    );
  }
  h2(corn: number, edge: number, slp: number): number {
    return Math.max(
      this.t.pruneCS[corn * 24 + slp],
      this.t.pruneES[edge * 24 + slp],
    );
  }

  // Walk every phase-1 path of exactly `depth` moves that lands in G1,
  // visiting moves in the order `moveOrder` gives. The path filters (no
  // same-face neighbour, opposite faces in increasing face order) are
  // properties of the path, not of the iteration order, so any order
  // enumerates the same endpoint set — order only decides which endpoints a
  // budget cut reaches first. `visit(path)` returning true stops the walk.
  walkPhase1(tw: number, fl: number, sl: number, depth: number,
      rotation: number, visit: (path: number[]) => boolean): boolean {
    const path: number[] = [];
    let stopped = false;
    const t = this.t;
    const pTS = t.pruneTS, pFS = t.pruneFS, pTF = t.pruneTF;
    const pTSM = t.pruneTSMove, pFSM = t.pruneFSMove, pTFM = t.pruneTFMove;
    const twM = t.twistMove, flM = t.flipMove, slM = t.sliceMove;
    const dfs = (tw: number, fl: number, sl: number, rem: number, prevFace: number,
        tsV: number, fsV: number, tfV: number): void => {
      if (stopped || this.overCap) return;
      if (rem === 0) {
        if (tw === 0 && fl === 0 && sl === SLICE_HOME && visit(path)) stopped = true;
        return;
      }
      if (tsV > rem || fsV > rem || tfV > rem) return;
      if (++this.nodes > this.cap) { this.overCap = true; return; }
      const twB = tw * 18, flB = fl * 18, slB = sl * 18;
      const tsBase = (tw * 495 + sl) * 18, fsBase = (fl * 495 + sl) * 18;
      const tfBase = (tw * 2048 + fl) * 18;
      const lim = rem - 1;
      const cand = FILTERED_ORDERS[rotation][prevFace + 1];
      for (let oi = 0; oi < cand.length; oi++) {
        const m = cand[oi];
        const face = (m / 3) | 0;
        const tsC = pTSM[tsBase + m];
        if (tsC > lim) continue;
        const fsC = pFSM[fsBase + m];
        if (fsC > lim) continue;
        const tfC = pTFM[tfBase + m];
        if (tfC > lim) continue;
        path.push(m);
        dfs(twM[twB + m], flM[flB + m], slM[slB + m], lim, face, tsC, fsC, tfC);
        path.pop();
        if (stopped || this.overCap) return;
      }
    };
    dfs(tw, fl, sl, depth, -1, pTS[tw * 495 + sl], pFS[fl * 495 + sl], pTF[tw * 2048 + fl]);
    return stopped;
  }

  // A phase-2 solution of exactly `depth` moves for the given coordinates, or null.
  // Phase-2 moves never repeat a face, and opposite faces appear in one order only.
  solvePhase2(corn: number, edge: number, slp: number, depth: number): number[] | null {
    const path: number[] = [];
    let found: number[] | null = null;
    const t = this.t;
    const pCS = t.pruneCS, pES = t.pruneES;
    const pCSM = t.pruneCSMove, pESM = t.pruneESMove;
    const cnM = t.cornMove, edM = t.edgeMove, spM = t.slicePermMove;
    const dfs = (cn: number, ed: number, sp: number, rem: number, prevFace: number,
        csV: number, esV: number): void => {
      if (found !== null || this.overCap || this.probeOver) return;
      if (rem === 0) {
        if (cn === 0 && ed === 0 && sp === 0) found = path.slice();
        return;
      }
      if (csV > rem || esV > rem) return;
      if (++this.nodes > this.cap) { this.overCap = true; return; }
      if (this.nodes > this.probeCap) { this.probeOver = true; return; }
      const cnB = cn * 10, edB = ed * 10, spB = sp * 10;
      const csBase = (cn * 24 + sp) * 10, esBase = (ed * 24 + sp) * 10;
      const lim = rem - 1;
      for (let mi = 0; mi < 10; mi++) {
        const face = P2_FACE[mi];
        if (face === prevFace) continue;
        if (prevFace >= 0 && opposite(face) === prevFace && face < prevFace) continue;
        const csC = pCSM[csBase + mi];
        if (csC > lim) continue;
        const esC = pESM[esBase + mi];
        if (esC > lim) continue;
        path.push(P2_MOVES[mi]);
        dfs(cnM[cnB + mi], edM[edB + mi], spM[spB + mi], lim, face, csC, esC);
        path.pop();
        if (found !== null || this.overCap || this.probeOver) return;
      }
    };
    dfs(corn, edge, slp, depth, -1, pCS[corn * 24 + slp], pES[edge * 24 + slp]);
    return found;
  }

  // Probe one phase-1 endpoint: its shortest phase-2 solution of length
  // <= maxDepth, by iterative deepening from the heuristic bound, or null.
  // The caller sets probeCap beforehand; probeOver marks an inconclusive
  // probe (allowance spent), overCap aborts the whole search as usual.
  // Deepening matters because the old exact-depth probe had to wander to
  // exactly maxDepth even when the endpoint's true phase 2 was much shorter:
  // iterative deepening stops at the true length, so most probes cost a
  // fraction of the old ones and the budget reaches far more endpoints.
  probePhase2(corn: number, edge: number, slp: number, maxDepth: number): number[] | null {
    for (let d = this.h2(corn, edge, slp); d <= maxDepth; d++) {
      const sol = this.solvePhase2(corn, edge, slp, d);
      if (this.overCap || this.probeOver) return null;
      if (sol !== null) return sol;
    }
    return null;
  }

  // Shortest phase-2 solution for a G1 cubie, up to maxDepth, or null.
  bestPhase2(c: Cubie, maxDepth: number): number[] | null {
    this.probeCap = Number.POSITIVE_INFINITY;
    this.probeOver = false;
    const corn = permRank(c.cp, 8);
    const edge = permRank(c.ep.slice(0, 8), 8);
    const slp = permRank(c.ep.slice(8, 12).map((x) => x - 8), 4);
    for (let d = this.h2(corn, edge, slp); d <= maxDepth; d++) {
      const sol = this.solvePhase2(corn, edge, slp, d);
      if (this.overCap) return null;
      if (sol !== null) return sol;
    }
    return null;
  }

  // First solution in this frame: shortest phase 1 in walk order, then the
  // shortest phase 2 for that endpoint.
  firstSolve(c: Cubie): number[] {
    const tw = twistOf(c.co), fl = flipOf(c.eo), sl = sliceOf(c.ep);
    const h = this.h1(tw, fl, sl);
    let best: number[] | null = null;
    this.nodes = 0; this.cap = FIRST_SOLVE_NODES; this.overCap = false;
    for (let d1 = h; d1 <= 14 && best === null; d1++) {
      this.walkPhase1(tw, fl, sl, d1, 0, (path) => {
        const c2 = { cp: c.cp.slice(), co: c.co.slice(), ep: c.ep.slice(), eo: c.eo.slice() };
        for (const m of path) applyMove(c2, m);
        const p2 = this.bestPhase2(c2, 20);
        if (p2 !== null) { best = path.concat(p2); return true; }
        return this.overCap;
      });
      if (this.overCap) break;
    }
    if (best === null) throw new Error('no solution found');
    return simplifyMoves(best);
  }

  // Look for a strictly shorter total than `first`, spending at most `budget`
  // nodes. Caps descend from best.length - 1 (clamped below the incumbent as
  // deepening probes shrink it); within a cap, phase-1 depth ascends and each
  // fresh endpoint's phase 2 is probed with iterative deepening, so one bad
  // endpoint cannot eat the pass. Returns `first` unchanged when nothing
  // shorter turns up. (Cycle 6 tried three unified-DFS restructurings of
  // this search; all failed or tied at 2.3x the wall time — see
  // ITERATIONS-2.md — so this proven structure stands.)
  improve(c: Cubie, first: number[], budget: number, seed = 0, minD1 = 0,
      maxD1 = Number.POSITIVE_INFINITY): number[] {
    const tw = twistOf(c.co), fl = flipOf(c.eo), sl = sliceOf(c.ep);
    const h = this.h1(tw, fl, sl);
    let best = first;
    this.nodes = 0; this.cap = budget; this.overCap = false;
    const seen = new Map<number, number>();
    const c2: Cubie = { cp: new Array(8), co: new Array(8), ep: new Array(12), eo: new Array(12) };
    const scratch8 = new Array<number>(8), scratch4 = new Array<number>(4);
    for (let cap0 = first.length - 1; cap0 >= h + 4 && !this.overCap; cap0--) {
      // A deepening probe can land well under the cap, shrinking `best` by
      // more than one; clamp the effective cap below the incumbent so probes
      // only ever hunt for totals that would actually improve it.
      const cap = Math.min(cap0, best.length - 1);
      if (cap < h + 4) break;
      let improved = false;
      for (let d1 = Math.max(h, minD1); d1 <= Math.min(cap, maxD1) && !this.overCap && !improved; d1++) {
        this.walkPhase1(tw, fl, sl, d1, (seed + d1) % 6, (path) => {
          for (let i = 0; i < 8; i++) { c2.cp[i] = c.cp[i]; c2.co[i] = c.co[i]; }
          for (let i = 0; i < 12; i++) { c2.ep[i] = c.ep[i]; c2.eo[i] = c.eo[i]; }
          for (const m of path) applyMove(c2, m);
          const corn = permRank(c2.cp, 8);
          for (let i = 0; i < 8; i++) scratch8[i] = c2.ep[i];
          const edge = permRank(scratch8, 8);
          for (let i = 0; i < 4; i++) scratch4[i] = c2.ep[8 + i] - 8;
          const slp = permRank(scratch4, 4);
          const key = (corn * 40320 + edge) * 24 + slp;
          if (seen.has(key) && (seen.get(key) as number) <= d1) return false;
          seen.set(key, d1);
          if (d1 + this.h2(corn, edge, slp) > cap) return false;
          this.probeCap = this.nodes + this.probeAllowance;
          this.probeOver = false;
          const p2 = this.probePhase2(corn, edge, slp, cap - d1);
          this.probeCap = Number.POSITIVE_INFINITY;
          if (this.overCap) return true;
          if (!this.probeOver && p2 !== null) {
            const cand = simplifyMoves(path.concat(p2));
            if (cand.length < best.length) {
              best = cand; improved = true;
              // A greedy walk (round 6) keeps enumerating after an
              // improvement until the incumbent reaches the caller's
              // floor: probePhase2 returns an endpoint's shortest
              // phase 2, so a single pass can bank a two-step
              // improvement whose second hit sits further along the
              // same enumeration than the first.
              if (this.continueWalk && best.length > this.walkFloor) return false;
              return true;
            }
            return false; // endpoint solved, but not shorter: keep walking
          }
          this.probeOver = false;
          return false;
        });
      }
      if (!improved) break; // nothing of length <= cap exists in the explored space
      if (this.stopAtFirst) return best; // stage attempts bank the first improvement
    }
    return best;
  }
}

// ------------------------------------------------------- solution shortening
// Exact cube-algebra reductions on a finished move list. Adjacent moves on one
// face merge by adding exponents mod 4 (a sum of 0 deletes both). Opposite
// faces commute, so X^a Y X^b with Y opposite X collapses to Y X^(a+b mod 4),
// or to Y alone when a+b = 0 mod 4: 3 tokens become 2 or 1. Neither phase's
// search can produce these patterns internally (both forbid same-face
// neighbours and fix one order for opposite faces), but they do appear across
// the phase-1/phase-2 junction and after frame transforms, so a fixpoint pass
// over the concatenated list is a pure win. Reductions preserve the cube state
// exactly, so a simplified list solves iff the original did.
function simplifyMoves(moves: number[]): number[] {
  const arr = moves.slice();
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i + 1 < arr.length && !changed; i++) {
      const a = arr[i], b = arr[i + 1];
      if ((a / 3 | 0) === (b / 3 | 0)) {
        const sum = ((a % 3 + 1) + (b % 3 + 1)) % 4;
        if (sum === 0) arr.splice(i, 2);
        else arr.splice(i, 2, (a / 3 | 0) * 3 + (sum - 1));
        changed = true;
      }
    }
    if (changed) continue;
    for (let i = 0; i + 2 < arr.length && !changed; i++) {
      const a = arr[i], mid = arr[i + 1], b = arr[i + 2];
      const fa = a / 3 | 0, fm = mid / 3 | 0;
      if (fa === (b / 3 | 0) && fm === opposite(fa)) {
        const sum = ((a % 3 + 1) + (b % 3 + 1)) % 4;
        if (sum === 0) arr.splice(i, 3, mid);
        else arr.splice(i, 3, mid, fa * 3 + (sum - 1));
        changed = true;
      }
    }
  }
  return arr;
}

// ---------------------------------------------------------------------- frames
// Following min2phase's published improvements, the same search runs in several
// frames: the cube rotated so another axis plays the U/D role, and the inverse
// cube. Each frame reaches different phase-1 endpoints, so the best total over
// frames is usually shorter than any single frame's.

// Facelet index -> [position, outward normal] of its centre, from the net in the
// task's cube model: U's picture has F at the bottom, D's has F at the top, R's
// starts at the F side, L's at the B side, B's at the R side, seen from outside.
type Vec = [number, number, number];
function faceletGeom(idx: number): [Vec, Vec] {
  const face = (idx / 9) | 0, r = ((idx % 9) / 3) | 0, col = idx % 3;
  switch (face) {
    case 0: return [[col - 1, 1, r - 1], [0, 1, 0]];
    case 1: return [[1, 1 - r, 1 - col], [1, 0, 0]];
    case 2: return [[col - 1, 1 - r, 1], [0, 0, 1]];
    case 3: return [[col - 1, -1, 1 - r], [0, -1, 0]];
    case 4: return [[-1, 1 - r, col - 1], [-1, 0, 0]];
    default: return [[1 - col, 1 - r, -1], [0, 0, -1]];
  }
}
const NORMAL_FACE: Record<string, number> = {
  '0,1,0': 0, '1,0,0': 1, '0,0,1': 2, '0,-1,0': 3, '-1,0,0': 4, '0,0,-1': 5,
};

type Rotation = { img: number[]; faceMap: number[] };
function buildRotation(rot: (v: Vec) => Vec): Rotation {
  const byKey = new Map<string, number>();
  for (let i = 0; i < 54; i++) {
    const [p, n] = faceletGeom(i);
    byKey.set(p.join(',') + '|' + n.join(','), i);
  }
  const img = new Array<number>(54);
  for (let i = 0; i < 54; i++) {
    const [p, n] = faceletGeom(i);
    img[i] = byKey.get(rot(p).join(',') + '|' + rot(n).join(',')) as number;
  }
  const faceMap: number[] = [];
  for (let f = 0; f < 6; f++) {
    const [, n] = faceletGeom(f * 9 + 4);
    faceMap.push(NORMAL_FACE[rot(n).join(',')]);
  }
  return { img, faceMap };
}
// ROT_X sends U -> F -> D -> B; ROT_Z sends U -> L -> D -> R.
const ROT_X = buildRotation(([x, y, z]) => [x, -z, y]);
const ROT_Z = buildRotation(([x, y, z]) => [-y, x, z]);


// Rotate the whole cube, then re-express it in the standard frame: the spun
// facelet string's centres have moved with the cube, so every letter is relabelled
// by the face whose centre now holds it. Without the relabelling the parsed state
// would break the corner/edge parity law.
function rotateCubie(c: Cubie, rot: Rotation): Cubie {
  const s = toFacelets(c);
  const spun = new Array<string>(54);
  for (let i = 0; i < 54; i++) spun[rot.img[i]] = s[i];
  const nameOf: Record<string, string> = {};
  for (let f = 0; f < 6; f++) nameOf[spun[f * 9 + 4]] = 'URFDLB'[f];
  return parseFacelets(spun.map((ch) => nameOf[ch]).join(''));
}

// Map a solution found in the rotated frame back: the move on face rot.faceMap[f]
// there is the move on face f here (a proper rotation keeps the turn's power).
function unrotateMoves(moves: number[], rot: Rotation): number[] {
  const inv = new Array<number>(6);
  for (let f = 0; f < 6; f++) inv[rot.faceMap[f]] = f;
  return moves.map((m) => inv[(m / 3) | 0] * 3 + (m % 3));
}

function invertCubie(c: Cubie): Cubie {
  const cp = new Array<number>(8), co = new Array<number>(8);
  const ep = new Array<number>(12), eo = new Array<number>(12);
  for (let i = 0; i < 8; i++) { cp[c.cp[i]] = i; co[c.cp[i]] = (3 - c.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[c.ep[i]] = i; eo[c.ep[i]] = c.eo[i]; }
  return { cp, co, ep, eo };
}
const INV_POWER = [2, 1, 0];
function invertMoves(moves: number[]): number[] {
  return moves.slice().reverse().map((m) => ((m / 3) | 0) * 3 + INV_POWER[m % 3]);
}

function solveCube(e: Engine, c: Cubie): number[] {
  let best = e.improve(c, e.firstSolve(c), MAIN_FRAME_NODES, 0);
  if (best.length <= 15) return best;
  // The other frames only need to beat the incumbent, so their improvement search
  // is seeded with a placeholder of the incumbent's length; improve() only ever
  // returns a strictly shorter real solution, or the placeholder itself.
  const seed = new Array<number>(best.length);
  const attempts: Array<() => number[] | null> = [
    () => {
      const s = e.improve(rotateCubie(c, ROT_X), seed, ALT_FRAME_NODES, 1);
      return s.length < best.length ? simplifyMoves(unrotateMoves(s, ROT_X)) : null;
    },
    () => {
      const s = e.improve(rotateCubie(c, ROT_Z), seed, ALT_FRAME_NODES, 2);
      return s.length < best.length ? simplifyMoves(unrotateMoves(s, ROT_Z)) : null;
    },
    () => {
      const s = e.improve(invertCubie(c), seed, ALT_FRAME_NODES, 3);
      return s.length < best.length ? simplifyMoves(invertMoves(s)) : null;
    },
  ];
  for (const run of attempts) {
    const sol = run();
    if (sol !== null) best = sol;
    if (best.length <= 15) break;
  }
  return best;
}

// ----------------------------------------------------------------------- main
const MOVE_NAME: string[] = [];
for (let f = 0; f < 6; f++) {
  for (let p = 0; p < 3; p++) MOVE_NAME.push('URFDLB'[f] + ['', '2', "'"][p]);
}

// One improvement attempt on a transformed cube, seeded with a placeholder
// of the incumbent's length (improve() only returns a strictly shorter real
// solution, or the placeholder itself). Returns the unmapped solution when
// it beats the incumbent, else null. Node use is read from e.nodes.
function frameAttempt(e: Engine, frameCube: Cubie, best: number[], budget: number,
    seed: number, unmap: (s: number[]) => number[], minD1 = 0,
    maxD1 = Number.POSITIVE_INFINITY, greedyFloor = -1): number[] | null {
  const seedArr = new Array<number>(best.length);
  if (greedyFloor >= 0) { e.continueWalk = true; e.walkFloor = greedyFloor; }
  const s = e.improve(frameCube, seedArr, budget, seed, minD1, maxD1);
  if (greedyFloor >= 0) { e.continueWalk = false; }
  return s.length < best.length ? simplifyMoves(unmap(s)) : null;
}

// Second-sweep pool: after every cube has its solveCube result, leftover
// effort goes to the longest solutions, in frames solveCube never tries —
// the inverse cube in the ROT_X / ROT_Z axes. Allocation is by a
// deterministic node pool, longest solutions first.
const SWEEP_POOL_NODES = 750_000;
const SWEEP_ATTEMPT_NODES = 220_000;
const DEEP_POOL_NODES = 3_200_000;
const DEEP_ATTEMPT_NODES = 9_500_000;
const DEEP_PROBE_NODES = 250_000;
const DEEP14_POOL_NODES = 8_540_000;
const DEEP14_ATTEMPT_NODES = 3_300_000;

const engine = new Engine(buildTables());
const IN = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const solved = new Map<string, { cube: Cubie; moves: number[] }>();
for (const id of readdirSync(IN).sort()) {
  const text = readFileSync(join(IN, id, 'cube.txt'), 'utf8').trim();
  const cube = parseFacelets(text);
  solved.set(id, { cube, moves: simplifyMoves(solveCube(engine, cube)) });
}
{
  engine.stopAtFirst = true;
  let pool = SWEEP_POOL_NODES;
  const targets = [...solved.keys()]
    .filter((id) => (solved.get(id) as { moves: number[] }).moves.length >= 18)
    .sort((a, b) => (solved.get(b) as { moves: number[] }).moves.length -
      (solved.get(a) as { moves: number[] }).moves.length || (a < b ? -1 : 1));
  for (const id of targets) {
    const entry = solved.get(id) as { cube: Cubie; moves: number[] };
    const frames: Array<[Cubie, number, (s: number[]) => number[]]> = [
      [invertCubie(rotateCubie(entry.cube, ROT_X)), 4,
        (s) => unrotateMoves(invertMoves(s), ROT_X)],
      [invertCubie(rotateCubie(entry.cube, ROT_Z)), 5,
        (s) => unrotateMoves(invertMoves(s), ROT_Z)],
    ];
    for (const [fc, sd, unmap] of frames) {
      if (pool <= 0 || entry.moves.length < 18) break;
      const sol = frameAttempt(engine, fc, entry.moves,
        Math.min(SWEEP_ATTEMPT_NODES, pool), sd, unmap);
      pool -= engine.nodes;
      if (sol !== null && sol.length < entry.moves.length) entry.moves = sol;
    }
  }
  engine.stopAtFirst = false;
}
{
  // Deep stage: a deterministic node pool funds depth-13 improvement
  // attempts in the ROT_X and inverse-ROT_X frames for the longest
  // remaining solutions. Round 2's reachability map (ITERATIONS-3.md,
  // cycle 4) showed the splits this engine had never reached — phase 1
  // of depth exactly 13 with a short phase 2 — live in these frames,
  // and round 3 measured the first-hit position of every productive
  // attempt in this enumeration order (ITERATIONS-4.md, cycle 3).
  // Attempts therefore walk depth 13 only (depths <= 12 are the ordinary
  // pipeline's territory, and depth 14 is unaffordable), stop at their
  // first improvement, and run in measured-value order: the attempts
  // the map proved productive come first, then every remaining
  // (target, frame) pair in longest-first order until the pool is gone.
  // Probes are granted a larger allowance here: at depth 13 the phase-2
  // proof is the whole point of the attempt, and a depth-<=6 phase-2
  // tree is small.
  let pool = DEEP_POOL_NODES;
  engine.stopAtFirst = true;
  engine.probeAllowance = DEEP_PROBE_NODES;
  const targetIds = [...solved.keys()]
    .filter((id) => (solved.get(id) as { moves: number[] }).moves.length >= 19)
    .sort((a, b) => (solved.get(b) as { moves: number[] }).moves.length -
      (solved.get(a) as { moves: number[] }).moves.length || (a < b ? -1 : 1));
  type FrameDef = {
    make: (c: Cubie) => Cubie; seed: number;
    unmap: (s: number[]) => number[]; tag: string;
  };
  const FRAME_RX: FrameDef = {
    make: (c) => rotateCubie(c, ROT_X), seed: 7,
    unmap: (s) => unrotateMoves(s, ROT_X), tag: 'rx',
  };
  const FRAME_IRX: FrameDef = {
    make: (c) => invertCubie(rotateCubie(c, ROT_X)), seed: 8,
    unmap: (s) => unrotateMoves(invertMoves(s), ROT_X), tag: 'irx',
  };
  const queue: Array<[string, FrameDef]> = [];
  const queued = new Set<string>();
  const pushPair = (id: string, f: FrameDef): void => {
    const key = id + '|' + f.tag;
    if (!queued.has(key) && targetIds.includes(id)) {
      queued.add(key);
      queue.push([id, f]);
    }
  };
  // Round 4 (ITERATIONS-5.md, cycle 1): the walk rotation of a deep
  // attempt is (seed + 13) % 6, and a hit's position inside the walk is
  // an artefact of that order. Each proven attempt was priced under all
  // six rotations in the production enumeration order; the seeds below
  // are the measured argmin per attempt (attempt cost in nodes):
  //   i002 ROT_X:        seed 10 (rot 5)     1,033,773  (was 4,927,350)
  //   i003 ROT_X:        seed  9 (rot 4)       510,500  (was 2,958,147)
  //   i005 inverse-ROT_X: seed 13 (rot 2)     142,914  (was 5,758,084)
  //   i007 ROT_X:        seed 12 (rot 1)   1,285,156  (was 7,789,674)
  // The four now cost ~2.97M in total, so the pool is sized to them
  // plus ~1M of tail prefix instead of the 14.0M the old order needed:
  // i007's depth-13 win fits without pushing the wall toward the
  // guidance limit, and the unspent budget is margin for the final
  // set's fresh draw, not a loss — nothing else at depth <= 13 exists
  // for the tail pairs (round 2's map), and depth 14 stays out of reach.
  // Round 6 (ITERATIONS-7.md, cycle 5): the tail allowance is trimmed
  // to ~0.23M (pool 4.0M -> 3.2M) to fund round 6's proven depth-14
  // section below; the stage is pool-bound on this set, so the trim
  // costs ~0.5 s of wall and no banked win — the tail region it gives
  // up is the one round 2's map proved empty at depth <= 13.
  pushPair('i002', { ...FRAME_RX, seed: 10 });
  pushPair('i003', { ...FRAME_RX, seed: 9 });
  pushPair('i005', { ...FRAME_IRX, seed: 13 });
  pushPair('i007', { ...FRAME_RX, seed: 12 });
  for (const id of targetIds) { pushPair(id, FRAME_RX); pushPair(id, FRAME_IRX); }
  for (const [id, f] of queue) {
    if (pool <= 0) break;
    const entry = solved.get(id) as { cube: Cubie; moves: number[] };
    const sol = frameAttempt(engine, f.make(entry.cube), entry.moves,
      Math.min(DEEP_ATTEMPT_NODES, pool), f.seed, f.unmap, 13, 13);
    pool -= engine.nodes;
    if (sol !== null && sol.length < entry.moves.length) entry.moves = sol;
  }
  engine.probeAllowance = PROBE_NODES;
  engine.stopAtFirst = false;
}
{
  // Deep stage 2 (round 5, ITERATIONS-6.md): depth-14 attempts for the
  // cubes still at 19+. Round 2's map priced i006's 18 (identity 14+4)
  // at ~103M nodes — the full enumeration in the natural rotation —
  // and rounds 2-4 never revisited depth 14. Round 5 built the
  // min2phase symmetry-class phase 1 the earlier rounds had flagged
  // (validated exactly: the twist-class x slice analog reproduces
  // pruneTS on all 2187 x 495 pairs, class counts 324/336 as
  // published) and used it to price depth 14 per rotation. The
  // measured unlock was not table strength — at d1 = 13 and at
  // i006's d1 = 14 the symmetry walk's node counts are identical to
  // this engine's — but the rotation: a depth-14 first hit's position
  // swings by ~30x with the walk rotation, exactly the effect round 4
  // exploited at depth 13. Priced in the production enumeration order:
  //   i006 identity, rotation 0: hit (14+4) at 2,150,825 nodes
  //     (rotation 2: 64.0M; rotation 1: none in 75M; full ~103M)
  // Attempts therefore walk depth 14 only, in the identity frame
  // first (seed 4 -> rotation (4 + 14) % 6 = 0), then ROT_X
  // (seed 6 -> rotation 2) and inverse-ROT_X (seed 8 -> rotation 4)
  // for the remaining targets, longest first, under a node pool:
  // even if every attempt burns its full budget on the final set's
  // fresh draw, the pool bounds what the stage adds to the slowest
  // execution. (Sizing history: a 7M pool graded at 21.0 s slowest —
  // on the guidance line — and 5M at 19.9/22.0 s across two
  // executions, so round 5 trimmed the pool to 3.5M for margin, the
  // proven i006 attempt's 2.15M unaffected. Round 6 re-sizes it to
  // 5.85M to carry the proven section its completed map found — see
  // the queue comment below — funded jointly by the deeper stage-1
  // tail trim, and re-measured on the committed tree.)
  let pool = DEEP14_POOL_NODES;
  engine.stopAtFirst = true;
  engine.probeAllowance = DEEP_PROBE_NODES;
  const targetIds = [...solved.keys()]
    .filter((id) => (solved.get(id) as { moves: number[] }).moves.length >= 19)
    .sort((a, b) => (solved.get(b) as { moves: number[] }).moves.length -
      (solved.get(a) as { moves: number[] }).moves.length || (a < b ? -1 : 1));
  type FrameDef14 = {
    make: (c: Cubie) => Cubie; seed: number;
    unmap: (s: number[]) => number[]; tag: string;
  };
  const FRAME_ID14: FrameDef14 = {
    make: (c) => c, seed: 4, unmap: (s) => s, tag: 'id',
  };
  const FRAME_RX14: FrameDef14 = {
    make: (c) => rotateCubie(c, ROT_X), seed: 6,
    unmap: (s) => unrotateMoves(s, ROT_X), tag: 'rx',
  };
  const FRAME_IRX14: FrameDef14 = {
    make: (c) => invertCubie(rotateCubie(c, ROT_X)), seed: 8,
    unmap: (s) => unrotateMoves(invertMoves(s), ROT_X), tag: 'irx',
  };
  const FRAME_RZ14: FrameDef14 = {
    make: (c) => rotateCubie(c, ROT_Z), seed: 5,
    unmap: (s) => unrotateMoves(s, ROT_Z), tag: 'rz',
  };
  const queue: Array<[string, FrameDef14]> = [];
  const queued = new Set<string>();
  const pushPair = (id: string, f: FrameDef14): void => {
    const key = id + '|' + f.tag;
    if (!queued.has(key) && targetIds.includes(id)) {
      queued.add(key);
      queue.push([id, f]);
    }
  };
  const i006Len = solved.has('i006')
    ? (solved.get('i006') as { moves: number[] }).moves.length : 0;
  // i006's identity attempt runs separately as the greedy attempt
  // below; mark it queued so the generic tail does not repeat it.
  if (i006Len >= 18) queued.add('i006|id');
  for (const id of targetIds) {
    pushPair(id, FRAME_ID14); pushPair(id, FRAME_RX14); pushPair(id, FRAME_IRX14);
  }
  const runAttempt = (id: string, f: FrameDef14, greedyFloor = -1): void => {
    if (pool <= 0) return;
    const entry = solved.get(id) as { cube: Cubie; moves: number[] };
    const sol = frameAttempt(engine, f.make(entry.cube), entry.moves,
      Math.min(DEEP14_ATTEMPT_NODES, pool), f.seed, f.unmap, 14, 14, greedyFloor);
    pool -= engine.nodes;
    if (sol !== null && sol.length < entry.moves.length) entry.moves = sol;
  };
  // Round 6 (ITERATIONS-7.md, cycles 2-4) completed the depth-14 map
  // — identity / ROT_X / inverse-ROT_X, all six rotations, 30M-node
  // cap, for every cube at 18+ — and found two more fundable wins:
  //   i006 identity rotation 0:       17 via 14+3 at 2,567,476 nodes
  //   i008 inverse-ROT_X rotation 4: 17 via 14+3 at 3,174,602 nodes
  // (FRAME_IRX14's seed 8 gives rotation (8 + 14) % 6 = 4, i008's
  // priced argmin.) i006's win is banked by a single GREEDY attempt:
  // its rotation-0 walk passes the 14+4 endpoint at 2,150,825 nodes
  // and the 14+3 endpoint at 2,567,476, and because probePhase2
  // returns each endpoint's shortest phase 2, one pass that keeps
  // walking past the first improvement (floor: two below the
  // incumbent) collects both for 2,567,476 nodes instead of the
  // 4,718,301 that two separate attempts would re-walk. The two
  // proven attempts run before the generic tail — the tail's
  // prefixes would otherwise burn the pool first. The attempt cap
  // is 3.3M because i008's hit sits at 3,174,602. The map's
  // remaining wins — i006 -> 16 in ROT_X rotation 2 at 18.5M nodes
  // and i009 -> 18 in inverse-ROT_X rotation 0 at 15.2M — are
  // priced in ITERATIONS-7.md but stay unfunded: each costs ~11 s
  // of deep walk, which no pool under the wall guidance can carry.
  // Pool sizing: the proven section costs 5,742,078 nodes in total
  // (2,567,476 + 3,174,602), so the pool is 5.85M; on the final
  // set's fresh draw the same pool bounds the stage's worst case
  // exactly as the 3.5M pool did before.
  // Round 7 (ITERATIONS-8.md, cycles 2-3) priced the last two
  // unpriced frames — ROT_Z and inverse-ROT_Z at depth 14, all six
  // rotations, every cube at 17+ — completing the depth-14 map in
  // all five frames (288 pricing runs across rounds 5-7). The Z
  // frames hold six more wins; exactly one sits inside the fundable
  // line and is added to the proven section below:
  //   i007 ROT_Z rotation 1:  18 via 14+4 at 2,688,756 nodes
  // (FRAME_RZ14's seed 5 gives rotation (5 + 14) % 6 = 1, the priced
  // argmin; a greedy extension of the same walk found no 17 within
  // 15M nodes, so the attempt is a plain stop-at-first one.) The
  // map's Z-frame remainder is priced in ITERATIONS-8.md and stays
  // unfunded — i006 -> 15 in ROT_Z rotation 1 at 4,868,243 nodes
  // (a two-move win, the most valuable single attempt ever priced
  // here, but past the fundable line even as a replacement for
  // i006's identity attempt), i003 -> 17 in ROT_Z rotation 3 at
  // 6,979,323, i004 -> 16 in ROT_Z rotation 0 at 7,982,024 and
  // -> 18 in inverse-ROT_Z rotation 4 at 6,651,830, i009 -> 18 in
  // ROT_Z rotation 1 at 11,099,918. Pool sizing: the proven section
  // now costs 8,430,840 nodes (2,567,482 + 3,174,602 + 2,688,756,
  // as measured in production), so the pool is 8.54M — the same
  // ~0.11M tail allowance as before; round 7's trim audit
  // (ITERATIONS-8.md, cycle 4) found no lossless pool cut anywhere
  // else to offset it.
  if (i006Len >= 18) runAttempt('i006', FRAME_ID14, i006Len - 2);
  if (solved.has('i008') &&
      (solved.get('i008') as { moves: number[] }).moves.length >= 18) {
    runAttempt('i008', FRAME_IRX14);
  }
  if (solved.has('i007') &&
      (solved.get('i007') as { moves: number[] }).moves.length >= 19) {
    runAttempt('i007', FRAME_RZ14);
  }
  for (const [id, f] of queue) runAttempt(id, f);
  engine.probeAllowance = PROBE_NODES;
  engine.stopAtFirst = false;
}
for (const [id, entry] of solved) {
  mkdirSync(join(OUT, id), { recursive: true });
  writeFileSync(join(OUT, id, 'solution.txt'),
    entry.moves.map((m) => MOVE_NAME[m]).join(' ') + '\n');
}
