# Module 4 — SystemVerilog Assertions (SVA)
- `a |-> b`: Overlapping (same posedge). `a |=> b`: Non-overlapping (`a |-> ##1 b`, next posedge).
- `##[m:n]`: Bounded delay range. `[*m:n]`: Consecutive repeat. `[->n]`: Goto repeat. `[=n]`: Non-consecutive repeat.
- Sampled functions: `$stable(x)`, `$rose(x)` (0/X/Z → 1), `$fell(x)`, `$changed(x)`, `$past(x, N)`.
- Always gate with `disable iff (!rst_n)`.
- Defeat **vacuous passes** with `cover property` (`hit` vs `not hit`).
- Attach non-invasively with `bind dut_mod chk_mod u_chk (.*);`.
- Use **local variables** inside `property` for pipelined data-integrity checks.
