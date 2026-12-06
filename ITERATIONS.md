# Iteration log — Rubik's Cube two-phase solver (make.fun bounty rubiks-cube-solver-01-run-20261206)

This entry was written fresh in the session that began after entries opened
(2026-12-06 09:00 JST), following the user's decision "B: rebuild from scratch in
a new session after entries open and submit". The design below is the previous
session's Round 6 configuration, re-derived from its iteration notes and
re-implemented from scratch in this session (new file structure, new search
engine class, same proven algorithm and budgets). Nothing was copied verbatim
from the previous session's main.ts.

Method per round: test on the kit practice set with the kit scorer, write
self-feedback, research the specific gap on the web, change one thing, re-test,
keep the change only if the score improves without breaking determinism, the
60 s wall budget, 512 MB, or the 1 MiB repo cap.

House baseline (measured the same way, kit scorer on the practice set): **585,405**
(baseline lengths 22,22,22,22,20,22,22,22,22,21; runtime ~2.4 s).

## Design (carried over from the previous session's notes)

- Kociemba two-phase search on cubie coordinates: phase 1 on twist (2187),
  flip (2048) and slice (495); phase 2 inside G1 on corner permutation
  (40320), edge permutation (40320) and slice permutation (24), using only
  U, D, R2, F2, L2, B2. Pruning tables: twist-slice, flip-slice, twist-flip,
  corner-slice, edge-slice, all built by BFS at startup; nothing shipped as data.
- Two model facts that must be right: the B-face edge-orientation table flips
  UB, DB, BL, BR (the previous session caught a transposed table by comparing
  against the kit's `program/generator/subject/cube.mjs` for all 18 moves), and
  the slice ranking puts the home slice at 494, not 0.
- Frames (min2phase's published improvements): the cube rotated so the X axis
  plays the U/D role, rotated so the Z axis does, and the inverse cube. Each
  frame reaches different phase-1 endpoints.
- Improvement search: seeded with the incumbent's length, caps descending from
  best.length - 1, phase-1 depth ascending, each fresh endpoint's phase 2 probed
  once at exactly the remaining depth with a 30,000-node allowance.
- Budgets (fixed node counts, never the clock): first solution 60M nodes,
  identity frame improvement 400k, each alt frame 250k. Alt frames run only
  while the incumbent is longer than 18 moves.

## This session — rewrite and verification

- Rewrote main.ts from scratch in this session (class-based search engine,
  reorganised table builders and frame code).
- Model validation against the kit's own `Cube` (`program/generator/subject/
  cube.mjs`): parse/toFacelets round-trips on 200 random legal cubes, all 18
  moves compared on 100 random cubes, twist/flip/slice coordinate round-trips,
  rotation and inverse invariants — **0 mismatches**.
- Practice score **712,089** (lengths 19,20,19,20,19,19,20,18,19,16; avg 18.9),
  runtime 17.4–18.5 s for all 10 cubes including ~2.2 s of table generation.
  Determinism verified: two consecutive runs byte-identical.
- Repo: main.ts + starter LICENSE + this log + .makefun/owner.json, ~26 KB
  (limit 1 MiB). Solution files ≤ 54 bytes (limit 1024). Peak memory well
  under 512 MB (tables ≈ 12 MB).

## Final state

- Practice score **712,089** vs baseline **585,405** (+126,684, +21.6%).
- Lengths: i001 19, i002 20, i003 19, i004 20, i005 19, i006 19, i007 20,
  i008 18, i009 19, i010 16 (pars 16,14,15,14,16,14,16,15,15,15).
- Remaining weakness: i002/i004 at 20 moves vs par 14. The previous session's
  probe showed their short solutions (if any) have two-phase splits that
  lexicographic endpoint enumeration essentially never reaches — the known
  limit of this method without symmetry-reduced coordinates (min2phase's
  approach); accepted.

## Sources used

- https://github.com/cs0x7f/min2phase/blob/master/Algorithm.md — axes, inverse solving, pruning table set.
- https://kociemba.org/twophase.htm — two-phase search strategy (longer phase 1, shorter phase 2).
- https://docs.rs/tnoodle-rs/latest/tnoodle/min2phase/struct.Search.html — probe_min/probe_max concept.
- Kit files: RULES.txt, competition.yaml, starter/, practice/, program/scorer/, program/generator/subject/cube.mjs.
