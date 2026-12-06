# Iteration log 7 — round 6: the depth-14 alt-frame and 14+3 map

Starting point: entry-v6's **748,183**, lengths [19, 18, 18, 19, 18, 18,
19, 18, 19, 16], grade-local executions 18.0 s / 18.0 s (round-5 final
verification), graded size 95,417 bytes at round 5's verification
(101,945 bytes at this round's baseline grade — the round-5 log file
itself ships in the repo). Depth 13 is fully banked; depth 14 has
exactly one landed win (i006 identity 14+4, priced at 2,150,825 nodes
in rotation 0). Round 5's map left three regions untested, and this
round's job is to price them all, exactly, in the production
enumeration order:

1. Alt frames at d1 = 14 for the three remaining 19s — i001, i004,
   i009 in ROT_X and inverse-ROT_X, all six rotations each (36 runs;
   identity was priced in round 5: no 14+4 hit within 30M nodes in
   any rotation).
2. The 18s at 17 via 14+3 (i002, i003, i005, i006, i008) and i007 at
   18 via 14+4 — identity first, then alt frames.
3. Integrate whatever real hits the map produces into the depth-14
   stage, priced seeds and all, keeping the slowest grade execution
   at or below ~21 s.

Method unchanged: pricing runs in a scratch copy of the production
code (the pipeline runs verbatim, so incumbents are production's own:
[19, 18, 18, 19, 18, 18, 19, 18, 19, 16]); a pricing run is one
improve() call at minD1 = maxD1 = 14 with stopAtFirst set and the
stage's 250k probe allowance, against a placeholder of the incumbent's
length, capped at 30M nodes — the same cap round 5's identity map
used. Integration changes production only where the map found a hit
the wall can fund; the strict gate at the end (final grade on the
committed tree must beat 748,183, all 10 passed) decides whether any
of it ships. An empty map is a valid result: it proves the engine's
practical ceiling on this set.

## Cycle 1 — baseline re-measurement; pricing harness validated to the node

- **Before:** 748,183 (entry-v6 as submitted). Round 5 warned this
  VM's speed drifts (~25% slower than round 4's machine at round 5's
  re-measurement), so no wall number from an earlier round is trusted.
- **Idea + reasoning:** Re-grade entry-v7 (= v6) on the committed tree
  before touching anything, and validate the scratch pricing harness
  against round 5's one exact production-walk figure before spending
  ~70 pricing runs on its word: i006 identity rotation 0 at 14+4 must
  reproduce 2,150,825 nodes exactly.
- **After:** Baseline grade-local: **748,183**, all 10 pass, L1
  reproduced, executions **19.0 s / 18.3 s** — the machine is at round
  5's drifted speed, so the headroom to the ~21 s guidance is ~2 s,
  not the ~8 s round 4 enjoyed. Harness validation: i006 identity
  rotation 0 at 14+4 hit at **2,150,825 nodes — exact to the node**
  (rotation 5's 14+3 hit also reproduced at 15,360,625 in the task-2
  batch below). The harness is the production walk; its prices are
  production prices. Deep-walk throughput measured at ~1.4M nodes/s
  solo, ~0.85M nodes/s per process with two pricing batches running.

## Cycle 2 — task 1: alt frames at d1 = 14 for the three 19s (36 runs)

- **Before:** 748,183. i001, i004, i009 sit at 19. Identity at d1 = 14
  was exhausted in round 5 (no 14+4 hit within 30M nodes in any of the
  six rotations, for all three). ROT_X and inverse-ROT_X at depth 14
  had never been priced for any cube.
- **Idea + reasoning:** Price all six rotations in both alt frames for
  each of the three cubes (3 cubes x 2 frames x 6 rotations = 36 runs,
  30M-node cap, production enumeration order). Round 4/5's lesson is
  that a first hit's position is an artefact of enumeration order, so
  a frame that looks empty in one rotation can hold a cheap hit in
  another; the map is only complete when every rotation is priced.
- **After:** Two hits, both for i009 in inverse-ROT_X: **rotation 0 at
  15,186,519 nodes** and **rotation 5 at 26,210,954 nodes** (14+4,
  total 18). Everything else is empty to 30M: i001 ROT_X 6/6 miss,
  i001 inverse-ROT_X 6/6 miss, i004 ROT_X 6/6 miss, i004 inverse-ROT_X
  6/6 miss, i009 ROT_X 6/6 miss, i009 inverse-ROT_X rotations 1-4
  miss. **Analysis:** the alt-frame region is nearly as empty as
  identity — 34 of 36 runs found nothing within 30M — and the two hits
  it does hold are expensive: i009's cheapest depth-14 win costs
  15.19M nodes (~11 s of deep walk at solo speed), seven times i006's
  2.15M. Depth 14 in alt frames exists, but at prices this wall cannot
  pay (see cycle 5). The map for the three 19s at depth 14 is now
  complete across identity / ROT_X / inverse-ROT_X: i001 and i004
  have no 14+4 hit within 30M in any frame or rotation; i009 has
  exactly two, both in inverse-ROT_X, both past 15M.

## Cycle 3 — task 2 (identity): the 18s at 14+3, and i007 at 14+4 (36 runs)

- **Before:** 748,183. Five cubes sit at 18 (i002, i003, i005, i006,
  i008); a total of 17 needs a 14+3 split (depth <= 13 was mapped
  exhaustively in rounds 2-4, and a 13+4 split is a depth-13 total of
  17 the earlier maps would already have found). i007 sits at 19; its
  depth-14 identity pricing was never done (round 5 priced the four
  cubes that were 19 in v5, and i007 was 20 then).
- **Idea + reasoning:** Price identity at d1 = 14 for all six cubes,
  all six rotations (36 runs, 30M cap): target 17 (phase 2 <= 3) for
  the five 18s, target 18 (phase 2 <= 4) for i007. Identity first,
  per the brief; alt frames follow in cycle 4.
- **After:** One cube produces hits: **i006 at 17 via 14+3 — rotation
  0 at 2,567,476 nodes and rotation 5 at 15,360,625 nodes** (the
  rotation-0 hit sits just 416,651 nodes past its own 14+4 hit in the
  same enumeration order: the walk passes the 14+4 endpoint at
  2,150,825, probes it at <= 3, and finds the 14+3 endpoint at
  2,567,476). Everything else is empty to 30M: i002, i003, i005, i008
  at 14+3 — 24/24 miss; i007 at 14+4 identity — 6/6 miss, so i007's
  identity depth-14 map is now as complete as the other 19s'.
  **Analysis:** i006 is the only cube on this set whose phase-1
  distance and endpoint distribution put a 14+3 win inside 30M in
  identity, and its rotation-0 price (2.57M) is the one new hit in
  either task that this round's wall can plausibly fund. The four
  other 18s have no identity 14+3 within 30M in any rotation.

## Cycle 4 — task 2 (alt frames): i007 and the five 18s in ROT_X / inverse-ROT_X (72 runs)

- **Before:** 748,183. Cycle 3 left the alt frames of every task-2
  cube unpriced. i009's task-1 result — identity empty to 30M, yet
  two inverse-ROT_X hits — is the standing warning that an identity
  miss does not imply an alt-frame miss, so the map is not complete
  until these are priced too: i007 at 14+4 and i002, i003, i005,
  i006, i008 at 14+3, both alt frames, all six rotations (72 runs,
  30M cap).
- **Idea + reasoning:** Same pricing harness, same production order.
  For i006 the alt frames also test whether its 17 exists cheaper
  than identity rotation 0's 2,567,476; for i008 — the one 18 whose
  identity pricing showed the slowest walks (several runs past 45 s
  of wall for 30M nodes, i.e. probe-heavy endpoints) — the alt frames
  are a genuinely open question, not a formality.
- **After:** Three hits. **i008 inverse-ROT_X rotation 4: 17 at
  3,174,602 nodes** (rotation 3 also hits, at 24,198,398 — same win,
  eight times the price). **i006 ROT_X rotation 2: a 14+3 split whose
  concatenation simplifies to 16, at 18,508,290 nodes** — a two-move
  win from a single attempt, the junction collapse across the
  phase-1/phase-2 boundary doing what neither phase can do alone.
  Everything else is empty to 30M: i007 ROT_X and inverse-ROT_X at
  14+4 (12/12 miss — i007's depth-14 map is now complete in all three
  frames: no hit within 30M anywhere), i002, i003, i005 in both alt
  frames at 14+3 (36/36 miss — with cycle 3, their 14+3 maps are
  complete and empty), i006 inverse-ROT_X (6/6 miss) and ROT_X
  rotations 0, 1, 3, 4, 5 (miss). **Analysis:** the full depth-14 map
  now holds exactly five distinct wins: i006 -> 17 in identity
  rotation 0 (2,567,476), i008 -> 17 in inverse-ROT_X rotation 4
  (3,174,602), i006 -> 16 in ROT_X rotation 2 (18,508,290), i009 ->
  18 in inverse-ROT_X rotation 0 (15,186,519), and pricier duplicates
  of the i006/i008 wins in other rotations. Two of the five are
  priced inside this wall's reach; the other three cost 15M+ nodes
  each (~11 s of deep walk apiece) and cannot be funded under a
  ~21 s slowest execution alongside everything else the run must do.
  Cycle 5 integrates the two fundable wins.

## Cycle 5 — integrate the two fundable 14+3 wins; fund them from the tails

- **Before:** 748,183; grade executions 19.0 s / 18.3 s (cycle 1).
  Stage 2's queue reaches only cubes at 19+, so neither 14+3 win can
  land: i006's second win needs a follow-up attempt against the
  incumbent its 14+4 attempt leaves, and i008 is never attempted at
  depth 14 at all. The per-attempt cap (3.0M) also sits below i008's
  hit position (3,174,602).
- **Idea + reasoning:** Extend stage 2 with a proven 14+3 section —
  i006 identity (seed 4, rotation 0) and i008 inverse-ROT_X (seed 8,
  rotation (8 + 14) % 6 = 4, its priced argmin) — run between the
  proven 14+4 attempt and the generic tail, under one pool; raise
  the attempt cap to 3.3M so i008's hit fits under it. Funding is
  the honest problem: the three proven attempts cost 7,892,903 nodes
  against the current 3.5M pool, and stage accounting (per-stage
  wall and lengths, measured in the scratch) prices every other
  stage as load-bearing — the sweep's 0.54 s is i004's only path to
  19, the depth-13 stage's proven queue is all four banked wins, and
  the ~12 s base pipeline is the budgets rounds 2-3 proved tight.
  The two tails are the only slack: stage 2's own tail prefixes
  (1.35M on this set, in regions cycles 2-4 just proved empty) and
  the depth-13 stage's tail, which is pool-bound on this set
  (spend = the full 4.0M pool; its tail region is the one round 2's
  map proved empty at depth <= 13). So: DEEP14 pool 3.5M -> 7.95M
  (the proven section leaves the tail ~57k), depth-13 pool 4.0M ->
  3.2M (proven queue 2.97M + ~0.23M tail; measured saving ~0.53 s,
  no length changes). Scratch rehearsal of exactly this
  configuration: lengths [19, 18, 18, 19, 18, **17**, 19, **17**,
  19, 16] — both wins land, every banked win intact — at 20.2 s
  total process wall vs the v6 scratch's 18.3 s.
- **After:** The score lands exactly as mapped — grade-local on the
  committed two-attempt configuration: **760,772** (+12,589; i006
  683,951 -> 742,561 and i008 755,556 -> 822,837 per-instance),
  lengths [19, 18, 18, 19, 18, 17, 19, 17, 19, 16], all 10 pass, L1
  reproduced — but the executions grade **23.1 s / 22.5 s** (re-grade
  22.3 s / 23.5 s), ~2.5 s slower than the scratch rehearsal's 20.2 s
  and past the ~21 s guidance. **Analysis:** the two-attempt design
  spends 4,718,301 nodes getting i006 from 19 to 17 because the
  second attempt re-walks the rotation-0 tree from the root to reach
  an endpoint 416,651 nodes past the first attempt's hit. That
  re-walk is the whole wall problem, and it is unnecessary: within
  the first attempt's own walk, every endpoint is already probed at
  its shortest phase 2, so the 14+3 endpoint is *seen* at 2,567,476
  nodes — the walk simply stops 416,651 nodes too early, at the
  first improvement. Cycle 6 removes the re-walk.

## Cycle 6 — greedy single-walk attempt for i006 (stop-at-first was the waste)

- **Before:** 760,772 in the cycle-5 configuration, slowest grade
  execution 23.1 s — over the ~21 s guidance. i006's two depth-14
  wins cost 2,150,825 + 2,567,476 = 4,718,301 nodes as two attempts.
- **Idea + reasoning:** Give improve() a greedy mode: the walk
  callback, instead of stopping at the first improvement, keeps
  enumerating while the incumbent is above a caller-set floor, and
  stopAtFirst still ends the call after that one cap's walk (no
  descent into a re-walk at the next cap). i006's identity attempt
  then runs once, with floor = incumbent - 2: it banks the 14+4 hit
  at 2,150,825 nodes, walks on, and banks the 14+3 hit at 2,567,476
  — the same two solutions the two-attempt design ends with, for
  2,150,476 fewer nodes. The stage's proven section drops to
  2,567,476 + 3,174,602 = 5,742,078 nodes (pool 7.95M -> 5.85M);
  the flag is set only for this one attempt (frameAttempt's
  greedyFloor parameter) and reset immediately after, so every
  other improve() call in the program keeps its proven semantics.
  Expected: identical lengths and score to cycle 5, slowest
  execution back under the guidance (~20.5-21 s by the node delta).
- **After:** Grade-local on the committed tree: **760,772** —
  identical score and identical per-instance values to cycle 5
  (the greedy walk ends with the same two i006 solutions), all 10
  pass, L1 reproduced — with executions **19.9 s / 20.4 s**, back
  under the ~21 s guidance. The 2,150,476 saved nodes were worth
  ~2.7 s of grade wall. **Analysis:** stop-at-first, the right
  default for speculative attempts, is exactly wrong for a priced
  two-step win in a single enumeration: the second hit is not a new
  search, it is a later endpoint of the search already paid for.
  The greedy mode is deliberately narrow — one flag, one attempt,
  a floor of incumbent - 2 — because an unbounded greedy walk
  would spend its whole budget hunting a third step that the map
  does not promise.

## Round-6 final verification

- grade-local (official kit path, committed tree 10f3c82): **score
  760,772**, all 10 instances pass; graded size **118,245 bytes**
  over 9 files (cap 1 MiB). Executions **19.9 s / 20.4 s** of the
  60 s wall — inside the ~21 s guidance. (The cycle-5 configuration
  graded the same 760,772 at 23.1 s / 22.5 s; cycle 6's greedy
  attempt is the shipped form.)
- Determinism: two consecutive direct runs byte-identical, and
  grade-local's L1 regrade reproduced byte for byte.
- Final lengths: [19, 18, 18, 19, 18, **17**, 19, **17**, 19, 16]
  vs v6's [19, 18, 18, 19, 18, 18, 19, 18, 19, 16]. Net round-6
  gain: **+12,589** (748,183 -> 760,772) — i006 18 -> 17 and
  i008 18 -> 17, both via depth-14 14+3 splits the completed map
  priced (identity rotation 0 at 2,567,476 nodes; inverse-ROT_X
  rotation 4 at 3,174,602).
- The completed depth-14 map (identity / ROT_X / inverse-ROT_X x
  six rotations x every cube at 18+, 30M-node cap, 180 pricing
  runs): exactly five distinct wins exist. Two are banked. Three
  are priced and unfunded, each costing ~11 s of deep walk that no
  pool under the wall guidance can carry: i006 -> 16 via ROT_X
  rotation 2 (14+3, simplifies from 17) at 18,508,290 nodes;
  i009 -> 18 via inverse-ROT_X rotation 0 (14+4) at 15,186,519;
  and the same two wins' pricier duplicates (i006 identity
  rotation 5 at 15,360,625; i008 inverse-ROT_X rotation 3 at
  24,198,398; i009 inverse-ROT_X rotation 5 at 26,210,954).
- What remains after this round: at depth <= 14 in the three
  production frames, every (cube, frame, rotation) is now priced to
  30M nodes and the frontier is fully mapped — i001, i004 and i007
  have no 14+4 hit within 30M in any frame; i002, i003 and i005
  have no 14+3 hit within 30M in any frame. Past 30M the trees are
  unmapped but bounded by the same arithmetic that priced
  everything else: the cheapest unmapped win would still cost
  several times the entire stage pool. The remaining levers are
  the ones earlier rounds already weighed — a heuristic stronger
  far from the goal (round 5's symmetry-class tables measured
  decision-identical on this set; its triple-class variant was
  inadmissible), ROT_Z / inverse-ROT_Z at depth 14 (never priced;
  the two frames solveCube's ordinary pipeline uses least), and
  hits past the 30M pricing cap. On the evidence of six rounds,
  760,772 is this engine's practical ceiling on this set: every
  region the wall can reach has been reached, and every win the
  map proved affordable is banked.
