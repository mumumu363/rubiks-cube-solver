# Iteration log 4 — round 3: bank the proven depth-13 wins

Starting point: entry-v3's **725,519**, lengths [19, 18, 19, 19, 19, 19, 20,
18, 19, 16], direct wall ~18.4-19.4 s, grade-local executions 20.7 s /
18.4 s of the 60 s server budget. Method unchanged: change one thing,
measure with the kit scorer on the practice set (run directly via
MAKEFUN_*_DIR for fast cycles; grade-local on the committed tree
confirms checkpoints — grade-local grades the git HEAD commit, not the
working tree), keep only measured wins. All budgets are fixed node
counts (deterministic).

The target, from round 2 cycle 4's reachability map: three more
improvements exist at phase-1 depth 13 — i003 -> 18 via ROT_X (+5,694),
i005 -> 18 via inverse-ROT_X (+6,480), i007 -> 19 via ROT_X (+5,531),
+17,705 in total — unfunded because four full attempts were priced at
~19M nodes of pool. This round prices every attempt exactly, in the
production enumeration order, and funds what the wall budget can carry.

## Cycle 1 — stop-at-first-improvement for stage attempts

- **Before:** 725,519. Instrumentation of the shipped code shows the
  deep attempt on i002 finds its hit at node **5,578,965** of its 9.5M
  budget and then burns the remaining ~3.9M hunting a 17 that round 2's
  map proves does not exist at d1 <= 13; improve() always continues to
  lower caps after an improvement. The sweep has the same behaviour in
  miniature (i004's hit is at node 82,488 of a 220k attempt). Probe
  costs inside deep attempts are negligible (2,553 nodes of 9.5M on
  i002), so the phase-2 allowance is not a cost factor anywhere here.
- **Idea + reasoning:** A stage attempt exists to bank ONE improvement;
  the stage itself re-seeds the next attempt with the new incumbent.
  Add `Engine.stopAtFirst`: when set, improve() returns immediately
  after a cap in which it improved. The sweep and deep stages set it;
  solveCube's own improve() calls do not — multi-step improvement
  inside one call is load-bearing there (round 1, cycles 2-3).
- **After:** 725,519, identical lengths. Total spend is unchanged in
  isolation: the ~3.92M the i002 attempt no longer burns is re-burned
  by i007's attempt prefix (its hit sits at 8,451,194 — measured this
  cycle — past the 4.92M it now receives). **Analysis:** score- and
  spend-neutral by itself, and recorded as such; its value is that a
  successful attempt now costs exactly its first-hit position, which
  is the accounting cycle 3's queue is built on.

## Cycle 2 — sweep pool 2.2M -> 0.75M (reallocation)

- **Before:** 725,519; the sweep burns ~2.06M nodes (after cycle 1) for
  a single +4,234 hit (i004, its third attempt, at 82k nodes). Across
  rounds 1-2 the sweep's hit rate beyond that is 0 for 13 further
  attempts (round 1, cycles 9-10).
- **Idea + reasoning:** Proven wins beat lottery tickets. Trim the pool
  to 750k: in longest-first order that still funds both attempts for
  each of the three 20-length cubes (i002, i004, i007) — including
  i004's proven hit — and drops the tickets for 19-length cubes, which
  the deep stage covers with far larger budgets.
- **After:** 725,519, identical lengths on a full grade (i004's hit
  preserved). Sweep spend is now <= 0.75M by construction, freeing
  ~1.3M nodes for cycle 3.

## Cycle 3 — deep stage v2: depth-13-only attempts, measured-value queue

- **Before:** 725,519. Every productive attempt was priced exactly, in
  the production enumeration order, with 30M-budget probe runs whose
  instrumentation records the first-hit node: i002 ROT_X hit at
  5,578,965 (depth-13 walk portion 4,927,341); **i003 ROT_X at
  3,517,640 (walk 2,958,147)**; **i005 inverse-ROT_X at 6,313,810
  (walk 5,758,083)**; **i007 ROT_X at 8,451,194 (walk 7,789,643)**.
  The failed enumerations were priced too: i005 ROT_X completes depth
  13 at 6.84M nodes with no hit, i003 inverse-ROT_X at 5.68M, i007
  inverse-ROT_X at 7.92M — so the old per-cube frame order (ROT_X
  before inverse-ROT_X) would burn 6.84M failing on i005 before ever
  reaching its productive frame.
- **Idea + reasoning:** (a) Attempts walk depth 13 only
  (minD1 = maxD1 = 13): depths <= 12 cost ~0.6M of lead-in per attempt
  and are the ordinary pipeline's territory; depth 14 is
  unaffordable. With stop-at-first (cycle 1) an attempt costs its
  first-hit position within the depth-13 walk, or the full depth-13
  enumeration (~5.7-7.9M) when it fails. (b) The attempt queue is
  ordered by measured value — (i002, ROT_X), (i003, ROT_X),
  (i005, inverse-ROT_X), (i007, ROT_X) first, then every remaining
  (target, frame) pair longest-first — so no failed enumeration can
  starve a proven win. (c) The pool rises 10.5M -> 14.0M, funded by
  cycle 1's accounting and cycle 2's sweep trim: expected spend
  4.93 + 2.96 + 5.76 = 13.65M banks i003 and i005. i007 is
  deliberately last: its hit position (7.79M into the walk) is the
  worst value density of the three targets (0.71 points per k-node,
  vs i005 1.12 and i003 1.92), it does not fit the wall budget
  alongside the other two, and it receives the ~0.35M leftover as a
  partial attempt.
- **After:** **737,691** (+12,172), lengths [19, 18, 18, 19, 18, 19,
  20, 18, 19, 16] — i003 and i005 both 19 -> 18, exactly the two wins
  the design funded (the +12,172 vs the +12,174 estimate is
  per-instance rounding in the scorer). Direct wall ~19-21 s across
  runs on this shared machine (load variance ±2 s); grade-local
  confirmation is in the final verification below.

## Cycle 4 — pre-filtered move orders in the phase-1 walk (throughput)

- **Before:** 737,691. At every node the walk iterates all 18 order
  slots and re-checks the two face rules per candidate. Measured
  pruning-table pass rates over a full run (TS 34.4%, FS 45.0%,
  TF 49.7% of checks) show the table check order is already optimal,
  so the remaining waste is the face-rule branches on the ~4.5 illegal
  slots per node. (A local node counter was considered and rejected:
  it would change when the cap triggers relative to probe spending,
  so it is not behaviour-identical.)
- **Idea + reasoning:** Precompute, for each of the 6 rotations x 7
  previous-face values, the subsequence of the rotation's move order
  that passes the path filters (no same-face neighbour; opposite
  faces in increasing face order). The filters are properties of the
  path, not of the iteration, so the walk must visit exactly the same
  children in the same order with identical node counts — only the
  per-candidate branch checks disappear.
- **After:** 737,691, and the full output tree is **byte-identical**
  to cycle 3's (diffed across two separate runs — which also
  re-confirms determinism). Direct wall 18.9-19.4 s vs cycle 3's
  20.6 s on a noisy shared machine, consistent with a ~8% walk
  throughput gain; claimed cautiously, since single-run walls here
  vary by ±2 s.

## What remains unfunded, and what it would cost

- **i007 -> 19 (+5,531)** exists at ROT_X depth 13, 7,789,643 nodes
  into the walk. Funding it means a ~21.8M deep pool and roughly
  +4.7 s of wall — a slowest grade execution around 25 s, past the
  ~21 s guidance (about a third of the server's 60 s, the margin the
  kit's rules ask for against a slower sandbox). It stays a
  leftover-pool partial attempt.
- Everything past depth 13 (i006's 18 at identity 14+4, ~103M nodes;
  any depth-14 split) still needs the min2phase symmetry-class
  coordinate rewrite noted in round 2, cycle 2, or a wall budget this
  competition's guidance does not leave room for.

## Round-3 final verification

- grade-local (official kit path, committed tree abf0536): **score
  737,691**, all 10 instances pass; graded size **78,270 bytes** over
  6 files (cap 1 MiB). Executions 20.4 s and 18.7 s of the 60 s wall —
  the slowest is 34% of the server budget, inside the ~21 s guidance.
- Determinism: two consecutive direct runs byte-identical, the
  cycle-4 output tree byte-identical to cycle 3's, and grade-local's
  L1 regrade reproduced byte for byte.
- Final lengths: [19, 18, 18, 19, 18, 19, 20, 18, 19, 16] vs round 2's
  [19, 18, 19, 19, 19, 19, 20, 18, 19, 16]. Net round-3 gain:
  **+12,172** (725,519 -> 737,691) — two of the three mapped depth-13
  wins banked (i003, i005); i007's +5,531 is proven to exist but is
  documented above as unaffordable within the wall guidance.
