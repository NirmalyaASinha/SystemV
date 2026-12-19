# Module 8 — UVM-Lite Architecture & Top DV Interview Traps
- `uvm_object` (`new(name)`, `` `uvm_object_utils ``) vs. `uvm_component` (`new(name, parent)`, `` `uvm_component_utils ``).
- Construct everything via `::type_id::create(...)` so Factory overrides (`set_type_override` BEFORE `super.build_phase`) work.
- Sequence ↔ Driver: `start_item(req)` → `req.randomize()` (late!) → `finish_item(req)` ↔ `get_next_item(req)` → drive → `item_done()`.
- Monitor → Scoreboard/Coverage: `uvm_analysis_port` (0..N subscribers) calling zero-time `write()` function.
- Phases: `build_phase` (top-down) → `connect_phase` (bottom-up) → `run_phase` (parallel, MUST call `raise_objection`/`drop_objection` or sim ends at 0ns!).
- Virtual Sequences coordinate multiple agent sequencers (e.g., APB + AXI) without tying them together.
