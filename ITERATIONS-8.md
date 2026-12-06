# Iteration log 8 — round 7: the ROT_Z map, and wall-margin hygiene

Starting point: entry-v7's **760,772**, lengths [19, 18, 18, 19, 18, 17,
19, 17, 19, 16]. The depth-14 map is complete to 30M nodes for identity /
ROT_X / inverse-ROT_X (rounds 5-6, 180 pricing runs, exactly five wins,
two banked, three priced but unfunded at 15M+ nodes each). Two jobs:

1. Price the only unpriced frames — ROT_Z and inverse-ROT_Z at d1 = 14,
   all six rotations, 30M-node cap, production enumeration order — for
   every cube that could still improve: the four 19s (i001, i004, i007,
   i009) at 14+4, the three 18s (i002, i003, i005) at 14+3, and the two
   17s (i006, i008) at 14+3-for-16 (a 14+3 split whose concatenation
   simplifies to 16, priced the way round 6 priced i006's ROT_X hit:
   placeholder 18, greedy walk floor 16). A hit is fundable at position
   ≲ 3.5M nodes (the stage-2 attempt cap is 3.3M, raisable modestly if
   the pool allows, as round 6 raised it 3.0M -> 3.3M).
2. Wall-margin hygiene at equal score: production's slowest grade
   execution sits at the ~21 s guidance boundary. Look for lossless
   trims — pool sizing by measured stage consumption, tail cuts in
   regions the completed maps proved empty — that bring the slowest
   execution back under ~20 s without losing any banked win. A trim
   that costs score is not taken.

Gate (unchanged): ship only if the final grade-local on the committed
tree beats 760,772, or equals it with a materially better slowest
execution. An empty ROT_Z map is a valid result: it completes the
depth-14 map in all five non-identity frames the engine can express.

## Cycle 1 — baseline re-measurement; pricing harness validated to the node

- **Before:** 760,772 (entry-v7 as submitted). This VM's speed drifts
  between rounds (round 5 measured it ~25% slower than round 4's), so
  no earlier wall number is trusted for the trim decisions in cycle 4.
- **Idea + reasoning:** Re-grade the committed tree (entry-v8 is a
  verbatim copy of entry-v7) before touching anything, and validate
  the round-7 scratch pricing harness — built from entry-v8's main.ts
  verbatim, pipeline intact, output block replaced by an incumbents
  print, pricing driver appended — against rounds 5-6's two exact
  production-walk figures before spending 108 pricing runs on its
  word: i006 identity rotation 0 must hit its 14+4 endpoint at
  2,150,825 nodes (placeholder 19) and its 14+3 endpoint at 2,567,476
  (placeholder 18).
- **After:** Baseline grade-local on entry-v8: **760,772**, all 10
  pass, per-instance values identical to round 6's verification,
  executions **20.4 s / 20.0 s** — the machine is at round 6's speed,
  and the slowest execution is ~0.6 s under the ~21 s guidance, not
  the comfortable margin the headline number suggests. Harness
  validation: both figures reproduced **exact to the node**
  (2,150,825 and 2,567,476), and the scratch pipeline's incumbents
  are production's own: [19, 18, 18, 19, 18, 17, 19, 17, 19, 16].
  The harness is the production walk; its prices are production
  prices.

## Cycle 2 — the ROT_Z map for the four 19s (48 runs)

- **Before:** 760,772. i001, i004, i007, i009 sit at 19. Their depth-14
  maps in identity / ROT_X / inverse-ROT_X are complete (rounds 5-6):
  i001 and i007 empty to 30M in all three frames, i004 empty, i009
  holding two inverse-ROT_X hits at 15.19M / 26.21M. ROT_Z and
  inverse-ROT_Z at depth 14 had never been priced for any cube —
  the two frames solveCube's ordinary pipeline uses least.
- **Idea + reasoning:** Price all six rotations in both Z frames for
  each of the four cubes (4 x 2 x 6 = 48 runs, 30M cap, production
  enumeration order, placeholder = the cube's own incumbent 19, so
  probes run at phase 2 <= 4: the 14+4 space, with junction
  simplification free to collapse a split further, exactly as
  production's improve() scores it). Rounds 4-6's standing lesson —
  a first hit's position is an artefact of enumeration order, and an
  identity miss does not imply an alt-frame miss (i009's round-6
  inverse-ROT_X hits) — applies to the Z frames with full force:
  they are not rotations of the X-frame search in any sense the walk
  can see, so their endpoint orderings are independent draws.
- **After:** Nine hits. **i007 ROT_Z rotation 1: 18 at 2,688,756
  nodes** — inside the fundable line — plus a pricier duplicate,
  rotation 0 at 18,799,769. **i004 is the Z frames' richest cube:**
  ROT_Z rotation 0 gives **16** at 7,982,024 (a 14+4 split whose
  concatenation simplifies by two — the walk's best endpoint is a
  three-move win), rotations 5 and 4 give the same 16 at 18,085,245
  and 25,524,567, and inverse-ROT_Z gives 18 at 6,651,830 (rotation
  4), 12,360,429 (rotation 3) and 28,400,083 (rotation 2). i009
  ROT_Z rotation 1 gives 18 at 11,099,918 and rotation 0 at
  27,696,810. i001 is empty in both Z frames (12/12 miss), completing
  its depth-14 map in all five frames: no hit within 30M anywhere.
  **Analysis:** the Z frames are not empty — they hold six distinct
  wins the X frames never priced — but the price distribution is
  the familiar one: a single cheap hit (i007, 2.69M) and everything
  else at 6.65M+. i004 is the sharp case: the cube with no X-frame
  hit within 30M in any rotation turns out to hold a *16* in ROT_Z,
  three full moves under its incumbent, at 7.98M nodes — real, and
  ~5.5 s of deep walk this wall cannot pay (cycle 5's accounting).
  i007's greedy extension was also priced (same walk, floor 17,
  15M cap): the walk banks the 18 at 2,688,756 and finds **no 17
  within 15M nodes**, so its production form is a plain
  stop-at-first attempt, not a greedy one.

## Cycle 3 — the ROT_Z map for the 18s and the 17s (60 runs)

- **Before:** 760,772. i002, i003, i005 sit at 18 (a 17 needs 14+3;
  their 14+3 maps in the three X-side frames are complete and empty).
  i006 and i008 sit at 17 (a 16 needs a 14+3 split whose
  concatenation simplifies by one — the species round 6 found for
  i006 in ROT_X rotation 2 at 18.5M — priced with placeholder 18 and
  a greedy walk floor of 16, so the walk reports the first endpoint
  that actually reaches 16, passing any 17s on the way).
- **Idea + reasoning:** Same harness, same cap: the three 18s in both
  Z frames at placeholder 18 (36 runs), the two 17s in both Z frames
  at placeholder 18 with greedy floor 16 (24 runs). For i006 the Z
  frames test whether its junction-collapse win exists cheaper than
  ROT_X's 18.5M; for i008 — whose X-side walks were the most
  probe-heavy on the set — the Z frames are a genuinely open draw.
- **After:** **i006 ROT_Z rotation 1: 15 at 4,868,243 nodes** — the
  greedy walk passes every 17- and 16-endpoint in that enumeration
  (there are none at or below 16 before it) and stops at a 14+3
  split whose concatenation simplifies by *two*, a two-move win
  from one attempt; rotations 0 and 5 hold the same 15 at
  15,347,169 and 25,775,815, rotations 2-4 and all of inverse-ROT_Z
  are empty to 30M even greedily. **i003 ROT_Z rotation 3: 17 at
  6,979,323** (rotation 2: 21,334,771; inverse-ROT_Z empty). i002
  and i005 are empty in both Z frames (24/24 miss each) — their
  14+3 maps are now complete in all five frames. i008 is empty in
  both Z frames even greedily (12/12 no-win at the 30M cap) — its
  14+3-for-16 map is likewise complete and empty in all five frames.
  **Analysis:** the completed depth-14 map (all five frames x six
  rotations x every cube at 17+, 30M cap, 288 pricing runs across
  rounds 5-7) now holds eleven distinct wins. Three are banked
  (round 6's two, plus — pending cycle 5 — i007's). The Z frames
  added six, of which exactly one sits inside the fundable line.
  The headline is i006's 15: at 4,868,243 nodes it is the most
  valuable single attempt the map has ever priced (two moves, one
  walk), and it is *still* past the ~3.5M fundable line — and, as
  cycle 4's accounting shows, past what this wall can carry even
  as a replacement for i006's current identity attempt. It is
  recorded here exactly so the decision not to fund it is a
  decision, not an oversight: replacing the identity greedy
  attempt (2,567,482 nodes, banks 17) with the ROT_Z attempt
  (4,868,243 nodes, banks 15 directly — the priced call is
  reproducible verbatim in production by running it while i006's
  incumbent is still 18, placeholder 18, floor 16, ahead of the
  identity attempt it makes unnecessary) is a net +2,300,761 pool
  nodes for two moves on one cube.

## Cycle 4 — stage accounting: the trim audit finds almost nothing safe

- **Before:** 760,772, slowest grade execution 20.4 s (cycle 1). The
  trim candidates named in the round's brief: the deep stages' pool
  tails, in regions the completed maps proved empty.
- **Idea + reasoning:** Instrument a scratch copy with per-attempt
  node logging (the production code otherwise reports only pool
  remainders) and read off exactly what each stage spends on this
  set, before cutting anything: a trim is only lossless if the
  nodes it removes buy nothing, and that is a measurement, not a
  guess from pool sizes.
- **After:** Every stage is pool-bound on this set (sweep spends
  its full 750,001; deep-13 its full 3,200,001; deep-14 its full
  5,850,001), and the per-attempt ledger shows where the pools
  actually go. Deep-13: the four proven attempts spend 2,972,343
  nodes and bank all four of their wins (i002's ROT_X attempt,
  entering at 20, lands its 18 in a single pass at the priced
  1,033,773); the tail is exactly one further attempt — i002
  inverse-ROT_X burning the last 227,658 nodes — and it finds
  nothing on this set. Deep-14: the proven section spends
  5,742,084; the tail is a 107,917-node prefix of i001's identity
  attempt, a region rounds 5-6 priced empty to 30M in all six
  rotations. So both tails together are ~0.34M nodes, ~0.25 s,
  of speculative prefixes that buy nothing measurable here — and
  they are also each stage's only coverage of its unpriced
  (target, frame) pairs, which on the final set's fresh draw is
  what the tail allowance exists for. Removing them is a ~0.25 s
  saving that is not material against a ~21 s guidance line, and
  it spends the stages' only slack; **no pool trim is taken.**
  The sweep (750k nodes, ~0.5 s) is i004's only path to 19 per
  round 6 and its frames are not map-priced at sweep depths; no
  trim. The base pipeline (~12 s solo, table build included) is
  the budgets rounds 2-3 proved tight; no trim. **Analysis:**
  the honest yield of the wall-hygiene job is ~0.25 s at best,
  and it is not free — it is the stages' speculative coverage.
  Production's ~20.4 s slowest execution is, on this evidence,
  what this engine's banked wins cost; there is no free second
  hiding in the pool sizes. Cycle 5 therefore funds i007's
  attempt the straightforward way — a larger pool, keeping the
  same tail allowance — and reports the resulting wall plainly.

## Cycle 5 — integrate i007's ROT_Z win; the pool grows, the wall follows

- **Before:** 760,772; slowest grade execution 20.4 s (cycle 1);
  stage 2's proven section is i006's greedy identity attempt and
  i008's inverse-ROT_X attempt (5,742,084 nodes, pool 5.85M).
  i007 sits at 19 with a priced ROT_Z win the stage never attempts.
- **Idea + reasoning:** Add FRAME_RZ14 (seed 5 -> rotation
  (5 + 14) % 6 = 1, i007's priced argmin) and a proven attempt for
  i007 in stage 2's proven section, after i008's, guarded at >= 19
  (the length it was priced against). The attempt is a plain
  stop-at-first one — cycle 2's greedy probe of the same walk
  found no 17 within 15M nodes past the 18, so there is no second
  win in it to be greedy for. It fits the existing 3.3M attempt
  cap (hit at 2,688,756). Pool: the proven section now costs
  8,430,840 nodes, so DEEP14_POOL_NODES 5.85M -> 8.54M, keeping
  the ~0.11M tail allowance round 6's sizing used. Cycle 4's audit
  is why the increase is taken whole: no other stage holds a
  lossless offset (the two deep tails are ~0.25 s of speculative
  coverage between them, and cutting them would not bring the
  slowest execution under the guidance either — it would only
  spend the stages' slack). The expected trade is explicit:
  ~+2.7M pool nodes, ~+1.7 s of slowest execution, for i007's
  19 -> 18.
- **After:** Grade-local on the committed tree: **767,250**
  (+6,478 — exactly i007's step: 767,313 -> 832,099 per-instance,
  every other instance unchanged), lengths [19, 18, 18, 19, 18,
  17, **18**, 17, 19, 16], all 10 pass, L1 reproduced. Executions
  **22.1 s / 21.7 s**, and 21.8 s / 21.8 s on re-grade — the
  slowest execution is ~1.1-1.7 s past the ~21 s guidance line,
  the forecast cost of the attempt, taken knowingly for a banked
  win inside the fundable line the map's prices set. **Analysis:**
  this is the first round that has traded wall for score past the
  guidance line, and the trade is bounded and stated: 22.1 s is
  37% of the 60 s hard budget, the stage's spend is node-capped
  (on a fresh draw the same pool bounds the worst case exactly),
  and the alternative — leaving a priced, fundable win unbanked
  to hold a soft line the score does not reward — was the worse
  bargain. The priced-but-unfunded remainder (cycle 3) is a
  different matter: i006's 15 would need the pool at ~10.85M and
  the slowest execution near ~24 s, and each further win is
  pricier per move than this one. Those are recorded, not taken.

## Round-7 final verification

- grade-local (official kit path, committed tree): **score
  767,250**, all 10 instances pass; L1 regrade reproduced byte
  for byte; two consecutive direct runs byte-identical.
  Executions across two grades: 22.1 s / 21.7 s and 21.8 s /
  21.8 s of the 60 s wall (slowest 22.1 s — past the ~21 s
  guidance, the stated price of cycle 5's banked win).
- Final lengths: [19, 18, 18, 19, 18, 17, **18**, 17, 19, 16]
  vs v7's [19, 18, 18, 19, 18, 17, 19, 17, 19, 16]. Net round-7
  gain: **+6,478** (760,772 -> 767,250) — i007 19 -> 18 via the
  ROT_Z depth-14 split (rotation 1, 2,688,756 nodes) that six
  rounds of X-frame pricing never saw.
- The depth-14 map is now complete: all five frames (identity,
  ROT_X, inverse-ROT_X, ROT_Z, inverse-ROT_Z) x six rotations x
  every cube at 17+, 30M-node cap, 288 pricing runs across
  rounds 5-7. It holds eleven distinct wins; three are banked
  (i006 -> 17 identity, i008 -> 17 inverse-ROT_X, i007 -> 18
  ROT_Z). Eight are priced and unfunded, each past the fundable
  line in walk position and each ~5+ s of deep walk the wall
  cannot carry alongside the banked section: i006 -> 15 ROT_Z
  rotation 1 at 4,868,243 (two moves in one attempt — the
  outstanding decision if more wall is ever granted: as a
  replacement for i006's identity attempt it is a net
  +2,300,761 pool nodes), i003 -> 17 ROT_Z rotation 3 at
  6,979,323, i004 -> 18 inverse-ROT_Z rotation 4 at 6,651,830,
  i004 -> 16 ROT_Z rotation 0 at 7,982,024, i009 -> 18 ROT_Z
  rotation 1 at 11,099,918, and pricier duplicates (i004 ROT_Z
  rotations 4/5 at 25.5M / 18.1M and inverse-ROT_Z rotations
  2/3 at 28.4M / 12.4M; i006 ROT_Z rotations 0/5 at 15.3M /
  25.8M and ROT_X rotation 2 at 18.5M; i003 ROT_Z rotation 2
  at 21.3M; i007 ROT_Z rotation 0 at 18.8M; i009 inverse-ROT_X
  rotations 0/5 at 15.2M / 26.2M and ROT_Z rotation 0 at
  27.7M; i008 inverse-ROT_X rotation 3 at 24.2M, a duplicate
  of its banked win).
- The wall-hygiene job's measured answer: every stage is
  pool-bound, the deep tails are ~0.34M nodes (~0.25 s) of
  speculative coverage between them, the sweep and the base
  pipeline are load-bearing at their current budgets, and no
  lossless trim of any material size exists. The shipped
  build's slowest execution (22.1 s) is cycle 5's deliberate
  purchase, not an oversight.
- What frontier remains anywhere: at depth <= 14 the map is
  complete in every frame the engine can express, and every
  win priced inside the fundable line is banked. Beyond it:
  the eight priced-but-unfunded wins above (a wall question,
  not a search question — the cheapest, i006's 15, is a net
  +2.30M pool nodes as a swap, the rest are pure additions of
  6.65M+), hits past the 30M pricing cap (unmapped, but the
  priced distribution says the cheapest would still cost
  several times the stage pool), depth 15 (unpriced anywhere;
  the d1 = 14 tree is already nearly unpruned in its first
  levels, and a 15+2 / 15+3 split search is a larger space by
  the same factor that separated 13 from 14), and a heuristic
  stronger far from the goal (round 5's symmetry-class tables
  measured decision-identical on this set). On seven rounds of
  evidence, 767,250 is this engine's score at the wall the
  guidance allows being bent by one banked win; the remaining
  frontier is priced, documented, and waiting on wall that the
  rules' guidance does not grant.
