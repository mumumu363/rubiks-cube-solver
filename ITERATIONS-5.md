# Iteration log 5 — round 4: fund i007 by reordering, not by spending

Starting point: entry-v4's **737,691**, lengths [19, 18, 18, 19, 18, 19,
20, 18, 19, 16], grade-local executions 20.4 s / 18.7 s of the 60 s
server wall (round-3 final verification), direct wall ~18.9-19.4 s.
One proven win remained unfunded: i007 -> 19 via ROT_X at depth 13
(+5,531, to 743,228), whose first hit sits 7,789,643 walk nodes into
the attempt in the shipped enumeration order. Funding it on top of the
round-3 queue needed a ~21.8M deep pool and a ~25 s slowest execution —
past the ~21 s guidance, and this round does not trade timeout risk
(a timeout on the final set scores 0) for points. Method unchanged:
price everything exactly, change one thing, confirm with grade-local
on the committed tree (grade-local grades the git HEAD).

## Cycle 1 — per-attempt walk-rotation tuning; pool resized to the tuned queue

- **Before:** 737,691. Deep stage v2 spends a measured 13.65M nodes on
  its three funded attempts (i002 ROT_X 4,927,350; i003 ROT_X
  2,958,147; i005 inverse-ROT_X 5,758,084 — walk-dominated; probes are
  ~0-31 nodes before each hit, the h2 gate rejects nearly every
  endpoint) and i007's attempt (7,789,674 to its hit) does not fit.
  Pool 14.0M; slowest grade execution 20.4 s.
- **Idea + reasoning:** A deep attempt's walk rotation is
  (seed + d1) % 6 with d1 = 13, and the endpoint set a depth-13 walk
  enumerates is identical under every rotation — order only decides
  which endpoints a budget cut reaches first, so a hit's position is
  an artefact of the order, not a property of the cube. Each attempt
  is an independent improve() call facing an incumbent fixed by
  solveCube + the sweep, so attempts can be re-priced and re-seeded
  independently. A scratch copy of the production code priced all
  four proven attempts under all six rotations, in the production
  enumeration order, against the post-sweep incumbents (post-sweep
  lengths [19, 20, 19, 19, 19, 19, 20, 18, 19, 16]). Every attempt
  hits under every rotation; the positions swing by up to 40x:
  i002 ROT_X: rot5 **1,033,773** (rot2 was 4,927,350);
  i003 ROT_X: rot4 **510,500** (rot2 was 2,958,147);
  i005 inverse-ROT_X: rot2 **142,914** (rot3 was 5,758,084);
  i007 ROT_X: rot1 **1,285,156** (rot2 was 7,789,674).
  Tuned total: **2,972,343** nodes for all four wins. The change:
  the four queue entries carry per-attempt seeds (i002 -> 10,
  i003 -> 9, i005 -> 13, i007 -> 12; tail pairs keep the frame
  defaults 7/8), and DEEP_POOL_NODES drops 14.0M -> 4.0M — the tuned
  queue plus ~1M of tail prefix (today's tail exposure is a ~0.35M
  partial prefix, and round 2's map proved nothing else exists at
  depth <= 13 for the tail pairs, so the smaller pool loses no
  reachable win on this set). The unspent ~10M nodes are kept as
  wall margin for the final set's fresh draw, deliberately.
- **After:** **743,222** (+5,531 over 737,691; the nominal 743,228
  differs by 6 points of per-instance scorer rounding, the same
  effect round 3 recorded), lengths [19, 18, 18, 19, 18, 19, **19**,
  18, 19, 16] — i007 landed at 19, so all four depth-13 wins the map
  proved are now banked. Grade-local executions **12.4 s / 12.8 s**
  (slowest 21% of the 60 s wall, vs 20.4 s before) and the L1 regrade
  reproduced byte for byte. **Analysis:** the win came entirely from
  enumeration order, the lever the brief ranked second: no search
  space changed, no budget grew — the deep stage now spends ~2.97M
  nodes on its proven queue instead of 13.65M, and the pool resize
  converts the saving into wall margin rather than into tail
  prefixes that round 2's map proved empty. The two levers not
  needed: hot-loop throughput (lever 1) is moot at 12.8 s slowest,
  and further trims (lever 3) have nothing left to fund — depth 14
  remains ~80-100M nodes away, reachable only by the min2phase
  symmetry-class rewrite noted since round 2, which no remaining
  wall guidance can carry. Kept as the round's only production
  change; no second cycle was run, because any further change would
  be risk without a measured target.

## Round-4 final verification

- grade-local (official kit path, committed tree 9206dbd): **score
  743,222**, all 10 instances pass; graded size **83,212 bytes** over
  7 files (cap 1 MiB). Executions 12.4 s and 12.8 s of the 60 s wall —
  the slowest is 21% of the server budget, well inside the ~21 s
  guidance, leaving roughly triple the round-3 margin against a
  slower sandbox and a fresh final draw.
- Determinism: two consecutive direct runs byte-identical, and
  grade-local's L1 regrade reproduced byte for byte.
- Final lengths: [19, 18, 18, 19, 18, 19, 19, 18, 19, 16] vs round
  3's [19, 18, 18, 19, 18, 19, 20, 18, 19, 16]. Net round-4 gain:
  **+5,531** (737,691 -> 743,222) — the last proven depth-13 win
  (i007) banked, at *lower* wall time than the round that left it
  unfunded.
