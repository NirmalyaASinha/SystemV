# IEEE 1800-2023 Event Scheduling Regions & Operator Quick Reference

## 1. Stratified Event Queue (Why Races Happen)
1. **Preponed** — Concurrent SVA sampling & `clocking` block `input #1step` sampling (stable pre-edge values).
2. **Active** — Blocking `=`, continuous `assign`, `$display`, RHS evaluation of `<=`, immediate `assert`.
3. **Inactive** — `#0` delayed assignments (avoid in RTL!).
4. **NBA (Non-Blocking Assignment)** — LHS updates of `<=` commit together (race-free flip-flops).
5. **Observed** — Concurrent SVA property evaluation.
6. **Reactive / Re-NBA** — `program` block & SVA action blocks (`else $error(...)`).
7. **Postponed** — `$strobe`, `$monitor`, and deferred `assert final` reporting.

## 2. Synthesis vs. Simulation Golden Rules
- `always_comb`: Use blocking `=`, put safe defaults (`'0`) at the top, never infer accidental latches.
- `always_ff`: Use non-blocking `<=`, reset all state registers cleanly, never mix `=` and `<=`.
- `unique case`: Never pair with `default:` if you expect runtime no-match warnings (IEEE 1800 §12.5.3).
- `logic` vs `wire`: Use `logic` for single-driver RTL; use `wire` for tri-state `inout` or multi-driver nets.
