# Module 7 — Functional Coverage & Signoff
- Always instantiate `covergroup` with `new()` and set `option.per_instance = 1`.
- `bins b = {[0:3]}` (1 bin) vs. `bins b[] = {[0:3]}` (4 bins) vs. `bins b[2] = {[0:3]}` (2 bins).
- `ignore_bins` excludes from total/cross; `illegal_bins` triggers runtime error if hit; `iff (rst_n)` prevents false reset hits.
- Transition bins: `(1 => 0)`, `(0[*3] => 1)`.
- `cross cp1, cp2` with `binsof(...) && intersect {...}` to prune impossible corners.
- Signoff = 0 assertion/scoreboard errors + ~100% functional coverage + reviewed code coverage.
