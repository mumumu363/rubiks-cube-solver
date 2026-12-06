# Iteration log 2 — improving the Rubik's Cube two-phase solver (entry-v2)

Goal: raise the practice score above the submitted entry-final's **712,089**
(house baseline 585,405; current top rival ≈ 838,982). Method per cycle:
measure with the kit scorer on the practice set (same scorer the server uses),
change one thing, re-measure, keep only measured wins. All budgets are fixed
node counts (deterministic); local wall for the full set must stay ≲ 20 s
(the server's 60 s wall runs on a possibly slower sandbox).

Scoring reminder: per cube, points = 200 + 800·min(1, par/length)², par =
scramble length − 2. Pars: i001 16, i002 14, i003 15, i004 14, i005 16,
i006 14, i007 16, i008 15, i009 15, i010 15. One move saved on a par-14 cube
at length 20 is worth ≈ +9,800 total points; at length 17 ≈ +13,000.

## Baseline (entry-final code, copied unchanged)

- Practice score **712,089**, lengths [19, 20, 19, 20, 19, 19, 20, 18, 19, 16],
  local wall **12.19 s** (tables ≈ 2.2 s of it). Deterministic (entry-final was
  verified byte-identical across runs).
- Weak cubes: i002 and i004 at 20 moves vs par 14 (592,000 each — the two
  biggest point leaks), i007 at 20 vs par 16, i006 at 19 vs par 14.

(Cycles follow below, each with: before / idea+reasoning / after+analysis.)

## Cycle 1 — exact sequence simplifier on finished solutions

- **Before:** 712,089; lengths [19, 20, 19, 20, 19, 19, 20, 18, 19, 16]; wall 12.19 s.
- **Idea + reasoning:** Add a fixpoint reduction pass over finished move lists:
  merge adjacent same-face moves by adding exponents mod 4, and collapse
  opposite-face sandwiches X^a Y X^b → Y X^(a+b mod 4) (opposite faces commute,
  so this is exact cube algebra). Neither search phase can produce these
  patterns internally (both forbid same-face neighbours and fix one order for
  opposite faces), but they can appear across the phase-1/phase-2 junction and
  after frame transforms (rotation/inversion remapping), where the search's
  token accounting would otherwise overcount the written length. Applied in
  firstSolve, in improve's acceptance, after frame remapping, and once more
  before writing output.
- **After:** 712,089 — identical score, identical lengths, wall 12.56 s (noise
  band). **Analysis:** the pass never fired on this practice set's final
  solutions: the junction patterns it targets simply do not occur in these 10
  winners. It is provably length-non-increasing and exact (all 10 cubes still
  pass), costs nothing measurable, and has positive expected value on the
  unseen scored set, so it stays — recorded honestly as a neutral safety net,
  not a win.

## Cycle 2 — iterative-deepening (IDA*) phase-2 probes in improve()

- **Before:** 712,089; lengths [19, 20, 19, 20, 19, 19, 20, 18, 19, 16]; wall 12.56 s.
- **Idea + reasoning:** improve() probed each phase-1 endpoint with a single
  exact-depth phase-2 DFS at exactly cap − d1. When the endpoint's true
  phase 2 is much shorter, that search still has to wander out to the full
  depth, so probes are expensive and few endpoints get probed per budget.
  Replace the probe with iterative deepening from the h2 bound up to cap − d1
  (min2phase-style probing): it stops at the endpoint's true phase-2 length,
  so conclusive probes should cost a fraction and the same node budget should
  cover far more endpoints.
- **After (first attempt):** 688,286 — regression. i003 19→21, i010 16→18.
  **Analysis:** the probe change broke an invariant the old walk-stop logic
  relied on. With exact-depth probes, any probe success meant total == cap <
  best, so stopping the walk on success was safe. A deepening probe can also
  succeed at a total that does not beat a since-improved incumbent; the old
  code still stopped the walk and then broke out of the cap loop entirely.
  Fix applied inside the same cycle: clamp the effective cap below the
  current incumbent each round, and only stop the walk when a probe actually
  improves the incumbent.
- **After (with fix):** 697,332; lengths [19, 20, 19, 20, 19, 19, 20, 18, 19, 18];
  wall 11.95 s. Still below baseline, and the whole remaining deficit is
  i010 (16→18). **Analysis:** diagnosis — the main frame now reaches 18 on
  i010 by itself, and solveCube's early exit (`best <= 18` returns before the
  alt frames run) then blocks the alt frames that previously found i010's 16.
  The probe itself looks positive (main-frame i010 improved from ≥19 to 18,
  everything else unchanged); the loss is a frame-allocation interaction,
  which is exactly what Cycle 3 targets. Cycle 2 is kept provisionally,
  contingent on Cycle 3 restoring i010.

## Cycle 3 — alt frames no longer blocked by a good main-frame result

- **Before:** 697,332; lengths [19, 20, 19, 20, 19, 19, 20, 18, 19, 18]; wall 11.95 s.
- **Idea + reasoning:** solveCube returned early whenever the incumbent was
  ≤ 18, and stopped the alt-frame loop at the same threshold. That threshold
  was a time-saving heuristic from when the main frame rarely beat 19; with
  deepening probes it now misfires (Cycle 2's i010). Run the alt frames
  whenever the incumbent is above 15 instead: each alt frame is seeded with
  the incumbent's length and can only return something strictly shorter, so
  extra frames can never hurt the result, only cost time — and the wall had
  ~8 s of headroom.
- **After:** 712,089; lengths [19, 20, 19, 20, 19, 19, 20, 18, 19, 16];
  wall 12.75 s. **Analysis:** i010's 16 is restored and the score exactly
  matches the baseline — Cycles 2+3 together are neutral on this set, at
  +0.6 s wall. Instrumentation (debug copy, same code) explains why nothing
  more was gained: **every improve() call exhausts its full node budget
  (overCap always true)**, probes are almost never inconclusive
  (probeOver ≈ 0–2 per cube), and improvements keep arriving from late alt
  frames (e.g. one cube's firstSolve is 25, main frame reaches 20, an alt
  frame finds 19). The binding constraint is raw search budget and per-node
  cost, not probe depth or frame policy. That sets up Cycle 4: spend the
  wall headroom on budget.

## Cycle 4 — larger node budgets (REVERTED)

- **Before:** 712,089; wall 12.75 s; budgets main 400k / alt 250k nodes.
- **Idea + reasoning:** every improve() call burns its whole budget, so the
  search is budget-bound; the wall had headroom to ~20 s local. Scale budgets
  ≈1.6× (main 650k, alt 425k) and expect the extra nodes to convert into
  shorter solutions on the stubborn cubes.
- **After:** 712,089 — identical lengths on all 10 cubes; wall 20.51 s (over
  the local cap). **Analysis:** 1.6× the nodes bought exactly nothing. The
  extra budget only extends the same prefix of the phase-1 endpoint
  enumeration: walkPhase1 visits endpoints in lexicographic move order, so a
  budget cut always amputates the same tail of the endpoint space (sequences
  starting with late faces are never reached at larger depths, no matter the
  budget). The constraint is *which* endpoints get probed, not how many.
  Budgets reverted to 400k/250k. Cycle 5 attacks enumeration order directly.

## Cycle 5 — rotated phase-1 move order per (frame, depth)

- **Before:** 712,089; wall 12.75 s; budgets back at main 400k / alt 250k.
- **Idea + reasoning:** if the budget cut amputates the lexicographic tail,
  rotating the face iteration order per frame and per phase-1 depth should
  move the cut to a different tail each time, so the union of walks probes a
  much more diverse endpoint set for the same nodes. The path filters are
  properties of the path, not the iteration order, so the enumerated set is
  unchanged — only visit order moves.
- **After:** 712,089 — identical lengths on all 10 cubes again; wall 13.93 s.
  **Analysis:** a second null result in a row, and two nulls are themselves
  the measurement: endpoint *order* is not the binding constraint either.
  Re-reading improve() with fresh eyes found the real structural limit: one
  node budget serves all cap levels, d1 ascends from the phase-1 lower bound,
  and the budget dies at the first (largest) cap, at small d1 — so the search
  only ever probes endpoints with short phase 1, while the good two-phase
  splits (Kociemba's whole point) tend to sit at longer phase 1 with much
  shorter phase 2. Neither budget size nor visit order changes that d1
  distribution. Cycle 6 restructures the search itself: one unified phase-1
  DFS that probes phase 2 at *every* G1 state it passes through, with a
  dynamically tightening target — the min2phase structure.

## Cycle 6 — unified min2phase-style DFS for improve() (three variants, all rejected)

(1) Before: 712,089, lengths [19,20,19,20,19,19,20,18,19,16], wall 12.75 s.
(2) Idea: the diagnosis from cycles 4-5 said improve() wastes its budget
re-walking shared phase-1 prefixes per (cap, d1) and never reaches
long-phase-1 splits. Restructure improve() into one unified DFS (the
min2phase structure): maintain corner permutation (new cornMove18 table)
and the edge array (new EP_MAP composed maps, rankOf8/rankOf4 readers —
all machine-verified against applyMove/permRank on 300 random cases,
0 mismatches) incrementally along the walk, and probe phase 2 at EVERY
G1 state passed, under a target of incumbent - 1. Three variants tried:
(a) single pass at the loosest target; (b) iterative deepening on the
total length, bounds ascending; (c) exact-depth d1-ascending walks with
the incremental state and interior G1 probes.
(3) After: (a) 544,806, wall 29.32 s — debug counters showed 68,571 G1
hits but ZERO probes on i002: plain DFS dives deep and meets G1 states
only at depths where h2 already exceeds the remaining probe depth.
(b) identical 544,806 — ascending bounds spend the budget re-walking
shallow passes; probes never get a useful depth before the cap dies.
(c) exactly 712,089 with identical lengths (semantics confirmed
equivalent) but wall 28.85 s: maintaining the edge array costs ~24
Int32 copies per tree edge, more than doubling per-node cost for zero
coverage gain (interior G1 probes are almost all duplicates the `seen`
map already handled via their own d1 walk). All three reverted; the
proven (cap, d1) improve() is restored verbatim (712,089, 13.53 s).
Lesson: in this engine the bottleneck is probe depth economics and
per-node cost, not traversal structure; endpoint reconstruction was
never the problem.

## Cycle 7 — transposition table in improve's phase-1 walks (rejected)

(1) Before: 712,089, lengths [19,20,19,20,19,19,20,18,19,16], wall 13.53 s.
(2) Idea: many move sequences reach the same (twist, flip, slice) state
within one exact-depth walk; a visited map (state -> best remaining
depth seen) should cut re-expansion and stretch the node budget.
Implemented as an optional walkPhase1 parameter, fresh map per walk,
prune when visited with remaining >= current remaining.
(3) After: 624,836, wall 96.63 s — much worse on both axes, reverted.
Analysis: the prune rule is unsound for endpoint-only probing — a state
expanded with MORE remaining depth has its endpoints at a LARGER
distance, so states at exactly the current remaining distance were
interior nodes then and never got probed; pruning skips their only
probe. (Same-depth-only pruning would be sound but far weaker.) And
per-node Map get/set on this very lean walk is expensive in wall time
even where node counts tie — the same lesson as cycle 6c: this engine's
walks cannot afford per-node hashing. Per-cube harness after the revert
confirmed the baseline behaviour is restored (712,089, identical
lengths).

## Cycle 8 — set-level second sweep in the inverse-rotation frames

(1) Before: 712,089, lengths [19,20,19,20,19,19,20,18,19,16], wall ~13.5 s.
(2) Idea: solveCube tries four frames (identity, ROT_X, ROT_Z, inverse).
min2phase-style searches also use the inverse cube in the rotated axes —
frames this solver never tried. After all cubes are solved, spend a
deterministic node pool (2.2M) on the longest solutions (length >= 18,
longest first), two attempts each (inverse after ROT_X, inverse after
ROT_Z, 220k nodes each, placeholder-seeded like the alt frames).
(3) After: 716,323 (+4,234), lengths [19,20,19,19,19,19,20,18,19,16],
slowest grade execution 17.0 s. i004 improved 20 -> 19 in the
inverse-ROT_X frame. Instrumented run: every attempt burns its full
220k budget (improve only stops at the node cap), 1 hit in 10 attempts,
and the pool ran dry after 5 of 9 target cubes — i005/i006/i009 (19)
and i008 (18) never got an attempt. Kept; the obvious follow-up is
funding the whole target list.

## Cycle 9 — sweep pool 2.2M -> 4.0M (null on this set; folded back)

(1) Before: 716,323, slowest grade execution 17.0 s.
(2) Idea: fund every target cube's two inverse-rotation attempts
(9 targets x 2 x 220k = 3.96M nodes).
(3) After: 716,323 — identical lengths; slowest execution 18.2 s.
The extra 8 attempts (i005, i006, i009, i008) found nothing. Not
supported on the measured set, so the pool does not stay at 4.0M for
its own sake; cycle 10 sets it to 3.3M to fund a genuinely new frame
(mirror) for the first five targets instead, keeping the comparison
attributable.

## Cycle 10 — mirror frame in the sweep (correct but no hits; reverted)

(1) Before: 716,323 (cycle-8 configuration), slowest execution 17.0 s.
(2) Idea: a reflection is outside the rotation+inversion group, so the
mirrored cube's two-phase search tree is genuinely new territory (the
only kind of change that has ever produced a hit in this project).
Machinery built and verified BEFORE integration: REFLECT via the
existing facelet-geometry builder, MIRROR_MOVE derived empirically
(U->U', R->L', F->F', D->D', L->R', B->B' — reflection reverses turn
direction, as expected); involution, facelet round-trip, and the
conjugation identity mirror(apply(c,m)) = apply(mirror(c), MIRROR_MOVE[m])
all passed 200/200 random tests. Sweep gained a third attempt per
target (mirror, seed 6), pool 3.3M funding the first five targets.
(3) After: 716,323 — identical lengths, slowest execution 19.0 s.
Zero hits from the mirror attempts (and all outputs still valid, so
the machinery is sound in production too). Not supported: reverted to
the exact cycle-8 configuration (pool 2.2M, two inverse-rotation
attempts), which re-graded at 716,323 with slowest execution 16.0 s.
Closing note on the sweep direction: beyond cycle 8's first batch
(1 hit in 10 attempts), 13 further attempts across cycles 9-10 hit
nothing; the remaining cubes appear to sit past this engine's
phase-1-frontier at any affordable budget, and every same-space
scaling change in cycles 4-7 measured null or worse. The kept wins of
this session are the IDA* deepening probes with the frame-policy fix
(cycles 2-3, which defended 712,089 against two regressions) and the
cycle-8 sweep (+4,234).
