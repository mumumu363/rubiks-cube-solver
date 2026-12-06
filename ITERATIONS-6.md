# Iteration log 6 — round 5: symmetry-class phase 1 vs the depth-14 frontier

Starting point: entry-v5's **743,222**, lengths [19, 18, 18, 19, 18, 19,
19, 18, 19, 16], grade-local executions 12.4 s / 12.8 s of the 60 s
server wall (round-4 final verification), graded size 83,212 bytes.
All proven depth-13 wins are banked. What remains is depth 14: i001,
i004, i006, i009 sit at 19, and a total of 18 needs a phase-1 split of
14 + phase-2 <= 4 (depth <= 13 was mapped exhaustively in rounds 2-4).
The one priced data point is i006's 18 at identity 14+4, a ~103M-node
walk in the current engine — the d1=14 tree is nearly unpruned for its
first ~7 levels because the exact pair tables (twist-slice, flip-slice,
twist-flip) are weak far from the goal. Rounds 2-4 repeatedly flagged
the same unlock: min2phase's symmetry-class phase 1.

Two cautions carried in from earlier rounds. (1) Round 2 cycle 2
proved that maxing an exact pair table over the symmetry orbit is a
no-op — the pair distance is orbit-invariant — so symmetry alone buys
nothing on the existing coordinates; the strength must come from the
finer slice-sorted coordinate (slice position x slice-edge
permutation, 495 x 24 = 11880) that min2phase pairs against twist and
flip, stored via symmetry classes to stay small. (2) Whatever bound
the new tables give, the deep stage only ever accepts move sequences
it actually constructs, so a bound that turned out optimistic could
cost a missed improvement, never a wrong answer; the strict gate at
the end (final grade must beat 743,222) decides whether any of this
ships.

Method unchanged: build the new component beside the production
engine, validate it standalone (symmetry machinery verified on random
cubies, d1=13 wins reproduced at their known splits before d1=14 is
trusted), price the d1=14 walks exactly, integrate only what fits the
wall (slowest grade execution <= ~21 s), and confirm with grade-local
on the committed tree (grade-local grades the git HEAD).

## Cycle 1 — raw-sym pair tables on rigid facelet transforms (rejected)

- **Before:** 743,222 (v5). The current engine's h1 = max of exact pair
  tables (twist-slice, flip-slice, twist-flip); the d1=14 tree is
  nearly unpruned for its first ~7 levels.
- **Idea + reasoning:** Build the min2phase raw-sym construction on
  this engine's coordinates: a finer B coordinate (udslice = slice
  position x slice-edge permutation, 11880) paired against twist and
  flip, with the table stored by symmetry class — state = (class of A,
  B transformed into the representative's frame), BFS transitions
  computed on representative pairs, lookup by transforming B with the
  section symmetry of A. Symmetries were taken as rigid facelet
  transforms of the whole cube (UD rotation + LR mirror, the D4 group
  of the UD axis, 8 elements), acting on coordinates by transforming a
  representative cubie and reading the coordinate back. All basic
  checks passed: group size 8, coordinate actions well defined on
  2000 random cubies x 8 symmetries, udslice round-trip on all 11880
  values, move table consistent on 3000 random cubies.
- **After:** REJECTED on the decisive test. Rebuilding the known-exact
  twist-slice table through the new machinery (twist class x slice)
  produced 14,603 differing entries out of 2187 x 495, always
  overestimates (e.g. twist 0, slice 1: got 9, exact 8), and the
  transition-consistency check failed 262,395 times. Diagnosis: a
  rigid facelet transform acts on cubie permutations as right
  multiplication, not as the conjugation min2phase uses, so the
  quotient graph's per-move transitions do not mirror the pair graph;
  on top of that, a naive first-symmetry section is not invariant when
  representatives have nontrivial stabilizers, so quotient distances
  inflate. The component was kept out of production; the failure
  pinpointed exactly what a correct port must replicate: conjugation
  semantics plus stabilizer handling. Score unchanged: 743,222.

## Cycle 2 — faithful min2phase conjugation port; TU/FU tables exact

- **Before:** 743,222. Cycle 1's construction overestimates pair
  distances and cannot be trusted at any depth.
- **Idea + reasoning:** Port Kociemba's algebra literally: symmetries
  are cubies with mirror marks (corner orientation 0..5), multiplied
  with CornMultFull/EdgeMult, acting on coordinates by conjugation
  S^-1 * X * S; the 16 symmetries are generated from the published
  u4/lr2/f2 cubie constants, and phase 1 uses the 8 even ones. Classes,
  sections and the BFS follow CoordCube: representatives are the first
  unassigned raw value, the BFS transitions run on representatives, and
  a SymState-style stabilizer fill assigns every state reached by
  conjugating B with a stabilizer of the A-class the same distance.
  Validation ladder, in order: the decoded U move cubie must equal the
  engine's own U tables; mult must reproduce applyMove; conjugation of
  a legal cubie must stay legal; coordinate actions must be well
  defined on full random cubies; twist/flip class counts must equal
  min2phase's published 324/336; the (twist class x slice) analog must
  reproduce the engine's exact pruneTS on all 2187 x 495 pairs; TU
  (twist class x udslice, 324 x 11880 states) and FU (336 x 11880)
  must pass IDA* exactness spot checks; and the new walk must
  reproduce the four banked d1=13 wins.
- **After:** Every rung passed. Class counts came out at exactly
  324/336; the TS analog matched pruneTS on all 1,082,565 pairs (0
  diffs — the stabilizer fill was the last missing piece; without it
  25,895 entries were high by exactly 1); TU/FU built in ~2.1 s /
  ~2.4 s with max distance 9 and passed 25/25 IDA* exactness spot
  checks; and the symmetry-class walk (coordinates twist/flip/udslice,
  h = max(TU, FU, TF)) reproduced the four d1=13 wins at node counts
  identical to production to the node (walk + probes: i002 ROT_X
  1,033,773; i003 ROT_X 510,500; i005 inverse-ROT_X 142,914; i007
  ROT_X 1,285,156). The new component is a proven drop-in equivalent
  of the current phase-1 walk at d1=13. Score unchanged: 743,222 (no
  production change yet — the wins were already banked in v5).
  **Analysis:** at d1=13 the extra slice-permutation information in
  TU/FU never binds — the trees the tuned rotations walk are already
  pruned to the same shape by the old tables, which is why the counts
  match exactly. The tables' value, if any, is at d1=14, where the old
  heuristic (max value ~9-10) leaves the first levels nearly
  unpruned. Cycle 3 prices exactly that.

## Cycle 3 — price depth 14 per rotation; the unlock is rotation, not tables

- **Before:** 743,222; slowest grade execution 12.4-12.8 s (round-4
  machine). Cycle 2's symmetry walk is validated but not yet pointed
  at depth 14.
- **Idea + reasoning:** Price d1 = 14 (target total 18, phase 2 <= 4)
  for the four 19s with the new walk, per frame and per rotation,
  starting from the one known data point (i006 identity 14+4). If the
  finer udslice tables shrink the deep tree the way the design
  promised, the walks should land far under the old engine's ~103M.
- **After:** i006 identity, rotation 2 (the natural (0 + 14) % 6):
  hit at **64.0M** walk nodes — better than 103M, nowhere near
  affordable; the pair tables' max value (~9) simply cannot prune a
  depth-14 tree's first levels. But pricing all six rotations told a
  different story: rotation 0 hits at **2,150,821** nodes, rotation 5
  at 14.9M, rotation 4 at 32.8M, rotation 3 at 49.4M, rotation 2 at
  64.0M, rotation 1 not within 75M — a ~30x swing, the same effect
  round 4 exploited at depth 13, never before priced at depth 14
  because the 103M full-enumeration figure made the depth look
  hopeless. The control experiment: the PRODUCTION walk (old tables)
  at rotation 0 finds the same hit at 2,150,825 nodes = the symmetry
  walk's 2,150,821 + 4 probe nodes — identical to the node, like all
  four d1 = 13 comparisons in cycle 2. On this instance set the two
  heuristics are decision-identical; TU/FU's extra slice-permutation
  information never binds. The other three 19s were mapped in the
  identity frame at all six rotations with a 30M cap: **i001, i004
  and i009 have no identity 14+4 hit within 30M nodes in any
  rotation** (their 18s, if they exist at depth 14, live in other
  frames or past 30M). Integration therefore took the minimal form:
  no new tables in production (no startup cost, no new search code),
  just a second deep stage walking depth 14 only — proven attempt
  first (i006 identity, seed 4 -> rotation 0), then identity / ROT_X /
  inverse-ROT_X tail attempts for the remaining 19+ cubes, longest
  first, under a node pool. Grade-local on the committed tree:
  **748,183** (+4,961; the gain is i006 19 -> 18 alone — per-instance
  scorer rounding makes it +4,961 rather than the ~+6,000 the earlier
  19 -> 18 steps suggested), lengths [19, 18, 18, 19, 18, **18**, 19,
  18, 19, 16], all 10 pass, L1 reproduced. Pool sizing was iterated
  on wall measurements: 7M pool -> executions 21.0 / 20.5 s (on the
  ~21 s guidance line); 5M -> 19.9 / 22.0 s; and a same-day baseline
  re-grade of v5 showed this machine has drifted ~25% slower than
  round 4's (v5: 16.3 / 15.6 s today vs 12.4 / 12.8 s then), so the
  pool was set to **3.5M** (attempt cap 3M): final executions
  **18.0 / 18.0 s**, score unchanged at 748,183 — the truncated tail
  prefixes (i001 identity beyond ~1.35M) had found nothing at any
  larger sizing. **Analysis:** the round's premise — that depth 14
  needed a stronger heuristic — was measured false for this set; what
  it needed was the rotation pricing rounds 2-4 had only ever applied
  at depth <= 13. The symmetry-class engine remains built and proven
  exact in the scratch tree (it is the right tool if a future set's
  deep trees actually separate the heuristics), but shipping it would
  have added ~5 s of table builds and a second search implementation
  for zero measured gain. What it would take for the remaining 19s:
  identity is exhausted to 30M for i001/i004/i009, so the next step
  is pricing ROT_X / inverse-ROT_X at depth 14 for those three
  (36 rotation runs, ~15-25 min of measurement), or a heuristic that
  is stronger far from the goal — cycle 4 shows the obvious candidate
  fails.

## Cycle 4 — three-coordinate symmetry-class table (rejected)

- **Before:** 743,222 (parallel experiment; production unchanged).
  Pair tables cap at distance ~9, too weak far from the goal at
  depth 14.
- **Idea + reasoning:** A joint table over (twist class, flip class,
  slice in the twist frame) — 324 x 336 x 495 = 53.9M states — should
  capture the three-way correlation the pair tables miss and raise
  the bound toward the true phase-1 distance (10 for i006/i004/i009,
  9 for i001, measured exactly). Built with the same representative
  transitions and twist-stabilizer fill as the validated pair tables.
- **After:** REJECTED, on two independent grounds. (1) Correctness:
  on 30 random cubies the lookup exceeded the exact phase-1 distance
  once (10 vs 9) — the table is **inadmissible**. The pair
  construction stays exact because the B coordinate is stored raw in
  the representative frame; reducing flip to a class as well makes
  the representative's successor state depend on the section in a way
  the stabilizer fill does not repair, so quotient distances can
  overshoot. An optimistic bound in the walk cannot produce a wrong
  answer (only constructed solutions are accepted), but it can prune
  away the very hits the stage exists to find. (2) Cost: the BFS took
  92.6 s to build — by itself over the 60 s server wall, before any
  searching. Root values were also unimpressive where admissible
  (i006: 8 vs exact 10). Nothing was integrated; the pair TU/FU
  tables from cycle 2 remain the strongest validated symmetry-class
  construction.

## Round-5 final verification

- grade-local (official kit path, committed tree 6a50e0a): **score
  748,183**, all 10 instances pass; graded size **95,417 bytes** over
  8 files (cap 1 MiB). Executions **18.0 s / 18.0 s** of the 60 s
  wall — inside the ~21 s guidance with ~3 s of margin on a machine
  that re-grades the v5 baseline at 16.3 s (vs 12.8 s in round 4, so
  the stage-2 add-on is ~1.7-3.5M nodes of bounded work, worst case
  the full 3.5M pool on the final set's fresh draw).
- Determinism: two consecutive direct runs byte-identical, and
  grade-local's L1 regrade reproduced.
- Final lengths: [19, 18, 18, 19, 18, **18**, 19, 18, 19, 16] vs
  v5's [19, 18, 18, 19, 18, 19, 19, 18, 19, 16]. Net round-5 gain:
  **+4,961** (743,222 -> 748,183) — i006's depth-14 win (identity
  14+4), found by rotation pricing, banked by a bounded deep stage 2.
- Not landed, with prices: i001 / i004 / i009 at 19 — no identity
  14+4 hit within 30M nodes in any of the six rotations; untested
  regions are the alt frames at depth 14 (ROT_X / inverse-ROT_X,
  ~36 rotation pricings) and hits past 30M. The 18s at 17 (needs
  14+3) and i007 at 18 were not priced.
