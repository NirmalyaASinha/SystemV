# Module 6 — Constrained Randomization
- `rand` (with replacement) vs. `randc` (cyclic permutation, keep `<= 8` bits, no `dist`, no `solve..before`).
- Always check `if (!obj.randomize()) $fatal(...)`—failure leaves variables unchanged!
- `dist`: `:=` = weight PER value in range; `:/` = weight DIVIDED across range.
- `soft` constraints = overridable defaults; `solve A before B` = changes probability distribution only.
- Compute deterministic CRCs/parity in `post_randomize()` (runs only on success).
- Preserve random stability with `$urandom` and `obj.srandom(seed)`—never legacy `$random`.
