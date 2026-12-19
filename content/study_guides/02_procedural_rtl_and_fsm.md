# Module 2 — Procedural Blocks, FSMs, FIFO & CDC
- `always_comb` executes at `t=0`, descends into functions, and flags latches.
- `always_ff @(posedge clk or negedge rst_n)` requires `<=` and async-assert / sync-deassert reset bridge.
- `unique case` = parallel + full; `unique0 case` = parallel (0 match ok); `priority case` = priority encoder.
- **2-Always FSM**: `always_ff` for `state <= next_state`; `always_comb` with `next_state = state;` default.
- **Sync FIFO**: `(AW+1)`-bit pointers. Empty: `wr == rd`. Full: `(wr[AW] != rd[AW]) && (wr[AW-1:0] == rd[AW-1:0])`.
- **CDC**: 2-FF synchronizer for 1-bit signals; Gray code (`bin ^ (bin >> 1)`) + 2-FF for Async FIFO pointers.
